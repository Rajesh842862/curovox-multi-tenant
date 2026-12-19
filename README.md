# Curovox MultiTenant

Curovox MultiTenant is a local portfolio and learning project that extends the Curovox nurse-call monitoring application with multi-tenant client management, role-specific authentication, session management, tenant-scoped monitoring, reports, audio authorization, and Super Admin administration.

This project is intended for local development, demonstration, and portfolio use. It is **not** intended for hospital, clinic, or real clinical deployment.

## Repository structure

```text
backend/                 Express, Socket.IO, MariaDB, authentication, sessions, TTS
frontend/                React/Vite application
docs/                    Requirements, project context, implementation history, SQL setup
AGENTS.md                Repository and OpenCode working rules
```

This is a two-package application. There is no root package manager task runner.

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

## Database setup

The verified local database contains exactly four application tables and 44 columns:

| Table | Columns |
|---|---:|
| `clients` | 9 |
| `users` | 10 |
| `user_sessions` | 8 |
| `ncb_esp` | 17 |

Use `docs/DATABASE_SETUP.sql` when creating the complete database structure on a new local installation. Review it before execution and use a backup before changing an existing database.

`backend/database/schema.sql` creates the three multi-tenant tables and assumes the existing live `ncb_esp` table is already present. `ncb_esp` is a live event table; preserve its schema, data, ingestion compatibility, polling order, and event pairing.

No sample data is created automatically by the setup script.

## Create the first Super Admin

After configuring the backend database:

```powershell
cd backend
npm run super-admin
```

The CLI validates the input and stores only a bcrypt password hash. Do not insert plaintext passwords or copied password hashes manually.

## Development startup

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

```powershell
cd frontend
npm run build

cd ..\backend
npm run build
npm start
```

The production frontend base path is configured through `VITE_APP_BASE_PATH`; the documented deployment default is `/curovox/`.

## Verification commands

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

The backend package contains a test script, but the current repository snapshot does not contain automated `*.test.*` or `*.spec.*` files. `npm test` therefore reports that no test files were found. This is an accepted project limitation and must not be represented as a passing automated test suite.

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

- The current repository snapshot has no automated test files.
- Frontend lint retains the existing TanStack Virtual React Compiler warning.
- The frontend build retains the existing large-chunk warning.
- Some Client Login slider images are externally hosted and may fall back when the local browser environment blocks those hosts.
- Some historical documentation entries preserve their original phase checkpoint wording; the current source and the release-readiness sections should be treated as the current reference.

## Release branch policy

The release branch is intended to be `multi-tenant`. Do not commit directly to `main`, force-push, merge, or deploy without explicit approval. Before creating the branch, review the final Git inclusion/exclusion list and confirm that no environment files, credentials, generated artifacts, database records, backups, or sensitive screenshots are staged.
