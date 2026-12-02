import time
import unittest
import uuid

import httpx
from fastapi.testclient import TestClient
from sqlalchemy import update

from triage.app import create_app
from triage.config import Settings
from triage.db import Base, make_session_factory
from triage.models import PresenceSession, StaffMember
from triage.presence import PresenceBroker


class PresenceTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.app = create_app(
            Settings(
                app_env="test",
                secret_key="presence-test-secret",
                allowed_origins=["http://localhost:5173"],
            ),
            database_url="sqlite://",
        )
        Base.metadata.create_all(self.app.state.engine)
        self.client = httpx.AsyncClient(
            transport=httpx.ASGITransport(app=self.app), base_url="http://testserver"
        )

    async def asyncTearDown(self) -> None:
        await self.client.aclose()
        self.app.state.engine.dispose()

    async def sign_in(self, client: httpx.AsyncClient, user: str = "DSP-014") -> None:
        await client.get("/api/session")
        token = client.cookies.get("triage_csrf") or ""
        ts = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        key = str(uuid.uuid4())
        response = await client.post(
            "/api/session",
            headers={"X-CSRF-Token": token, "X-Client-Timestamp": ts, "Idempotency-Key": key},
            json={"user": user, "role": "dispatcher", "client_ts": ts, "idempotency_key": key},
        )
        self.assertEqual(response.status_code, 200, response.text)

    async def write(
        self,
        client: httpx.AsyncClient,
        method: str,
        path: str,
        payload: dict,
        key: str | None = None,
    ):
        ts = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        write_key = key or str(uuid.uuid4())
        body = {**payload, "client_ts": ts, "idempotency_key": write_key}
        return await client.request(
            method,
            path,
            headers={
                "X-CSRF-Token": client.cookies.get("triage_csrf") or "",
                "X-Client-Timestamp": ts,
                "Idempotency-Key": write_key,
            },
            json=body,
        )

    async def test_roster_contains_offline_provisioned_staff_without_call_data(self) -> None:
        with self.app.state.engine.begin() as connection:
            connection.execute(
                StaffMember.__table__.insert().values(
                    id="offline-01",
                    display_name="Offline Dispatcher",
                    role="dispatcher",
                    manual_away=False,
                    status="offline",
                    presence_revision=1,
                )
            )
        await self.sign_in(self.client)
        response = await self.client.get("/api/team/presence")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["current_status"], "online")
        offline = next(member for member in data["members"] if member["staff_id"] == "offline-01")
        self.assertEqual(offline["status"], "offline")
        self.assertEqual(set(offline), {"staff_id", "display_name", "role", "status", "revision"})

    async def test_manual_away_automatic_status_and_heartbeat_auth(self) -> None:
        await self.sign_in(self.client)
        response = await self.write(self.client, "PUT", "/api/presence/me", {"status": "away"})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["status"], "away")

        heartbeat = await self.write(
            self.client, "POST", "/api/presence/heartbeat", {"active": True}
        )
        self.assertEqual(heartbeat.status_code, 200)
        self.assertEqual(heartbeat.json()["status"], "away", "manual Away takes precedence")

        automatic = await self.write(
            self.client, "PUT", "/api/presence/me", {"status": "automatic"}
        )
        self.assertEqual(automatic.status_code, 200)
        self.assertEqual(automatic.json()["status"], "online")

        missing_csrf = await self.client.post(
            "/api/presence/heartbeat", json={"active": True, "client_ts": "", "idempotency_key": ""}
        )
        self.assertEqual(missing_csrf.status_code, 403)

    async def test_inactivity_and_heartbeat_timeout_update_status(self) -> None:
        await self.sign_in(self.client)
        factory = make_session_factory(self.app.state.engine)
        with factory() as db:
            db.execute(update(PresenceSession).values(activity_at=time.time() - 301, active=False))
            db.commit()
        away = await self.client.get("/api/team/presence")
        self.assertEqual(away.json()["current_status"], "away")

        with factory() as db:
            db.execute(update(PresenceSession).values(heartbeat_at=time.time() - 91))
            db.commit()
        offline = await self.client.get("/api/team/presence")
        self.assertEqual(offline.json()["current_status"], "offline")

    async def test_second_active_session_keeps_staff_online_after_first_signs_out(self) -> None:
        second = httpx.AsyncClient(
            transport=httpx.ASGITransport(app=self.app), base_url="http://testserver"
        )
        try:
            await self.sign_in(self.client)
            await self.sign_in(second)
            ts = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
            key = str(uuid.uuid4())
            response = await self.client.request(
                "DELETE",
                "/api/session",
                headers={
                    "X-CSRF-Token": self.client.cookies.get("triage_csrf") or "",
                    "X-Client-Timestamp": ts,
                    "Idempotency-Key": key,
                },
                json={"client_ts": ts, "idempotency_key": key},
            )
            self.assertEqual(response.status_code, 204)
            roster = await second.get("/api/team/presence")
            self.assertEqual(roster.json()["current_status"], "online")
        finally:
            await second.aclose()

    async def test_local_broker_pushes_updates_to_subscribers(self) -> None:
        broker = PresenceBroker()
        subscription = await broker.subscribe()
        event = {"type": "presence_update", "member": {"staff_id": "dsp-014", "status": "away"}}
        await broker.publish(event)
        self.assertEqual(await broker.receive(subscription), event)
        await broker.unsubscribe(subscription)


class PresenceSocketTests(unittest.TestCase):
    def test_authenticated_socket_sends_snapshot_then_status_updates(self) -> None:
        app = create_app(
            Settings(
                app_env="test",
                secret_key="presence-socket-secret",
                allowed_origins=["http://localhost:5173"],
            ),
            database_url="sqlite://",
        )
        Base.metadata.create_all(app.state.engine)
        try:
            with TestClient(app) as client:
                client.get("/api/session")
                token = client.cookies.get("triage_csrf") or ""
                ts = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
                key = str(uuid.uuid4())
                response = client.post(
                    "/api/session",
                    headers={
                        "X-CSRF-Token": token,
                        "X-Client-Timestamp": ts,
                        "Idempotency-Key": key,
                    },
                    json={
                        "user": "DSP-021",
                        "role": "dispatcher",
                        "client_ts": ts,
                        "idempotency_key": key,
                    },
                )
                self.assertEqual(response.status_code, 200)
                with client.websocket_connect(
                    "/ws/presence", headers={"Origin": "http://localhost:5173"}
                ) as socket:
                    snapshot = socket.receive_json()
                    self.assertEqual(snapshot["type"], "presence_snapshot")
                    self.assertEqual(snapshot["current_status"], "online")

                    ts = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
                    key = str(uuid.uuid4())
                    changed = client.put(
                        "/api/presence/me",
                        headers={
                            "X-CSRF-Token": client.cookies.get("triage_csrf") or "",
                            "X-Client-Timestamp": ts,
                            "Idempotency-Key": key,
                        },
                        json={
                            "status": "away",
                            "client_ts": ts,
                            "idempotency_key": key,
                        },
                    )
                    self.assertEqual(changed.status_code, 200)
                    event = socket.receive_json()
                    self.assertEqual(event["type"], "presence_update")
                    self.assertEqual(event["member"]["status"], "away")
        finally:
            app.state.engine.dispose()


if __name__ == "__main__":
    unittest.main()
