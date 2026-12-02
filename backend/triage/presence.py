import asyncio
import json
from dataclasses import dataclass
from typing import Any


@dataclass
class PresenceSubscription:
    queue: asyncio.Queue[dict[str, Any]] | None = None
    pubsub: Any | None = None


class PresenceBroker:
    """Presence event fan-out; Redis is used in deployed multi-worker environments."""

    channel = "triage:presence"

    def __init__(self, redis_url: str | None = None) -> None:
        self.redis_url = redis_url
        self.redis: Any | None = None
        self._subscribers: set[asyncio.Queue[dict[str, Any]]] = set()

    async def start(self) -> None:
        if self.redis_url:
            from redis.asyncio import Redis

            self.redis = Redis.from_url(self.redis_url, decode_responses=True)
            await self.redis.ping()

    async def stop(self) -> None:
        if self.redis is not None:
            await self.redis.aclose()
            self.redis = None

    async def publish(self, event: dict[str, Any]) -> None:
        if self.redis is not None:
            await self.redis.publish(self.channel, json.dumps(event, separators=(",", ":")))
            return
        for queue in tuple(self._subscribers):
            try:
                queue.put_nowait(event)
            except asyncio.QueueFull:
                self._subscribers.discard(queue)
                while not queue.empty():
                    try:
                        queue.get_nowait()
                    except asyncio.QueueEmpty:
                        break
                queue.put_nowait({"type": "presence_resync"})

    async def subscribe(self) -> PresenceSubscription:
        if self.redis is not None:
            pubsub = self.redis.pubsub()
            await pubsub.subscribe(self.channel)
            return PresenceSubscription(pubsub=pubsub)
        queue: asyncio.Queue[dict[str, Any]] = asyncio.Queue(maxsize=64)
        self._subscribers.add(queue)
        return PresenceSubscription(queue=queue)

    async def receive(self, subscription: PresenceSubscription) -> dict[str, Any] | None:
        if subscription.pubsub is not None:
            message = await subscription.pubsub.get_message(
                ignore_subscribe_messages=True, timeout=1.0
            )
            if not message:
                return None
            data = message.get("data")
            if isinstance(data, str):
                try:
                    value = json.loads(data)
                except json.JSONDecodeError:
                    return None
                return value if isinstance(value, dict) else None
            return None
        if subscription.queue is None:
            return None
        try:
            return await asyncio.wait_for(subscription.queue.get(), timeout=1.0)
        except TimeoutError:
            return None

    async def unsubscribe(self, subscription: PresenceSubscription) -> None:
        if subscription.queue is not None:
            self._subscribers.discard(subscription.queue)
        if subscription.pubsub is not None:
            await subscription.pubsub.unsubscribe(self.channel)
            await subscription.pubsub.aclose()
