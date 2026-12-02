import asyncio
from collections import deque
from dataclasses import dataclass, field
from typing import Any


@dataclass
class LiveSession:
    next_seq: int = 1
    events: deque[dict[str, Any]] = field(default_factory=lambda: deque(maxlen=512))
    subscribers: set[asyncio.Queue[dict[str, Any] | None]] = field(default_factory=set)
    lock: asyncio.Lock = field(default_factory=asyncio.Lock)


class LiveEventHub:
    """Per-process sequenced event buffer; event payloads are deliberately memory-only."""

    def __init__(self, replay_limit: int = 512) -> None:
        self._sessions: dict[str, LiveSession] = {}
        self._replay_limit = replay_limit

    def _session(self, session_id: str) -> LiveSession:
        current = self._sessions.get(session_id)
        if current is None:
            current = LiveSession(events=deque(maxlen=self._replay_limit))
            self._sessions[session_id] = current
        return current

    async def publish(self, session_id: str, event: dict[str, Any]) -> dict[str, Any]:
        current = self._session(session_id)
        async with current.lock:
            framed = {**event, "seq": current.next_seq}
            current.next_seq += 1
            current.events.append(framed)
            for subscriber in tuple(current.subscribers):
                try:
                    subscriber.put_nowait(framed)
                except asyncio.QueueFull:
                    # A slow viewer reconnects with its last processed sequence.
                    current.subscribers.discard(subscriber)
                    try:
                        subscriber.get_nowait()
                    except asyncio.QueueEmpty:
                        pass
                    try:
                        subscriber.put_nowait(None)
                    except asyncio.QueueFull:
                        pass
            return framed

    def replay_after(self, session_id: str, after: int = -1) -> list[dict[str, Any]]:
        return [event for event in self._session(session_id).events if event["seq"] > after]

    async def clear(self, session_id: str) -> None:
        current = self._sessions.pop(session_id, None)
        if current is None:
            return
        async with current.lock:
            current.events.clear()
            current.subscribers.clear()

    async def subscribe(
        self, session_id: str, after: int = -1, max_pending: int = 64
    ) -> tuple[asyncio.Queue[dict[str, Any] | None], list[dict[str, Any]]]:
        current = self._session(session_id)
        queue: asyncio.Queue[dict[str, Any] | None] = asyncio.Queue(maxsize=max_pending)
        async with current.lock:
            current.subscribers.add(queue)
            replay = [event for event in current.events if event["seq"] > after]
        return queue, replay

    async def unsubscribe(
        self, session_id: str, queue: asyncio.Queue[dict[str, Any] | None]
    ) -> None:
        current = self._sessions.get(session_id)
        if current is not None:
            async with current.lock:
                current.subscribers.discard(queue)
