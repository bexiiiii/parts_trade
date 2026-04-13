from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.entities import User
from app.schemas.common import MessageResponse
from app.schemas.notifications import NotificationOut
from app.services.notifications import get_user_notifications, mark_notifications_read

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=list[NotificationOut])
async def list_notifications(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[NotificationOut]:
    items = await get_user_notifications(db, user.id)
    return [NotificationOut.model_validate(item) for item in items]


@router.patch("/read-all", response_model=MessageResponse)
async def read_all_notifications(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> MessageResponse:
    await mark_notifications_read(db, user.id)
    await db.commit()
    return MessageResponse(message="Все уведомления отмечены как прочитанные")
