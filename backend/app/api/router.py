from fastapi import APIRouter

from app.api.routes import admin, auth, notifications, public, requests, sellers, ws

api_router = APIRouter()
api_router.include_router(public.router)
api_router.include_router(auth.router)
api_router.include_router(requests.router)
api_router.include_router(sellers.router)
api_router.include_router(notifications.router)
api_router.include_router(admin.router)
api_router.include_router(ws.router)
