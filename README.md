# TaskFlow (`todo_app_fastapi`)

A full-stack, production-ready **Todo & Task Management** web application built for **IT304061 Database Implementation (Group Assignment 2 – Deliverable 3)**.

It pairs a normalized **3NF PostgreSQL** database with a **100% async FastAPI** REST API (`SQLAlchemy 2.0 + asyncpg + Alembic + aiosmtplib`) and a strongly typed **React 19 + TypeScript + Tailwind CSS v4** frontend.

* **Repository:** https://github.com/dehemi2001/todo_app_fastapi.git
* **Production Domain:** https://todoapp.dynv6.net

---

## Features

* **Normalized PostgreSQL Schema (3NF):** 4 related tables (`users`, `auth_tokens`, `categories`, `todos`) with `TIMESTAMPTZ`, `CHECK`, `UNIQUE`, and foreign-key constraints (`ON DELETE CASCADE` / `ON DELETE SET NULL`), 5 indexes, an auto-updating `updated_at` trigger (`trg_todos_updated_at`), and a reporting view (`v_todos_with_categories`).
* **Full CRUD on Tasks & Categories:** Create, read, partially/fully update (`PATCH`), and delete tasks and color-coded categories with strict per-user isolation.
* **Search, Multi-Filter & Sort:** Wildcard-escaped `ILIKE` search across title and description; filter by `status`, `priority`, `category_id`, or `uncategorized`; sort by `created_at`, `due_date` (`NULLS LAST`), or logical `priority` (`high → medium → low` via SQL `CASE`).
* **PostgreSQL Summary & Analytics (`/analytics`):** Live SQL aggregation (`COUNT`, `SUM(CASE ...)`, `LEFT OUTER JOIN`, `GROUP BY`, `CURRENT_DATE`) displaying completion rate, KPI cards, clickable category progress bars, priority distribution, and an overdue tasks spotlight.
* **Complete Authentication & Account Lifecycle:**
  * Registration with Gmail SMTP email verification (`aiosmtplib` + terminal fallback in dev)
  * Verified login with `PyJWT` Bearer tokens & thread-offloaded `bcrypt` hashing
  * Forgot & reset password via single-use expiring tokens
  * Profile display name update & **verified email address change** (`pending_email` + 1-hour confirmation link + cancel option)
  * **Danger Zone account deletion** with password confirmation, PostgreSQL `ON DELETE CASCADE`, and full disk media cleanup
* **Async Image Uploads (Avatars & Task Attachments):** Drag-and-drop or file picker supporting JPEG, PNG, and WEBP (max 5 MB), validated via actual file magic bytes, streamed in 64 KB chunks, stored with UUID filenames, automatic orphan cleanup on replace/delete, and a click-to-zoom lightbox preview.
* **Input Validation & Clear Errors:** Pydantic v2 server validation with standardized `{ detail, errors: [{ field, message }] }` responses plus client-side validation and toast notifications.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Database** | PostgreSQL 16, SQLAlchemy 2.0 Async, `asyncpg`, Alembic (async migrations) |
| **Backend** | Python 3.12+ (developed on 3.14), FastAPI, Uvicorn, Pydantic v2, `PyJWT`, `bcrypt`, `aiosmtplib` |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, React Router v7, Axios, Lucide Icons |
| **Production** | Ubuntu Linux, `systemd` + Uvicorn (`127.0.0.1:8006`), Nginx (SPA + `/media/` + `/api/` proxy + rate limiting), Certbot SSL |

---

## Project Structure

