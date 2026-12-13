from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

TodoStatus = Literal["pending", "in_progress", "completed"]
TodoPriority = Literal["low", "medium", "high"]

HEX_COLOR_PATTERN = r"^#[0-9A-Fa-f]{6}$"


def _validate_strong_password(value: str) -> str:
    if len(value.encode("utf-8")) > 72:
        raise ValueError("Password must not exceed 72 bytes.")
    if not any(ch.isalpha() for ch in value) or not any(ch.isdigit() for ch in value):
        raise ValueError("Password must contain at least one letter and one number.")
    return value


# ------------------------------------------------------------------
# Common
# ------------------------------------------------------------------
class MessageResponse(BaseModel):
    message: str


# ------------------------------------------------------------------
# Authentication & Users
# ------------------------------------------------------------------
class UserRegister(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=72)

    @field_validator("full_name")
    @classmethod
    def clean_full_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 non-space characters.")
        return cleaned

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()

    @field_validator("password")
    @classmethod
    def check_password_strength(cls, value: str) -> str:
        return _validate_strong_password(value)


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=72)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class EmailRequest(BaseModel):
    email: EmailStr

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=10, max_length=255)
    new_password: str = Field(..., min_length=8, max_length=72)

    @field_validator("token")
    @classmethod
    def clean_token(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 10:
            raise ValueError("Invalid reset token.")
        return cleaned

    @field_validator("new_password")
    @classmethod
    def check_password_strength(cls, value: str) -> str:
        return _validate_strong_password(value)

class UserProfileUpdate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100)

    @field_validator("full_name")
    @classmethod
    def clean_full_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 non-space characters.")
        return cleaned


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=72)
    new_password: str = Field(..., min_length=8, max_length=72)

    @field_validator("new_password")
    @classmethod
    def check_password_strength(cls, value: str) -> str:
        return _validate_strong_password(value)


class EmailChangeRequest(BaseModel):
    new_email: EmailStr
    current_password: str = Field(..., min_length=1, max_length=72)

    @field_validator("new_email")
    @classmethod
    def normalize_new_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class DeleteAccountRequest(BaseModel):
    password: str = Field(..., min_length=1, max_length=72)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: EmailStr
    pending_email: EmailStr | None = None
    is_verified: bool
    avatar_url: str | None = None
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


# ------------------------------------------------------------------
# Categories
# ------------------------------------------------------------------
class CategoryCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=50)
    color: str = Field(default="#3B82F6", pattern=HEX_COLOR_PATTERN)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Category name cannot be blank.")
        return cleaned

    @field_validator("color")
    @classmethod
    def uppercase_color(cls, value: str) -> str:
        return value.upper()


class CategoryUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=50)
    color: str | None = Field(default=None, pattern=HEX_COLOR_PATTERN)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Category name cannot be blank.")
        return cleaned

    @field_validator("color")
    @classmethod
    def uppercase_color(cls, value: str | None) -> str | None:
        return value.upper() if value is not None else None


class CategoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    color: str


# ------------------------------------------------------------------
# Todos
# ------------------------------------------------------------------
class TodoCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=150)
    description: str | None = Field(default=None, max_length=2000)
    status: TodoStatus = "pending"
    priority: TodoPriority = "medium"
    due_date: date | None = None
    category_id: int | None = Field(default=None, gt=0)

    @field_validator("title")
    @classmethod
    def clean_title(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Title cannot be blank.")
        return cleaned

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned if cleaned else None


class TodoUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=150)
    description: str | None = Field(default=None, max_length=2000)
    status: TodoStatus | None = None
    priority: TodoPriority | None = None
    due_date: date | None = None
    category_id: int | None = Field(default=None, gt=0)

    @field_validator("title")
    @classmethod
    def clean_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Title cannot be blank.")
        return cleaned

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned if cleaned else None


class TodoResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str | None
    status: TodoStatus
    priority: TodoPriority
    due_date: date | None
    image_url: str | None = None
    category_id: int | None
    category: CategoryResponse | None = None
    created_at: datetime
    updated_at: datetime


# ------------------------------------------------------------------
# Summary Reports
# ------------------------------------------------------------------
class CategoryReportItem(BaseModel):
    category_id: int | None
    category_name: str
    color: str
    total: int
    completed: int


class PriorityReportItem(BaseModel):
    priority: TodoPriority
    count: int


class SummaryReportResponse(BaseModel):
    total_todos: int
    completed_count: int
    in_progress_count: int
    pending_count: int
    overdue_count: int
    by_category: list[CategoryReportItem]
    by_priority: list[PriorityReportItem]