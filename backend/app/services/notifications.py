from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.entities import Notification
from app.services.ws_hub import hub


async def create_notification(
    session: AsyncSession,
    user_id: int,
    text: str,
    event_type: str = "notification",
    data: dict | None = None,
) -> Notification:
    notification = Notification(user_id=user_id, text=text)
    session.add(notification)
    await session.flush()
    await hub.push(
        user_id,
        {
            "id": notification.id,
            "text": text,
            "is_read": False,
            "created_at": notification.created_at.isoformat() if notification.created_at else None,
            "event_type": event_type,
            "data": data or {},
        },
    )
    return notification


async def get_user_notifications(session: AsyncSession, user_id: int) -> list[Notification]:
    query = select(Notification).where(Notification.user_id == user_id).order_by(Notification.created_at.desc())
    result = await session.execute(query)
    return list(result.scalars().all())


async def mark_notifications_read(session: AsyncSession, user_id: int) -> None:
    await session.execute(update(Notification).where(Notification.user_id == user_id).values(is_read=True))
