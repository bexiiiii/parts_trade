from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import and_, case, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_role
from app.core.security import TokenType, create_token, verify_password
from app.db.session import get_db
from app.models.entities import Notification, PartRequest, RequestResponse, RequestStatus, Review, Shop, User, UserRole
from app.schemas.admin import AdminBroadcastPayload, AdminStatsOut
from app.schemas.auth import LoginRequest, TokenPair
from app.schemas.common import MessageResponse
from app.services.notifications import create_notification

router = APIRouter(prefix="/admin", tags=["admin"])


@router.post("/login", response_model=TokenPair)
async def admin_login(payload: LoginRequest, db: AsyncSession = Depends(get_db)) -> TokenPair:
    result = await db.execute(select(User).where(User.phone == payload.phone, User.role == UserRole.admin))
    admin = result.scalar_one_or_none()
    if not admin or not verify_password(payload.password, admin.password_hash):
        raise HTTPException(status_code=401, detail="Неверные учетные данные")
    if admin.is_blocked:
        raise HTTPException(status_code=403, detail="Администратор заблокирован")

    return TokenPair(
        access_token=create_token(str(admin.id), TokenType.ACCESS),
        refresh_token=create_token(str(admin.id), TokenType.REFRESH),
    )


@router.get("/stats", response_model=AdminStatsOut)
async def stats(
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_role(UserRole.admin)),
) -> AdminStatsOut:
    del admin
    now = datetime.now(timezone.utc)
    today = now.date()

    total_users = (await db.execute(select(func.count(User.id)))).scalar_one()
    buyers_count = (await db.execute(select(func.count(User.id)).where(User.role == UserRole.buyer))).scalar_one()
    sellers_count = (await db.execute(select(func.count(User.id)).where(User.role == UserRole.seller))).scalar_one()

    active_requests_count = (
        await db.execute(
            select(func.count(PartRequest.id)).where(
                PartRequest.status == RequestStatus.active,
                PartRequest.expires_at > now,
                PartRequest.is_deleted.is_(False),
            )
        )
    ).scalar_one()

    requests_today_count = (
        await db.execute(select(func.count(PartRequest.id)).where(func.date(PartRequest.created_at) == today))
    ).scalar_one()

    responses_today_count = (
        await db.execute(select(func.count(RequestResponse.id)).where(func.date(RequestResponse.created_at) == today))
    ).scalar_one()

    closed_requests_count = (
        await db.execute(select(func.count(PartRequest.id)).where(PartRequest.status == RequestStatus.closed))
    ).scalar_one()

    return AdminStatsOut(
        total_users=int(total_users),
        buyers_count=int(buyers_count),
        sellers_count=int(sellers_count),
        active_requests_count=int(active_requests_count),
        requests_today_count=int(requests_today_count),
        responses_today_count=int(responses_today_count),
        closed_requests_count=int(closed_requests_count),
    )


@router.get("/users")
async def list_users(
    role: UserRole | None = None,
    search: str | None = None,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_role(UserRole.admin)),
) -> list[dict]:
    del admin
    query = select(User).where(User.role != UserRole.admin)
    if role:
        query = query.where(User.role == role)
    if search:
        pattern = f"%{search.strip()}%"
        query = query.where(or_(User.name.ilike(pattern), User.phone.ilike(pattern)))

    result = await db.execute(query.order_by(User.created_at.desc()))
    users = result.scalars().all()
    return [
        {
            "id": item.id,
            "name": item.name,
            "phone": item.phone,
            "role": item.role,
            "is_blocked": item.is_blocked,
            "created_at": item.created_at,
        }
        for item in users
    ]


@router.patch("/users/{id}/block", response_model=MessageResponse)
async def block_user(
    id: int,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_role(UserRole.admin)),
) -> MessageResponse:
    del admin
    result = await db.execute(select(User).where(User.id == id, User.role != UserRole.admin))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="Пользователь не найден")

    user.is_blocked = True
    await db.commit()
    return MessageResponse(message="Пользователь заблокирован")


