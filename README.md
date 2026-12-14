# CricPulse Live Scorer — Cricket Score Tracker

A full-stack Cricket Score Tracking web application built with **Next.js (App Router)**, **MySQL**, **Prisma ORM**, and **Tailwind CSS**, featuring clean frontend & backend separation, mobile-number + password authentication, role-based access control, environment variable configuration, and a **single importable `.sql` database file**.

## Roles & Permissions

- **Public / Guest**: View ongoing & completed matches, squads, and full scorecards without logging in.
- **Player (`PLAYER`)**: Signs in with mobile number and password; views scorecards and can create a team at any time (automatically becoming its **Captain (`CAPTAIN`)**).
- **Team Captain (`CAPTAIN`)**: Manages teams they created, edits squad players, creates matches for their teams, and marks ball-by-ball scores **only** in matches involving teams they created.

## Architecture

- **Backend (`src/backend/` & `src/app/api/`)**:
  - `src/backend/env.ts` — Environment variable configuration (`DATABASE_URL`, `MYSQL_*`, `AUTH_SECRET`, `AUTH_COOKIE_NAME`, `NEXT_PUBLIC_*`)
  - `src/backend/auth.ts` — `scrypt` password hashing, HMAC-signed HTTP-only session cookies, and Captain/Player authorization helpers
  - `src/backend/prisma.ts` — Prisma Client singleton
  - `src/backend/cricketEngine.ts` — Transactional ball-by-ball scoring engine (runs, wides, no-balls, byes, leg-byes, wickets, strike rotation, maiden overs, innings/match completion, and deterministic Undo)
  - `src/app/api/*` — REST API endpoints (`/api/auth/login`, `/api/auth/register`, `/api/auth/logout`, `/api/auth/me`, `/api/health`, `/api/teams`, `/api/players`, `/api/matches`, `/api/matches/[id]/lineup`, `/api/matches/[id]/balls`, `/api/matches/[id]/undo`)
- **Frontend (`src/frontend/` & `src/app/`)**:
  - `src/frontend/api.ts` — Typed HTTP client talking strictly to backend REST APIs
  - `src/app/login/page.tsx` — Mobile number & password sign-in and account registration
  - `src/app/page.tsx` — Match Center dashboard
  - `src/app/teams/page.tsx` — Team & Player Squad manager
  - `src/app/matches/new/page.tsx` — Match setup & toss wizard
  - `src/app/matches/[id]/page.tsx` — Live ball-by-ball scorer (captain only), over tracker, full batting/bowling scorecards, fall of wickets, and ball log
- **Database (`database/cricket_tracker.sql` & `prisma/schema.prisma`)**:
  - Single importable MySQL dump file with schema + demo Captain/Player accounts, teams, players, and a live sample match.

## Setup Instructions

### 1. Import the Single Database File
Import `database/cricket_tracker.sql` into MySQL (via CLI, MySQL Workbench, or phpMyAdmin):

```bash
mysql -u root -p < database/cricket_tracker.sql
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` (already pre-created for local development) and update your MySQL & Auth values:

```env
DATABASE_URL="mysql://root:your_password@localhost:3306/cricket_tracker"
MYSQL_HOST="localhost"
MYSQL_PORT="3306"
MYSQL_USER="root"
MYSQL_PASSWORD="your_password"
MYSQL_DATABASE="cricket_tracker"
NEXT_PUBLIC_APP_NAME="CricPulse Live Scorer"
NEXT_PUBLIC_API_BASE_URL="/api"
AUTH_SECRET="replace-with-a-long-random-secret-key"
AUTH_COOKIE_NAME="cricpulse_session"
```

### 3. Install Dependencies & Generate Prisma Client
```bash
npm install
npm run prisma:generate
```

### 4. Run the Application
```bash
npm run dev
```
Open http://localhost:3000 in your browser.

### Seeded Demo Accounts (after importing SQL)
- **Captain (Mumbai Strikers)**: `9876543210` / `captain123`
- **Captain (Chennai Royals)**: `9876543212` / `captain123`
- **Player (Scorecard view only)**: `9876543211` / `player123`

---

## Hosting on Hostinger

This app requires a **Node.js server** (Next.js App Router + API routes + Prisma MySQL). Use either **Hostinger Cloud/Business Node.js Web App** or a **Hostinger VPS**. (Legacy PHP-only shared hosting is not supported.)

### Option A: Hostinger Cloud / Business (hPanel Node.js)
1. **Create MySQL Database**: In hPanel → **Databases → Management**, create a MySQL database and user (note the Hostinger prefix, e.g. `u123456_cricket`).
2. **Import SQL**: Open **phpMyAdmin** for that database. Remove or comment out the `CREATE DATABASE` and `USE` lines at the top of `database/cricket_tracker.sql`, then import the file.
3. **Deploy App**: In hPanel → **Websites → Node.js Web App**, connect your Git repository or upload the project (excluding `node_modules` and `.next`).
4. **Environment Variables**: Add these in hPanel Environment Variables:
   - `DATABASE_URL="mysql://DB_USER:DB_PASSWORD@localhost:3306/DB_NAME"`
   - `AUTH_SECRET="<long-random-secret>"`
   - `AUTH_COOKIE_NAME="cricpulse_session"`
   - `NEXT_PUBLIC_APP_NAME="CricPulse Live Scorer"`
   - `NEXT_PUBLIC_API_BASE_URL="/api"`
   - `NODE_ENV="production"`
5. **Build & Start**: Set Build Command to `npm run build` (runs `prisma generate && next build`) and Start Command to `npm run start`.

### Option B: Hostinger VPS (Ubuntu + PM2 + Nginx — Best for Live SSE)
1. Install Node.js 20+, MySQL 8, Nginx, and PM2 (`npm install -g pm2`).
2. Import the single SQL file directly:
   ```bash
   mysql -u root -p < database/cricket_tracker.sql
   ```
3. Configure `.env` with your production MySQL credentials and a strong `AUTH_SECRET`, then build and start:
   ```bash
   npm install
   npm run build
   pm2 start npm --name cricket-tracker -- start
   pm2 save
   ```
4. In your Nginx site config, proxy to `http://127.0.0.1:3000` and disable buffering for the live SSE stream:
   ```nginx
   location /api/matches/ {
     proxy_pass http://127.0.0.1:3000;
     proxy_http_version 1.1;
     proxy_set_header Host $host;
     proxy_set_header X-Forwarded-Proto $scheme;
     proxy_buffering off;
     proxy_cache off;
   }
   ```