```text
todo_app_fastapi/
├── .github/
│   └── workflows/
│       └── deploy.yml             # GitHub Actions CI/CD (build, verify, rsync & VPS restart)
├── README.md
├── .gitignore
├── backend/
│   ├── alembic.ini
│   ├── alembic/
│   │   ├── env.py                 # Async Alembic runner reading app.config.settings
│   │   └── versions/              # 4 chained migrations (tables, trigger/view, media, email-change)
│   ├── app/
│   │   ├── main.py                # FastAPI app, lifespan, CORS, error handlers, /api/health, /media
│   │   ├── config.py              # Pydantic BaseSettings reading .env & building asyncpg URL
│   │   ├── database.py            # Async engine pool, AsyncSessionLocal, Base, get_db
│   │   ├── models.py              # SQLAlchemy ORM models (User, AuthToken, Category, Todo)
│   │   ├── schemas.py             # Pydantic v2 request/response schemas & validators
│   │   ├── security.py            # Thread-offloaded bcrypt, PyJWT, HTTPBearer, get_current_user
│   │   ├── email_service.py       # Async Gmail SMTP (verification, password reset, email change)
│   │   ├── media_service.py       # Magic-byte image validation, 5 MB chunked upload & cleanup
│   │   ├── seed.py                # Idempotent async demo seed script (python -m app.seed)
│   │   └── routers/
│   │       ├── auth.py            # Auth, profile, avatar, email change & delete account
│   │       ├── categories.py      # Category CRUD
│   │       ├── todos.py           # Todo CRUD, search/filter/sort & todo image upload
│   │       └── reports.py         # PostgreSQL summary aggregations
│   ├── database/
│   │   └── init.sql               # Standalone PostgreSQL DDL (tables, indexes, trigger, view)
│   ├── .env.example
│   └── requirements.txt
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.ts
    ├── .env.example
    ├── .env.production            # Production VITE_API_BASE_URL=/api loaded by `npm run build`
    ├── public/
    │   └── favicon.svg
    └── src/
        ├── App.tsx
        ├── types/index.ts
        ├── utils/helpers.ts
        ├── api/                   # axios.ts, authApi.ts, categoriesApi.ts, todosApi.ts, reportsApi.ts
        ├── context/               # AuthContext.tsx, ToastContext.tsx
        ├── components/            # AuthLayout, Navbar, ProtectedRoute, SummaryReport, CategoryManager,
        │                          # FilterBar, TodoCard, TodoModal, ConfirmModal
        └── pages/                 # LoginPage, RegisterPage, VerifyEmailPage, VerifyEmailChangePage,
                                   # ForgotPasswordPage, ResetPasswordPage, DashboardPage,
                                   # AnalyticsPage, SettingsPage
```

---

## Database Schema Summary (3NF)

1. **`users`** — `id`, `full_name`, `email` (`UNIQUE`), `pending_email`, `password_hash`, `is_verified`, `avatar_url`, `created_at` (`TIMESTAMPTZ`)
2. **`auth_tokens`** — `id`, `user_id` (`FK → users.id ON DELETE CASCADE`), `token` (`UNIQUE`), `token_type` (`CHECK IN ('verify_email', 'reset_password', 'change_email')`), `expires_at` (`TIMESTAMPTZ`), `used`
3. **`categories`** — `id`, `user_id` (`FK → users.id ON DELETE CASCADE`), `name`, `color`, `UNIQUE(user_id, name)`
4. **`todos`** — `id`, `user_id` (`FK → users.id ON DELETE CASCADE`), `category_id` (`FK → categories.id ON DELETE SET NULL`), `title`, `description`, `status` (`CHECK`), `priority` (`CHECK`), `due_date`, `image_url`, `created_at`, `updated_at`
5. **Trigger & View:**
   * `trg_todos_updated_at` (`BEFORE UPDATE ON todos`) invokes `set_updated_at()` to refresh `updated_at` automatically.
   * `v_todos_with_categories` (`LEFT JOIN`) exposes todos alongside their category names and colors.

*(Both Alembic migrations and the standalone SQL script [`backend/database/init.sql`](backend/database/init.sql) stay 100% in sync. Use Alembic migrations for running the application, or `init.sql` for standalone PostgreSQL inspection in `pgAdmin`.)*

---

## Running Locally from Scratch

### Prerequisites
* **Python 3.12+** (tested on Python 3.14)
* **Node.js 20+** & **npm**
* **PostgreSQL 16** (with `pgAdmin` or `psql`)

### 1. Clone the Repository
```bash
git clone https://github.com/dehemi2001/todo_app_fastapi.git
cd todo_app_fastapi
```

### 2. Create the PostgreSQL Database
Open **pgAdmin** or `psql` and create an empty database:
```sql
CREATE DATABASE todo_app_fastapi;
```

### 3. Configure & Run the Backend
```bash
cd backend
python -m venv venv

# Git Bash on Windows:
source venv/Scripts/activate
# (On Linux/macOS use: source venv/bin/activate)

python -m pip install --upgrade pip
pip install -r requirements.txt
```

Create `backend/.env` from `backend/.env.example`:
```bash
cp .env.example .env
```