@router.patch("/users/{id}/unblock", response_model=MessageResponse)
async def unblock_user(
    id: int,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_role(UserRole.admin)),
) -> MessageResponse:
    del admin
    result = await db.execute(select(User).where(User.id == id, User.role != UserRole.admin))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="Пользователь не найден")

    user.is_blocked = False
    await db.commit()
    return MessageResponse(message="Пользователь разблокирован")


@router.get("/sellers")
async def list_sellers(
    verified: bool | None = None,
    city: str | None = None,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_role(UserRole.admin)),
) -> list[dict]:
    del admin
    query = select(Shop, User).join(User, User.id == Shop.user_id)
    if verified is not None:
        query = query.where(Shop.is_verified.is_(verified))
    if city:
        query = query.where(Shop.city == city)

    result = await db.execute(query.order_by(Shop.created_at.desc()))
    rows = result.all()

    return [
        {
            "id": shop.id,
            "shop_name": shop.name,
            "city": shop.city,
            "category": shop.category,
            "phone": user.phone,
            "rating": float(shop.rating_avg or 0),
            "is_verified": shop.is_verified,
            "is_blocked": user.is_blocked,
            "verification_status": (
                "Заблокирован" if user.is_blocked else ("Верифицирован" if shop.is_verified else "Ожидает верификации")
            ),
        }
        for shop, user in rows
    ]


@router.patch("/sellers/{id}/verify", response_model=MessageResponse)
async def verify_seller(
    id: int,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_role(UserRole.admin)),
) -> MessageResponse:
    del admin
    result = await db.execute(select(Shop).where(Shop.id == id))
    shop = result.scalar_one_or_none()
    if not shop:
        raise HTTPException(status_code=404, detail="Продавец не найден")

    shop.is_verified = True
    await create_notification(db, shop.user_id, "Ваш магазин верифицирован администратором")
    await db.commit()
    return MessageResponse(message="Продавец верифицирован")


@router.patch("/sellers/{id}/block", response_model=MessageResponse)
async def block_seller(
    id: int,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_role(UserRole.admin)),
) -> MessageResponse:
    del admin
    result = await db.execute(select(Shop, User).join(User, User.id == Shop.user_id).where(Shop.id == id))
    row = result.first()
    if not row:
        raise HTTPException(status_code=404, detail="Продавец не найден")

    _, user = row
    user.is_blocked = True
    await db.commit()
    return MessageResponse(message="Продавец заблокирован")


@router.get("/requests")
async def admin_requests(
    status: str | None = None,
    category: str | None = None,
    city: str | None = None,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_role(UserRole.admin)),
) -> list[dict]:
    del admin
    now = datetime.now(timezone.utc)

    responses_count_subquery = (
        select(RequestResponse.request_id, func.count(RequestResponse.id).label("responses_count"))
        .group_by(RequestResponse.request_id)
        .subquery()
    )

    query = (
        select(PartRequest, User, responses_count_subquery.c.responses_count)
        .join(User, User.id == PartRequest.buyer_id)
        .outerjoin(responses_count_subquery, responses_count_subquery.c.request_id == PartRequest.id)
        .where(PartRequest.is_deleted.is_(False))
    )

    if category:
        query = query.where(PartRequest.category == category)
    if city:
        query = query.where(PartRequest.city == city)

    if status == "active":
        query = query.where(PartRequest.status == RequestStatus.active, PartRequest.expires_at > now)
    elif status == "closed":
        query = query.where(PartRequest.status == RequestStatus.closed)
    elif status == "expired":
        query = query.where(PartRequest.status == RequestStatus.active, PartRequest.expires_at <= now)

    query = query.order_by(PartRequest.created_at.desc())

    result = await db.execute(query)
    rows = result.all()

    out: list[dict] = []
    for req, buyer, responses_count in rows:
        display_status = req.status.value
        if req.status == RequestStatus.active and req.expires_at <= now:
            display_status = "expired"
        out.append(
            {
                "id": req.id,
                "title": req.title,
                "buyer": {"name": buyer.name, "phone": buyer.phone},
                "category": req.category,
                "city": req.city,
                "status": display_status,
                "responses_count": int(responses_count or 0),
                "created_at": req.created_at,
            }
        )
    return out


