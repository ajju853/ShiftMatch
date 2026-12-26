"""phase9 integrations + p1 apis

Revision ID: c9d1e7a42b10
Revises: b7c4d2e91a05
Create Date: 2026-12-26

Schema changes:
- shiftstatus enum += 'paused' (employer pause/resume)
- users.gstin (employer GST profile)
- matches check-in/out columns (coarse location only with consent)
- invoices GST breakup columns (gstin snapshot, rate, gst amount, total)
- notifications push dispatch record (push_status, push_error)
- new tables: user_reports, user_blocks, device_tokens, platform_config
"""
from alembic import op
import sqlalchemy as sa


revision = "c9d1e7a42b10"
down_revision = "b7c4d2e91a05"
branch_labels = None
depends_on = None

REPORT_REASONS = ("harassment", "spam", "fraud", "no_show_pattern",
                  "payment_issue", "safety", "other")
REPORT_STATUSES = ("open", "reviewed", "dismissed", "actioned")


def upgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute("ALTER TYPE shiftstatus ADD VALUE IF NOT EXISTS 'paused'")
        sa.Enum(*REPORT_REASONS, name="reportreason").create(bind, checkfirst=True)
        sa.Enum(*REPORT_STATUSES, name="reportstatus").create(bind, checkfirst=True)

    op.add_column("users", sa.Column("gstin", sa.String(15), nullable=True))

    for col, type_ in (
        ("checked_in_at", sa.DateTime(timezone=True)),
        ("checked_out_at", sa.DateTime(timezone=True)),
        ("checkin_lat", sa.Float()),
        ("checkin_lng", sa.Float()),
    ):
        op.add_column("matches", sa.Column(col, type_, nullable=True))
    op.add_column("matches", sa.Column(
        "checkin_location_consent", sa.Boolean(), nullable=False,
        server_default=sa.false()))

    op.add_column("invoices", sa.Column("gstin", sa.String(15), nullable=True))
    op.add_column("invoices", sa.Column(
        "gst_rate_percent", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("invoices", sa.Column(
        "gst_amount_inr", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("invoices", sa.Column(
        "total_amount_inr", sa.Integer(), nullable=False, server_default="0"))
    # Existing invoices: payable = fee amount (no GST was charged).
    op.execute("UPDATE invoices SET total_amount_inr = amount_inr")

    op.add_column("notifications", sa.Column(
        "push_status", sa.String(20), nullable=False,
        server_default="not_attempted"))
    op.add_column("notifications", sa.Column(
        "push_error", sa.Text(), nullable=True))

    op.create_table(
        "user_reports",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("reporter_id", sa.String(36),
                  sa.ForeignKey("users.id"), nullable=False),
        sa.Column("reported_id", sa.String(36),
                  sa.ForeignKey("users.id"), nullable=False),
        sa.Column("match_id", sa.String(36),
                  sa.ForeignKey("matches.id"), nullable=True),
        sa.Column("shift_id", sa.String(36),
                  sa.ForeignKey("shifts.id"), nullable=True),
        sa.Column("reason", sa.Enum(*REPORT_REASONS, name="reportreason"),
                  nullable=False),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("status", sa.Enum(*REPORT_STATUSES, name="reportstatus"),
                  nullable=False, server_default="open"),
        sa.Column("resolution", sa.Text(), nullable=True),
        sa.Column("resolved_by", sa.String(36),
                  sa.ForeignKey("users.id"), nullable=True),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_user_reports_reporter_id", "user_reports", ["reporter_id"])
    op.create_index("ix_user_reports_reported_id", "user_reports", ["reported_id"])
    op.create_index("ix_user_reports_status", "user_reports", ["status"])

    op.create_table(
        "user_blocks",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("blocker_id", sa.String(36),
                  sa.ForeignKey("users.id"), nullable=False),
        sa.Column("blocked_id", sa.String(36),
                  sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("blocker_id", "blocked_id"),
    )
    op.create_index("ix_user_blocks_blocker_id", "user_blocks", ["blocker_id"])
    op.create_index("ix_user_blocks_blocked_id", "user_blocks", ["blocked_id"])

    op.create_table(
        "device_tokens",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36),
                  sa.ForeignKey("users.id"), nullable=False),
        sa.Column("token", sa.String(512), nullable=False),
        sa.Column("platform", sa.String(20), nullable=False,
                  server_default="android"),
        sa.Column("failure_count", sa.Integer(), nullable=False,
                  server_default="0"),
        sa.Column("last_error", sa.Text(), nullable=True),
        sa.Column("last_seen_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("user_id", "token"),
    )
    op.create_index("ix_device_tokens_user_id", "device_tokens", ["user_id"])
    op.create_index("ix_device_tokens_token", "device_tokens", ["token"])

    op.create_table(
        "platform_config",
        sa.Column("key", sa.String(80), primary_key=True),
        sa.Column("value", sa.JSON(), nullable=True),
        sa.Column("updated_by", sa.String(36),
                  sa.ForeignKey("users.id"), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("platform_config")
    op.drop_index("ix_device_tokens_token", table_name="device_tokens")
    op.drop_index("ix_device_tokens_user_id", table_name="device_tokens")
    op.drop_table("device_tokens")
    op.drop_index("ix_user_blocks_blocked_id", table_name="user_blocks")
    op.drop_index("ix_user_blocks_blocker_id", table_name="user_blocks")
    op.drop_table("user_blocks")
    op.drop_index("ix_user_reports_status", table_name="user_reports")
    op.drop_index("ix_user_reports_reported_id", table_name="user_reports")
    op.drop_index("ix_user_reports_reporter_id", table_name="user_reports")
    op.drop_table("user_reports")
    op.drop_column("notifications", "push_error")
    op.drop_column("notifications", "push_status")
    op.drop_column("invoices", "total_amount_inr")
    op.drop_column("invoices", "gst_amount_inr")
    op.drop_column("invoices", "gst_rate_percent")
    op.drop_column("invoices", "gstin")
    op.drop_column("matches", "checkin_location_consent")
    op.drop_column("matches", "checkin_lng")
    op.drop_column("matches", "checkin_lat")
    op.drop_column("matches", "checked_out_at")
    op.drop_column("matches", "checked_in_at")
    op.drop_column("users", "gstin")
    # Postgres enum value 'paused' cannot be removed; left in place.
