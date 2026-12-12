"""add avatar_url and image_url columns

Revision ID: 0da6c0803356
Revises: 032ed370a1ad
Create Date: 2026-12-12 02:57:45.571519

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0da6c0803356'
down_revision: Union[str, Sequence[str], None] = '032ed370a1ad'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("avatar_url", sa.String(length=255), nullable=True))
    op.add_column("todos", sa.Column("image_url", sa.String(length=255), nullable=True))

    op.execute("DROP VIEW IF EXISTS v_todos_with_categories;")
    op.execute(
        """
        CREATE VIEW v_todos_with_categories AS
        SELECT
            t.id,
            t.user_id,
            t.title,
            t.description,
            t.status,
            t.priority,
            t.due_date,
            t.image_url,
            t.created_at,
            t.updated_at,
            c.id AS category_id,
            c.name AS category_name,
            c.color AS category_color
        FROM todos t
        LEFT JOIN categories c ON t.category_id = c.id;
        """
    )


def downgrade() -> None:
    op.execute("DROP VIEW IF EXISTS v_todos_with_categories;")
    op.execute(
        """
        CREATE VIEW v_todos_with_categories AS
        SELECT
            t.id,
            t.user_id,
            t.title,
            t.description,
            t.status,
            t.priority,
            t.due_date,
            t.created_at,
            t.updated_at,
            c.id AS category_id,
            c.name AS category_name,
            c.color AS category_color
        FROM todos t
        LEFT JOIN categories c ON t.category_id = c.id;
        """
    )

    op.drop_column("todos", "image_url")
    op.drop_column("users", "avatar_url")
