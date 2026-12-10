"""add updated_at trigger and todos view

Revision ID: 032ed370a1ad
Revises: 3a32aa9803e5
Create Date: 2026-12-11 02:25:53.463352

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '032ed370a1ad'
down_revision: Union[str, Sequence[str], None] = '3a32aa9803e5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        CREATE OR REPLACE FUNCTION set_updated_at()
        RETURNS TRIGGER AS $$
        BEGIN
            NEW.updated_at = CURRENT_TIMESTAMP;
            RETURN NEW;
        END;
        $$ LANGUAGE plpgsql;
        """
    )

    op.execute(
        """
        CREATE TRIGGER trg_todos_updated_at
        BEFORE UPDATE ON todos
        FOR EACH ROW
        EXECUTE FUNCTION set_updated_at();
        """
    )

    op.execute(
        """
        CREATE OR REPLACE VIEW v_todos_with_categories AS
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


def downgrade() -> None:
    op.execute("DROP VIEW IF EXISTS v_todos_with_categories;")
    op.execute("DROP TRIGGER IF EXISTS trg_todos_updated_at ON todos;")
    op.execute("DROP FUNCTION IF EXISTS set_updated_at();")
