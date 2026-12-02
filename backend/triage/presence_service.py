import time
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import PresenceSession, StaffMember

HEARTBEAT_TTL_SECONDS = 90
AWAY_AFTER_SECONDS = 5 * 60


def staff_key(user: str) -> str:
    return user.strip().casefold()


def member_json(member: StaffMember) -> dict[str, Any]:
    return {
        "staff_id": member.id,
        "display_name": member.display_name,
        "role": member.role,
        "status": member.status,
        "revision": member.presence_revision,
    }


def _computed_status(db: Session, member: StaffMember, now: float) -> str:
    sessions = db.scalars(
        select(PresenceSession).where(
            PresenceSession.staff_id == member.id,
            PresenceSession.heartbeat_at > now - HEARTBEAT_TTL_SECONDS,
        )
    ).all()
    if not sessions:
        return "offline"
    if member.manual_away:
        return "away"
    if any(
        session.active and session.activity_at > now - AWAY_AFTER_SECONDS for session in sessions
    ):
        return "online"
    return "away"


def reconcile_member(
    db: Session, member: StaffMember, now: float | None = None
) -> dict[str, Any] | None:
    current_time = time.time() if now is None else now
    locked = db.scalar(
        select(StaffMember).where(StaffMember.id == member.id).with_for_update()
    )
    if locked is None:
        return None
    member = locked
    status = _computed_status(db, member, current_time)
    if member.status == status:
        return None
    member.status = status
    member.presence_revision += 1
    db.commit()
    db.refresh(member)
    return {"type": "presence_update", "member": member_json(member)}


def get_roster(db: Session) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    members = db.scalars(select(StaffMember).order_by(StaffMember.display_name)).all()
    events = [event for member in members if (event := reconcile_member(db, member)) is not None]
    members = db.scalars(select(StaffMember).order_by(StaffMember.display_name)).all()
    return [member_json(member) for member in members], events


def get_member(db: Session, staff_id: str) -> StaffMember | None:
    return db.get(StaffMember, staff_id)
