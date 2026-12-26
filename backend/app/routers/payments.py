"""Employer invoices + sandbox payment initiation + Razorpay-shaped webhook.

SANDBOX ONLY: koi asli paisa nahi chalta, koi asli key nahi hai.
Flow: unpaid fees -> invoice (group) -> initiate (sandbox order, idempotent)
-> webhook (HMAC + amount/currency verify, idempotent, terminal-guard) -> paid/failed.
Refund: employer request -> admin approve -> admin process -> refunded.
"""
import json
import logging
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import require_role
from ..models import (Fee, FeeStatus, Invoice, InvoiceStatus, Payment,
                      PaymentStatus, Role, User, WebhookEvent)
from ..notify import create_notification
from ..services import group_loose_fees_into_invoice, invoice_payable_inr
from ..payments import get_payment_provider
from ..errors import (PAYMENT_VERIFICATION_FAILED,
                      PROVIDER_UNAVAILABLE, ApiException)
from ..schemas import (InvoiceOut, PayInitiateIn, PayInitiateOut,
                       RefundRequestIn, WebhookOut)

router = APIRouter(tags=["payments"])
logger = logging.getLogger("shiftmatch.payments")

OPEN_INVOICE_STATES = [InvoiceStatus.unpaid, InvoiceStatus.pending, InvoiceStatus.failed]


def invoice_to_out(db: Session, invoice: Invoice, fee_ids: list | None = None) -> InvoiceOut:
    if fee_ids is None:
        fee_ids = [f.id for f in db.scalars(
            select(Fee).where(Fee.invoice_id == invoice.id)).all()]
    return InvoiceOut(
        id=invoice.id, employer_id=invoice.employer_id,
        amount_inr=invoice.amount_inr,
        currency=invoice.currency or "INR", status=invoice.status,
        provider=invoice.provider,
        provider_order_id=invoice.provider_order_id,
        fee_ids=fee_ids, paid_at=invoice.paid_at,
        created_at=invoice.created_at,
        gstin=invoice.gstin, taxable_amount_inr=invoice.amount_inr,
        gst_rate_percent=invoice.gst_rate_percent or 0,
        gst_amount_inr=invoice.gst_amount_inr or 0,
        total_amount_inr=invoice_payable_inr(invoice),
        gst_note=("GST breakup provisional hai; final tax invoice CA review "
                  "ke baad issue hoga." if invoice.gstin else None))


def invoices_to_out(db: Session, invoices) -> list[InvoiceOut]:
    """Bulk fee_ids in 1 query for invoice lists (G11)."""
    ids = [inv.id for inv in invoices]
    fee_map: dict[str, list] = {i: [] for i in ids}
    if ids:
        for fee_id, invoice_id in db.execute(
                select(Fee.id, Fee.invoice_id).where(Fee.invoice_id.in_(ids))):
            fee_map[invoice_id].append(fee_id)
    return [invoice_to_out(db, inv, fee_ids=fee_map[inv.id]) for inv in invoices]


@router.get("/employer/invoices", response_model=list[InvoiceOut])
def my_invoices(response: Response,
                limit: int = Query(default=100, ge=1, le=500),
                offset: int = Query(default=0, ge=0, le=1_000_000),
                employer: User = Depends(require_role(Role.employer)),
                db: Session = Depends(get_db)):
    """Saari invoices list karo. GET KABHI mutate nahi karta (GAP-004):
    grouping fee-creation par hoti hai ya POST .../generate se."""
    from sqlalchemy import func as _func
    total = db.scalar(select(_func.count(Invoice.id)).where(
        Invoice.employer_id == employer.id)) or 0
    response.headers["X-Total-Count"] = str(total)
    invoices = db.scalars(select(Invoice).where(Invoice.employer_id == employer.id)
                          .order_by(Invoice.created_at.desc(), Invoice.id.desc())
                          .limit(limit).offset(offset)).all()
    return invoices_to_out(db, invoices)


@router.post("/employer/invoices/generate", response_model=list[InvoiceOut])
def generate_invoices(employer: User = Depends(require_role(Role.employer)),
                      db: Session = Depends(get_db)):
    """Loose owed fees ko invoice me group karo (explicit mutation, GAP-004).
    Pending/failed (amount-frozen) invoice me nayi fees NAHI judti — unke
    liye naya unpaid invoice banta hai. Held fees kabhi group nahi hoti."""
    group_loose_fees_into_invoice(db, employer.id)
    db.commit()
    invoices = db.scalars(select(Invoice).where(Invoice.employer_id == employer.id)
                          .order_by(Invoice.created_at.desc(), Invoice.id.desc())).all()
    return invoices_to_out(db, invoices)


