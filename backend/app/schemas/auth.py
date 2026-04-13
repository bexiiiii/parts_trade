from datetime import datetime

from pydantic import BaseModel, Field, field_validator, model_validator

from app.models.entities import UserRole
from app.utils.constants import KZ_CITIES, PLATFORM_CATEGORIES


class RegisterRequest(BaseModel):
    role: UserRole
    name: str = Field(min_length=2, max_length=255)
    phone: str = Field(min_length=8, max_length=32)
    whatsapp_phone: str = Field(min_length=8, max_length=32)
    password: str = Field(min_length=6, max_length=128)

    city: str | None = None
    categories: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_role_payload(self) -> "RegisterRequest":
        if self.role == UserRole.seller:
            if not self.city:
                raise ValueError("Для продавца обязателен город")
            if self.city not in KZ_CITIES:
                raise ValueError("Город не поддерживается")
            if not self.categories:
                raise ValueError("Для продавца обязательна категория деятельности")
            invalid = [item for item in self.categories if item not in PLATFORM_CATEGORIES]
            if invalid:
                raise ValueError("Выбрана неподдерживаемая категория деятельности")
        return self


class LoginRequest(BaseModel):
    phone: str
    password: str


class TokenPair(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class RefreshRequest(BaseModel):
    refresh_token: str


class UserOut(BaseModel):
    id: int
    name: str
    phone: str
    whatsapp_phone: str
    role: UserRole
    created_at: datetime

    model_config = {"from_attributes": True}


class AuthResponse(BaseModel):
    tokens: TokenPair
    user: UserOut
