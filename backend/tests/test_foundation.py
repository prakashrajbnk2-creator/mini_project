import asyncio
import time
import unittest
import uuid

import httpx

from triage.app import create_app
from triage.config import Settings
from triage.db import Base
from triage.live import LiveEventHub


class BackendFoundationTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.settings = Settings(
            app_env="test",
            secret_key="test-secret",
            allowed_origins=["http://localhost:5173"],
        )
        self.app = create_app(self.settings, database_url="sqlite://")
        Base.metadata.create_all(self.app.state.engine)
        self.client = httpx.AsyncClient(
            transport=httpx.ASGITransport(app=self.app),
            base_url="http://testserver",
        )

    async def sign_in(self, role: str = "dispatcher", key: str | None = None) -> httpx.Response:
        await self.client.get("/api/session")
        token = self.client.cookies.get("triage_csrf") or ""
        timestamp = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        key = key or str(uuid.uuid4())
        return await self.client.post(
            "/api/session",
            headers={
                "X-CSRF-Token": token,
                "X-Client-Timestamp": timestamp,
                "Idempotency-Key": key,
            },
            json={"user": "DSP-014", "role": role, "client_ts": timestamp, "idempotency_key": key},
        )

    async def asyncTearDown(self) -> None:
        await self.client.aclose()
        self.app.state.engine.dispose()

    async def test_unauthenticated_session_has_csrf_header_and_cookie(self) -> None:
        response = await self.client.get(
            "/api/session", headers={"Origin": "http://localhost:5173"}
        )
        self.assertEqual(response.status_code, 401)
        self.assertTrue(response.headers.get("X-CSRF-Token"))
        self.assertIn("triage_csrf=", response.headers.get("set-cookie", ""))
        self.assertIn("X-CSRF-Token", response.headers.get("access-control-expose-headers", ""))

    async def test_sign_in_requires_csrf_metadata_and_returns_contract(self) -> None:
        await self.client.get("/api/session")
        token = self.client.cookies.get("triage_csrf")
        timestamp = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        key = str(uuid.uuid4())
        headers = {
            "X-CSRF-Token": token or "",
            "X-Client-Timestamp": timestamp,
            "Idempotency-Key": key,
        }
        response = await self.client.post(
            "/api/session",
            headers=headers,
            json={
                "user": "DSP-014",
                "role": "dispatcher",
                "client_ts": timestamp,
                "idempotency_key": key,
            },
        )
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["deployment_mode"], "test")
        self.assertEqual(response.json()["region"], "IN")
        self.assertEqual(response.json()["languages"], ["en-IN"])
        self.assertEqual(response.json()["kb"]["rules_total"], 0)
        self.assertIn("triage_session=", response.headers.get("set-cookie", ""))
        self.assertEqual(response.headers.get("X-CSRF-Token"), token)

    async def test_json_write_metadata_must_match_headers(self) -> None:
        await self.client.get("/api/session")
        token = self.client.cookies.get("triage_csrf") or ""
        timestamp = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        key = str(uuid.uuid4())
        response = await self.client.post(
            "/api/session",
            headers={
                "X-CSRF-Token": token,
                "X-Client-Timestamp": timestamp,
                "Idempotency-Key": key,
            },
            json={
                "user": "DSP-014",
                "role": "dispatcher",
                "client_ts": timestamp,
                "idempotency_key": str(uuid.uuid4()),
            },
        )
        self.assertEqual(response.status_code, 400)

    async def test_idempotent_sign_in_retry_returns_same_session(self) -> None:
        await self.client.get("/api/session")
        token = self.client.cookies.get("triage_csrf") or ""
        key = str(uuid.uuid4())
        timestamp = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        headers = {
            "X-CSRF-Token": token,
            "X-Client-Timestamp": timestamp,
            "Idempotency-Key": key,
        }
        payload = {
            "user": "DSP-014",
            "role": "dispatcher",
            "client_ts": timestamp,
            "idempotency_key": key,
        }
        first = await self.client.post("/api/session", headers=headers, json=payload)
        first_cookie = self.client.cookies.get("triage_session")
        self.client.cookies.clear()
        self.client.cookies.set("triage_csrf", token)
        second = await self.client.post("/api/session", headers=headers, json=payload)
        self.assertEqual(second.status_code, 200, second.text)
        self.assertEqual(self.client.cookies.get("triage_session"), first_cookie)
        self.assertEqual(second.json(), first.json())

    async def test_sign_in_rejects_invalid_csrf(self) -> None:
        await self.client.get("/api/session")
        timestamp = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        key = str(uuid.uuid4())
        headers = {
            "X-CSRF-Token": "incorrect",
            "X-Client-Timestamp": timestamp,
            "Idempotency-Key": key,
        }
        response = await self.client.post(
            "/api/session",
            headers=headers,
            json={
                "user": "DSP-014",
                "role": "dispatcher",
                "client_ts": timestamp,
                "idempotency_key": key,
            },
        )
        self.assertEqual(response.status_code, 403)

    async def test_unprovided_calls_are_empty_and_not_invented(self) -> None:
        await self.sign_in()
        response = await self.client.get("/api/calls")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), [])

    async def test_sign_out_is_csrf_protected_and_clears_session(self) -> None:
        await self.sign_in()
        csrf = self.client.cookies.get("triage_csrf") or ""
        response = await self.client.request(
            "DELETE",
            "/api/session",
            headers={
                "X-CSRF-Token": csrf,
                "X-Client-Timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                "Idempotency-Key": str(uuid.uuid4()),
            },
        )
        self.assertEqual(response.status_code, 204)
        self.assertIsNone(self.client.cookies.get("triage_session"))
        current = await self.client.get("/api/session")
        self.assertEqual(current.status_code, 401)

    async def test_sign_out_retry_replays_after_session_cookie_was_cleared(self) -> None:
        await self.sign_in()
        csrf = self.client.cookies.get("triage_csrf") or ""
        key = str(uuid.uuid4())
        headers = {
            "X-CSRF-Token": csrf,
            "X-Client-Timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            "Idempotency-Key": key,
        }
        first = await self.client.request("DELETE", "/api/session", headers=headers)
        self.assertEqual(first.status_code, 204)
        # A successful logout rotates the anonymous CSRF cookie/header; the retry context
        # keeps its original idempotency key and timestamp while using the latest token.
        headers["X-CSRF-Token"] = self.client.cookies.get("triage_csrf") or ""
        retry = await self.client.request("DELETE", "/api/session", headers=headers)
        self.assertEqual(retry.status_code, 204)

    async def test_research_views_are_empty_and_metrics_unavailable(self) -> None:
        await self.sign_in("researcher")
        evaluation = await self.client.get("/api/evaluation/summary")
        self.assertEqual(evaluation.status_code, 200)
        self.assertTrue(
            all(metric["available"] is False for metric in evaluation.json()["systems"])
        )
        self.assertTrue(all(metric["accuracy"] is None for metric in evaluation.json()["systems"]))
        self.assertEqual(evaluation.json()["wer_by_noise"], {"1": None, "2": None, "3": None})
        self.assertEqual((await self.client.get("/api/field/calls")).json()["calls"], [])

    async def test_india_protocol_kb_is_researcher_only_draft_data(self) -> None:
        await self.sign_in("researcher")
        draft = await self.client.get("/api/kb/rules?state=draft")
        self.assertEqual(draft.status_code, 200, draft.text)
        rules = draft.json()
        self.assertEqual(len(rules), 33)
        self.assertEqual(len({rule["rule_id"] for rule in rules}), 33)
        self.assertNotIn("CP-C-01", {rule["rule_id"] for rule in rules})
        self.assertTrue(all(rule["state"] == "draft" for rule in rules))
        self.assertTrue(all(rule["version"] == "v1.0-draft" for rule in rules))
        self.assertTrue(all(rule["reviewed_by"] is None for rule in rules))

        arrest = next(rule for rule in rules if rule["rule_id"] == "ARR-E-01")
        self.assertEqual(arrest["region"], "IN")
        self.assertEqual(arrest["protocol_source"]["licence_status"], "unchecked")
        self.assertTrue(arrest["protocol_source"]["url"].startswith("https://"))
        self.assertTrue(arrest["evidence"])
        self.assertTrue(arrest["pre_arrival_details"])

        published = await self.client.get("/api/kb/rules?state=published")
        self.assertEqual(published.status_code, 200)
        self.assertEqual(published.json(), [])
        detail = await self.client.get("/api/kb/rules/ARR-E-01")
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.json()["rule_id"], "ARR-E-01")
        missing = await self.client.get("/api/kb/rules/UNKNOWN-A-01")
        self.assertEqual(missing.status_code, 404)

    async def test_dispatcher_cannot_read_india_draft_rules_or_details(self) -> None:
        await self.sign_in("dispatcher")
        draft = await self.client.get("/api/kb/rules?state=draft")
        all_rules = await self.client.get("/api/kb/rules?state=all")
        detail = await self.client.get("/api/kb/rules/ARR-E-01")
        self.assertEqual(draft.status_code, 403)
        self.assertEqual(all_rules.status_code, 403)
        self.assertEqual(detail.status_code, 403)

    async def test_dispatcher_cannot_read_research_evaluation(self) -> None:
        await self.sign_in("dispatcher")
        response = await self.client.get("/api/evaluation/summary")
        self.assertEqual(response.status_code, 403)


