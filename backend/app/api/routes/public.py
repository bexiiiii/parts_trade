from fastapi import APIRouter

from app.schemas.public import PlatformMetaOut, get_platform_meta

router = APIRouter(tags=["public"])


@router.get("/meta", response_model=PlatformMetaOut)
async def platform_meta() -> PlatformMetaOut:
    return get_platform_meta()
