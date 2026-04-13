from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, require_role
from app.db.session import get_db
from app.models.entities import PartRequest, RequestResponse, Review, Shop, User, UserRole
from app.schemas.common import MessageResponse
from app.schemas.sellers import ReviewCreatePayload, ReviewOut, SellerProfileOut

router = APIRouter(prefix="/sellers", tags=["sellers"])


@router.get("/me/responses")
async def my_responses(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_role(UserRole.seller)),
) -> list[dict]:
    shop_result = await db.execute(select(Shop).where(Shop.user_id == user.id))
    shop = shop_result.scalar_one_or_none()
    if not shop:
        raise HTTPException(status_code=404, detail="Профиль продавца не найден")

    query = (
        select(RequestResponse, PartRequest, User)
        .join(PartRequest, PartRequest.id == RequestResponse.request_id)
        .join(User, User.id == PartRequest.buyer_id)
        .where(RequestResponse.shop_id == shop.id)
        .order_by(RequestResponse.created_at.desc())
    )
    result = await db.execute(query)

    return [
        {
            "response_id": response.id,
            "request_id": request.id,
            "request_title": request.title,
            "price": float(response.price),
            "is_selected": response.is_selected,
            "request_status": request.status,
            "buyer_whatsapp": buyer.whatsapp_phone,
            "created_at": response.created_at,
        }
        for response, request, buyer in result.all()
    ]


@router.get("/{id}/profile", response_model=SellerProfileOut)
async def seller_profile(id: int, db: AsyncSession = Depends(get_db)) -> SellerProfileOut:
    result = await db.execute(select(Shop, User).join(User, User.id == Shop.user_id).where(Shop.id == id))
    row = result.first()
    if not row:
        raise HTTPException(status_code=404, detail="Продавец не найден")

    shop, user = row
    reviews_result = await db.execute(select(Review).where(Review.shop_id == shop.id).order_by(Review.created_at.desc()))
    reviews = reviews_result.scalars().all()

    return SellerProfileOut(
        shop_id=shop.id,
        shop_name=shop.name,
        city=shop.city,
        category=shop.category,
        rating_avg=float(shop.rating_avg or 0),
        whatsapp_phone=user.whatsapp_phone,
        reviews=[ReviewOut.model_validate(item) for item in reviews],
    )


@router.post("/{id}/reviews", response_model=MessageResponse)
async def create_review(
    id: int,
    payload: ReviewCreatePayload,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_role(UserRole.buyer)),
) -> MessageResponse:
    shop_result = await db.execute(select(Shop).where(Shop.id == id))
    shop = shop_result.scalar_one_or_none()
    if not shop:
        raise HTTPException(status_code=404, detail="Продавец не найден")

    closed_request_result = await db.execute(
        select(PartRequest, RequestResponse)
        .join(RequestResponse, RequestResponse.id == PartRequest.selected_response_id)
        .where(PartRequest.buyer_id == user.id, RequestResponse.shop_id == shop.id)
    )
    if not closed_request_result.first():
        raise HTTPException(status_code=400, detail="Отзыв можно оставить только после закрытой заявки")

    existing_review = await db.execute(select(Review).where(Review.buyer_id == user.id, Review.shop_id == shop.id))
    if existing_review.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Вы уже оставили отзыв этому продавцу")

    review = Review(buyer_id=user.id, shop_id=shop.id, rating=payload.rating, comment=payload.comment)
    db.add(review)
    await db.flush()

    avg_query = await db.execute(select(func.avg(Review.rating)).where(Review.shop_id == shop.id))
    shop.rating_avg = float(avg_query.scalar_one() or 0)

    await db.commit()
    return MessageResponse(message="Отзыв отправлен")