class LiveEventHubTests(unittest.TestCase):
    def test_sequence_replay_and_cursor_filtering(self) -> None:
        hub = LiveEventHub(replay_limit=3)

        async def publish_events() -> None:
            await hub.publish("call-a", {"type": "state", "state": "ready"})
            await hub.publish("call-a", {"type": "transcript", "line": {"id": "line-1"}})
            await hub.publish("call-a", {"type": "state", "state": "source_connected"})

        asyncio.run(publish_events())
        replayed = hub.replay_after("call-a", 1)
        self.assertEqual([event["seq"] for event in replayed], [2, 3])
        self.assertEqual(hub.replay_after("call-a", 3), [])
        self.assertEqual([event["seq"] for event in hub.replay_after("call-a")], [1, 2, 3])

    def test_replay_buffer_is_bounded(self) -> None:
        hub = LiveEventHub(replay_limit=2)

        async def publish_events() -> None:
            for index in range(4):
                await hub.publish("call-a", {"type": "state", "index": index})

        asyncio.run(publish_events())
        self.assertEqual([event["seq"] for event in hub.replay_after("call-a")], [3, 4])

    def test_subscribe_returns_replay_and_live_queue_without_gap(self) -> None:
        hub = LiveEventHub()

        async def exercise() -> None:
            await hub.publish("call-a", {"type": "state", "state": "ready"})
            queue, replay = await hub.subscribe("call-a", after=1)
            self.assertEqual(replay, [])
            event = await hub.publish("call-a", {"type": "state", "state": "source_connected"})
            self.assertEqual(await queue.get(), event)
            await hub.unsubscribe("call-a", queue)

        asyncio.run(exercise())

    def test_slow_subscriber_is_closed_to_force_resume(self) -> None:
        hub = LiveEventHub()

        async def exercise() -> None:
            queue, _ = await hub.subscribe("call-a", max_pending=1)
            await hub.publish("call-a", {"type": "state", "state": "ready"})
            await hub.publish("call-a", {"type": "state", "state": "source_lost"})
            self.assertIsNone(await queue.get())
            await hub.unsubscribe("call-a", queue)

        asyncio.run(exercise())


if __name__ == "__main__":
    unittest.main()
