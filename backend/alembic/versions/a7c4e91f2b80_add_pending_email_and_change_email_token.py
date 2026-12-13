"""add pending_email and change_email token type

Revision ID: a7c4e91f2b80
Revises: 0da6c0803356
Create Date: 2026-12-13 08:10:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a7c4e91f2b80'
down_revision: Union[str, Sequence[str], None] = '0da6c0803356'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("pending_email", sa.String(length=255), nullable=True),
    )
    op.drop_constraint(
        "ck_auth_tokens_token_type",
        "auth_tokens",
        type_="check",
    )
    op.create_check_constraint(
        "ck_auth_tokens_token_type",
        "auth_tokens",
        "token_type IN ('verify_email', 'reset_password', 'change_email')",
    )


def downgrade() -> None:
    op.execute("DELETE FROM auth_tokens WHERE token_type = 'change_email';")
    op.drop_constraint(
        "ck_auth_tokens_token_type",
        "auth_tokens",
        type_="check",
    )
    op.create_check_constraint(
        "ck_auth_tokens_token_type",
        "auth_tokens",
        "token_type IN ('verify_email', 'reset_password')",
    )
    op.drop_column("users", "pending_email")
