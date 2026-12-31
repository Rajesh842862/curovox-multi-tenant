# Curovox MultiTenant Project Context

## Current reference

Curovox MultiTenant is a local portfolio, learning, and demonstration project. It is
not intended for hospital, clinic, or real clinical deployment. Preserve security,
tenant isolation, data integrity, and the approved compatibility behavior.

This document describes the current source tree and manifests. Historical phase
evidence, test counts, screenshots, unresolved investigations, and pending work are
recorded in `docs/IMPLEMENTATION_PLAN.md`; historical entries there must not be
interpreted as permission to start the pending Phase 06.

- Current GitHub branch: `multi-tenant`
- Repository layout: separate `backend/` and `frontend/` packages
- Root package manager: none
- Application tables: exactly four, totaling 44 columns
- `ncb_esp`: preserved live event table; do not mutate it during investigation
- Demo Mode: removed from current source
- Latest Presence investigation: the original post-restart failure was not reproduced;
  the suspected namespace/readiness race remains unconfirmed and no fix was
  implemented by that investigation

## Approval and safety rules

Read this document, `docs/REQUIREMENTS.md`, and `docs/IMPLEMENTATION_PLAN.md` before
implementation or phase work. Ask for explicit approval before changing requirements,
packages, schema, business logic, authentication/session policy, tenant isolation,
architecture, UI, alert/audio behavior, phase status, destructive operations,
commits, pushes, or deployment.

Do not place credentials, raw cookies/tokens, passwords, database contents, or
sensitive hospital information in source, logs, screenshots, or documentation.
Browser verification must use real visible navigation from the application entry
page. Use Playwright MCP and Chrome DevTools MCP for browser work; use MySQL MCP only
for authorized local database operations.

## Architecture

```text
MariaDB
  ├─ clients
  ├─ users
  ├─ user_sessions
  └─ ncb_esp live event table
          |
          v
backend/server.ts
  ├─ Express application and protected HTTP APIs
  ├─ TenantMonitoringEngine and ordered polling
  ├─ authenticated /monitor namespace
  ├─ authenticated /presence namespace
  └─ bounded audio/TTS recovery
          |
          v
frontend/src
  ├─ SessionProvider and session lifecycle
  ├─ PresenceBridge
  ├─ shared tenant monitoring lifecycle
  ├─ React Query management/report requests
  └─ Curovox light/dark theme and Ant Design management shell
```

The default Socket.IO namespace is explicitly rejected. Only `/monitor` and
`/presence` are supported application namespaces. `/presence` carries presence
state and authorization notifications only; it never carries alerts or audio.
`/monitor` carries tenant-authorized alert snapshots, alert events, reset
notifications, and audio-ready/error notifications.

In development, Vite proxies `/api`, `/audio`, and `/socket.io` to the backend.
The frontend derives its configured application base path from
`VITE_APP_BASE_PATH`; the documented production base is `/curovox/`.

## Package manifests and versions

The manifests and lockfiles are authoritative. The current declared package
families are:

### Frontend

- React `^19.2.0`, React DOM `^19.2.0`
- Vite `^7.3.1`, `@vitejs/plugin-react` `^5.1.1`
- TypeScript `~5.7.0`
- React Router DOM `^7.13.1`
- Ant Design `6.7.2` and `@ant-design/icons` `6.3.4`
- TanStack Query `5.108.4` and TanStack Virtual `^3.13.23`
- Socket.IO Client `^4.8.3`
- Axios `^1.13.6`, Swiper `^12.1.2`, ApexCharts `^5.10.6`
- Tailwind CSS `^4.1.18`, Lucide React `^0.577.0`
- PapaParse `^5.5.3`, React Toastify `^11.0.5`, Sonner `^2.0.7`
- React Intersection Observer `^10.0.3`

`@playwright/test` is intentionally absent. Browser verification uses Playwright MCP
and Chrome DevTools MCP. No frontend automated test framework is installed.

### Backend

- Express `^5.2.1`, Socket.IO `^4.8.3`, CORS `^2.8.6`
- `mysql2` `^3.17.2`, dotenv `^17.3.1`
- Zod `4.6.7`, bcryptjs `3.0.3`, Helmet `8.3.0`
- Express Rate Limit `8.7.5`
- Pino `10.4.0`, Pino HTTP `11.0.0`, Pino Pretty `13.2.0`
- node-cron `4.6.0`, `@inquirer/prompts` `8.8.1`
- Edge TTS `^1.2.12`, Kokoro `1.2.1`, Transformers `3.8.1`
- TypeScript `^7.0.2`, tsx `^4.23.1`, Vitest `5.1.2`
- Supertest `7.3.2` and the relevant type packages

Backend scripts are `dev`, `build`, `typecheck`, `test`, `start`, and
`super-admin`. The source-defined backend regression inventory contains 29
permanent tests across `backend/tests/`. The latest execution result must be taken
from an approved verification run, not inferred from this inventory.

## Directory structure

