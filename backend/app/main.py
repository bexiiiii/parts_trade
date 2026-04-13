from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import select

from app.api.router import api_router
from app.core.config import get_settings
from app.core.security import hash_password
from app.db.session import AsyncSessionLocal
from app.models.entities import User, UserRole

settings = get_settings()

app = FastAPI(title=settings.app_name)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

uploads_dir = Path("uploads")
uploads_dir.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(uploads_dir)), name="uploads")

app.include_router(api_router)


@app.get("/")
async def health() -> dict:
    return {"status": "ok", "service": "parttrade-api"}


@app.on_event("startup")
async def ensure_admin() -> None:
    async with AsyncSessionLocal() as session:
        existing = await session.execute(select(User).where(User.role == UserRole.admin))
        if existing.scalar_one_or_none():
            return

        admin = User(
            name=settings.admin_name,
            phone=settings.admin_phone,
            whatsapp_phone=settings.admin_phone,
            password_hash=hash_password(settings.admin_password),
            role=UserRole.admin,
        )
        session.add(admin)
        await session.commit()
