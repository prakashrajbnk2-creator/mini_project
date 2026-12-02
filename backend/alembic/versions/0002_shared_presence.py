"""Add staff roster and per-session presence state.

Revision ID: 0002_shared_presence
Revises: 0001_sessions_and_idempotency
"""

from alembic import op
import sqlalchemy as sa

revision = "0002_shared_presence"
down_revision = "0001_sessions_and_idempotency"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "staff_members",
        sa.Column("id", sa.String(length=80), primary_key=True),
        sa.Column("display_name", sa.String(length=80), nullable=False),
        sa.Column("role", sa.String(length=20), nullable=False),
        sa.Column("manual_away", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("status", sa.String(length=16), nullable=False, server_default="offline"),
        sa.Column("presence_revision", sa.Integer(), nullable=False, server_default="0"),
    )
    op.create_table(
        "presence_sessions",
        sa.Column(
            "session_id",
            sa.String(length=36),
            sa.ForeignKey("sessions.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column(
            "staff_id",
            sa.String(length=80),
            sa.ForeignKey("staff_members.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("heartbeat_at", sa.Float(), nullable=False),
        sa.Column("activity_at", sa.Float(), nullable=False),
        sa.Column("active", sa.Boolean(), nullable=False, server_default=sa.true()),
    )
    op.create_index("ix_presence_sessions_staff_id", "presence_sessions", ["staff_id"])
    op.create_index("ix_presence_sessions_heartbeat_at", "presence_sessions", ["heartbeat_at"])


def downgrade() -> None:
    op.drop_index("ix_presence_sessions_heartbeat_at", table_name="presence_sessions")
    op.drop_index("ix_presence_sessions_staff_id", table_name="presence_sessions")
    op.drop_table("presence_sessions")
    op.drop_table("staff_members")
