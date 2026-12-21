# Curovox MultiTenant

Curovox MultiTenant is a local portfolio and learning project that extends the Curovox nurse-call monitoring application with multi-tenant client management, role-specific authentication, session management, tenant-scoped monitoring, reports, audio authorization, and Super Admin administration.

This project is intended for local development, demonstration, and portfolio use. It is **not** intended for hospital, clinic, or real clinical deployment.

The current release branch is `multi-tenant`. The application is a two-package repository: install and run the backend and frontend independently.

## Repository structure

```text
backend/                 Express, Socket.IO, MariaDB, authentication, sessions, TTS
frontend/                React/Vite application
docs/                    Requirements, project context, implementation history, SQL setup
AGENTS.md                Repository and OpenCode working rules
```

This is a two-package application. There is no root package manager task runner.

## Fresh clone setup

```powershell
git clone --branch multi-tenant <repository-url> "Curovox MultiTenant"
cd "Curovox MultiTenant"
```

There is no root `package.json`; do not run `npm install` from the repository root.

## Prerequisites

- Node.js compatible with the package lockfiles
- npm
- MariaDB/MySQL compatible with the verified local schema
- A database user with the required application permissions

## Installation

Install each package from its own directory:

```powershell
cd backend
npm install

cd ..\frontend
npm install
```

Do not install dependencies from the repository root.

## Environment configuration

Create local environment files from the safe templates:

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

Update the local values in `backend/.env`, especially:

- `DB_HOST`
- `DB_PORT`
- `DB_USER`
- `DB_PASS`
- `DB_NAME`
- `FRONTEND_URL`

Keep `backend/.env`, `frontend/.env`, and other environment files out of source control. Never place passwords, tokens, cookies, or private credentials in source, documentation, logs, or screenshots.

The frontend template contains the Vite server URL, Socket.IO path, application base path, development proxy settings, refresh interval, and session-warning configuration.

Run the environment-copy commands from the repository root (`Curovox
MultiTenant`). Run all subsequent npm commands from the package directory named
in the command block.

## Database setup

The verified local database contains exactly four application tables and 44 columns:

| Table | Columns |
|---|---:|
| `clients` | 9 |
| `users` | 10 |
| `user_sessions` | 8 |
| `ncb_esp` | 17 |

Use `docs/DATABASE_SETUP.sql` when creating the complete database structure on a new local installation. Review it before execution and use a backup before changing an existing database. `backend/database/schema.sql` is the executable three-table schema for `clients`, `users`, and `user_sessions`; it assumes the preserved `ncb_esp` table already exists. Do not run either script against a production database.

No sample data is created automatically by the setup script.

## Create the first Super Admin

After configuring the backend database:

```powershell
cd backend
npm run super-admin
```

The CLI validates the input and stores only a bcrypt password hash. Do not insert plaintext passwords or copied password hashes manually.

## Development startup

Run the following commands from the repository root in two separate terminals;
each terminal changes into the package directory before starting its service.

Run the backend and frontend in separate terminals:

```powershell
# Terminal 1
cd backend
npm run dev
```

```powershell
# Terminal 2
cd frontend
npm run dev
```

The normal development URLs are:

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:5000`

The Vite development proxy forwards API, audio, and Socket.IO requests to the backend.

## Production build and startup

Run the frontend build from `frontend/`, then the backend build and startup from
`backend/`:

```powershell
cd frontend
npm run build

cd ..\backend
npm run build
npm start
```

The production frontend base path is configured through `VITE_APP_BASE_PATH`; the documented deployment default is `/curovox/`.

## Current dependency and test baseline

The frontend uses React 19, Vite 7, TypeScript 5.7, React Router 7, Ant Design 6, TanStack Query 5, Socket.IO Client 4, Swiper 12, ApexCharts 5, Tailwind CSS 4, Axios, PapaParse, Sonner, and Lucide React. The backend uses Express 5, Socket.IO 4, MariaDB `mysql2`, Zod, bcryptjs, Helmet, Express Rate Limit, Pino/Pino HTTP, node-cron, Edge TTS, Kokoro, and the approved TypeScript tooling. Exact declared versions and lockfile resolutions are authoritative in `frontend/package.json`, `frontend/package-lock.json`, `backend/package.json`, and `backend/package-lock.json`.

`@playwright/test` is intentionally not a current dependency. Browser verification uses the OpenCode Playwright MCP and Chrome DevTools MCP, not a repository Playwright test runner. The frontend has no automated test package.

The backend contains **29 permanent Vitest regression tests** across the current `backend/tests/` files. The test command is:

Frontend:

```powershell
cd frontend
npm run lint
npx tsc --noEmit
npm run build
```

Backend:

```powershell
cd backend
npm run typecheck
npm run build
npm test
```

`npm test` is the backend manifest script for the 29 source-defined regression
tests. This documentation records the source inventory, not a new execution
result; run it from `backend/` in a permitted verification phase before treating
a new checkout as passing.

The documented package scripts match the current manifests:

| Package | Scripts |
|---|---|
| `frontend/` | `dev`, `build`, `lint`, `preview` |
| `backend/` | `dev`, `build`, `typecheck`, `test`, `start`, `super-admin` |

## Security and Git exclusions

The repository excludes:

- Environment files and credentials
- `credential.md` and local OpenCode MCP configuration
- Node dependency directories
- Build output and runtime caches
- Generated backend audio
- Logs and browser-testing artifacts
- UI verification screenshots unless intentionally curated outside the normal release workflow

Required static frontend audio and image assets remain source-controlled candidates. `backend/public/audio/.gitkeep` preserves the generated-audio directory without publishing generated recordings.

## Project documentation

- [`AGENTS.md`](AGENTS.md) — repository rules and safety requirements
- [`docs/PROJECT_CONTEXT.md`](docs/PROJECT_CONTEXT.md) — verified architecture and application behavior
- [`docs/REQUIREMENTS.md`](docs/REQUIREMENTS.md) — approved requirements and guardrails
- [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md) — implementation phases, verification evidence, limitations, and pending work
- [`docs/DATABASE_SETUP.sql`](docs/DATABASE_SETUP.sql) — complete four-table database setup
- [`backend/database/schema.sql`](backend/database/schema.sql) — three-table multi-tenant schema script

## Known limitations

- There is no frontend automated test suite; browser verification is performed through Playwright MCP and Chrome DevTools MCP.
- The current Presence-after-backend-restart investigation did not reproduce the original failure. The suspected namespace/readiness race remains unconfirmed, and no Presence fix was implemented.
- Frontend lint retains the existing TanStack Virtual React Compiler warning.
- The frontend build retains the existing large-chunk warning.
- Existing dependency audit findings remain unresolved and require a separate package/security decision.
- Some Client Login slider images are externally hosted and may fall back when the local browser environment blocks those hosts.
- Historical implementation and verification records in `docs/IMPLEMENTATION_PLAN.md` are evidence records, not permission to start a pending phase.

## Release branch policy

The release branch is intended to be `multi-tenant`. Do not commit directly to `main`, force-push, merge, or deploy without explicit approval. Before creating the branch, review the final Git inclusion/exclusion list and confirm that no environment files, credentials, generated artifacts, database records, backups, or sensitive screenshots are staged.
