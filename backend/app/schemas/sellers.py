from datetime import datetime

from pydantic import BaseModel, Field


class ReviewCreatePayload(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: str = Field(min_length=2, max_length=1000)


class ReviewOut(BaseModel):
    id: int
    buyer_id: int
    shop_id: int
    rating: int
    comment: str
    created_at: datetime

    model_config = {"from_attributes": True}


class SellerProfileOut(BaseModel):
    shop_id: int
    shop_name: str
    city: str
    category: str
    rating_avg: float | None
    whatsapp_phone: str
    reviews: list[ReviewOut]