@router.post("/employer/invoices/{invoice_id}/pay/initiate", response_model=PayInitiateOut)
def initiate_payment(invoice_id: str, body: PayInitiateIn | None = None,
                     idempotency_key_header: str | None = Header(default=None, alias="Idempotency-Key"),
                     employer: User = Depends(require_role(Role.employer)),
                     db: Session = Depends(get_db)):
    """Sandbox order banao. Same idempotency key dobara = wahi order, naya nahi."""
    invoice = db.get(Invoice, invoice_id)
    if invoice is None or invoice.employer_id != employer.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Invoice not found")
    if invoice.status == InvoiceStatus.paid:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invoice already paid")
    if invoice.status not in OPEN_INVOICE_STATES:
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            f"Cannot pay invoice in state {invoice.status.value}")
    raw_key = (body.idempotency_key if body else None) or idempotency_key_header
    # BH-10: idempotency keys are scoped per employer — a global key let one
    # employer 409-block (and probe) another employer's payments.
    idem_key = f"{employer.id}:{raw_key}"[:120] if raw_key else None
    provider = get_payment_provider()
    # BH-12: zero-payable invoice (all fees held/waived) is not payable;
    # creating a Rs0 order 500'd on the payments CHECK constraint.
    if invoice_payable_inr(invoice) <= 0:
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            "Invoice has nothing payable")
    # BH-11: re-initiating a pending invoice returns the existing order
    # instead of minting a second payable order (double-charge risk).
    if invoice.status == InvoiceStatus.pending and invoice.provider_order_id:
        existing_pay = db.scalar(select(Payment).where(
            Payment.invoice_id == invoice.id,
            Payment.provider_order_id == invoice.provider_order_id))
        if existing_pay is not None:
            return PayInitiateOut(
                invoice_id=invoice.id, provider=provider.name,
                provider_order_id=existing_pay.provider_order_id,
                amount_inr=existing_pay.amount_inr,
                amount_paise=existing_pay.amount_inr * 100,
                status=invoice.status, key_id=provider.key_id,
                sandbox=provider.sandbox,
                taxable_amount_inr=invoice.amount_inr,
                gst_amount_inr=invoice.gst_amount_inr or 0)
    if idem_key:
        existing = db.scalar(select(Payment).where(Payment.idempotency_key == idem_key))
        if existing is not None:
            if existing.invoice_id != invoice.id:
                raise HTTPException(status.HTTP_409_CONFLICT,
                                    "Idempotency key already used for another invoice")
            return PayInitiateOut(
                invoice_id=invoice.id, provider=provider.name,
                provider_order_id=existing.provider_order_id,
                amount_inr=existing.amount_inr, amount_paise=existing.amount_inr * 100,
                status=invoice.status, key_id=provider.key_id,
                sandbox=provider.sandbox,
                taxable_amount_inr=invoice.amount_inr,
                gst_amount_inr=invoice.gst_amount_inr or 0)
    payable = invoice_payable_inr(invoice)  # fee + GST (Phase 9)
    try:
        order = provider.create_order(payable, receipt=f"invoice_{invoice.id[:8]}")
    except Exception:
        # Provider timeout/down: invoice untouched, safe to retry (502,
        # not a 500 that looks like our bug). Phase 11 failure injection.
        logger.exception("payment provider create_order failed invoice=%s",
                         invoice.id)
        raise ApiException(status.HTTP_502_BAD_GATEWAY, PROVIDER_UNAVAILABLE,
                           "Payment provider is unavailable; please retry")
    invoice.provider = provider.name
    invoice.provider_order_id = order["id"]
    invoice.status = InvoiceStatus.pending
    # Amount yahin freeze (GAP-004): iske baad invoice.amount_inr kabhi
    # nahi badlega; nayi fees naye invoice me jaayengi.
    if invoice.payment_initiated_at is None:
        invoice.payment_initiated_at = datetime.now(timezone.utc)
    db.add(Payment(invoice_id=invoice.id, provider=provider.name,
                   provider_order_id=order["id"], amount_inr=payable,
                   status=PaymentStatus.pending, idempotency_key=idem_key,
                   raw={"order": order}))
    try:
        db.commit()
    except IntegrityError:
        # Parallel initiate with the same idempotency key: return the
        # winner's order instead of 500ing (unique idempotency_key).
        db.rollback()
        existing = db.scalar(select(Payment).where(
            Payment.idempotency_key == idem_key)) if idem_key else None
        if existing is None:
            raise
        if existing.invoice_id != invoice.id:
            raise HTTPException(status.HTTP_409_CONFLICT,
                                "Idempotency key already used for another invoice")
        invoice = db.get(Invoice, invoice.id)
        return PayInitiateOut(
            invoice_id=invoice.id, provider=provider.name,
            provider_order_id=existing.provider_order_id,
            amount_inr=existing.amount_inr,
            amount_paise=existing.amount_inr * 100,
            status=invoice.status, key_id=provider.key_id,
            sandbox=provider.sandbox,
            taxable_amount_inr=invoice.amount_inr,
            gst_amount_inr=invoice.gst_amount_inr or 0)
    return PayInitiateOut(
        invoice_id=invoice.id, provider=provider.name, provider_order_id=order["id"],
        amount_inr=payable, amount_paise=order["amount"],
        status=invoice.status, key_id=order.get("key_id", provider.key_id),
        sandbox=provider.sandbox, taxable_amount_inr=invoice.amount_inr,
        gst_amount_inr=invoice.gst_amount_inr or 0)


