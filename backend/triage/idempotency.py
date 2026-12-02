import hashlib
import json
import time
import uuid
from dataclasses import dataclass

from fastapi import HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import IdempotencyRecord


@dataclass(frozen=True)
class WriteIdentity:
    scope: str
    key: str
    request_hash: str
    csrf_token: str


def write_identity(request: Request, body: bytes, scope: str, csrf_token: str) -> WriteIdentity:
    raw_key = request.headers.get("Idempotency-Key", "")
    try:
        key = str(uuid.UUID(raw_key))
    except (ValueError, AttributeError):
        raise HTTPException(
            status_code=400, detail="A valid Idempotency-Key is required"
        ) from None

    raw_ts = request.headers.get("X-Client-Timestamp", "")
    try:
        timestamp = raw_ts.replace("Z", "+00:00")
        from datetime import datetime

        parsed = datetime.fromisoformat(timestamp)
        if parsed.tzinfo is None:
            raise ValueError
        if abs(time.time() - parsed.timestamp()) > 24 * 60 * 60:
            raise ValueError
    except ValueError:
        raise HTTPException(
            status_code=400,
            detail="A recent ISO-8601 X-Client-Timestamp is required",
        ) from None

    if body and request.headers.get("content-type", "").startswith("application/json"):
        try:
            payload = json.loads(body)
        except json.JSONDecodeError:
            raise HTTPException(status_code=400, detail="Malformed JSON request body") from None
        if not isinstance(payload, dict):
            raise HTTPException(status_code=400, detail="JSON write body must be an object")
        if payload.get("idempotency_key") != key or payload.get("client_ts") != raw_ts:
            raise HTTPException(
                status_code=400,
                detail="Write metadata must match the request headers",
            )

    request_hash = hashlib.sha256(
        b"\0".join((request.method.encode(), request.url.path.encode(), body))
    ).hexdigest()
    return WriteIdentity(scope, key, request_hash, csrf_token)


def find_idempotency(db: Session, identity: WriteIdentity) -> IdempotencyRecord | None:
    return db.scalar(
        select(IdempotencyRecord).where(
            IdempotencyRecord.scope == identity.scope,
            IdempotencyRecord.key == identity.key,
        )
    )


def check_replay(
    record: IdempotencyRecord,
    identity: WriteIdentity,
    method: str,
    path: str,
    *,
    allow_csrf_rotation: bool = False,
) -> None:
    if (
        record.request_hash != identity.request_hash
        or record.method != method
        or record.path != path
        or (not allow_csrf_rotation and record.csrf_token != identity.csrf_token)
    ):
        raise HTTPException(
            status_code=409,
            detail="Idempotency key was already used for another request",
        )


def save_idempotency(
    db: Session,
    identity: WriteIdentity,
    method: str,
    path: str,
    status: int,
    body: dict[str, object] | None,
    session_id: str | None = None,
) -> IdempotencyRecord:
    record = IdempotencyRecord(
        scope=identity.scope,
        key=identity.key,
        method=method,
        path=path,
        request_hash=identity.request_hash,
        csrf_token=identity.csrf_token,
        response_status=status,
        response_body=json.dumps(body, separators=(",", ":")) if body is not None else None,
        result_session_id=session_id,
        created_at=time.time(),
    )
    db.add(record)
    db.flush()
    return record
