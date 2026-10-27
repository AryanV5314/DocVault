"""Encrypted object storage for uploaded documents.

Every original is encrypted with AES-256-GCM in this process before it is sent
anywhere; S3 receives ciphertext only. A per-user data key is derived from the
master key in `DOCUMENT_ENCRYPTION_KEY` and the user's immutable `public_id`, so
objects from different accounts are never encrypted with the same key.

Object layout inside the bucket:

    users/<user public_id>/<document public_id>/original.enc

Both identifiers are generated once and never reused, so an object is never
overwritten. Uploads are capped in size and read once into memory, which keeps
the path to S3 to a single fast PUT.
"""

from __future__ import annotations

import hashlib
import hmac
import os
import secrets
from pathlib import Path

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from shared.config import settings


class StorageUnavailable(RuntimeError):
    """Raised when the configured object store is missing or unreachable."""


class StorageNotConfigured(StorageUnavailable):
    """Raised when credentials/bucket have not been supplied yet."""


def encryption_ready() -> bool:
    return bool(settings.document_encryption_key.strip())


def storage_ready() -> bool:
    if not encryption_ready():
        return False
    if settings.storage_backend == "local":
        return True
    return bool(settings.s3_bucket)


def _user_key(user_public_id: str) -> bytes:
    if not encryption_ready():
        raise StorageNotConfigured("Document encryption is not configured.")
    master = hashlib.sha256(settings.document_encryption_key.encode("utf-8")).digest()
    return hmac.new(master, user_public_id.encode("utf-8"), hashlib.sha256).digest()


def object_key(user_public_id: str, document_public_id: str) -> str:
    return f"users/{user_public_id}/{document_public_id}/original.enc"


def seal(user_public_id: str, document_public_id: str, plaintext: bytes) -> tuple[bytes, bytes]:
    """Return (ciphertext, iv) for one document."""

    iv = secrets.token_bytes(12)
    ciphertext = AESGCM(_user_key(user_public_id)).encrypt(
        iv, plaintext, document_public_id.encode("utf-8")
    )
    return ciphertext, iv


def open_sealed(
    user_public_id: str, document_public_id: str, ciphertext: bytes, iv: bytes
) -> bytes:
    try:
        return AESGCM(_user_key(user_public_id)).decrypt(
            iv, ciphertext, document_public_id.encode("utf-8")
        )
    except Exception as exc:  # InvalidTag or malformed material
        raise StorageUnavailable(
            "This document could not be decrypted. The encryption key may have changed."
        ) from exc


# ---------------------------------------------------------------------------
# S3
# ---------------------------------------------------------------------------


def _s3_client():
    if settings.storage_backend != "s3":
        raise StorageNotConfigured("S3 is not the active storage backend.")
    if not settings.s3_bucket:
        raise StorageNotConfigured(
            "Document storage is not configured yet. Set S3_BUCKET and the AWS credentials."
        )
    try:
        import boto3
    except ImportError as exc:  # pragma: no cover - image installs boto3
        raise StorageNotConfigured("The storage client is not installed.") from exc

    kwargs: dict[str, object] = {
        "service_name": "s3",
        "region_name": settings.s3_region,
    }
    if settings.aws_access_key_id and settings.aws_secret_access_key:
        kwargs["aws_access_key_id"] = settings.aws_access_key_id
        kwargs["aws_secret_access_key"] = settings.aws_secret_access_key
    return boto3.client(**kwargs)


def _local_path(key: str) -> Path:
    base = Path(settings.document_local_dir).resolve()
    target = (base / key).resolve()
    if base not in target.parents:
        raise StorageUnavailable("Invalid storage path.")
    return target


def put_object(key: str, payload: bytes) -> None:
    if settings.storage_backend == "local":
        path = _local_path(key)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(payload)
        return

    client = _s3_client()
    try:
        client.put_object(
            Bucket=settings.s3_bucket,
            Key=key,
            Body=payload,
            ContentType="application/octet-stream",
            ServerSideEncryption="AES256",
        )
    except Exception as exc:  # pragma: no cover - network/credential errors
        raise StorageUnavailable("Could not store the document in S3.") from exc


def get_object(key: str) -> bytes:
    if settings.storage_backend == "local":
        path = _local_path(key)
        if not path.exists():
            raise StorageUnavailable("The stored document is missing.")
        return path.read_bytes()

    client = _s3_client()
    try:
        response = client.get_object(Bucket=settings.s3_bucket, Key=key)
        return response["Body"].read()
    except Exception as exc:  # pragma: no cover - network/credential errors
        raise StorageUnavailable("Could not read the document from S3.") from exc


def delete_object(key: str) -> None:
    """Best-effort removal; a failed delete leaves an orphan, never a broken row."""

    try:
        if settings.storage_backend == "local":
            path = _local_path(key)
            if path.exists():
                path.unlink()
            return
        _s3_client().delete_object(Bucket=settings.s3_bucket, Key=key)
    except Exception:  # pragma: no cover - deletion is best effort
        pass


def current_backend() -> str:
    return settings.storage_backend if storage_ready() else "unconfigured"


def local_dir() -> str:
    return str(Path(settings.document_local_dir).resolve()) if settings.storage_backend == "local" else ""


__all__ = [
    "StorageNotConfigured",
    "StorageUnavailable",
    "current_backend",
    "delete_object",
    "encryption_ready",
    "get_object",
    "local_dir",
    "object_key",
    "open_sealed",
    "put_object",
    "seal",
    "storage_ready",
]