@router.post("/employer/invoices/{invoice_id}/refund/request", response_model=InvoiceOut)
def request_refund(invoice_id: str, body: RefundRequestIn,
                   employer: User = Depends(require_role(Role.employer)),
                   db: Session = Depends(get_db)):
    invoice = db.get(Invoice, invoice_id)
    if invoice is None or invoice.employer_id != employer.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Invoice not found")
    if invoice.status != InvoiceStatus.paid:
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            f"Refund sirf paid invoice par, abhi state {invoice.status.value} hai")
    invoice.status = InvoiceStatus.refund_requested
    invoice.refund_reason = body.reason
    db.commit()
    db.refresh(invoice)
    return invoice_to_out(db, invoice)


@router.post("/payments/webhook/razorpay", response_model=WebhookOut)
async def razorpay_webhook(request: Request,
                           x_razorpay_signature: str = Header(default=""),
                           x_razorpay_event_id: str = Header(default=""),
                           db: Session = Depends(get_db)):
    """Razorpay-shaped webhook. HMAC-SHA256 signature raw body par verify hota hai.

    Payload shape (sandbox): {"event": "payment.captured"|"payment.failed",
      "payload": {"payment": {"entity": {"id": "pay_...", "order_id": "order_...",
      "amount": paise, "status": "captured"|"failed"}}}}
    Event id header (X-Razorpay-Event-Id) ya payload["id"] se idempotency.
    """
    raw = await request.body()
    if len(raw) > 256 * 1024:
        raise ApiException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                           PAYMENT_VERIFICATION_FAILED, "Webhook body too large")
    provider = get_payment_provider()
    if not provider.verify_webhook_signature(raw, x_razorpay_signature):
        raise ApiException(status.HTTP_400_BAD_REQUEST, PAYMENT_VERIFICATION_FAILED,
                           "Invalid webhook signature")
    try:
        payload = json.loads(raw or b"{}")
    except ValueError:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid JSON payload")
    # SEC-10: signed-but-malformed shapes must 400, never 500.
    if not isinstance(payload, dict):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid JSON payload")
    event_type = payload.get("event", "")
    _p = payload.get("payload")
    _pay = _p.get("payment") if isinstance(_p, dict) else None
    entity = _pay.get("entity") if isinstance(_pay, dict) else None
    if not isinstance(event_type, str) or not isinstance(entity, dict):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid webhook payload shape")
    event_id = x_razorpay_event_id or payload.get("id") or \
        f"{event_type}:{entity.get('id', '')}:{entity.get('order_id', '')}"
    if not isinstance(event_id, str) or len(event_id) > 200:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid webhook event id")
    if db.scalar(select(WebhookEvent).where(
            WebhookEvent.provider == provider.name, WebhookEvent.event_id == event_id)):
        return {"status": "duplicate_ignored", "event_id": event_id}
    event_row = WebhookEvent(provider=provider.name, event_id=event_id,
                             event_type=event_type, payload=payload)
    db.add(event_row)
    try:
        db.flush()
    except IntegrityError:
        # Parallel duplicate delivery: the other request is processing
        # (or processed) this exact event -- idempotent ignore, no 500.
        db.rollback()
        return {"status": "duplicate_ignored", "event_id": event_id}

    # BH-19: signed-but-malformed field types must 400, never 500 in SQL.
    if not isinstance(entity.get("order_id"), (str, type(None))) or \
            not isinstance(entity.get("id"), (str, type(None))):
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            "Invalid webhook payload shape")
    order_id = entity.get("order_id")
    # Invoice current order se, ya purane payment row se (retry ke baad purane
    # order ka captured webhook aaye to bhi paisa reconcile ho, GAP-004)
    invoice = db.scalar(select(Invoice).where(Invoice.provider_order_id == order_id)) \
        if order_id else None
    payment = db.scalar(select(Payment).where(
        Payment.provider_order_id == order_id).order_by(Payment.created_at.desc(), Payment.id.desc())) \
        if order_id else None
    if invoice is None and payment is not None:
        invoice = db.get(Invoice, payment.invoice_id)
    if invoice is None:
        event_row.processing_status = "ignored_unknown_order"
        db.commit()
        logger.warning("webhook for unknown order %s", order_id)
        return {"status": "ignored_unknown_order", "event_id": event_id}

    is_captured = event_type == "payment.captured" or entity.get("status") == "captured"
    is_failed = event_type == "payment.failed" or entity.get("status") == "failed"
    if not (is_captured or is_failed):
        event_row.processing_status = "ignored_event"
        db.commit()
        return {"status": "ignored_event", "event_id": event_id}

    # Terminal-state guard (GAP-004): paid/refund/void invoice ko baad ka
    # koi event nahi badal sakta (failed-after-paid, captured-after-refund).
    if invoice.status in (InvoiceStatus.paid, InvoiceStatus.refund_requested,
                          InvoiceStatus.refund_approved, InvoiceStatus.refunded,
                          InvoiceStatus.void):
        event_row.processing_status = "ignored_terminal_state"
        db.commit()
        logger.warning("webhook %s for terminal invoice %s (%s) ignored",
                       event_type, invoice.id, invoice.status.value)
        return {"status": "ignored_terminal_state", "event_id": event_id,
                "invoice_status": invoice.status.value}

    # Amount + currency verify (GAP-004): paise me exact match zaroori hai.
    expected_paise = (payment.amount_inr if payment
                      else invoice_payable_inr(invoice)) * 100
    amount = entity.get("amount")
    if isinstance(amount, bool) or not isinstance(amount, int):
        amount = None  # falls into quarantine below, never equals expected
    currency = entity.get("currency")
    if amount != expected_paise or currency != (invoice.currency or "INR"):
        event_row.processing_status = "quarantined"
        logger.error(
            "webhook amount/currency mismatch invoice=%s expected=%s paise %s "
            "got amount=%r currency=%r — quarantined",
            invoice.id, expected_paise, invoice.currency, amount, currency)
        for admin in db.scalars(select(User).where(User.role == Role.admin)):
            create_notification(
                db, admin.id, "payment_quarantined",
                "Payment webhook quarantine hua",
                f"Invoice {invoice.id} par amount/currency mismatch: expected "
                f"{expected_paise} paise {invoice.currency}, mila {amount!r} "
                f"{currency!r}. Invoice paid NAHI hua, manually check karo.",
                {"invoice_id": invoice.id, "event_id": event_id,
                 "expected_paise": expected_paise,
                 "received_amount": amount, "received_currency": currency},
                force=True)
        db.commit()
        return {"status": "quarantined_amount_mismatch", "event_id": event_id,
                "invoice_status": invoice.status.value}

    if is_captured:
        invoice.status = InvoiceStatus.paid
        invoice.paid_at = datetime.now(timezone.utc)
        if payment:
            payment.status = PaymentStatus.paid
            payment.provider_payment_id = entity.get("id")
            payment.raw = {**(payment.raw or {}), "webhook": payload}
        for fee in db.scalars(select(Fee).where(Fee.invoice_id == invoice.id)):
            if fee.status == FeeStatus.owed:  # held/waived fee paid nahi hoti
                fee.status = FeeStatus.paid
    else:  # failed: invoice failed, nayi initiation se retry ho sakta hai
        invoice.status = InvoiceStatus.failed
        if payment:
            payment.status = PaymentStatus.failed
            payment.provider_payment_id = entity.get("id")
            payment.raw = {**(payment.raw or {}), "webhook": payload}
    event_row.processing_status = "processed"
    db.commit()
    return {"status": "processed", "event_id": event_id, "invoice_status": invoice.status.value}
