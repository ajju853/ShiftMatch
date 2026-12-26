"""Report/block helpers (Phase 9). A block in either direction excludes
the pair from chat, new applications (swipe), accept, and the worker feed."""
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from .models import UserBlock


def is_blocked_pair(db: Session, a_id: str, b_id: str) -> bool:
    if a_id == b_id:
        return False
    return db.scalar(select(UserBlock.id).where(
        or_((UserBlock.blocker_id == a_id) & (UserBlock.blocked_id == b_id),
            (UserBlock.blocker_id == b_id) & (UserBlock.blocked_id == a_id)),
    )) is not None


def blocked_counterpart_ids(db: Session, user_id: str) -> set[str]:
    """Everyone `user_id` blocked plus everyone who blocked `user_id`."""
    rows = db.execute(select(UserBlock.blocker_id, UserBlock.blocked_id).where(
        or_(UserBlock.blocker_id == user_id, UserBlock.blocked_id == user_id)))
    out: set[str] = set()
    for blocker, blocked in rows:
        out.add(blocked if blocker == user_id else blocker)
    return out