Generate a strong JWT secret key:
```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Update `backend/.env` with your local values:

| Variable | Purpose |
| :--- | :--- |
| `APP_ENV` | `development` (enables `/docs`) or `production` (disables `/docs`) |
| `DB_HOST` / `DB_PORT` | PostgreSQL server address (`localhost`) and port (`5432`) |
| `DB_NAME` | Database name (`todo_app_fastapi`) |
| `DB_USER` / `DB_PASSWORD` | PostgreSQL role username and password (URL-encoded automatically in `config.py`) |
| `SECRET_KEY` | Random secret used to sign `PyJWT` tokens |
| `SMTP_USER` / `SMTP_PASSWORD` | Gmail address and 16-character **Google App Password** *(leave blank in dev to log verification/reset links to the terminal)* |
| `EMAIL_FROM` | Display sender header, e.g. `"Todo App <your_email@gmail.com>"` |
| `FRONTEND_URL` | Base URL embedded inside verification and password reset links (`http://localhost:5173`) |
| `CORS_ORIGINS` | Comma-separated allowed browser origins |

Apply all Alembic migrations and seed the demo account:
```bash
alembic upgrade head
python -m app.seed
```

Start the FastAPI development server:
```bash
uvicorn app.main:app --reload --port 8000
```

Verify the database connection:
* Health check: `http://127.0.0.1:8000/api/health` → `{"status":"ok","database":"connected","environment":"development"}`
* Swagger UI: `http://127.0.0.1:8000/docs`

### 4. Configure & Run the Frontend
Open a second terminal:
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open **http://localhost:5173** and sign in with the seeded demo account (or click **"Fill demo login"** on the login screen):
* **Email:** `demo@example.com`
* **Password:** `DemoPassword123`

---

## API Endpoints Overview

| Group | Method & Path | Description |
| :--- | :--- | :--- |
| **System** | `GET /api/health` | Runs `SELECT 1` on PostgreSQL and returns DB status |
| **Auth** | `POST /api/auth/register` | Create unverified user & send Gmail verification link |
| **Auth** | `GET /api/auth/verify-email?token=` | Verify email & seed 3 default categories |
| **Auth** | `POST /api/auth/resend-verification` | Send fresh verification link (anti-enumeration) |
| **Auth** | `POST /api/auth/login` | Authenticate verified user & return JWT |
| **Auth** | `POST /api/auth/forgot-password` | Send 30-minute password reset link via Gmail |
| **Auth** | `POST /api/auth/reset-password` | Reset password with valid one-time token |
| **Profile** | `GET /api/auth/me` · `PATCH /api/auth/me` | View profile or update display name |
| **Profile** | `POST /api/auth/me/avatar` · `DELETE /api/auth/me/avatar` | Upload/replace or remove profile avatar |
| **Profile** | `POST /api/auth/change-password` | Change password after verifying current password |
| **Profile** | `POST /api/auth/request-email-change` · `DELETE` · `GET /api/auth/confirm-email-change` | Request, cancel, or confirm verified email change |
| **Profile** | `POST /api/auth/delete-account` | Permanently delete account, cascaded rows & media files |
| **Categories** | `GET`, `POST /api/categories` · `PATCH`, `DELETE /api/categories/{id}` | Full per-user category CRUD |
| **Todos** | `GET`, `POST /api/todos` · `GET`, `PATCH`, `DELETE /api/todos/{id}` | Full CRUD + search, multi-filter & sort |
| **Todos** | `POST`, `DELETE /api/todos/{id}/image` | Upload/replace or remove task attachment image |
| **Reports** | `GET /api/reports/summary` | PostgreSQL KPI counts, category progress & priority breakdown |

---

## Common Errors & How We Fixed Them

1. **`passlib[bcrypt]` failing on Python 3.13+/3.14 (`AttributeError: module 'bcrypt' has no attribute '__about__'`)**
   * **Fix:** Replaced unmaintained `passlib` with `bcrypt` directly, offloaded via `asyncio.to_thread` so hashing never blocks the FastAPI event loop.
2. **`psycopg` v3 async mode crashing on Windows (`ProactorEventLoop` incompatibility)**
   * **Fix:** Switched the async PostgreSQL driver to `asyncpg` (`postgresql+asyncpg://`) with `sqlalchemy[asyncio]`, which works smoothly on both Windows and Ubuntu.
