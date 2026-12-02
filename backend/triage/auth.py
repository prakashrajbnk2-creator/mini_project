import base64
import hashlib
import hmac
import secrets
import time
from dataclasses import dataclass

from fastapi import HTTPException, Request, Response
from sqlalchemy.orm import Session

from .config import Settings
from .models import SessionRecord
from .schemas import KnowledgeBaseStatus, SessionResponse

SESSION_COOKIE = "triage_session"
CSRF_COOKIE = "triage_csrf"


@dataclass(frozen=True)
class Principal:
    session_id: str
    user: str
    role: str
    deployment_mode: str


def _sign(value: str, secret: str) -> str:
    digest = hmac.new(secret.encode(), value.encode(), hashlib.sha256).digest()
    return base64.urlsafe_b64encode(digest).decode().rstrip("=")


def issue_session_cookie(session_id: str, settings: Settings) -> str:
    return f"{session_id}.{_sign(session_id, settings.secret_key.get_secret_value())}"


def read_session_cookie(value: str | None, settings: Settings) -> str | None:
    if not value or "." not in value:
        return None
    session_id, signature = value.rsplit(".", 1)
    expected = _sign(session_id, settings.secret_key.get_secret_value())
    return session_id if hmac.compare_digest(signature, expected) else None


def current_principal(request: Request, db: Session, settings: Settings) -> Principal | None:
    session_id = read_session_cookie(request.cookies.get(SESSION_COOKIE), settings)
    if session_id is None:
        return None
    record = db.get(SessionRecord, session_id)
    if record is None:
        return None
    if record.expires_at <= time.time():
        db.delete(record)
        db.commit()
        return None
    return Principal(record.id, record.user, record.role, record.deployment_mode)


def require_principal(request: Request, db: Session, settings: Settings) -> Principal:
    principal = current_principal(request, db, settings)
    if principal is None:
        raise HTTPException(status_code=401, detail="Sign in required")
    return principal


def require_roles(principal: Principal, *roles: str) -> None:
    if principal.role not in roles:
        raise HTTPException(status_code=403, detail="You do not have access to this resource")


def validate_csrf(request: Request, expected: str | None = None) -> str:
    header = request.headers.get("X-CSRF-Token")
    cookie = request.cookies.get(CSRF_COOKIE)
    if not header or not cookie or not hmac.compare_digest(header, cookie):
        raise HTTPException(status_code=403, detail="Invalid CSRF token")
    if expected is not None and not hmac.compare_digest(header, expected):
        raise HTTPException(status_code=403, detail="CSRF token expired; reload the session")
    return header


def set_csrf_cookie(response: Response, token: str, settings: Settings) -> None:
    response.headers["X-CSRF-Token"] = token
    response.set_cookie(
        CSRF_COOKIE,
        token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        path="/",
        max_age=settings.session_ttl_minutes * 60,
    )


def set_session_cookie(response: Response, session_id: str, settings: Settings) -> None:
    response.set_cookie(
        SESSION_COOKIE,
        issue_session_cookie(session_id, settings),
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        path="/",
        max_age=settings.session_ttl_minutes * 60,
    )


def session_payload(principal: Principal, settings: Settings) -> SessionResponse:
    return SessionResponse(
        user=principal.user,
        role=principal.role,  # type: ignore[arg-type]
        deployment_mode=principal.deployment_mode,  # type: ignore[arg-type]
        region=settings.region,
        languages=settings.languages,
        kb=KnowledgeBaseStatus(version="none", rules_total=0, rules_reviewed=0),
        cad_enabled=False,
        can_answer=False,
        adapter_kind=None,
        asr_confidence_threshold=None,
    )


def new_csrf_token() -> str:
    return secrets.token_urlsafe(32)
