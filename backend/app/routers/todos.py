from typing import Literal

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy import case, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models import Category, Todo, User
from app.schemas import (
    MessageResponse,
    TodoCreate,
    TodoPriority,
    TodoResponse,
    TodoStatus,
    TodoUpdate,
)
from app.security import get_current_user
from app.media_service import delete_media_file, save_image

router = APIRouter(prefix="/api/todos", tags=["Todos"])

NON_NULLABLE_UPDATE_FIELDS = ("title", "status", "priority")


async def _verify_category_ownership(
    db: AsyncSession, user_id: int, category_id: int
) -> None:
    result = await db.execute(
        select(Category.id).where(
            Category.id == category_id,
            Category.user_id == user_id,
        )
    )
    if result.scalar_one_or_none() is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Selected category not found.",
        )


async def _get_user_todo(
    db: AsyncSession, user_id: int, todo_id: int
) -> Todo:
    result = await db.execute(
        select(Todo)
        .options(selectinload(Todo.category))
        .execution_options(populate_existing=True)
        .where(
            Todo.id == todo_id,
            Todo.user_id == user_id,
        )
    )
    todo = result.scalar_one_or_none()
    if todo is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Todo not found.",
        )
    return todo


def _escape_like(term: str) -> str:
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


@router.get("", response_model=list[TodoResponse])
async def list_todos(
    search: str | None = Query(default=None, max_length=150),
    status_filter: TodoStatus | None = Query(default=None, alias="status"),
    priority: TodoPriority | None = Query(default=None),
    category_id: int | None = Query(default=None, gt=0),
    uncategorized: bool = Query(default=False),
    sort_by: Literal["due_date", "created_at", "priority"] = Query(
        default="created_at"
    ),
    order: Literal["asc", "desc"] = Query(default="desc"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[Todo]:
    stmt = (
        select(Todo)
        .options(selectinload(Todo.category))
        .where(Todo.user_id == current_user.id)
    )

    if search and search.strip():
        pattern = f"%{_escape_like(search.strip())}%"
        stmt = stmt.where(
            or_(
                Todo.title.ilike(pattern, escape="\\"),
                Todo.description.ilike(pattern, escape="\\"),
            )
        )

    if status_filter is not None:
        stmt = stmt.where(Todo.status == status_filter)

    if priority is not None:
        stmt = stmt.where(Todo.priority == priority)

    if category_id is not None:
        stmt = stmt.where(Todo.category_id == category_id)
    elif uncategorized:
        stmt = stmt.where(Todo.category_id.is_(None))

    if sort_by == "priority":
        priority_rank = case(
            (Todo.priority == "high", 3),
            (Todo.priority == "medium", 2),
            (Todo.priority == "low", 1),
            else_=0,
        )
        primary_sort = (
            priority_rank.asc() if order == "asc" else priority_rank.desc()
        )
        stmt = stmt.order_by(primary_sort, Todo.created_at.desc())
    elif sort_by == "due_date":
        primary_sort = (
            Todo.due_date.asc().nulls_last()
            if order == "asc"
            else Todo.due_date.desc().nulls_last()
        )
        stmt = stmt.order_by(primary_sort, Todo.created_at.desc())
    else:
        primary_sort = (
            Todo.created_at.asc() if order == "asc" else Todo.created_at.desc()
        )
        stmt = stmt.order_by(primary_sort)

    result = await db.execute(stmt)
    return list(result.scalars().all())


@router.get("/{todo_id}", response_model=TodoResponse)
async def get_todo(
    todo_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Todo:
    return await _get_user_todo(db, current_user.id, todo_id)


@router.post(
    "",
    response_model=TodoResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_todo(
    payload: TodoCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Todo:
    if payload.category_id is not None:
        await _verify_category_ownership(db, current_user.id, payload.category_id)

    todo = Todo(
        user_id=current_user.id,
        category_id=payload.category_id,
        title=payload.title,
        description=payload.description,
        status=payload.status,
        priority=payload.priority,
        due_date=payload.due_date,
    )
    db.add(todo)
    await db.commit()

    return await _get_user_todo(db, current_user.id, todo.id)


@router.patch("/{todo_id}", response_model=TodoResponse)
async def update_todo(
    todo_id: int,
    payload: TodoUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Todo:
    todo = await _get_user_todo(db, current_user.id, todo_id)
    update_data = payload.model_dump(exclude_unset=True)

    for field in NON_NULLABLE_UPDATE_FIELDS:
        if field in update_data and update_data[field] is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Field '{field}' cannot be null.",
            )

    if "category_id" in update_data and update_data["category_id"] is not None:
        await _verify_category_ownership(
            db, current_user.id, update_data["category_id"]
        )

    for field, value in update_data.items():
        setattr(todo, field, value)

    await db.commit()
    return await _get_user_todo(db, current_user.id, todo_id)

@router.post("/{todo_id}/image", response_model=TodoResponse)
async def upload_todo_image(
    todo_id: int,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Todo:
    todo = await _get_user_todo(db, current_user.id, todo_id)
    old_image_url = todo.image_url
    new_image_url = await save_image(file, "todos")

    todo.image_url = new_image_url
    try:
        await db.commit()
    except Exception:
        await db.rollback()
        await delete_media_file(new_image_url)
        raise

    await delete_media_file(old_image_url)
    return await _get_user_todo(db, current_user.id, todo_id)


@router.delete("/{todo_id}/image", response_model=TodoResponse)
async def remove_todo_image(
    todo_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Todo:
    todo = await _get_user_todo(db, current_user.id, todo_id)
    old_image_url = todo.image_url
    if old_image_url is None:
        return todo

    todo.image_url = None
    await db.commit()
    await delete_media_file(old_image_url)
    return await _get_user_todo(db, current_user.id, todo_id)

@router.delete("/{todo_id}", response_model=MessageResponse)
async def delete_todo(
    todo_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> MessageResponse:
    todo = await _get_user_todo(db, current_user.id, todo_id)
    old_image_url = todo.image_url

    await db.delete(todo)
    await db.commit()
    await delete_media_file(old_image_url)

    return MessageResponse(message="Todo deleted successfully.")