3. **Alembic crashing when PostgreSQL passwords contain `@` (URL-encoded as `%40`)**
   * **Cause:** `config.set_main_option("sqlalchemy.url", ...)` parses `%` as INI interpolation syntax.
   * **Fix:** Passed `settings.database_url` directly into `create_async_engine(...)` inside `backend/alembic/env.py`.
4. **`asyncpg` error: `cannot insert multiple commands into a prepared statement` in Alembic migrations**
   * **Fix:** Split `CREATE FUNCTION`, `CREATE TRIGGER`, `DROP VIEW`, and `CREATE VIEW` into separate `op.execute(...)` calls.
5. **React 19 `StrictMode` consuming one-time email verification tokens twice in development**
   * **Fix:** Guarded `useEffect` in `VerifyEmailPage.tsx` and `VerifyEmailChangePage.tsx` with a `useRef` flag so the verification API is called exactly once per token.
6. **`422 Unprocessable Entity` on `multipart/form-data` image uploads in Postman**
   * **Cause:** Selecting a file in Postman `form-data` without entering the key name `file`.
   * **Fix:** Our global `RequestValidationError` handler immediately pinpoints `{"field": "file", "message": "Field required"}`; setting the form-data key to `file` (type `File`) resolves it.
7. **Production frontend showing `"Unable to reach the server"` after building on Windows Git Bash**
   * **Cause:** Running `VITE_API_BASE_URL=/api npm run build` inside Windows Git Bash (MSYS2) caused automatic POSIX-to-Windows path conversion, baking `C:/Program Files/Git/api` into the compiled JS bundle.
   * **Fix:** Added [`frontend/.env.production`](frontend/.env.production) (`VITE_API_BASE_URL=/api`), which Vite loads automatically on `npm run build` without inline shell variables — completely eliminating MSYS2 path mangling across Windows and Linux.

---

## Production Deployment Guide (Ubuntu + Nginx + Certbot)

Designed for an Ubuntu Linux server (1 GB RAM / 1 OCPU) running PostgreSQL, `systemd`, Nginx, and Certbot SSL for **`https://todoapp.dynv6.net`**.

### 1. Create the Production PostgreSQL Database
```bash
sudo -u postgres psql
```
```sql
CREATE USER todo_user WITH PASSWORD 'replace_with_strong_db_password';
CREATE DATABASE todo_app_fastapi OWNER todo_user;
\q
```

### 2. Clone & Set Up Backend
```bash
cd /home/ubuntu
git clone https://github.com/dehemi2001/todo_app_fastapi.git
cd /home/ubuntu/todo_app_fastapi/backend

python3 -m venv venv
source venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt

cp .env.example .env
nano .env
```

Set these production values in `backend/.env`:
```env
APP_ENV=production
DB_HOST=localhost
DB_PORT=5432
DB_NAME=todo_app_fastapi
DB_USER=todo_user
DB_PASSWORD=replace_with_strong_db_password
SECRET_KEY=<generated_via_secrets.token_urlsafe(48)>
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASSWORD=your_16_char_app_password
EMAIL_FROM="Todo App <your_email@gmail.com>"
FRONTEND_URL=https://todoapp.dynv6.net
CORS_ORIGINS=https://todoapp.dynv6.net
```

Secure `.env`, run migrations, and seed demo data:
```bash
chmod 600 /home/ubuntu/todo_app_fastapi/backend/.env
alembic upgrade head
python -m app.seed
```

### 3. Build the Production Frontend Bundle
`frontend/.env.production` automatically sets `VITE_API_BASE_URL=/api` during production builds so API requests go same-origin through Nginx (build locally or via GitHub Actions to avoid Node.js RAM usage on a 1 GB VPS):
```bash
cd frontend
npm ci
npm run build
```

