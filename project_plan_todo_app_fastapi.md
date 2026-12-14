# Project Plan: `todo_app_fastapi`

## 1. Project Overview
A full-stack, production-ready Todo & Task Management web application built for **IT304061 Database Implementation (Group Assignment 2 – Deliverable 3)**. It demonstrates a complete relational PostgreSQL database connected to a FastAPI REST API backend and a strongly typed React + TypeScript frontend, including full authentication with email verification and password reset via Gmail SMTP, Alembic database migrations, and Nginx/systemd deployment on Ubuntu.

### Tech Stack
* **Project Name:** `todo_app_fastapi`
* **Repository:** `https://github.com/dehemi2001/todo_app_fastapi.git`
* **Production Domain:** `https://todoapp.dynv6.net`
* **Backend:** Python 3.12+ (developed on Python 3.14), FastAPI (fully async), Uvicorn, SQLAlchemy 2.0 Async (`sqlalchemy[asyncio]`), `asyncpg`, **Alembic** (async schema migrations), Pydantic v2 (`pydantic-settings`, `email-validator`), **`PyJWT`**, **`bcrypt`** (offloaded via `asyncio.to_thread`), **`aiosmtplib`** (async Gmail SMTP)
* **Frontend:** React 18+, TypeScript, Vite, Tailwind CSS, React Router, Axios
* **Database:** PostgreSQL 16 (managed via Alembic migrations + `app/seed.py`, plus standalone `backend/database/init.sql` for raw SQL / `pgAdmin` documentation)
* **Email Service:** Gmail SMTP (`smtp.gmail.com`, port `587` TLS) using a 16-character **Google App Password** (with safe console-logging fallback when SMTP credentials are not configured)
* **Production Hosting:** Ubuntu Linux (1 GB RAM / 1 OCPU), PostgreSQL, `systemd` + Uvicorn (`127.0.0.1:8006`), Nginx reverse proxy + static SPA hosting, Certbot SSL (`todoapp.dynv6.net`)

> **Why `bcrypt` instead of `passlib` or Argon2?**
> `passlib` is unmaintained and incompatible with Python 3.13+/3.14 and modern `bcrypt >= 4.1`. Using `bcrypt` directly is compatible with Python 3.14 and uses ~4 KB RAM per hash (compared to ~64 MB default for Argon2), which is much safer on a shared 1 GB RAM VPS.

---

## 2. Assignment Requirements Checklist
Every feature below maps directly to the Deliverable 3 marking rubric:
- [ ] **Database:** PostgreSQL with at least two related tables (this project uses 4 related tables with foreign keys, constraints, indexes, a trigger, and a view).
- [ ] **Full CRUD:** Create, Read, Update, and Delete on the main entity (`todos`), plus full category management (`GET`, `POST`, `PATCH`, `DELETE`).
- [ ] **Search & Filter:** Search todos by title/description (`ILIKE`), filter by `status`, `priority`, and `category_id`, and sort by `due_date`, `created_at`, or `priority` (using SQL `CASE` priority ordering).
- [ ] **Summary / Report:** SQL aggregation report (`COUNT`, `GROUP BY`, `CASE`) displaying total tasks, completed/in-progress/pending/overdue counts, and breakdowns by category and priority.
- [ ] **Input Validation & Clear Errors:** Pydantic v2 validation on FastAPI + client-side validation in React TypeScript, returning structured, human-readable error messages.
- [ ] **Security & Config:** Zero hardcoded credentials. All secrets loaded from `.env` (`chmod 600` in production), with `.env.example` committed to the repository.
- [ ] **Documentation Readiness:** Clean structure, `GET /api/health` DB connectivity check, `database/init.sql`, Alembic migrations, and a complete `README.md` to support the *"Connecting the application"* guide chapter.

---

## 3. PostgreSQL Database Schema

Schema is managed by **Alembic migrations** (`backend/alembic/`) for dev/production and mirrored in **`backend/database/init.sql`** for standalone PostgreSQL setup and Deliverable 1/3 documentation.

