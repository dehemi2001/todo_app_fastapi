from fastapi import APIRouter, Depends
from sqlalchemy import and_, case, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import Category, Todo, User
from app.schemas import (
    CategoryReportItem,
    PriorityReportItem,
    SummaryReportResponse,
    TodoPriority,
)
from app.security import get_current_user

router = APIRouter(prefix="/api/reports", tags=["Reports"])

PRIORITY_ORDER: tuple[TodoPriority, ...] = ("high", "medium", "low")


@router.get("/summary", response_model=SummaryReportResponse)
async def get_summary_report(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> SummaryReportResponse:
    # 1. Overall KPI counts (status breakdown + overdue count)
    totals_stmt = select(
        func.count(Todo.id).label("total_todos"),
        func.coalesce(
            func.sum(case((Todo.status == "completed", 1), else_=0)), 0
        ).label("completed_count"),
        func.coalesce(
            func.sum(case((Todo.status == "in_progress", 1), else_=0)), 0
        ).label("in_progress_count"),
        func.coalesce(
            func.sum(case((Todo.status == "pending", 1), else_=0)), 0
        ).label("pending_count"),
        func.coalesce(
            func.sum(
                case(
                    (
                        and_(
                            Todo.due_date.is_not(None),
                            Todo.due_date < func.current_date(),
                            Todo.status != "completed",
                        ),
                        1,
                    ),
                    else_=0,
                )
            ),
            0,
        ).label("overdue_count"),
    ).where(Todo.user_id == current_user.id)

    totals_row = (await db.execute(totals_stmt)).one()

    # 2. Breakdown per category (LEFT OUTER JOIN keeps categories with 0 todos)
    category_stmt = (
        select(
            Category.id.label("category_id"),
            Category.name.label("category_name"),
            Category.color.label("color"),
            func.count(Todo.id).label("total"),
            func.coalesce(
                func.sum(case((Todo.status == "completed", 1), else_=0)), 0
            ).label("completed"),
        )
        .outerjoin(
            Todo,
            and_(
                Todo.category_id == Category.id,
                Todo.user_id == current_user.id,
            ),
        )
        .where(Category.user_id == current_user.id)
        .group_by(Category.id, Category.name, Category.color)
        .order_by(func.lower(Category.name).asc())
    )

    category_rows = (await db.execute(category_stmt)).all()
    by_category = [
        CategoryReportItem(
            category_id=row.category_id,
            category_name=row.category_name,
            color=row.color,
            total=int(row.total),
            completed=int(row.completed),
        )
        for row in category_rows
    ]

    # Include uncategorized bucket if any todos have category_id IS NULL
    uncategorized_stmt = select(
        func.count(Todo.id).label("total"),
        func.coalesce(
            func.sum(case((Todo.status == "completed", 1), else_=0)), 0
        ).label("completed"),
    ).where(
        Todo.user_id == current_user.id,
        Todo.category_id.is_(None),
    )

    uncat_row = (await db.execute(uncategorized_stmt)).one()
    if int(uncat_row.total) > 0:
        by_category.append(
            CategoryReportItem(
                category_id=None,
                category_name="Uncategorized",
                color="#6B7280",
                total=int(uncat_row.total),
                completed=int(uncat_row.completed),
            )
        )

    # 3. Breakdown by priority (always returns high, medium, low in order)
    priority_stmt = (
        select(
            Todo.priority.label("priority"),
            func.count(Todo.id).label("count"),
        )
        .where(Todo.user_id == current_user.id)
        .group_by(Todo.priority)
    )

    priority_rows = (await db.execute(priority_stmt)).all()
    priority_counts = {row.priority: int(row.count) for row in priority_rows}
    by_priority = [
        PriorityReportItem(
            priority=level,
            count=priority_counts.get(level, 0),
        )
        for level in PRIORITY_ORDER
    ]

    return SummaryReportResponse(
        total_todos=int(totals_row.total_todos),
        completed_count=int(totals_row.completed_count),
        in_progress_count=int(totals_row.in_progress_count),
        pending_count=int(totals_row.pending_count),
        overdue_count=int(totals_row.overdue_count),
        by_category=by_category,
        by_priority=by_priority,
    )