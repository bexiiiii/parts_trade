from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import (
    TokenType,
    create_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.db.session import get_db
from app.models.entities import Shop, User, UserRole
from app.schemas.auth import AuthResponse, LoginRequest, RefreshRequest, RegisterRequest, TokenPair, UserOut

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=AuthResponse)
async def register(payload: RegisterRequest, db: AsyncSession = Depends(get_db)) -> AuthResponse:
    existing = await db.execute(select(User).where(User.phone == payload.phone))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Пользователь с таким номером уже существует")

    user = User(
        name=payload.name,
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        role=payload.role,
        whatsapp_phone=payload.whatsapp_phone,
    )
    db.add(user)
    await db.flush()

    if payload.role == UserRole.seller:
        shop = Shop(
            user_id=user.id,
            name=payload.name,
            city=payload.city or "",
            category=", ".join(payload.categories),
            is_verified=False,
        )
        db.add(shop)

    await db.commit()
    await db.refresh(user)

    access = create_token(str(user.id), TokenType.ACCESS)
    refresh = create_token(str(user.id), TokenType.REFRESH)
    return AuthResponse(tokens=TokenPair(access_token=access, refresh_token=refresh), user=UserOut.model_validate(user))


@router.post("/login", response_model=AuthResponse)
async def login(payload: LoginRequest, db: AsyncSession = Depends(get_db)) -> AuthResponse:
    result = await db.execute(select(User).where(User.phone == payload.phone))
    user = result.scalar_one_or_none()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Неверный номер или пароль")
    if user.is_blocked:
        raise HTTPException(status_code=403, detail="Пользователь заблокирован")

    access = create_token(str(user.id), TokenType.ACCESS)
    refresh = create_token(str(user.id), TokenType.REFRESH)
    return AuthResponse(tokens=TokenPair(access_token=access, refresh_token=refresh), user=UserOut.model_validate(user))


@router.post("/refresh", response_model=TokenPair)
async def refresh(payload: RefreshRequest, db: AsyncSession = Depends(get_db)) -> TokenPair:
    decoded = decode_token(payload.refresh_token, TokenType.REFRESH)
    user_id = int(decoded["sub"])

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=401, detail="Пользователь не найден")

    return TokenPair(
        access_token=create_token(str(user.id), TokenType.ACCESS),
        refresh_token=create_token(str(user.id), TokenType.REFRESH),
    )
