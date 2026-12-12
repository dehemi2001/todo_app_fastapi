import asyncio
import logging
import uuid
from pathlib import Path
from typing import Literal

from fastapi import HTTPException, UploadFile, status

from app.config import BASE_DIR

logger = logging.getLogger(__name__)

MEDIA_ROOT = (BASE_DIR / "media").resolve()
MEDIA_URL_PREFIX = "/media/"
MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB
CHUNK_SIZE = 64 * 1024  # 64 KB

ALLOWED_CONTENT_TYPES = {
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
}

MediaSubfolder = Literal["avatars", "todos"]


def ensure_media_dirs() -> None:
    for subfolder in ("avatars", "todos"):
        (MEDIA_ROOT / subfolder).mkdir(parents=True, exist_ok=True)


def _detect_image_extension(data: bytes) -> str | None:
    if data.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return ".webp"
    return None


def _write_bytes_sync(target_path: Path, data: bytes) -> None:
    target_path.parent.mkdir(parents=True, exist_ok=True)
    target_path.write_bytes(data)


def _unlink_if_exists_sync(target_path: Path) -> None:
    if target_path.is_file():
        target_path.unlink()


async def save_image(file: UploadFile, subfolder: MediaSubfolder) -> str:
    try:
        content_type = (file.content_type or "").lower()
        if content_type not in ALLOWED_CONTENT_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid file type. Only JPEG, PNG, and WEBP images are allowed.",
            )

        chunks: list[bytes] = []
        total_size = 0

        while True:
            chunk = await file.read(CHUNK_SIZE)
            if not chunk:
                break
            total_size += len(chunk)
            if total_size > MAX_IMAGE_SIZE_BYTES:
                raise HTTPException(
                    status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                    detail="Image size exceeds the 5 MB limit.",
                )
            chunks.append(chunk)

        if total_size == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded image file is empty.",
            )

        data = b"".join(chunks)
        extension = _detect_image_extension(data)
        if extension is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or corrupted image file. Only genuine JPEG, PNG, and WEBP images are allowed.",
            )

        filename = f"{uuid.uuid4().hex}{extension}"
        target_path = MEDIA_ROOT / subfolder / filename
        await asyncio.to_thread(_write_bytes_sync, target_path, data)

        return f"{MEDIA_URL_PREFIX}{subfolder}/{filename}"
    finally:
        await file.close()


async def delete_media_file(media_url: str | None) -> None:
    if not media_url or not media_url.startswith(MEDIA_URL_PREFIX):
        return

    relative_part = media_url.removeprefix(MEDIA_URL_PREFIX).lstrip("/")
    target_path = (MEDIA_ROOT / relative_part).resolve()

    if not target_path.is_relative_to(MEDIA_ROOT):
        logger.warning("Blocked media deletion outside MEDIA_ROOT: %s", media_url)
        return

    try:
        await asyncio.to_thread(_unlink_if_exists_sync, target_path)
    except OSError:
        logger.exception("Failed to delete media file: %s", target_path)