### 3.1 `users`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` |
| `full_name` | `VARCHAR(100)` | `NOT NULL` |
| `email` | `VARCHAR(255)` | `UNIQUE NOT NULL` |
| `pending_email` | `VARCHAR(255)` | `NULL` |
| `password_hash` | `TEXT` | `NOT NULL` |
| `is_verified` | `BOOLEAN` | `DEFAULT FALSE NOT NULL` |
| `avatar_url` | `VARCHAR(255)` | `NULL` |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT CURRENT_TIMESTAMP NOT NULL` |

### 3.2 `auth_tokens`
Handles email confirmation and password reset links securely.
| Column | Type | Constraints |
| :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` |
| `user_id` | `INTEGER` | `NOT NULL REFERENCES users(id) ON DELETE CASCADE` |
| `token` | `VARCHAR(255)` | `UNIQUE NOT NULL` |
| `token_type` | `VARCHAR(20)` | `NOT NULL CHECK (token_type IN ('verify_email', 'reset_password', 'change_email'))` |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` |
| `used` | `BOOLEAN` | `DEFAULT FALSE NOT NULL` |

### 3.3 `categories`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` |
| `user_id` | `INTEGER` | `NOT NULL REFERENCES users(id) ON DELETE CASCADE` |
| `name` | `VARCHAR(50)` | `NOT NULL` |
| `color` | `VARCHAR(7)` | `DEFAULT '#3B82F6' NOT NULL` |
| *Constraint* | | `UNIQUE (user_id, name)` |

### 3.4 `todos` (Main Entity)
| Column | Type | Constraints |
| :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` |
| `user_id` | `INTEGER` | `NOT NULL REFERENCES users(id) ON DELETE CASCADE` |
| `category_id` | `INTEGER` | `REFERENCES categories(id) ON DELETE SET NULL` |
| `title` | `VARCHAR(150)` | `NOT NULL` |
| `description` | `TEXT` | `NULL` |
| `status` | `VARCHAR(20)` | `DEFAULT 'pending' NOT NULL CHECK (status IN ('pending', 'in_progress', 'completed'))` |
| `priority` | `VARCHAR(10)` | `DEFAULT 'medium' NOT NULL CHECK (priority IN ('low', 'medium', 'high'))` |
| `due_date` | `DATE` | `NULL` |
| `image_url` | `VARCHAR(255)` | `NULL` |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT CURRENT_TIMESTAMP NOT NULL` |
| `updated_at` | `TIMESTAMPTZ` | `DEFAULT CURRENT_TIMESTAMP NOT NULL` |

### Indexes, Trigger & View
*(Also directly supports Deliverable 1 – Section 9 "Extra operations")*
* **Indexes:**
  * `idx_todos_user_id` on `todos(user_id)`
  * `idx_todos_category_id` on `todos(category_id)`
  * `idx_todos_status` on `todos(status)`
  * `idx_auth_tokens_user_id` on `auth_tokens(user_id)` *(Note: `auth_tokens.token` already gets a unique B-tree index from `UNIQUE`)*
* **Trigger & Function:** `set_updated_at()` + `BEFORE UPDATE` trigger `trg_todos_updated_at` on `todos` to automatically set `NEW.updated_at = CURRENT_TIMESTAMP`.
* **View:** `v_todos_with_categories` joining `todos` with `categories` (`LEFT JOIN`) for convenient reporting and `pgAdmin` inspection.
* **Seed Data (`app/seed.py`):** Idempotent Python seed script (`python -m app.seed`) that creates a pre-verified demo user, default categories (`Work`, `Study`, `Personal`), and sample todos with valid `bcrypt` hashes.

---

## 4. Backend Specification (FastAPI)

### 4.1 Environment Variables (`backend/.env.example`)
Individual PostgreSQL fields are kept in `.env` (no duplicated `DATABASE_URL`). `config.py` dynamically builds the URL-encoded async SQLAlchemy connection string (`postgresql+asyncpg://...`) from these values.

