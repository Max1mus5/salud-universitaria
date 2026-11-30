"""Enforce case-insensitive user email uniqueness."""

from alembic import op
import sqlalchemy as sa

revision = "0002_case_insensitive_user_email"
down_revision = "0001_initial_schema"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_index(
        "uq_users_email_lower",
        "users",
        [sa.text("lower(email)")],
        unique=True,
    )


def downgrade() -> None:
    op.drop_index("uq_users_email_lower", table_name="users")