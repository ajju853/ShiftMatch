"""User disputes. Admin side /admin/disputes me hai."""
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import Dispute, Match, Shift, User
from ..ratelimit import check_rate_limit
from ..schemas import DisputeIn, DisputeOut

router = APIRouter(prefix="/disputes", tags=["disputes"])


def to_dispute_out(d: Dispute) -> DisputeOut:
    return DisputeOut(id=d.id, reporter_id=d.reporter_id, type=d.type or "general",
                      fee_id=d.fee_id, match_id=d.match_id,
                      shift_id=d.shift_id, subject=d.subject, description=d.description,
                      status=d.status, resolution=d.resolution,
                      resolved_by=d.resolved_by, resolved_at=d.resolved_at,
                      created_at=d.created_at)


@router.post("", response_model=DisputeOut, status_code=status.HTTP_201_CREATED)
def create_dispute(body: DisputeIn, user: User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    check_rate_limit("dispute_create", user.id)
    if body.match_id:
        match = db.get(Match, body.match_id)
        if match is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Match not found")
        if user.id not in (match.worker_id, match.employer_id):
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your match")
    if body.match_id and body.shift_id:
        m = db.get(Match, body.match_id)
        if m is not None and m.shift_id != body.shift_id:
            from ..errors import VALIDATION_ERROR, ApiException
            raise ApiException(422, VALIDATION_ERROR,
                               "shift_id does not belong to match_id")
    if body.shift_id:
        shift = db.get(Shift, body.shift_id)
        if shift is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Shift not found")
        # SEC-07: only the shift's employer or a matched/applicant worker
        # may attach a dispute to it (no drive-by dispute spam).
        is_party = user.id == shift.employer_id or db.scalar(
            select(Match.id).where(Match.shift_id == shift.id,
                                   Match.worker_id == user.id)) is not None
        if not is_party:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your shift")
    dispute = Dispute(reporter_id=user.id, **body.model_dump())
    db.add(dispute)
    db.commit()
    db.refresh(dispute)
    return to_dispute_out(dispute)


@router.get("/mine", response_model=list[DisputeOut])
def my_disputes(response: Response,
                limit: int = Query(default=100, ge=1, le=500),
                offset: int = Query(default=0, ge=0, le=1_000_000),
                user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    total = db.scalar(select(func.count(Dispute.id))
                      .where(Dispute.reporter_id == user.id)) or 0
    rows = db.scalars(select(Dispute).where(Dispute.reporter_id == user.id)
                      .order_by(Dispute.created_at.desc(), Dispute.id.desc())
                      .limit(limit).offset(offset)).all()
    response.headers["X-Total-Count"] = str(total)
    return [to_dispute_out(d) for d in rows]