### 4. Create the `systemd` Service (Port `8006`, Loopback Only)
```bash
sudo nano /etc/systemd/system/uvicorn_todoapp.service
```
```ini
[Unit]
Description=Uvicorn daemon for Todo App FastAPI backend
After=network.target postgresql.service

[Service]
User=ubuntu
Group=www-data
WorkingDirectory=/home/ubuntu/todo_app_fastapi/backend
Environment="PATH=/home/ubuntu/todo_app_fastapi/backend/venv/bin"
ExecStart=/home/ubuntu/todo_app_fastapi/backend/venv/bin/uvicorn \
    app.main:app \
    --host 127.0.0.1 \
    --port 8006 \
    --workers 1 \
    --proxy-headers \
    --forwarded-allow-ips="127.0.0.1"
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Enable and start the service:
```bash
sudo systemctl daemon-reload
sudo systemctl enable --now uvicorn_todoapp
sudo systemctl status uvicorn_todoapp
```

### 5. Set Directory Permissions for Nginx
```bash
mkdir -p /home/ubuntu/todo_app_fastapi/backend/media/avatars
mkdir -p /home/ubuntu/todo_app_fastapi/backend/media/todos
sudo chown -R ubuntu:www-data /home/ubuntu/todo_app_fastapi/backend/media
sudo chmod -R 775 /home/ubuntu/todo_app_fastapi/backend/media
sudo chmod 755 /home/ubuntu /home/ubuntu/todo_app_fastapi /home/ubuntu/todo_app_fastapi/backend /home/ubuntu/todo_app_fastapi/frontend
```

### 6. Configure Nginx Reverse Proxy + Static SPA + Auth Rate Limiting
```bash
sudo nano /etc/nginx/sites-available/todoapp
```
```nginx
limit_req_zone $binary_remote_addr zone=todo_auth_limit:10m rate=20r/m;

server {
    listen 80;
    server_name todoapp.dynv6.net;

    client_max_body_size 10M;

    # Uploaded user avatars & todo attachment images (served directly by Nginx)
    location /media/ {
        alias /home/ubuntu/todo_app_fastapi/backend/media/;
        try_files $uri =404;
        expires 7d;
        add_header Cache-Control "public, no-transform";
    }

    # Rate-limited authentication endpoints
    location /api/auth/ {
        limit_req zone=todo_auth_limit burst=20 nodelay;
        proxy_pass http://127.0.0.1:8006;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60;
    }

    # FastAPI REST API
    location /api/ {
        proxy_pass http://127.0.0.1:8006;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60;
    }

    # React SPA static bundle
    location / {
        root /home/ubuntu/todo_app_fastapi/frontend/dist;
        index index.html;
        try_files $uri $uri/ /index.html;
    }
}
```

Enable the site, verify config, and issue the SSL certificate with Certbot:
```bash
sudo ln -s /etc/nginx/sites-available/todoapp /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
sudo certbot --nginx -d todoapp.dynv6.net --non-interactive --agree-tos -m your_email@gmail.com
sudo systemctl reload nginx
```

Verify live deployment:
* Visit `https://todoapp.dynv6.net`
* Check `https://todoapp.dynv6.net/api/health` → `{"status":"ok","database":"connected","environment":"production"}`

---

## Automated CI/CD Pipeline (GitHub Actions)

Every push or pull request to `main` triggers [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml):

1. **`ci` Job (Runs on Push & PR to `main`):**
   * **Backend Verification:** Installs `backend/requirements.txt` on Python 3.12, compiles all Python modules (`compileall`), and validates that FastAPI's OpenAPI schema loads cleanly.
   * **Frontend Build:** Runs `npm ci && npm run build` on Node 22 (using `frontend/.env.production` → `/api`) and uploads `frontend/dist` as a workflow artifact.
   * Any TypeScript, Vite, or Python error fails the pipeline and blocks deployment.
2. **`deploy` Job (Runs on Push to `main` or Manual Trigger after `ci` passes):**
   * Downloads the built `frontend/dist` artifact and syncs it to the VPS via `rsync -az --delete --chmod=D755,F644` over SSH (zero Node.js runtime or build RAM used on the 1 GB VPS).
   * SSHs into the VPS to run `git pull --ff-only origin main`, `pip install -r requirements.txt`, `alembic upgrade head`, and `sudo -n systemctl restart uvicorn_todoapp`.
   * Probes `https://todoapp.dynv6.net/api/health` with retries to confirm the live service is healthy.

### Required GitHub Repository Secrets
Configure these under **Settings → Secrets and variables → Actions**:
* `VPS_HOST` — Server IP address or hostname
* `VPS_USER` — SSH username (e.g., `ubuntu`)
* `VPS_SSH_KEY` — Private SSH key authorized on the server

*(Ensure `rsync` is installed on the VPS and grant passwordless `systemctl restart uvicorn_todoapp` via `/etc/sudoers.d/uvicorn_todoapp` if the SSH user does not already have passwordless sudo.)*
