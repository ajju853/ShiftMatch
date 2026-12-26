from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import require_role
from ..models import Fee, FeeStatus, Role, User
from ..schemas import FeeOut, FeesSummaryOut

router = APIRouter(prefix="/employer", tags=["fees"])


@router.get("/fees", response_model=FeesSummaryOut)
def my_fees(response: Response,
            limit: int = Query(default=100, ge=1, le=500),
            offset: int = Query(default=0, ge=0, le=1_000_000),
            employer: User = Depends(require_role(Role.employer)), db: Session = Depends(get_db)):
    total = db.scalar(select(func.count(Fee.id)).where(
        Fee.employer_id == employer.id)) or 0
    response.headers["X-Total-Count"] = str(total)
    fees = db.scalars(
        select(Fee).where(Fee.employer_id == employer.id)
        .order_by(Fee.created_at.desc(), Fee.id.desc()).limit(limit).offset(offset)
    ).all()
    owed = db.scalar(select(func.coalesce(func.sum(Fee.amount_inr), 0)).where(
        Fee.employer_id == employer.id, Fee.status == FeeStatus.owed)) or 0
    paid = db.scalar(select(func.coalesce(func.sum(Fee.amount_inr), 0)).where(
        Fee.employer_id == employer.id, Fee.status == FeeStatus.paid)) or 0
    held = db.scalar(select(func.coalesce(func.sum(Fee.amount_inr), 0)).where(
        Fee.employer_id == employer.id, Fee.status == FeeStatus.held)) or 0
    waived = db.scalar(select(func.coalesce(func.sum(Fee.amount_inr), 0)).where(
        Fee.employer_id == employer.id, Fee.status == FeeStatus.waived)) or 0
    return FeesSummaryOut(
        total_owed_inr=int(owed), total_paid_inr=int(paid),
        total_held_inr=int(held), total_waived_inr=int(waived),
        fees=[FeeOut(id=f.id, match_id=f.match_id, shift_id=f.shift_id, worker_id=f.worker_id,
                     amount_inr=f.amount_inr, status=f.status.value, created_at=f.created_at) for f in fees],
    )
