from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.exc import IntegrityError

from app.database import get_db
from app.email_service import (
    send_email_change_verification_email,
    send_password_reset_email,
    send_verification_email,
)
from app.models import AuthToken, Category, Todo, User
from app.schemas import (
    AuthResponse,
    ChangePasswordRequest,
    DeleteAccountRequest,
    EmailChangeRequest,
    EmailRequest,
    MessageResponse,
    ResetPasswordRequest,
    UserLogin,
    UserProfileUpdate,
    UserRegister,
    UserResponse,
)
from app.security import (
    create_access_token,
    generate_secure_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.media_service import delete_media_file, save_image

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

VERIFY_TOKEN_EXPIRE_HOURS = 24
RESET_TOKEN_EXPIRE_MINUTES = 30
EMAIL_CHANGE_TOKEN_EXPIRE_HOURS = 1

DEFAULT_CATEGORIES = [
    ("Work", "#3B82F6"),
    ("Study", "#8B5CF6"),
    ("Personal", "#10B981"),
]


@router.post(
    "/register",
    response_model=MessageResponse,
    status_code=status.HTTP_201_CREATED,
)
async def register(
    payload: UserRegister,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
) -> MessageResponse:
    existing = await db.execute(select(User).where(User.email == payload.email))
    if existing.scalar_one_or_none() is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        full_name=payload.full_name,
        email=payload.email,
        password_hash=await hash_password(payload.password),
        is_verified=False,
    )
    db.add(user)

    try:
        await db.flush()

        token_str = generate_secure_token()
        verification_token = AuthToken(
            user_id=user.id,
            token=token_str,
            token_type="verify_email",
            expires_at=datetime.now(timezone.utc)
            + timedelta(hours=VERIFY_TOKEN_EXPIRE_HOURS),
            used=False,
        )
        db.add(verification_token)
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        ) from exc

    background_tasks.add_task(
        send_verification_email,
        user.email,
        user.full_name,
        token_str,
    )

    return MessageResponse(
        message="Registration successful. Please check your email to verify your account."
    )


@router.get("/verify-email", response_model=MessageResponse)
async def verify_email(
    token: str = Query(..., min_length=10, max_length=255),
    db: AsyncSession = Depends(get_db),
) -> MessageResponse:
    result = await db.execute(
        select(AuthToken).where(
            AuthToken.token == token.strip(),
            AuthToken.token_type == "verify_email",
        )
    )
    auth_token = result.scalar_one_or_none()

    if auth_token is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid verification token.",
        )
    if auth_token.used:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This verification link has already been used.",
        )
    if auth_token.expires_at < datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This verification link has expired. Please request a new one.",
        )

    user_result = await db.execute(select(User).where(User.id == auth_token.user_id))
    user = user_result.scalar_one_or_none()
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User account not found.",
        )

    user.is_verified = True
    await db.execute(
        update(AuthToken)
        .where(
            AuthToken.user_id == user.id,
            AuthToken.token_type == "verify_email",
            AuthToken.used.is_(False),
        )
        .values(used=True)
    )

    category_count = await db.scalar(
        select(func.count(Category.id)).where(Category.user_id == user.id)
    )
    if not category_count:
        db.add_all(
            [
                Category(user_id=user.id, name=name, color=color)
                for name, color in DEFAULT_CATEGORIES
            ]
        )

    await db.commit()

    return MessageResponse(
        message="Email verified successfully. You can now log in."
    )


@router.post("/resend-verification", response_model=MessageResponse)
async def resend_verification(
    payload: EmailRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
) -> MessageResponse:
    result = await db.execute(select(User).where(User.email == payload.email))
    user = result.scalar_one_or_none()

    if user is not None and not user.is_verified:
        await db.execute(
            update(AuthToken)
            .where(
                AuthToken.user_id == user.id,
                AuthToken.token_type == "verify_email",
                AuthToken.used.is_(False),
            )
            .values(used=True)
        )

        token_str = generate_secure_token()
        db.add(
            AuthToken(
                user_id=user.id,
                token=token_str,
                token_type="verify_email",
                expires_at=datetime.now(timezone.utc)
                + timedelta(hours=VERIFY_TOKEN_EXPIRE_HOURS),
                used=False,
            )
        )
        await db.commit()

        background_tasks.add_task(
            send_verification_email,
            user.email,
            user.full_name,
            token_str,
        )

    return MessageResponse(
        message="If an unverified account exists for this email, a new verification link has been sent."
    )