```env
# Application Environment (development | production)
APP_ENV=development

# PostgreSQL Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=todo_app_db
DB_USER=postgres
DB_PASSWORD=your_postgres_password

# JWT Security (generate with: python -c "import secrets; print(secrets.token_urlsafe(48))")
SECRET_KEY=replace_with_a_strong_random_secret_key
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60

# Gmail SMTP (Use a 16-character Google App Password, NOT your regular Gmail password)
# Leave SMTP_USER / SMTP_PASSWORD blank in local dev to print links to the terminal instead
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASSWORD=xxxx_xxxx_xxxx_xxxx
EMAIL_FROM=your_email@gmail.com

# Frontend URL (for email links) & allowed CORS origins (comma-separated)
FRONTEND_URL=http://localhost:5173
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

### 4.2 Database Connection & Pool Settings
* SQLAlchemy 2.0 async engine (`create_async_engine`) uses `postgresql+asyncpg://` with `pool_pre_ping=True`, `pool_size=5`, `max_overflow=5`, and `expire_on_commit=False` on `async_sessionmaker` to handle idle reconnects cleanly and avoid lazy-load errors.
* Alembic (`backend/alembic/env.py`, async template) reads the same `settings.database_url` from `app.config` so migrations never hardcode credentials in `alembic.ini`.

### 4.3 Email Flow (Async Gmail App Password + Dev Fallback)
* Uses `aiosmtplib` + `email.message.EmailMessage` over `STARTTLS` on `smtp.gmail.com:587` for fully non-blocking async email delivery.
* Dispatched via FastAPI `BackgroundTasks` so API responses stay fast.
* **Fallback:** If `SMTP_USER` or `SMTP_PASSWORD` is empty or placeholder, logs the verification/reset URL cleanly to the server console instead of failing.
* **Account Confirmation Link:** `${FRONTEND_URL}/verify-email?token=<secure_token>` (expires in 24 hours, UTC `TIMESTAMPTZ`).
* **Password Reset Link:** `${FRONTEND_URL}/reset-password?token=<secure_token>` (expires in 30 minutes, UTC `TIMESTAMPTZ`).

### 4.4 API Endpoints

#### System
* `GET /api/health` — Executes `SELECT 1` on PostgreSQL and returns database connection status.

#### Authentication (`/api/auth`)
* `POST /api/auth/register` — Validates input, hashes password with `bcrypt`, creates unverified user, generates `verify_email` token, sends Gmail confirmation link.
* `GET /api/auth/verify-email?token=...` — Validates token (exists, unused, not expired in UTC), sets `is_verified = True`, marks token used, seeds 3 default categories (`Work`, `Study`, `Personal`) if none exist.
* `POST /api/auth/resend-verification` — Invalidates/creates a fresh verification link if the user exists and is not yet verified (returns a generic success message to avoid enumeration).
* `POST /api/auth/login` — Checks credentials and ensures `is_verified == True` (returns clear `403` error if unverified). Returns `PyJWT` access token + user info.
* `GET /api/auth/me` — Returns current authenticated user profile (including `avatar_url`).
* `PATCH /api/auth/me` — Updates the logged-in user's profile (`full_name`).
* `POST /api/auth/change-password` — Verifies current password and updates to a new strong password.
* `POST /api/auth/request-email-change` — Verifies current password, stores `pending_email`, and sends a 1-hour verification link to the new address.
* `DELETE /api/auth/request-email-change` — Cancels a pending email change request.
* `GET /api/auth/confirm-email-change?token=...` — Validates `change_email` token and switches `users.email` to the verified `pending_email`.
* `POST /api/auth/delete-account` — Verifies password, deletes user + all related rows via PostgreSQL `ON DELETE CASCADE`, and cleans up all uploaded avatar & todo images from disk.
* `POST /api/auth/me/avatar` — Uploads/replaces the logged-in user's profile avatar (JPEG/PNG/WEBP, max 5 MB).
* `DELETE /api/auth/me/avatar` — Removes the user's avatar and deletes the old file from disk.
* `POST /api/auth/forgot-password` — Generates `reset_password` token and sends reset link via Gmail (always returns a generic success message to avoid email enumeration).
* `POST /api/auth/reset-password` — Validates token, updates `password_hash`, marks token used.