```text
backend/
  app/                 Express composition and health endpoints
  auth/                Authentication types, repository, service, validation/tests
  clients/             Client repository and validation
  config/              Database, environment, logger, paths, TTS configuration
  controllers/         Report and weekly-report transport controllers
  dashboard/           Super Admin dashboard repository
  database/            Three-table schema script
  middleware/          Session, CSRF, authorization, API error handling
  realtime/            Socket.IO server and root namespace policy
  reporting/           Report repository, service, validation, types
  routes/              Auth, client, user, reports, reset, audio, dashboard, unknown events
  runtime/             Lifecycle, readiness, startup/shutdown coordination
  scripts/             Super Admin CLI
  service/             Tenant engine, alert state, audio queue, TTS, MP3 handling
  session/             Session repository/service, monitoring and presence namespaces
  tests/               29 permanent Vitest regression tests
  unknownEvents/       Read-only unknown-event repository and classification
  users/               User repository and validation
  server.ts            Runtime startup, polling, Socket.IO, shutdown

frontend/
  src/
    api/               Configured API client, cookies, error responses
    auth/              Login routes and rate-limit state
    components/        Monitor, audio, reports, management, navigation, theme UI
    context/            Session, alert, monitoring, theme, React Query providers
    dashboard/          Dashboard view modules
    pages/              Login, admin, clients, users, reports, unknown events
    reporting/         Report formatting
    types/              Shared frontend and management types
    App.tsx            Client/Super Admin Live Monitor composition
    main.tsx           Provider and router entry point
```

## Frontend routes and navigation

Routes are defined in `frontend/src/Layouts/RootLayout.tsx`:

- `/login` — fixed Client User login
- `/super-admin` — fixed Super Admin login
- `/` — authenticated Live Monitor; Super Admin uses the management shell
- `/form` — authenticated Client User date-range report form
- `/reports` — authenticated Client User generated reports
- `/dashboard` — authenticated Client User dashboard
- `/admin` — Super Admin dashboard
- `/admin/clients` — client management
- `/admin/users` — user management and derived presence
- `/admin/unknown-events` — read-only Super Admin unknown events
- `/admin/reports` — Super Admin report overview
- `/admin/reports/form` — embedded Super Admin date-range form
- `/admin/reports/generated` — embedded Super Admin generated report
- `*` — Not Found page

`/demo-mode` is not a current route. The Demo Mode page, endpoint, navigation,
badge, and shortcut were removed; historical records remain untouched.

## Authentication and sessions

`POST /api/auth/login` accepts either fixed Client User credentials
(`mode: "client"`, client code, email, password) or fixed Super Admin credentials
(`mode: "super_admin"`, email, password). The server validates role, password hash,
user status, client status, and client association. Login is rate-limited.

Protected sessions are stored in `user_sessions`. The browser receives an
HttpOnly session cookie and a CSRF cookie/token pair for state-changing requests.
Session tokens are hashed before storage. Sessions have the approved seven-day
validity, no inactivity auto-logout, and no silent extension. Session restore uses
`GET /api/auth/me`; profile, logout, Force Logout, revocation, password reset, user
deactivation, client deactivation, and expiry are server-side boundaries.

Socket clients receive explicit session-ended reasons for expiry, revocation,
inactive users/clients, and logout. Session-generation guards prevent delayed
callbacks from an older login from affecting a newer session. Session-ended state
takes precedence over Audio Locked and Code Blue visuals.

## HTTP API inventory

Registered by `backend/app/createApp.ts` and the route modules:

- `GET /` — compatibility health JSON
- `GET /health/live` — liveness
- `GET /health/ready` — readiness; returns `503` until database, schema, tenant
  monitoring, polling, and shutdown state are ready
- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/auth/profile`
- `POST /api/auth/logout`
- `POST /api/auth/users/:userId/force-logout`
- `GET /api/report`
- `GET /api/weekly/report`
- `GET /api/admin/dashboard`
- `GET /api/admin/dashboard/clients`
- Client management under `/api/admin/clients`
- User management under `/api/admin/users`
- Read-only unknown-event endpoints under `/api/admin/unknown-events`
- `POST /api/reset-alerts`
- Protected audio files under `/audio/:file`

Management routes require a valid session and Super Admin authorization where
applicable. Report, reset, audio, user, and client authorization is enforced on
the server; browser filtering is never an isolation boundary.

## Socket.IO namespaces

### `/presence`

`PresenceBridge` creates one authenticated presence socket for the current identity.
The namespace revalidates the session during handshake and initialization, tracks
ready client-user sockets in memory, and sends `presence-changed` only to ready
Super Admin sockets. The Users API derives `online` and `onlineUsers` from this
ready socket set; online status is not persisted.

Presence handles session revocation, Force Logout, password reset, user/client
deactivation, authorization changes, expiry, temporary database failures, and
cleanup. Temporary-unavailable notifications use a controlled reconnect path.

### `/monitor`

`connectMonitorSocket` creates one authenticated monitoring socket with a
tab-specific `monitorTabId`. Client Users are scoped automatically to their
authenticated client. Super Admins select one active client per browser tab.
Every delivery revalidates the session, active client, selected tenant, socket
generation, and authorization immediately before emitting.

The namespace supports `select-client`, `existing-alerts`, `new-alert`,
`alert-audio-ready`, `server-error`, `reset-alerts`, `monitoring-unavailable`,
`monitoring-temporary-unavailable`, and `session-ended`. It disconnects or
invalidates sockets on session, user, or client revocation.

The default/root namespace is deliberately rejected by
`backend/realtime/rootNamespacePolicy.ts`.

## Monitoring, alert state, and audio

`TenantMonitoringEngine` restores and polls `ncb_esp` in ascending `sno` order,
resolves active tenants server-side, preserves the cursor on database failure, and
maintains process-local tenant active state. Calling, Emergency, and Code Blue are
start events; Cancel, Acknowledged, and Reset are end events.

Physical event identity includes room, floor, tower, location, place type, and
case-insensitive device type. The complete tenant-scoped identity is the resolved
tenant (`client_code`, represented in process state by its authorized `clientId`)
plus that physical source identity: tower, floor, location, room, place type, and
device type. `eventIdentity()` builds the physical-source key; `TenantAlertState`
partitions those keys by resolved client ID, so identical room/device labels in
different tenants cannot collide. Same-source events replace or close the matching
active alert. Code Blue, Emergency, and Calling retain their approved priority.

The bounded audio queue generates validated MP3 files using Edge TTS first and
Kokoro fallback. Audio is tenant-authorized, protected, atomically published, and
never delivered to unknown or inactive tenant events. The frontend owns playback
priority, System Ready sequencing, Emergency siren sequencing, Code Blue visuals,
Audio Locked fallback, stale callback guards, and reconnect snapshot
reconciliation.

The authenticated Client User monitoring lifecycle is shared across Live Monitor,
Dashboard, date-range form, and generated reports. Normal navigation keeps one
tenant-scoped socket, alert state, audio controller, and unlock state. Login
remains silent. Automatic unlock uses the real playback result; the original Audio
Locked screen and manual Enable Audio button remain the fallback on Live Monitor.
Super Admin monitoring is separate in scope: one explicitly selected active
tenant per browser tab, with alert/audio state and reset operations limited to
that selected tenant.

## Reports and CSV

Client and Super Admin report controllers query only authorized tenant events.
Generated reports include historical context through the requested end date so a
call opened before the selected range can pair with a later terminal event.
Weekly reports cover today and the preceding six calendar days.

Report processing preserves strict date validation, source identity, escalation,
terminal statuses, counts, virtualized table presentation, and CSV export. Unknown
events are excluded from monitoring, active state, audio, TTS, sockets, reports,
and reset operations.

## Unknown Events

`/admin/unknown-events` is a Super Admin-only read-only investigation surface.
Records are classified from current client state:

- Missing: `NULL`, empty, or whitespace-only `client_code`
- Invalid: non-empty code unmatched to a client
- Inactive: code matching an inactive client

Events matching active clients are excluded. The surface supports server-side
pagination/search/filtering and read-only details. It never assigns, edits,
deletes, replays, or mutates `ncb_esp`.

## Database

The approved database has exactly four application tables and 44 columns:

| Table | Columns |
|---|---:|
| `clients` | 9 |
| `users` | 10 |
| `user_sessions` | 8 |
| `ncb_esp` | 17 |

`clients.client_code` is unique and read-only after creation. Users belong to a
client unless they are Super Admins. Sessions reference users and retain lifecycle
status/reason fields. `ncb_esp` retains its original 17-column live event shape,
nullable indexed `client_code`, ingestion compatibility, and historical rows.

`docs/DATABASE_SETUP.sql` documents the complete four-table setup and includes
read-only verification queries. `backend/database/schema.sql` creates only the
three multi-tenant tables and assumes `ncb_esp` already exists. Neither script
adds audit tables or sample data automatically.

The `fk_users_client` and `fk_user_sessions_user` foreign keys are verified as
`ON UPDATE RESTRICT` and `ON DELETE RESTRICT` in both the local MariaDB and live
MySQL databases. Existing `ncb_esp` historical records remain preserved.

## Verification and limitations

Approved frontend checks are `npm run lint`, `npx tsc --noEmit`, and `npm run
build` from `frontend/`. Approved backend checks are `npm run typecheck`, `npm run
build`, and `npm test` from `backend/`. Documentation-only work must not start
services, trigger alerts, or modify the database.

The current backend source contains 29 permanent regression tests. The frontend
has no repository test runner. Browser verification requires Playwright MCP and
Chrome DevTools MCP and must cover approved navigation, authorization, responsive
layouts, light/dark themes, and screenshots when UI changes.

Known limitations:

- Existing dependency audit findings require a separate security/package decision.
- The frontend retains the known TanStack Virtual React Compiler warning and large
  production chunk warning.
- Some externally hosted login slider images can fall back when blocked locally.
- Genuine audible output and some browser autoplay behavior are environment
  dependent.
- The Presence-after-backend-restart failure was not reproduced in the controlled
  investigation. Transient Socket.IO transport errors were observed, but both
  presence and monitoring recovered. The suspected permanent namespace-handshake
  failure remains unconfirmed, and no fix was implemented.
