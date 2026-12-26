"""phase4b p0 gap fixes (GAP-001..006, 007, 024)

Revision ID: b7c4d2e91a05
Revises: 4e881932951a
Create Date: 2026-12-26

Schema changes:
- feestatus enum += 'held' (attendance contest hold, GAP-006)
- invoicestatus enum += 'void' (frozen invoice radd on fee hold/waive)
- new cancellationreason enum + cancellation record columns on shifts/matches
- users reliability counters (cancellation_count, late_cancellation_count)
- disputes.type + disputes.fee_id (attendance contest)
- invoices.currency + payment_initiated_at (amount freeze marker, GAP-004)
- webhook_events.processing_status (quarantine/terminal-guard audit)
"""
from alembic import op
import sqlalchemy as sa


revision = "b7c4d2e91a05"
down_revision = "4e881932951a"
branch_labels = None
depends_on = None

CANCELLATION_REASONS = (
    "schedule_conflict", "personal_emergency", "illness", "travel_issue",
    "venue_changed", "event_cancelled", "staffing_no_longer_needed",
    "worker_unavailable", "employer_request", "policy_violation", "other",
)


def upgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        # Enum values transaction ke bahar add hone chahiye; IF NOT EXISTS se
        # dobara run bhi safe hai.
        op.execute("ALTER TYPE feestatus ADD VALUE IF NOT EXISTS 'held'")
        op.execute("ALTER TYPE invoicestatus ADD VALUE IF NOT EXISTS 'void'")
        cancellation_reason = sa.Enum(*CANCELLATION_REASONS,
                                      name="cancellationreason")
        cancellation_reason.create(bind, checkfirst=True)
    else:
        cancellation_reason = sa.Enum(*CANCELLATION_REASONS,
                                      name="cancellationreason")

    op.add_column("users", sa.Column(
        "cancellation_count", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("users", sa.Column(
        "late_cancellation_count", sa.Integer(), nullable=False,
        server_default="0"))

    for table in ("shifts", "matches"):
        # SQLite ALTER se FK constraint add nahi hota; wahan sirf column
        # (dev DB create_all se banta hai, FK wahan model se aata hai)
        fk = [] if bind.dialect.name == "sqlite" else [
            sa.ForeignKey("users.id", name=f"fk_{table}_cancelled_by_id_users")]
        op.add_column(table, sa.Column("cancelled_by_id", sa.String(36),
                                       *fk, nullable=True))
        op.add_column(table, sa.Column("cancellation_reason",
                                       cancellation_reason, nullable=True))
        op.add_column(table, sa.Column("cancellation_note", sa.Text(),
                                       nullable=True))
        op.add_column(table, sa.Column(
            "cancelled_at", sa.DateTime(timezone=True), nullable=True))
        op.add_column(table, sa.Column(
            "late_cancellation", sa.Boolean(), nullable=False,
            server_default=sa.false()))

    op.add_column("disputes", sa.Column(
        "type", sa.String(40), nullable=False, server_default="general"))
    fee_fk = [] if bind.dialect.name == "sqlite" else [
        sa.ForeignKey("fees.id", name="fk_disputes_fee_id_fees")]
    op.add_column("disputes", sa.Column("fee_id", sa.String(36), *fee_fk,
                                        nullable=True))
    op.create_index("ix_disputes_type", "disputes", ["type"])
    op.create_index("ix_disputes_fee_id", "disputes", ["fee_id"])

    op.add_column("invoices", sa.Column(
        "currency", sa.String(3), nullable=False, server_default="INR"))
    op.add_column("invoices", sa.Column(
        "payment_initiated_at", sa.DateTime(timezone=True), nullable=True))

    op.add_column("webhook_events", sa.Column(
        "processing_status", sa.String(40), nullable=False,
        server_default="processed"))


def downgrade() -> None:
    op.drop_column("webhook_events", "processing_status")
    op.drop_column("invoices", "payment_initiated_at")
    op.drop_column("invoices", "currency")
    op.drop_index("ix_disputes_fee_id", table_name="disputes")
    op.drop_index("ix_disputes_type", table_name="disputes")
    if op.get_bind().dialect.name != "sqlite":
        op.drop_constraint("fk_disputes_fee_id_fees", "disputes",
                           type_="foreignkey")
    op.drop_column("disputes", "fee_id")
    op.drop_column("disputes", "type")
    for table in ("matches", "shifts"):
        if op.get_bind().dialect.name != "sqlite":
            op.drop_constraint(f"fk_{table}_cancelled_by_id_users", table,
                               type_="foreignkey")
        op.drop_column(table, "late_cancellation")
        op.drop_column(table, "cancelled_at")
        op.drop_column(table, "cancellation_note")
        op.drop_column(table, "cancellation_reason")
        op.drop_column(table, "cancelled_by_id")
    op.drop_column("users", "late_cancellation_count")
    op.drop_column("users", "cancellation_count")
    if op.get_bind().dialect.name == "postgresql":
        # Enum values ('held'/'void') Postgres me drop nahi hote; type rehta hai.
        sa.Enum(name="cancellationreason").drop(op.get_bind(), checkfirst=True)