#### Categories (`/api/categories`) *(Protected)*
* `GET /api/categories` — Lists categories belonging to the logged-in user.
* `POST /api/categories` — Creates a new category (`name`, `color`), prevents duplicate names per user (`409 Conflict`).
* `PATCH /api/categories/{category_id}` — Updates `name` and/or `color` for a category owned by the logged-in user, enforcing per-user uniqueness.
* `DELETE /api/categories/{category_id}` — Deletes category owned by the user (todos in it have `category_id` set to `NULL`).

#### Todos (`/api/todos`) *(Protected)*
* `GET /api/todos` — Lists user's todos (including joined category info) with query params:
  * `search` (matches title or description, case-insensitive `ILIKE`)
  * `status` (`pending` | `in_progress` | `completed`)
  * `priority` (`low` | `medium` | `high`)
  * `category_id` (integer)
  * `sort_by` (`due_date` | `created_at` | `priority`) & `order` (`asc` | `desc`) — `priority` sorted via SQL `CASE` (`high=3, medium=2, low=1`), `due_date` uses `NULLS LAST`.
* `GET /api/todos/{todo_id}` — Returns a single todo owned by the user.
* `POST /api/todos` — Creates a new todo with Pydantic validation; verifies `category_id` (if provided) belongs to the current user.
* `PATCH /api/todos/{todo_id}` — Updates fields (`title`, `description`, `status`, `priority`, `due_date`, `category_id`), verifies `category_id` ownership if provided; `updated_at` is refreshed automatically.
* `POST /api/todos/{todo_id}/image` — Uploads/replaces an attachment image on a todo owned by the user (JPEG/PNG/WEBP, max 5 MB).
* `DELETE /api/todos/{todo_id}/image` — Removes the todo's attachment image and deletes the old file from disk.
* `DELETE /api/todos/{todo_id}` — Permanently deletes the todo owned by the user (and cleans up its attached image from disk).

#### Reports (`/api/reports`) *(Protected)*
* `GET /api/reports/summary` — Runs PostgreSQL aggregation queries and returns:
  * `total_todos`
  * `completed_count`, `in_progress_count`, `pending_count`
  * `overdue_count` (`due_date < CURRENT_DATE AND status != 'completed'`)
  * `by_category`: list of `{ category_id, category_name, color, total, completed }` (includes uncategorized bucket if applicable)
  * `by_priority`: list of `{ priority, count }`

---

## 5. Frontend Specification (React + TypeScript + Vite)

### 5.1 Environment Variables (`frontend/.env.example`)
```env
# Local dev: http://localhost:8000/api
# Production (Nginx same-origin reverse proxy): /api
VITE_API_BASE_URL=http://localhost:8000/api
```

### 5.2 Core TypeScript Types (`src/types/index.ts`)
Define strict interfaces for:
* `User`, `AuthResponse`, `LoginPayload`, `RegisterPayload`
* `Category`, `CategoryCreate`, `CategoryUpdate`
* `Todo`, `TodoStatus`, `TodoPriority`, `TodoCreate`, `TodoUpdate`, `TodoFilters`
* `SummaryReport`, `CategoryReportItem`, `PriorityReportItem`
* `ApiErrorResponse`

### 5.3 Pages & Routes
* `/login` — Email/password login, link to Forgot Password & Register, resend verification option if unverified.
* `/register` — Full name, email, password, confirm password with clear inline validation.
* `/verify-email` — Reads `token` from query string, calls `GET /api/auth/verify-email`, displays success or expired state with link to login.
* `/forgot-password` — Email input to request a Gmail reset link.
* `/reset-password` — Reads `token` from query string, new password + confirm password form.
* `/` *(Protected Route)* — Main Dashboard:
  * **Header:** App title, user name, Logout button.
  * **Summary Report Panel:** KPI cards (Total, Pending, In Progress, Completed, Overdue) + Category Breakdown table/progress bars.
  * **Category Sidebar / Bar:** Filter by category + add/edit/delete categories.
  * **Search & Filter Bar:** Debounced search box, Status dropdown, Priority dropdown, Sort selector, Clear Filters button.
  * **Todo List & CRUD Modal:** Quick status toggle, Priority & Category badges, Due Date indicator (highlights overdue), Create/Edit modal with validation errors, Delete confirmation.

