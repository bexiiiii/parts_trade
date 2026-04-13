from pathlib import Path
from uuid import uuid4

import boto3
from fastapi import UploadFile

from app.core.config import get_settings
from app.utils.constants import MAX_IMAGE_SIZE_BYTES, MAX_IMAGES_COUNT

settings = get_settings()
LOCAL_UPLOAD_ROOT = Path("uploads")


class StorageError(Exception):
    pass


def _s3_client():
    if not settings.s3_endpoint_url or not settings.s3_access_key or not settings.s3_secret_key:
        return None
    return boto3.client(
        "s3",
        endpoint_url=settings.s3_endpoint_url,
        aws_access_key_id=settings.s3_access_key,
        aws_secret_access_key=settings.s3_secret_key,
        region_name=settings.s3_region,
        use_ssl=settings.s3_use_ssl,
    )


async def upload_images(files: list[UploadFile], prefix: str) -> list[str]:
    if len(files) > MAX_IMAGES_COUNT:
        raise StorageError("Можно загрузить не более 6 фото")

    urls: list[str] = []
    s3 = _s3_client()

    for file in files:
        content = await file.read()
        if len(content) > MAX_IMAGE_SIZE_BYTES:
            raise StorageError("Каждое фото должно быть не больше 5 МБ")

        ext = Path(file.filename or "file.jpg").suffix or ".jpg"
        key = f"{prefix}/{uuid4().hex}{ext}"

        if s3:
            s3.put_object(Bucket=settings.s3_bucket, Key=key, Body=content, ContentType=file.content_type)
            endpoint = settings.s3_endpoint_url.rstrip("/")
            urls.append(f"{endpoint}/{settings.s3_bucket}/{key}")
        else:
            path = LOCAL_UPLOAD_ROOT / key
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(content)
            urls.append(f"/uploads/{key}")

    return urls
