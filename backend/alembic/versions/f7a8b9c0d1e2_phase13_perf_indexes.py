"""Phase 13 performance: composite indexes for feed/candidates/chat/
notifications/admin-metrics hot paths.

Evidence: docs/performance/PERFORMANCE_BENCHMARK_REPORT.md
(EXPLAIN QUERY PLAN before/after on the 5k-worker perf seed).

Revision ID: f7a8b9c0d1e2
Revises: e5f6a7b8c9d0
"""
from alembic import op

revision = "f7a8b9c0d1e2"
down_revision = "e5f6a7b8c9d0"
branch_labels = None
depends_on = None

INDEXES = [
    ("ix_users_seed_role", "users", ["is_seed", "role"]),
    ("ix_shifts_feed_status_city_date", "shifts", ["status", "city", "date"]),
    ("ix_matches_shift_status", "matches", ["shift_id", "status"]),
    ("ix_matches_worker_status", "matches", ["worker_id", "status"]),
    ("ix_matches_worker_created", "matches", ["worker_id", "created_at"]),
    ("ix_matches_employer_created", "matches", ["employer_id", "created_at"]),
    ("ix_matches_status", "matches", ["status"]),
    ("ix_messages_match_created", "messages", ["match_id", "created_at"]),
    ("ix_fees_employer_status", "fees", ["employer_id", "status"]),
    ("ix_notifications_user_created", "notifications",
     ["user_id", "created_at"]),
]


def upgrade() -> None:
    for name, table, cols in INDEXES:
        op.create_index(name, table, cols)


def downgrade() -> None:
    for name, table, _cols in reversed(INDEXES):
        op.drop_index(name, table_name=table)
