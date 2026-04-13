from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import and_, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user, require_role
from app.db.session import get_db
from app.models.entities import (
    PartRequest,
    RequestImage,
    RequestResponse,
    RequestStatus,
    ResponseImage,
    Shop,
    User,
    UserRole,
)
from app.schemas.common import MessageResponse
from app.schemas.requests import (
    PartRequestOut,
    RequestCreatePayload,
    RequestImageOut,
    RequestResponseOut,
    ResponseCreatePayload,
    ResponseImageOut,
)
from app.services.notifications import create_notification
from app.services.storage import StorageError, upload_images
from app.services.ws_hub import hub

router = APIRouter(prefix="/requests", tags=["requests"])


async def _broadcast_to_sellers(db: AsyncSession, payload: dict) -> None:
    sellers_result = await db.execute(
        select(User.id).where(User.role == UserRole.seller, User.is_blocked.is_(False))
    )
    seller_ids = [row[0] for row in sellers_result.all()]
    for seller_id in seller_ids:
        await hub.push(seller_id, payload)


def _request_to_out(item: PartRequest, responses_count: int = 0) -> PartRequestOut:
    return PartRequestOut(
        id=item.id,
        buyer_id=item.buyer_id,
        title=item.title,
        category=item.category,
        city=item.city,
        description=item.description,
        status=item.status,
        selected_response_id=item.selected_response_id,
        expires_at=item.expires_at,
        is_deleted=item.is_deleted,
        created_at=item.created_at,
        images=[RequestImageOut.model_validate(image) for image in item.images],
        responses_count=responses_count,
    )


@router.get("", response_model=list[PartRequestOut])
async def list_requests(
    category: str | None = None,
    city: str | None = None,
    status: RequestStatus | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[PartRequestOut]:
    now = datetime.now(timezone.utc)

    query = select(PartRequest).options(selectinload(PartRequest.images))

    if user.role == UserRole.seller:
        query = query.where(
            PartRequest.status == RequestStatus.active,
            PartRequest.expires_at > now,
            PartRequest.is_deleted.is_(False),
        )
    elif user.role == UserRole.buyer:
        query = query.where(PartRequest.buyer_id == user.id, PartRequest.is_deleted.is_(False))
    else:
        query = query.where(PartRequest.is_deleted.is_(False))

    if category:
        query = query.where(PartRequest.category == category)
    if city:
        query = query.where(PartRequest.city == city)
    if status:
        query = query.where(PartRequest.status == status)

    query = query.order_by(PartRequest.created_at.desc())

    result = await db.execute(query)
    rows = list(result.scalars().unique().all())

    ids = [item.id for item in rows]
    count_map: dict[int, int] = {}
    if ids:
        count_result = await db.execute(
            select(RequestResponse.request_id, func.count(RequestResponse.id))
            .where(RequestResponse.request_id.in_(ids))
            .group_by(RequestResponse.request_id)
        )
        count_map = {request_id: count for request_id, count in count_result.all()}

    return [_request_to_out(item, responses_count=count_map.get(item.id, 0)) for item in rows]


@router.post("", response_model=PartRequestOut)
async def create_request(
    title: str = Form(...),
    category: str = Form(...),
    city: str = Form(...),
    description: str = Form(...),
    files: list[UploadFile] = File(default=[]),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_role(UserRole.buyer)),
) -> PartRequestOut:
    payload = RequestCreatePayload(title=title, category=category, city=city, description=description)

    request = PartRequest(
        buyer_id=user.id,
        title=payload.title,
        category=payload.category,
        city=payload.city,
        description=payload.description,
        status=RequestStatus.active,
        expires_at=datetime.now(timezone.utc) + timedelta(hours=24),
    )
    db.add(request)
    await db.flush()

    if files:
        try:
            urls = await upload_images(files, prefix=f"requests/{request.id}")
        except StorageError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

        for url in urls:
            db.add(RequestImage(request_id=request.id, url=url))

    await db.commit()

    await _broadcast_to_sellers(
        db,
        {
            "event_type": "new_request",
            "data": {
                "request_id": request.id,
                "title": request.title,
                "category": request.category,
                "city": request.city,
            },
        },
    )

    created = await db.execute(
        select(PartRequest).options(selectinload(PartRequest.images)).where(PartRequest.id == request.id)
    )
    item = created.scalar_one()
    return _request_to_out(item)


@router.get("/{id}", response_model=PartRequestOut)
async def get_request(
    id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> PartRequestOut:
    result = await db.execute(select(PartRequest).options(selectinload(PartRequest.images)).where(PartRequest.id == id))
    item = result.scalar_one_or_none()
    if not item or item.is_deleted:
        raise HTTPException(status_code=404, detail="Заявка не найдена")

    if user.role == UserRole.buyer and item.buyer_id != user.id:
        raise HTTPException(status_code=403, detail="Недостаточно прав")

    count_result = await db.execute(select(func.count(RequestResponse.id)).where(RequestResponse.request_id == item.id))
    return _request_to_out(item, int(count_result.scalar_one() or 0))


@router.patch("/{id}/close", response_model=MessageResponse)
async def close_request(
    id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_role(UserRole.buyer)),
) -> MessageResponse:
    result = await db.execute(select(PartRequest).where(PartRequest.id == id, PartRequest.buyer_id == user.id))
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Заявка не найдена")

    item.status = RequestStatus.closed
    await db.commit()

    await _broadcast_to_sellers(
        db,
        {
            "event_type": "request_closed",
            "data": {
                "request_id": item.id,
            },
        },
    )

    return MessageResponse(message="Заявка закрыта")


