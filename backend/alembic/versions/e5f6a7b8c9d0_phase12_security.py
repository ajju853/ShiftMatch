"""Phase 12 security: token_version, DPDP consent record, access denylist.

Revision ID: e5f6a7b8c9d0
Revises: d4e5f6a7b8c9
"""
import sqlalchemy as sa
from alembic import op

revision = "e5f6a7b8c9d0"
down_revision = "d4e5f6a7b8c9"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("users") as batch:
        batch.add_column(sa.Column(
            "token_version", sa.Integer(), nullable=False, server_default="0"))
        batch.add_column(sa.Column("consent_version", sa.String(40), nullable=True))
        batch.add_column(sa.Column(
            "consent_at", sa.DateTime(timezone=True), nullable=True))
    op.create_table(
        "revoked_access_tokens",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("jti_hash", sa.String(64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "device_token_history",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("token_hash", sa.String(64), nullable=False),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id"),
                  nullable=False),
        sa.Column("last_seen_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("token_hash", "user_id"),
    )
    op.create_index("ix_device_token_history_token_hash",
                    "device_token_history", ["token_hash"])
    op.create_index("ix_device_token_history_user_id",
                    "device_token_history", ["user_id"])
    op.create_index("ix_revoked_access_tokens_jti_hash",
                    "revoked_access_tokens", ["jti_hash"], unique=True)


def downgrade() -> None:
    op.drop_index("ix_device_token_history_user_id",
                  table_name="device_token_history")
    op.drop_index("ix_device_token_history_token_hash",
                  table_name="device_token_history")
    op.drop_table("device_token_history")
    op.drop_index("ix_revoked_access_tokens_jti_hash",
                  table_name="revoked_access_tokens")
    op.drop_table("revoked_access_tokens")
    with op.batch_alter_table("users") as batch:
        batch.drop_column("consent_at")
        batch.drop_column("consent_version")
        batch.drop_column("token_version")
