"""Core audit BH-41: contest deadline snapshot column on matches.

Revision ID: a1b2c3d4e5f6
Revises: f7a8b9c0d1e2
"""
import sqlalchemy as sa
from alembic import op

revision = "a1b2c3d4e5f6"
down_revision = "f7a8b9c0d1e2"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "matches",
        sa.Column("contest_deadline_at", sa.DateTime(timezone=True),
                  nullable=True),
    )


def downgrade() -> None:
    op.drop_column("matches", "contest_deadline_at")