---

## 6. Project Folder Structure

```text
todo_app_fastapi/
├── .github/
│   └── workflows/
│       └── deploy.yml           # GitHub Actions CI/CD pipeline (build, verify, rsync & VPS restart)
├── project_plan_todo_app_fastapi.md
├── README.md
├── .gitignore                   # Includes .env, venv/, node_modules/, dist/, deployments.txt, *.docx
├── backend/
│   ├── alembic.ini              # Alembic config (URL injected dynamically in alembic/env.py)
│   ├── alembic/
│   │   ├── env.py               # Connects Alembic to app.config & app.models.Base.metadata
│   │   ├── script.py.mako
│   │   └── versions/            # Auto-generated & custom SQL migrations (trigger + view)
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py              # FastAPI instance, CORS, exception handlers, routers, /api/health
│   │   ├── config.py            # Pydantic BaseSettings reading .env & building database_url
│   │   ├── database.py          # SQLAlchemy 2.0 engine, SessionLocal, Base, get_db
│   │   ├── models.py            # SQLAlchemy ORM models (User, AuthToken, Category, Todo)
│   │   ├── schemas.py           # Pydantic v2 request/response schemas & validators
│   │   ├── security.py          # bcrypt password hashing, PyJWT encode/decode, get_current_user
│   │   ├── email_service.py     # Gmail SMTP sender + dev console fallback
│   │   ├── media_service.py     # Validated async image upload/delete (avatars & todo images)
│   │   ├── seed.py              # Idempotent demo seed script (python -m app.seed)
│   │   └── routers/
│   │       ├── __init__.py
│   │       ├── auth.py
│   │       ├── categories.py
│   │       ├── todos.py
│   │       └── reports.py
│   ├── database/
│   │   └── init.sql             # Standalone PostgreSQL DDL (tables, indexes, trigger, view)
│   ├── .env.example
│   └── requirements.txt
└── frontend/
    ├── index.html
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── .env.example
    ├── .env.production          # Production VITE_API_BASE_URL=/api loaded automatically by `npm run build`
    ├── public/
    │   └── favicon.svg
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── index.css
        ├── types/
        │   └── index.ts
        ├── api/
        │   ├── axios.ts         # Axios instance + JWT Authorization header interceptor
        │   ├── authApi.ts
        │   ├── categoriesApi.ts
        │   ├── todosApi.ts
        │   └── reportsApi.ts
        ├── context/
        │   └── AuthContext.tsx
        ├── components/
        │   ├── ProtectedRoute.tsx
        │   ├── Navbar.tsx
        │   ├── SummaryReport.tsx
        │   ├── FilterBar.tsx
        │   ├── CategoryManager.tsx
        │   ├── TodoCard.tsx
        │   └── TodoModal.tsx
        └── pages/
            ├── LoginPage.tsx
            ├── RegisterPage.tsx
            ├── VerifyEmailPage.tsx
            ├── VerifyEmailChangePage.tsx
            ├── ForgotPasswordPage.tsx
            ├── ResetPasswordPage.tsx
            ├── DashboardPage.tsx
            ├── AnalyticsPage.tsx
            └── SettingsPage.tsx
```

---

## 7. Production Deployment Architecture (Ubuntu + Nginx + Certbot)

Designed for a **1 GB RAM / 1 OCPU** Ubuntu VPS running PostgreSQL and multiple services behind Nginx:

* **Backend Service (`systemd` + Uvicorn):**
  * Runs from `backend/venv` with `--host 127.0.0.1 --port 8006 --workers 1 --proxy-headers --forwarded-allow-ips="127.0.0.1"`.
  * `After=network.target postgresql.service`, `Restart=always`, `RestartSec=5`.
  * Port `8006` stays bound to `127.0.0.1` only (no need to expose `8006` in `iptables`; only `80`/`443` are public).
  * Database setup on server: create PostgreSQL database & user → configure `backend/.env` (`chmod 600`) → `alembic upgrade head` → `python -m app.seed`.
