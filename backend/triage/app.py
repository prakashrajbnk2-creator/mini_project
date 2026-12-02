import asyncio
import json
import time
import uuid
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import (
    Depends,
    FastAPI,
    HTTPException,
    Request,
    Response,
    WebSocket,
    WebSocketDisconnect,
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import delete, text
from sqlalchemy.orm import Session

from .auth import (
    CSRF_COOKIE,
    SESSION_COOKIE,
    Principal,
    current_principal,
    new_csrf_token,
    read_session_cookie,
    require_principal,
    require_roles,
    session_payload,
    set_csrf_cookie,
    set_session_cookie,
    validate_csrf,
)
from .config import Settings, get_settings
from .db import get_db, make_engine, make_session_factory
from .idempotency import check_replay, find_idempotency, save_idempotency, write_identity
from .live import LiveEventHub
from .models import IdempotencyRecord, PresenceSession, SessionRecord, StaffMember
from .presence import PresenceBroker
from .presence_service import get_member, get_roster, member_json, reconcile_member, staff_key
from .protocol_kb import (
    ProtocolKnowledgeBaseError,
    get_india_draft_rule,
    load_india_draft_rules,
)
from .schemas import (
    EvaluationSummary,
    FieldReviewData,
    PresenceHeartbeatRequest,
    PresenceRoster,
    PresenceStatusRequest,
    PresenceWriteResponse,
    SessionResponse,
    SignInRequest,
    SystemMetrics,
)


def create_app(settings: Settings | None = None, *, database_url: str | None = None) -> FastAPI:
    config = settings or get_settings()
    engine = make_engine(database_url or config.database_url)
    session_factory = make_session_factory(engine)
    live_hub = LiveEventHub()
    presence_broker = PresenceBroker(config.redis_url)

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        await presence_broker.start()

        async def reconcile_presence() -> None:
            while True:
                await asyncio.sleep(15)
                db = session_factory()
                try:
                    _, events = get_roster(db)
                    for event in events:
                        await presence_broker.publish(event)
                finally:
                    db.close()

        monitor = asyncio.create_task(reconcile_presence())
        yield
        monitor.cancel()
        await asyncio.gather(monitor, return_exceptions=True)
        await presence_broker.stop()
        engine.dispose()

    app = FastAPI(title="Triage Backend", version="0.1.0", lifespan=lifespan)
    app.state.settings = config
    app.state.live_hub = live_hub
    app.state.presence_broker = presence_broker
    app.state.engine = engine
    app.add_middleware(
        CORSMiddleware,
        allow_origins=config.allowed_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=[
            "Content-Type",
            "X-CSRF-Token",
            "X-Client-Timestamp",
            "Idempotency-Key",
            "X-System",
        ],
        expose_headers=["X-CSRF-Token"],
    )

    def db_dependency():
        yield from get_db(session_factory)

    Db = Annotated[Session, Depends(db_dependency)]

    @app.get("/health")
    def health(db: Db) -> dict[str, str]:
        db.execute(text("SELECT 1"))
        return {"status": "ok", "service": "triage-backend"}

    @app.get(f"{config.api_prefix}/session")
    def get_session(request: Request, response: Response, db: Db):
        principal = current_principal(request, db, config)
        if principal is None:
            token = request.cookies.get(CSRF_COOKIE)
            if not token or len(token) < 32:
                token = new_csrf_token()
            result = JSONResponse(status_code=401, content={"detail": "Sign in required"})
            set_csrf_cookie(result, token, config)
            return result

        record = db.get(SessionRecord, principal.session_id)
        assert record is not None
        # Stable for this session; a backend deployment can rotate it on this endpoint later.
        set_csrf_cookie(response, record.csrf_token, config)
        return session_payload(principal, config)

    @app.post(f"{config.api_prefix}/session", response_model=SessionResponse)
    async def sign_in(request: Request, response: Response, payload: SignInRequest, db: Db):
        body = await request.body()
        csrf = validate_csrf(request)
        identity = write_identity(request, body, "anonymous", csrf)
        prior = find_idempotency(db, identity)
        if prior is not None:
            check_replay(prior, identity, request.method, request.url.path)
            if prior.result_session_id is None:
                raise HTTPException(
                    status_code=409, detail="The original sign-in is still processing"
                )
            record = db.get(SessionRecord, prior.result_session_id)
            if record is None:
                raise HTTPException(status_code=409, detail="The original session has expired")
            principal = Principal(record.id, record.user, record.role, record.deployment_mode)
            set_session_cookie(response, record.id, config)
            set_csrf_cookie(response, record.csrf_token, config)
            return session_payload(principal, config)

        if config.deployment_mode == "live" and not config.allow_live_test_calls:
            raise HTTPException(
                status_code=403,
                detail="Live test calls are disabled by server configuration",
            )
        now = time.time()
        session_id = str(uuid.uuid4())
        record = SessionRecord(
            id=session_id,
            user=payload.user,
            role=payload.role,
            deployment_mode=config.deployment_mode,
            csrf_token=csrf,
            created_at=now,
            expires_at=now + config.session_ttl_minutes * 60,
        )
        db.add(record)
        normalized_id = staff_key(payload.user)
        staff = db.get(StaffMember, normalized_id)
        if staff is None:
            staff = StaffMember(
                id=normalized_id,
                display_name=payload.user,
                role=payload.role,
                status="online",
                presence_revision=1,
            )
            db.add(staff)
        else:
            record.role = staff.role
            staff.status = "away" if staff.manual_away else "online"
            staff.presence_revision += 1
        db.flush()
        db.add(
            PresenceSession(
                session_id=session_id,
                staff_id=normalized_id,
                heartbeat_at=now,
                activity_at=now,
                active=True,
            )
        )
        save_idempotency(db, identity, request.method, request.url.path, 200, None, session_id)
        db.commit()
        await presence_broker.publish({"type": "presence_update", "member": member_json(staff)})
        principal = Principal(record.id, record.user, record.role, record.deployment_mode)
        set_session_cookie(response, record.id, config)
        set_csrf_cookie(response, record.csrf_token, config)
        return session_payload(principal, config)

    @app.delete(f"{config.api_prefix}/session", status_code=204)
    async def sign_out(request: Request, response: Response, db: Db):
        body = await request.body()
        csrf = validate_csrf(request)
        session_id = read_session_cookie(request.cookies.get(SESSION_COOKIE), config)
        # The random UUID idempotency key is globally unique; a stable scope lets a
        # transport retry replay the deletion even if the first response cleared cookies.
        scope = "session-sign-out"
        identity = write_identity(request, body, scope, csrf)
        prior = find_idempotency(db, identity)
        if prior is not None:
            check_replay(
                prior,
                identity,
                request.method,
                request.url.path,
                allow_csrf_rotation=True,
            )
            response.delete_cookie(
                SESSION_COOKIE,
                path="/",
                secure=config.cookie_secure,
                httponly=True,
                samesite=config.cookie_samesite,
            )
            return Response(status_code=204, headers=response.headers)

        if session_id is None:
            raise HTTPException(status_code=401, detail="Sign in required")
        record = db.get(SessionRecord, session_id)
        if record is None:
            raise HTTPException(status_code=401, detail="Sign in required")
        if csrf != record.csrf_token:
            raise HTTPException(status_code=403, detail="CSRF token expired; reload the session")
        staff = db.get(StaffMember, staff_key(record.user))
        presence_record = db.get(PresenceSession, session_id)
        if presence_record is not None:
            db.delete(presence_record)
        save_idempotency(db, identity, request.method, request.url.path, 204, {})
        db.delete(record)
        db.commit()
        if staff is not None:
            event = reconcile_member(db, staff)
            if event is not None:
                await presence_broker.publish(event)
        await live_hub.clear(f"{session_id}:main")
        response.delete_cookie(
            SESSION_COOKIE,
            path="/",
            secure=config.cookie_secure,
            httponly=True,
            samesite=config.cookie_samesite,
        )
        set_csrf_cookie(response, new_csrf_token(), config)
        return Response(status_code=204, headers=response.headers)

    def presence_write_identity(request: Request, db: Session, body: bytes, principal: Principal):
        record = db.get(SessionRecord, principal.session_id)
        if record is None:
            raise HTTPException(status_code=401, detail="Sign in required")
        csrf = validate_csrf(request, record.csrf_token)
        identity = write_identity(request, body, f"presence:{principal.session_id}", csrf)
        prior = find_idempotency(db, identity)
        if prior is not None:
            check_replay(prior, identity, request.method, request.url.path)
            return identity, prior
        return identity, None

    @app.get(f"{config.api_prefix}/team/presence", response_model=PresenceRoster)
    async def team_presence(request: Request, db: Db):
        principal = require_principal(request, db, config)
        members, events = get_roster(db)
        for event in events:
            await presence_broker.publish(event)
        own = next(
            (
                member["status"]
                for member in members
                if member["staff_id"] == staff_key(principal.user)
            ),
            "offline",
        )
        return {"members": members, "current_status": own}

    @app.post(f"{config.api_prefix}/presence/heartbeat", response_model=PresenceWriteResponse)
    async def presence_heartbeat(request: Request, payload: PresenceHeartbeatRequest, db: Db):
        body = await request.body()
        principal = require_principal(request, db, config)
        identity, prior = presence_write_identity(request, db, body, principal)
        if prior is not None:
            return json.loads(prior.response_body or "{}")
        now = time.time()
        staff = get_member(db, staff_key(principal.user))
        presence = db.get(PresenceSession, principal.session_id)
        if staff is None or presence is None:
            raise HTTPException(status_code=401, detail="Presence session expired")
        presence.heartbeat_at = now
        presence.active = payload.active
        if payload.active:
            presence.activity_at = now
        db.execute(
            delete(IdempotencyRecord).where(
                IdempotencyRecord.scope == identity.scope,
                IdempotencyRecord.created_at < now - 2 * 24 * 60 * 60,
            )
        )
        db.commit()
        event = reconcile_member(db, staff, now)
        if event is not None:
            await presence_broker.publish(event)
        result = {"status": staff.status}
        save_idempotency(db, identity, request.method, request.url.path, 200, result)
        db.commit()
        return result

    @app.put(f"{config.api_prefix}/presence/me", response_model=PresenceWriteResponse)
    async def set_presence(request: Request, payload: PresenceStatusRequest, db: Db):
        body = await request.body()
        principal = require_principal(request, db, config)
        identity, prior = presence_write_identity(request, db, body, principal)
        if prior is not None:
            return json.loads(prior.response_body or "{}")
        staff = get_member(db, staff_key(principal.user))
        if staff is None:
            raise HTTPException(status_code=401, detail="Presence session expired")
        staff.manual_away = payload.status == "away"
        if payload.status == "automatic":
            presence_record = db.get(PresenceSession, principal.session_id)
            if presence_record is not None:
                presence_record.heartbeat_at = time.time()
                presence_record.activity_at = presence_record.heartbeat_at
                presence_record.active = True
        db.commit()
        event = reconcile_member(db, staff)
        if event is not None:
            await presence_broker.publish(event)
        result = {"status": staff.status}
        save_idempotency(db, identity, request.method, request.url.path, 200, result)
        db.commit()
        return result

    @app.get(f"{config.api_prefix}/calls")
    def list_calls(request: Request, db: Db) -> list[object]:
        principal = require_principal(request, db, config)
        require_roles(principal, "dispatcher", "researcher")
        # No protocol/transcript dataset has been supplied. Do not fabricate demo calls here.
        return []

    @app.get(f"{config.api_prefix}/kb/rules")
    def list_rules(request: Request, db: Db, state: str = "published") -> list[object]:
        principal = require_principal(request, db, config)
        if state not in {"draft", "published", "all"}:
            raise HTTPException(status_code=422, detail="state must be draft, published, or all")
        if state == "published":
            require_roles(principal, "dispatcher", "researcher")
            # No India rule has been published; the imported records remain drafts.
            return []

        require_roles(principal, "researcher")
        try:
            return load_india_draft_rules()
        except ProtocolKnowledgeBaseError as exc:
            raise HTTPException(
                status_code=503, detail="India draft knowledge base is unavailable"
            ) from exc

    @app.get(f"{config.api_prefix}/kb/rules/{{rule_id}}")
    def get_rule(rule_id: str, request: Request, db: Db) -> dict[str, object]:
        principal = require_principal(request, db, config)
        require_roles(principal, "researcher")
        try:
            rule = get_india_draft_rule(rule_id)
        except ProtocolKnowledgeBaseError as exc:
            raise HTTPException(
                status_code=503, detail="India draft knowledge base is unavailable"
            ) from exc
        if rule is None:
            raise HTTPException(status_code=404, detail="Rule not found")
        return rule

    @app.get(f"{config.api_prefix}/evaluation/summary", response_model=EvaluationSummary)
    def evaluation_summary(request: Request, db: Db) -> EvaluationSummary:
        principal = require_principal(request, db, config)
        require_roles(principal, "researcher")
        systems = [
            SystemMetrics(system=system, available=False) for system in ("B0", "B1", "B2", "B3")
        ]
        return EvaluationSummary(
            systems=systems,
            wer_by_noise={1: None, 2: None, 3: None},
        )

    @app.get(f"{config.api_prefix}/evaluation/risk-coverage")
    def risk_coverage(request: Request, db: Db, system: str) -> list[object]:
        principal = require_principal(request, db, config)
        require_roles(principal, "researcher")
        if system not in {"B0", "B1", "B2", "B3"}:
            raise HTTPException(status_code=422, detail="Unknown system")
        return []

    @app.get(f"{config.api_prefix}/evaluation/cases")
    def evaluation_cases(request: Request, db: Db) -> list[object]:
        principal = require_principal(request, db, config)
        require_roles(principal, "researcher")
        return []

    @app.get(f"{config.api_prefix}/review/queue")
    def review_queue(request: Request, db: Db) -> list[object]:
        principal = require_principal(request, db, config)
        require_roles(principal, "reviewer")
        return []

    @app.get(f"{config.api_prefix}/field/calls", response_model=FieldReviewData)
    def field_calls(request: Request, db: Db) -> FieldReviewData:
        principal = require_principal(request, db, config)
        require_roles(principal, "researcher", "clinician")
        # Field data is sourced from consented, redacted calls and is not available yet.
        return FieldReviewData(calls=[], summary={})

    @app.get(f"{config.api_prefix}/costs")
    def costs(request: Request, db: Db):
        principal = require_principal(request, db, config)
        require_roles(principal, "researcher")
        raise HTTPException(status_code=503, detail="Cost configuration has not been confirmed")

    @app.get(f"{config.api_prefix}/calls/{{call_id}}")
    def get_call(call_id: str, request: Request, db: Db):
        principal = require_principal(request, db, config)
        require_roles(principal, "dispatcher", "researcher")
        raise HTTPException(status_code=404, detail="Call not found")

    @app.get(f"{config.api_prefix}/calls/{{call_id}}/suggestions")
    def get_call_suggestions(call_id: str, request: Request, db: Db):
        principal = require_principal(request, db, config)
        require_roles(principal, "researcher")
        raise HTTPException(status_code=404, detail="Call not found")

    @app.websocket("/ws/presence")
    async def presence_socket(websocket: WebSocket):
        origin = websocket.headers.get("origin")
        if origin not in config.allowed_origins:
            await websocket.close(code=4403, reason="Origin is not allowed")
            return
        db = session_factory()
        try:
            principal = current_principal(websocket, db, config)
            if principal is None:
                await websocket.close(code=4401, reason="Sign in required")
                return
            subscription = await presence_broker.subscribe()
            members, events = get_roster(db)
            for event in events:
                await presence_broker.publish(event)
            current = next(
                (
                    member["status"]
                    for member in members
                    if member["staff_id"] == staff_key(principal.user)
                ),
                "offline",
            )
        finally:
            db.close()
        try:
            await websocket.accept()
            await websocket.send_json(
                {"type": "presence_snapshot", "members": members, "current_status": current}
            )

            async def sender() -> None:
                while True:
                    event = await presence_broker.receive(subscription)
                    if event is not None:
                        await websocket.send_json(event)

            async def receiver() -> None:
                while True:
                    message = await websocket.receive()
                    if message.get("type") == "websocket.disconnect":
                        return

            sender_task = asyncio.create_task(sender())
            receiver_task = asyncio.create_task(receiver())
            tasks = {sender_task, receiver_task}
            try:
                await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
            except asyncio.CancelledError:
                pass
            finally:
                for task in tasks:
                    if not task.done():
                        task.cancel()
                await asyncio.gather(*tasks, return_exceptions=True)
        except WebSocketDisconnect:
            pass
        except asyncio.CancelledError:
            pass
        finally:
            await presence_broker.unsubscribe(subscription)

    @app.websocket("/ws/live")
    async def live_socket(websocket: WebSocket):
        db = session_factory()
        try:
            principal = current_principal(websocket, db, config)
        finally:
            db.close()
        if principal is None or principal.role not in {"dispatcher", "researcher"}:
            await websocket.close(code=4401, reason="Sign in required")
            return
        if not config.allow_live_test_calls:
            await websocket.close(code=4403, reason="Live test-call adapter is disabled")
            return
        requested_role = websocket.query_params.get("role", "viewer")
        if requested_role not in {"source", "viewer", "both"}:
            await websocket.close(code=4400, reason="Invalid live role")
            return
        if requested_role in {"source", "both"} and principal.role != "dispatcher":
            await websocket.close(code=4403, reason="This role cannot send call audio")
            return
        logical_session = websocket.query_params.get("session") or "main"
        safe_session_name = logical_session.replace("-", "").replace("_", "")
        if len(logical_session) > 64 or not safe_session_name.isalnum():
            await websocket.close(code=4400, reason="Invalid live session name")
            return
        session_id = f"{principal.session_id}:{logical_session}"
        try:
            after = max(-1, int(websocket.query_params.get("after", "-1")))
        except ValueError:
            await websocket.close(code=4400, reason="Invalid sequence cursor")
            return

        queue, replay = await live_hub.subscribe(session_id, after)
        try:
            await websocket.accept()
            for event in replay:
                await websocket.send_json(event)

            async def sender() -> None:
                while True:
                    event = await queue.get()
                    if event is None:
                        await websocket.close(
                            code=1013,
                            reason="Event queue overflow; reconnect to resume",
                        )
                        return
                    await websocket.send_json(event)

            async def receiver() -> None:
                while True:
                    message = await websocket.receive()
                    if message.get("type") == "websocket.disconnect":
                        return
                    # Audio remains blocked until the test-call adapter is approved.
                    if message.get("bytes") is not None:
                        await websocket.close(code=4403, reason="No audio adapter is configured")
                        return

            sender_task = asyncio.create_task(sender())
            receiver_task = asyncio.create_task(receiver())
            done, pending = await asyncio.wait(
                {sender_task, receiver_task}, return_when=asyncio.FIRST_COMPLETED
            )
            for task in pending:
                task.cancel()
            if pending:
                await asyncio.gather(*pending, return_exceptions=True)
            for task in done:
                if not task.cancelled() and task.exception() is not None:
                    raise task.exception()  # type: ignore[misc]
        except WebSocketDisconnect:
            pass
        finally:
            await live_hub.unsubscribe(session_id, queue)

    return app


app = create_app()
