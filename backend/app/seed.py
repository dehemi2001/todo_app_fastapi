import asyncio
from datetime import date, timedelta

from sqlalchemy import select

from app.database import AsyncSessionLocal, engine
from app.models import Category, Todo, User
from app.security import hash_password

DEMO_EMAIL = "demo@example.com"
DEMO_PASSWORD = "DemoPassword123"
DEMO_NAME = "Demo User"


async def seed() -> None:
    try:
        async with AsyncSessionLocal() as db:
            existing = await db.execute(select(User).where(User.email == DEMO_EMAIL))
            if existing.scalar_one_or_none() is not None:
                print(f"Seed skipped: demo user '{DEMO_EMAIL}' already exists.")
                return

            demo_user = User(
                full_name=DEMO_NAME,
                email=DEMO_EMAIL,
                password_hash=await hash_password(DEMO_PASSWORD),
                is_verified=True,
            )
            db.add(demo_user)
            await db.flush()

            work = Category(user_id=demo_user.id, name="Work", color="#3B82F6")
            study = Category(user_id=demo_user.id, name="Study", color="#8B5CF6")
            personal = Category(user_id=demo_user.id, name="Personal", color="#10B981")
            db.add_all([work, study, personal])
            await db.flush()

            today = date.today()
            sample_todos = [
                Todo(
                    user_id=demo_user.id,
                    category_id=study.id,
                    title="Complete PostgreSQL Technology Guide",
                    description="Finalize DDL, DML, indexing, triggers, and screenshots.",
                    status="in_progress",
                    priority="high",
                    due_date=today + timedelta(days=3),
                ),
                Todo(
                    user_id=demo_user.id,
                    category_id=study.id,
                    title="Design A2 Database Poster",
                    description="Export print-ready PDF with architecture diagram and app screenshot.",
                    status="pending",
                    priority="medium",
                    due_date=today + timedelta(days=5),
                ),
                Todo(
                    user_id=demo_user.id,
                    category_id=work.id,
                    title="Configure Nginx Reverse Proxy & Certbot SSL",
                    description="Deploy todoapp.dynv6.net with HTTPS and systemd service.",
                    status="pending",
                    priority="high",
                    due_date=today + timedelta(days=6),
                ),
                Todo(
                    user_id=demo_user.id,
                    category_id=work.id,
                    title="Set Up Alembic Async Migrations",
                    description="Create initial tables, updated_at trigger, and category view.",
                    status="completed",
                    priority="high",
                    due_date=today - timedelta(days=1),
                ),
                Todo(
                    user_id=demo_user.id,
                    category_id=personal.id,
                    title="Renew Library Books",
                    description="Return or renew database systems textbook before penalty.",
                    status="pending",
                    priority="low",
                    due_date=today - timedelta(days=2),  # Overdue sample task
                ),
                Todo(
                    user_id=demo_user.id,
                    category_id=None,  # Uncategorized sample task
                    title="Record 4-Minute Project Demo Video",
                    description="Show CRUD, search/filter, reports, and live pgAdmin updates.",
                    status="pending",
                    priority="medium",
                    due_date=today + timedelta(days=7),
                ),
            ]
            db.add_all(sample_todos)
            await db.commit()

            print("Database seeded successfully!")
            print(f"  Demo Login Email   : {DEMO_EMAIL}")
            print(f"  Demo Login Password: {DEMO_PASSWORD}")
            print("  Created 3 categories and 6 sample todos.")
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(seed())