@router.post("/login", response_model=AuthResponse)
async def login(
    payload: UserLogin,
    db: AsyncSession = Depends(get_db),
) -> AuthResponse:
    result = await db.execute(select(User).where(User.email == payload.email))
    user = result.scalar_one_or_none()

    if user is None or not await verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not user.is_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Please verify your email address before logging in.",
        )

    access_token = create_access_token(user.id)
    return AuthResponse(
        access_token=access_token,
        token_type="bearer",
        user=UserResponse.model_validate(user),
    )


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user)) -> User:
    return current_user

@router.patch("/me", response_model=UserResponse)
async def update_me(
    payload: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> User:
    current_user.full_name = payload.full_name
    await db.commit()
    await db.refresh(current_user)
    return current_user

@router.post("/me/avatar", response_model=UserResponse)
async def upload_avatar(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> User:
    old_avatar_url = current_user.avatar_url
    new_avatar_url = await save_image(file, "avatars")

    current_user.avatar_url = new_avatar_url
    try:
        await db.commit()
    except Exception:
        await db.rollback()
        await delete_media_file(new_avatar_url)
        raise

    await db.refresh(current_user)
    await delete_media_file(old_avatar_url)
    return current_user


@router.delete("/me/avatar", response_model=UserResponse)
async def remove_avatar(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> User:
    old_avatar_url = current_user.avatar_url
    if old_avatar_url is None:
        return current_user

    current_user.avatar_url = None
    await db.commit()
    await db.refresh(current_user)
    await delete_media_file(old_avatar_url)
    return current_user

@router.post("/change-password", response_model=MessageResponse)
async def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> MessageResponse:
    if not await verify_password(
        payload.current_password, current_user.password_hash
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )

    if payload.current_password == payload.new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be different from your current password.",
        )

    current_user.password_hash = await hash_password(payload.new_password)
    await db.commit()

    return MessageResponse(message="Password changed successfully.")


@router.post("/request-email-change", response_model=UserResponse)
async def request_email_change(
    payload: EmailChangeRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> User:
    if not await verify_password(
        payload.current_password, current_user.password_hash
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )

    if payload.new_email == current_user.email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New email must be different from your current email address.",
        )

    existing = await db.execute(
        select(User.id).where(User.email == payload.new_email)
    )
    if existing.scalar_one_or_none() is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    await db.execute(
        update(AuthToken)
        .where(
            AuthToken.user_id == current_user.id,
            AuthToken.token_type == "change_email",
            AuthToken.used.is_(False),
        )
        .values(used=True)
    )

    token_str = generate_secure_token()
    current_user.pending_email = payload.new_email
    db.add(
        AuthToken(
            user_id=current_user.id,
            token=token_str,
            token_type="change_email",
            expires_at=datetime.now(timezone.utc)
            + timedelta(hours=EMAIL_CHANGE_TOKEN_EXPIRE_HOURS),
            used=False,
        )
    )
    await db.commit()
    await db.refresh(current_user)

    background_tasks.add_task(
        send_email_change_verification_email,
        payload.new_email,
        current_user.full_name,
        token_str,
    )

    return current_user


@router.delete("/request-email-change", response_model=UserResponse)
async def cancel_email_change(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> User:
    current_user.pending_email = None
    await db.execute(
        update(AuthToken)
        .where(
            AuthToken.user_id == current_user.id,
            AuthToken.token_type == "change_email",
            AuthToken.used.is_(False),
        )
        .values(used=True)
    )
    await db.commit()
    await db.refresh(current_user)
    return current_user


@router.get("/confirm-email-change", response_model=MessageResponse)
async def confirm_email_change(
    token: str = Query(..., min_length=10, max_length=255),
    db: AsyncSession = Depends(get_db),
) -> MessageResponse:
    result = await db.execute(
        select(AuthToken).where(
            AuthToken.token == token.strip(),
            AuthToken.token_type == "change_email",
        )
    )
    auth_token = result.scalar_one_or_none()

    if auth_token is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid email change token.",
        )
    if auth_token.used:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This email change link has already been used.",
        )
    if auth_token.expires_at < datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This email change link has expired. Please request a new one.",
        )

    user_result = await db.execute(select(User).where(User.id == auth_token.user_id))
    user = user_result.scalar_one_or_none()
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User account not found.",
        )
    if not user.pending_email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No pending email change was found for this account.",
        )

    conflict = await db.execute(
        select(User.id).where(
            User.email == user.pending_email,
            User.id != user.id,
        )
    )
    if conflict.scalar_one_or_none() is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This email address is already in use by another account.",
        )

    user.email = user.pending_email
    user.pending_email = None
    await db.execute(
        update(AuthToken)
        .where(
            AuthToken.user_id == user.id,
            AuthToken.token_type == "change_email",
            AuthToken.used.is_(False),
        )
        .values(used=True)
    )

    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This email address is already in use by another account.",
        ) from exc

    return MessageResponse(
        message="Your email address has been updated and verified successfully."
    )