* **Frontend Static Serving (Zero Node.js Runtime RAM):**
  * Build React production bundle with `VITE_API_BASE_URL=/api` (`npm run build` → `frontend/dist/`).
  * **Nginx** serves `frontend/dist/` directly at `/` with `try_files $uri $uri/ /index.html;` (for React Router routes like `/verify-email` and `/reset-password`), serves uploaded images at `/media/` (`alias /home/ubuntu/todo_app_fastapi/backend/media/;`), and proxies `/api/` to `http://127.0.0.1:8006`.
  * Single domain (`todoapp.dynv6.net`) + single **Certbot** SSL certificate (`certbot --nginx -d todoapp.dynv6.net`), eliminating cross-origin CORS issues in production.
  * **Nginx rate limiting (`limit_req_zone`)** on `/api/auth/` routes to protect login, registration, and password reset endpoints against brute-force abuse with zero extra Python RAM overhead.
* **Automated CI/CD (GitHub Actions — `.github/workflows/deploy.yml`):**
  * **CI gate (`ci` job):** Verifies backend Python compilation + OpenAPI load and builds `frontend/dist` (`npm ci && npm run build` using `frontend/.env.production`) on GitHub's runner.
  * **CD deploy (`deploy` job):** Syncs `frontend/dist` to the VPS via `rsync --delete`, runs `git pull --ff-only`, installs Python deps, applies `alembic upgrade head`, restarts `uvicorn_todoapp`, and verifies `https://todoapp.dynv6.net/api/health` using GitHub Repository Secrets (`VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`).

---

## 8. Step-by-Step Commit Roadmap

### Phase 1: Backend (Test Each Step in Postman → Commit)
1. **Commit 1 – Project Setup & Dependencies:** `.gitignore`, `backend/requirements.txt`, `backend/.env.example`, and local Python `venv` + PostgreSQL database creation (`todo_app_db`).
2. **Commit 2 – Core FastAPI & DB Health Check:** `app/config.py`, `app/database.py`, `app/main.py` (CORS, clean validation error handler, `GET /api/health` running `SELECT 1`) → test in Postman.
3. **Commit 3 – ORM Models, Alembic Migrations & `init.sql`:** `app/models.py`, Alembic setup + initial migration (4 tables, `TIMESTAMPTZ`, constraints, indexes, `updated_at` trigger, `v_todos_with_categories` view), and matching `backend/database/init.sql` → run `alembic upgrade head` & verify in `pgAdmin`.
4. **Commit 4 – Pydantic Schemas & Seed Script:** `app/schemas.py`, `app/security.py` (`bcrypt` + `PyJWT`), and `app/seed.py` (`python -m app.seed`) → verify seeded demo user/categories/todos in `pgAdmin`.
5. **Commit 5 – Authentication & Gmail SMTP:** `app/email_service.py` (Gmail SMTP + dev fallback) and `app/routers/auth.py` (register, verify-email, resend-verification, login, me, forgot-password, reset-password) → test full auth flow in Postman.
6. **Commit 6 – Categories API:** `app/routers/categories.py` (`GET`, `POST`, `PATCH`, `DELETE`, per-user isolation) → test in Postman.
7. **Commit 7 – Todos CRUD + Search, Filter & Sort:** `app/routers/todos.py` (full CRUD, `ILIKE` search, filters, SQL `CASE` priority sorting, category ownership checks) → test in Postman.
8. **Commit 8 – Summary Reports API:** `app/routers/reports.py` (`GET /api/reports/summary` with PostgreSQL aggregations) → test in Postman.

### Phase 2: Frontend & Deployment
9. **Frontend Scaffold & Auth Context:** Vite + React + TypeScript + Tailwind CSS, `types/index.ts`, Axios JWT interceptor, `AuthContext`.
10. **Auth Pages:** Login, Register, VerifyEmail, ForgotPassword, ResetPassword.
11. **Dashboard UI:** SummaryReport, CategoryManager, FilterBar, TodoCard, TodoModal, `DashboardPage`.
12. **Documentation & Deployment:** Complete `README.md`, end-to-end verification, and Ubuntu/Nginx/Certbot deployment.
