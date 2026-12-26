"""Phase 13: composite perf indexes exist in model metadata (migration
f7a8b9c0d1e2 creates the same set; the Phase 11 migration test exercises
upgrade/downgrade to head)."""
from app.database import Base

EXPECTED = {
    "users": {"ix_users_seed_role"},
    "shifts": {"ix_shifts_feed_status_city_date"},
    "matches": {"ix_matches_shift_status", "ix_matches_worker_status",
                "ix_matches_worker_created", "ix_matches_employer_created",
                "ix_matches_status"},
    "messages": {"ix_messages_match_created"},
    "fees": {"ix_fees_employer_status"},
    "notifications": {"ix_notifications_user_created"},
}


def test_phase13_composite_indexes_declared():
    for table_name, names in EXPECTED.items():
        declared = {ix.name for ix in Base.metadata.tables[table_name].indexes}
        assert names <= declared, (table_name, names - declared)