@router.post("/delete-account", response_model=MessageResponse)
async def delete_account(
    payload: DeleteAccountRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> MessageResponse:
    if not await verify_password(payload.password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password is incorrect.",
        )

    # Collect all uploaded media files before cascading delete removes DB rows
    media_urls: list[str] = []
    if current_user.avatar_url:
        media_urls.append(current_user.avatar_url)

    todo_images_result = await db.execute(
        select(Todo.image_url).where(
            Todo.user_id == current_user.id,
            Todo.image_url.is_not(None),
        )
    )
    media_urls.extend(
        url for url in todo_images_result.scalars().all() if url is not None
    )

    await db.delete(current_user)
    await db.commit()

    for media_url in media_urls:
        await delete_media_file(media_url)

    return MessageResponse(
        message="Your account and all associated data have been permanently deleted."
    )


@router.post("/forgot-password", response_model=MessageResponse)
async def forgot_password(
    payload: EmailRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
) -> MessageResponse:
    result = await db.execute(select(User).where(User.email == payload.email))
    user = result.scalar_one_or_none()

    if user is not None:
        await db.execute(
            update(AuthToken)
            .where(
                AuthToken.user_id == user.id,
                AuthToken.token_type == "reset_password",
                AuthToken.used.is_(False),
            )
            .values(used=True)
        )

        token_str = generate_secure_token()
        db.add(
            AuthToken(
                user_id=user.id,
                token=token_str,
                token_type="reset_password",
                expires_at=datetime.now(timezone.utc)
                + timedelta(minutes=RESET_TOKEN_EXPIRE_MINUTES),
                used=False,
            )
        )
        await db.commit()

        background_tasks.add_task(
            send_password_reset_email,
            user.email,
            user.full_name,
            token_str,
        )

    return MessageResponse(
        message="If an account exists for this email, a password reset link has been sent."
    )


@router.post("/reset-password", response_model=MessageResponse)
async def reset_password(
    payload: ResetPasswordRequest,
    db: AsyncSession = Depends(get_db),
) -> MessageResponse:
    result = await db.execute(
        select(AuthToken).where(
            AuthToken.token == payload.token,
            AuthToken.token_type == "reset_password",
        )
    )
    auth_token = result.scalar_one_or_none()

    if auth_token is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid password reset token.",
        )
    if auth_token.used:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This password reset link has already been used.",
        )
    if auth_token.expires_at < datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This password reset link has expired. Please request a new one.",
        )

    user_result = await db.execute(select(User).where(User.id == auth_token.user_id))
    user = user_result.scalar_one_or_none()
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User account not found.",
        )

    user.password_hash = await hash_password(payload.new_password)
    await db.execute(
        update(AuthToken)
        .where(
            AuthToken.user_id == user.id,
            AuthToken.token_type == "reset_password",
            AuthToken.used.is_(False),
        )
        .values(used=True)
    )
    await db.commit()

    return MessageResponse(
        message="Password reset successfully. You can now log in with your new password."
    )