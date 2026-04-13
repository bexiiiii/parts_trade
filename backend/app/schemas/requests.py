from datetime import datetime

from pydantic import BaseModel, Field, field_validator

from app.models.entities import RequestStatus
from app.utils.constants import ALL_CITIES_WITH_COUNTRY, PLATFORM_CATEGORIES


class RequestImageOut(BaseModel):
    id: int
    url: str

    model_config = {"from_attributes": True}


class ResponseImageOut(BaseModel):
    id: int
    url: str

    model_config = {"from_attributes": True}


class RequestResponseOut(BaseModel):
    id: int
    request_id: int
    shop_id: int
    shop_name: str
    shop_city: str
    shop_rating: float | None
    whatsapp_phone: str | None
    price: float
    comment: str
    is_selected: bool
    created_at: datetime
    images: list[ResponseImageOut] = Field(default_factory=list)


class PartRequestOut(BaseModel):
    id: int
    buyer_id: int
    title: str
    category: str
    city: str
    description: str
    status: RequestStatus
    selected_response_id: int | None
    expires_at: datetime
    is_deleted: bool
    created_at: datetime
    images: list[RequestImageOut] = Field(default_factory=list)
    responses_count: int = 0


class RequestCreatePayload(BaseModel):
    title: str = Field(min_length=3, max_length=255)
    category: str
    city: str
    description: str = Field(min_length=5, max_length=5000)

    @field_validator("category")
    @classmethod
    def validate_category(cls, value: str) -> str:
        if value not in PLATFORM_CATEGORIES:
            raise ValueError("Категория не поддерживается")
        return value

    @field_validator("city")
    @classmethod
    def validate_city(cls, value: str) -> str:
        if value not in ALL_CITIES_WITH_COUNTRY:
            raise ValueError("Город не поддерживается")
        return value


class ResponseCreatePayload(BaseModel):
    price: float = Field(gt=0)
    comment: str = Field(min_length=2, max_length=3000)