@router.delete("/requests/{id}", response_model=MessageResponse)
async def delete_request(
    id: int,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_role(UserRole.admin)),
) -> MessageResponse:
    del admin
    result = await db.execute(select(PartRequest).where(PartRequest.id == id))
    request = result.scalar_one_or_none()
    if not request:
        raise HTTPException(status_code=404, detail="Заявка не найдена")

    request.is_deleted = True
    await db.commit()
    return MessageResponse(message="Заявка удалена")


@router.get("/responses")
async def admin_responses(
    status: str | None = None,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_role(UserRole.admin)),
) -> list[dict]:
    del admin
    query = (
        select(RequestResponse, PartRequest, Shop)
        .join(PartRequest, PartRequest.id == RequestResponse.request_id)
        .join(Shop, Shop.id == RequestResponse.shop_id)
    )

    if status == "selected":
        query = query.where(RequestResponse.is_selected.is_(True))
    elif status == "pending":
        query = query.where(RequestResponse.is_selected.is_(False))

    result = await db.execute(query.order_by(RequestResponse.created_at.desc()))
    rows = result.all()

    return [
        {
            "id": response.id,
            "request": {"id": request.id, "title": request.title},
            "seller": {"id": shop.id, "name": shop.name},
            "price": float(response.price),
            "status": "selected" if response.is_selected else "pending",
            "created_at": response.created_at,
        }
        for response, request, shop in rows
    ]


@router.delete("/responses/{id}", response_model=MessageResponse)
async def delete_response(
    id: int,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_role(UserRole.admin)),
) -> MessageResponse:
    del admin
    result = await db.execute(select(RequestResponse).where(RequestResponse.id == id))
    response = result.scalar_one_or_none()
    if not response:
        raise HTTPException(status_code=404, detail="Отклик не найден")

    await db.delete(response)
    await db.commit()
    return MessageResponse(message="Отклик удален")


@router.get("/reviews")
async def admin_reviews(
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_role(UserRole.admin)),
) -> list[dict]:
    del admin
    query = (
        select(Review, User, Shop)
        .join(User, User.id == Review.buyer_id)
        .join(Shop, Shop.id == Review.shop_id)
        .order_by(Review.created_at.desc())
    )
    result = await db.execute(query)

    return [
        {
            "id": review.id,
            "buyer": {"id": user.id, "name": user.name},
            "seller": {"id": shop.id, "name": shop.name},
            "rating": review.rating,
            "comment": review.comment,
            "created_at": review.created_at,
        }
        for review, user, shop in result.all()
    ]


@router.delete("/reviews/{id}", response_model=MessageResponse)
async def delete_review(
    id: int,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_role(UserRole.admin)),
) -> MessageResponse:
    del admin
    result = await db.execute(select(Review).where(Review.id == id))
    review = result.scalar_one_or_none()
    if not review:
        raise HTTPException(status_code=404, detail="Отзыв не найден")

    await db.delete(review)
    await db.commit()
    return MessageResponse(message="Отзыв удален")


@router.post("/notifications/broadcast", response_model=MessageResponse)
async def broadcast_notification(
    payload: AdminBroadcastPayload,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_role(UserRole.admin)),
) -> MessageResponse:
    del admin

    if payload.target == "user" and not payload.user_id:
        raise HTTPException(status_code=400, detail="user_id обязателен для target=user")

    query = select(User.id)
    if payload.target == "buyers":
        query = query.where(User.role == UserRole.buyer)
    elif payload.target == "sellers":
        query = query.where(User.role == UserRole.seller)
    elif payload.target == "user":
        query = query.where(User.id == payload.user_id)

    result = await db.execute(query)
    ids = [item[0] for item in result.all()]

    for user_id in ids:
        await create_notification(db, user_id=user_id, text=payload.text)

    await db.commit()
    return MessageResponse(message=f"Отправлено уведомлений: {len(ids)}")