@router.post("/{id}/responses", response_model=RequestResponseOut)
async def create_response(
    id: int,
    price: float = Form(...),
    comment: str = Form(...),
    files: list[UploadFile] = File(default=[]),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_role(UserRole.seller)),
) -> RequestResponseOut:
    payload = ResponseCreatePayload(price=price, comment=comment)

    shop_result = await db.execute(select(Shop).where(Shop.user_id == user.id))
    shop = shop_result.scalar_one_or_none()
    if not shop:
        raise HTTPException(status_code=400, detail="Профиль продавца не найден")
    if not shop.is_verified:
        raise HTTPException(status_code=403, detail="Продавец не верифицирован")

    request_result = await db.execute(select(PartRequest).where(PartRequest.id == id, PartRequest.is_deleted.is_(False)))
    request = request_result.scalar_one_or_none()
    if not request:
        raise HTTPException(status_code=404, detail="Заявка не найдена")

    if request.status != RequestStatus.active or request.expires_at <= datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Заявка уже закрыта или истекла")

    existing_result = await db.execute(
        select(RequestResponse).where(RequestResponse.request_id == request.id, RequestResponse.shop_id == shop.id)
    )
    if existing_result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Вы уже отправили отклик на эту заявку")

    response = RequestResponse(request_id=request.id, shop_id=shop.id, price=payload.price, comment=payload.comment)
    db.add(response)
    await db.flush()

    if files:
        try:
            urls = await upload_images(files, prefix=f"responses/{response.id}")
        except StorageError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

        for url in urls:
            db.add(ResponseImage(response_id=response.id, url=url))

    await create_notification(
        db,
        request.buyer_id,
        f"На вашу заявку \"{request.title}\" пришел новый отклик",
        event_type="new_response",
        data={
            "request_id": request.id,
            "response_id": response.id,
        },
    )
    await db.commit()

    saved = await db.execute(
        select(RequestResponse).options(selectinload(RequestResponse.images)).where(RequestResponse.id == response.id)
    )
    row = saved.scalar_one()

    return RequestResponseOut(
        id=row.id,
        request_id=row.request_id,
        shop_id=row.shop_id,
        shop_name=shop.name,
        shop_city=shop.city,
        shop_rating=float(shop.rating_avg or 0),
        whatsapp_phone=user.whatsapp_phone,
        price=float(row.price),
        comment=row.comment,
        is_selected=row.is_selected,
        created_at=row.created_at,
        images=[ResponseImageOut.model_validate(image) for image in row.images],
    )


@router.get("/{id}/responses", response_model=list[RequestResponseOut])
async def list_responses(
    id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[RequestResponseOut]:
    request_result = await db.execute(select(PartRequest).where(PartRequest.id == id, PartRequest.is_deleted.is_(False)))
    request = request_result.scalar_one_or_none()
    if not request:
        raise HTTPException(status_code=404, detail="Заявка не найдена")

    query = (
        select(RequestResponse)
        .options(
            selectinload(RequestResponse.images),
            selectinload(RequestResponse.shop).selectinload(Shop.user),
        )
        .where(RequestResponse.request_id == request.id)
    )

    if user.role == UserRole.buyer:
        if request.buyer_id != user.id:
            raise HTTPException(status_code=403, detail="Недостаточно прав")
    elif user.role == UserRole.seller:
        shop_result = await db.execute(select(Shop).where(Shop.user_id == user.id))
        shop = shop_result.scalar_one_or_none()
        if not shop:
            raise HTTPException(status_code=400, detail="Профиль продавца не найден")
        query = query.where(RequestResponse.shop_id == shop.id)

    result = await db.execute(query.order_by(RequestResponse.created_at.desc()))
    rows = result.scalars().all()

    return [
        RequestResponseOut(
            id=row.id,
            request_id=row.request_id,
            shop_id=row.shop_id,
            shop_name=row.shop.name,
            shop_city=row.shop.city,
            shop_rating=float(row.shop.rating_avg or 0),
            whatsapp_phone=row.shop.user.whatsapp_phone,
            price=float(row.price),
            comment=row.comment,
            is_selected=row.is_selected,
            created_at=row.created_at,
            images=[ResponseImageOut.model_validate(image) for image in row.images],
        )
        for row in rows
    ]


@router.patch("/{id}/responses/{resp_id}/select", response_model=MessageResponse)
async def select_response(
    id: int,
    resp_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_role(UserRole.buyer)),
) -> MessageResponse:
    request_result = await db.execute(select(PartRequest).where(PartRequest.id == id, PartRequest.buyer_id == user.id))
    request = request_result.scalar_one_or_none()
    if not request:
        raise HTTPException(status_code=404, detail="Заявка не найдена")

    if request.status != RequestStatus.active:
        raise HTTPException(status_code=400, detail="Заявка уже закрыта")

    response_result = await db.execute(
        select(RequestResponse)
        .options(selectinload(RequestResponse.shop).selectinload(Shop.user))
        .where(RequestResponse.id == resp_id, RequestResponse.request_id == request.id)
    )
    chosen = response_result.scalar_one_or_none()
    if not chosen:
        raise HTTPException(status_code=404, detail="Отклик не найден")

    await db.execute(
        update(RequestResponse)
        .where(RequestResponse.request_id == request.id)
        .values(is_selected=False)
    )
    chosen.is_selected = True

    request.status = RequestStatus.closed
    request.selected_response_id = chosen.id

    await create_notification(
        db,
        chosen.shop.user_id,
        f"Покупатель выбрал ваше предложение по заявке \"{request.title}\"",
        event_type="response_selected",
        data={
            "request_id": request.id,
            "response_id": chosen.id,
        },
    )

    await db.commit()

    await _broadcast_to_sellers(
        db,
        {
            "event_type": "request_closed",
            "data": {
                "request_id": request.id,
            },
        },
    )

    return MessageResponse(message="Продавец выбран, заявка закрыта")
