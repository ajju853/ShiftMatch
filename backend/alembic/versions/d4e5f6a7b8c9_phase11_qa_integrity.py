"""phase11 qa integrity: partial unique indexes + check constraints

Revision ID: d4e5f6a7b8c9
Revises: c9d1e7a42b10
Create Date: 2026-12-26

Phase 11 QA findings: parallel attendance contests / duplicate open
reports had no DB-level guard (check-then-insert race), and money/star/
slot columns accepted impossible values at the DB layer. API validation
already rejected these; constraints are defence in depth.

Note: creating the partial unique indexes fails if the existing data
already contains duplicate open contests/reports -- resolve those first.
"""
from alembic import op
import sqlalchemy as sa

revision = "d4e5f6a7b8c9"
down_revision = "c9d1e7a42b10"
branch_labels = None
depends_on = None

CHECKS = [
    ("users", "ck_users_expected_rate_nonneg",
     "expected_day_rate_inr IS NULL OR expected_day_rate_inr >= 0"),
    ("users", "ck_users_cancel_counts_nonneg",
     "cancellation_count >= 0 AND late_cancellation_count >= 0"),
    ("shifts", "ck_shifts_pay_positive", "pay_inr > 0"),
    ("shifts", "ck_shifts_slots_positive", "slots >= 1"),
    ("shifts", "ck_shifts_lat_range",
     "lat IS NULL OR (lat >= -90 AND lat <= 90)"),
    ("shifts", "ck_shifts_lng_range",
     "lng IS NULL OR (lng >= -180 AND lng <= 180)"),
    ("matches", "ck_matches_score_range", "score >= 0 AND score <= 100"),
    ("matches", "ck_matches_standby_positive",
     "standby_position IS NULL OR standby_position >= 1"),
    ("fees", "ck_fees_amount_positive", "amount_inr > 0"),
    ("ratings", "ck_ratings_stars_range", "stars >= 1 AND stars <= 5"),
    ("worker_availability", "ck_availability_weekday_range",
     "weekday IS NULL OR (weekday >= 0 AND weekday <= 6)"),
    ("invoices", "ck_invoices_amount_nonneg", "amount_inr >= 0"),
    ("invoices", "ck_invoices_gst_nonneg",
     "gst_amount_inr >= 0 AND total_amount_inr >= 0"),
    ("payments", "ck_payments_amount_positive", "amount_inr > 0"),
]


def upgrade():
    op.create_index(
        "uq_disputes_open_contest_per_match", "disputes", ["match_id"],
        unique=True,
        sqlite_where=sa.text("type = 'attendance_contest' AND status = 'open'"),
        postgresql_where=sa.text(
            "type = 'attendance_contest' AND status = 'open'"))
    op.create_index(
        "uq_reports_open_per_pair_reason", "user_reports",
        ["reporter_id", "reported_id", "reason"], unique=True,
        sqlite_where=sa.text("status = 'open'"),
        postgresql_where=sa.text("status = 'open'"))
    for table, name, condition in CHECKS:
        with op.batch_alter_table(table) as batch:
            batch.create_check_constraint(name, condition)


def downgrade():
    for table, name, _condition in reversed(CHECKS):
        with op.batch_alter_table(table) as batch:
            batch.drop_constraint(name, type_="check")
    op.drop_index("uq_reports_open_per_pair_reason", table_name="user_reports")
    op.drop_index("uq_disputes_open_contest_per_match", table_name="disputes")
