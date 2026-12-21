# Curovox MultiTenant Requirements

## Permanent project purpose

This is the user's personal local learning, development, demonstration, and portfolio project, not a clinical monitoring system or an intended hospital deployment. No clinical handover or hospital operational approval workflow is required. Preserve the approved authentication, authorization, tenant isolation, data integrity, and other technical requirements.

**Status:** Approved requirements; current implementation status and pending phase boundaries are tracked in `docs/IMPLEMENTATION_PLAN.md`. The original 12 implementation phases are historical records; Improvement Phase 06 remains pending and unauthorized.
**Captured:** 2026-12-04  
**Latest verification:** 2026-12-12; separate `/login` and `/super-admin` routes verified without changing the backend authentication boundary.
**Current application reference:** `docs/PROJECT_CONTEXT.md`

This document records the confirmed redesign requirements. It preserves the approved target behavior; implementation and verification claims belong in `docs/IMPLEMENTATION_PLAN.md`. Existing Curovox behavior remains the compatibility baseline unless a requirement below explicitly authorizes a change.

## Permanent user approval and decision rules

- Read `AGENTS.md`, `docs/PROJECT_CONTEXT.md`, `docs/REQUIREMENTS.md`, and `docs/IMPLEMENTATION_PLAN.md` at the beginning of every session and before each implementation phase.
- Use the OpenCode `question` tool whenever an important decision requires user input. Do not guess, and do not treat silence as approval. If the tool is unavailable, ask directly and wait.
- Ask before changing approved requirements, adding/removing features or packages, changing tables/columns, existing business logic, alert/audio behavior, authentication/session policy, tenant isolation, architecture, UI/layout/visual identity, pending requirements, destructive operations, phase progression, commits, pushes, or deployment.
- Questions must be simple and clear, explain relevant choices and tradeoffs, identify a recommended option with a short reason, and include a custom-requirement option. Do not ask again when the user has already decided unless circumstances materially change.
- Routine coding decisions inside approved requirements do not require repeated approval.

### UI approval requirement

For every new or substantially changed page, component, dashboard, modal, form, or other major UI:

1. Verify with Playwright and use Chrome DevTools where needed.
2. Check desktop, tablet, and mobile layouts.
3. Verify both light and dark themes and consistency with the existing Curovox visual identity.
4. Present actual screenshots or an accessible preview; never claim visual verification without browser evidence.
5. Ask: **“Are you satisfied with this UI, or would you like any changes?”**

Choices must be: **Approve UI — Continue implementation**, **Minor changes — Modify selected elements**, **Redesign UI — Change the layout or design**, and **Custom feedback — Enter my own requirements**. Repeat verification and approval after requested changes. UI work is incomplete until approved.

### Phase approval and completion

At the end of every phase, report completed tasks, changed files, tests, screenshots where applicable, known issues, pending tasks, security verification, and the next phase objective. Then ask whether to approve and start the next phase, fix issues, review details, or stop. Never start the next phase automatically.

A task is complete only when approved requirements are satisfied, required tests pass, important decisions are approved, UI approval is received when relevant, documentation is updated, and known limitations are reported. Approval never replaces technical testing or security verification.

## 1. Scope and principles

- Add client/user/session tenancy and Super Admin management to the existing Curovox application.
- Preserve existing alert ingestion, alert lifecycle, announcement text, TTS fallback, Code Blue, Audio Locked, reports, CSV export, and theme behavior unless explicitly adapted for authorized tenant scope.
- Authenticated Client User monitoring must remain continuous across Live Monitor, Dashboard, Date Range Form, and Generated Reports: preserve one tenant-scoped monitoring lifecycle, actual connection status, active-alert count, Calling/Emergency/Code Blue audio, and reconnection snapshot reconciliation without duplicate sockets or playback controllers. Code Blue audio continues on report surfaces while the current report page remains visible; the existing Client User fullscreen Code Blue visual remains on Live Monitor.
- Enforce tenant isolation in backend/database and Socket.IO paths; frontend filtering is never a security boundary.
- Use readable TypeScript, parameterized SQL, secure cookies, server-side authorization, and structured operational logging.
- Maintain exactly four application tables and 44 columns. Do not create `audit_logs`, `reset_logs`, a separate audit management module, or any other table/column without explicit approval.
- Retain Pino/Pino HTTP application logging and login/logout history in `user_sessions`; do not add audit tables or modules.
- Do not add packages, authentication schemes, or UI frameworks outside this document without approval.

## 2. Verified baseline versus target

### Historical pre-multitenant baseline

The following subsection records the original baseline before the approved implementation phases. It is historical context, not the current application state.

The existing repository is a two-package React/Vite + Express/Socket.IO application. The current local database inspection through read-only MySQL MCP returned:

- Database: `curovox_multi_tenant`
- Engine/version: MariaDB `10.4.32`
- Current tables: only `ncb_esp`
- Current columns: 17
- Current foreign keys: none
- Existing `ncb_esp.client_code`: nullable `VARCHAR(50)` with a non-unique BTREE index

The original source read and wrote `ncb_esp` and did not implement clients, users, sessions, login, authorization, or tenant-safe subscriptions.

### Confirmed target

The approved target contains exactly four tables and 44 columns:

1. New `clients`: 9 columns.
2. New `users`: 10 columns.
3. New `user_sessions`: 8 columns.
4. Existing `ncb_esp`: 17 columns, preserved.

The target schema was originally a planned state. It is now implemented and was verified locally as four tables and 44 columns; the live database remains protected by the read-only investigation and backup-first rules in `AGENTS.md`.

Changing `clients.client_code` after historical events have been recorded could make old `ncb_esp` rows ambiguous or misattribute reports, active state, audio, and resets. The user approved making `client_code` read-only after client creation.

## 3. Confirmed target database structure

### 3.1 `clients` — 9 columns

| Column | Type/rules |
|---|---|
| `id` | `INT`, primary key, auto increment |
| `client_code` | `VARCHAR(50)`, required, unique |
| `client_name` | `VARCHAR(150)`, required |
| `email` | `VARCHAR(255)`, nullable |
| `phone_number` | `VARCHAR(20)`, nullable |
| `address` | `TEXT`, nullable |
| `status` | `ENUM('active','inactive')`, default `active` |
| `created_at` | `DATETIME`, current timestamp |
| `updated_at` | `DATETIME`, automatic update |

Only `client_code` and `client_name` are mandatory business inputs.

### 3.2 `users` — 10 columns

| Column | Type/rules |
|---|---|
| `id` | `INT`, primary key, auto increment |
| `client_id` | `INT`, foreign key, nullable only for Super Admin |
| `name` | `VARCHAR(100)`, required |
| `email` | `VARCHAR(255)`, required |
| `password_hash` | `VARCHAR(255)`, required |
| `role` | `ENUM('super_admin','user')`, default `user` |
| `reset_permission` | `ENUM('allowed','blocked')`, default `blocked` |
| `status` | `ENUM('active','inactive')`, default `active` |
| `created_at` | `DATETIME`, current timestamp |
| `updated_at` | `DATETIME`, automatic update |

Rules:

- No username, profile-picture, online-status, or mandatory first-login-password-change columns.
- Multiple users are allowed per client.
- Client users must have a valid non-null `client_id`.
- Super Admin users must have `client_id = NULL`.
- Passwords must never be stored or logged in plaintext.
- Email uniqueness must be enforced within the applicable client scope and for the Super Admin scope. MariaDB nullable unique-key behavior must be handled deliberately because multiple `NULL` values are normally allowed.

### 3.3 `user_sessions` — 8 columns

| Column | Type/rules |
|---|---|
| `session_id` | `VARCHAR(128)`, primary key |
| `user_id` | `INT`, foreign key |
| `login_at` | `DATETIME` |
| `last_activity_at` | `DATETIME` |
| `expires_at` | `DATETIME`, login time plus 7 days |
| `logout_at` | `DATETIME`, nullable |
| `session_status` | `ENUM('active','logged_out','revoked','expired')`, default `active` |
| `logout_reason` | `VARCHAR(100)`, nullable |

Use cryptographically secure session tokens and store token hashes, never raw session tokens.

### 3.4 Existing `ncb_esp` — preserve 17 columns

| Column | Type |
|---|---|
| `sno` | `INT` |
| `room` | `VARCHAR(35)` |
| `floor` | `VARCHAR(20)` |
| `callType` | `VARCHAR(20)` |
| `device_type` | `VARCHAR(30)` |
| `card_number` | `VARCHAR(20)` |
| `location` | `VARCHAR(50)` |
| `tower` | `VARCHAR(20)` |
| `placeType` | `VARCHAR(30)` |
| `attended` | `VARCHAR(100)` |
| `date` | `DATE` |
| `time` | `TIME` |
| `time_of_DB` | `TIMESTAMP` |
| `emp_no` | `VARCHAR(100)` |
| `name` | `VARCHAR(100)` |
| `designation` | `VARCHAR(100)` |
| `client_code` | nullable `VARCHAR(50)` |

Preserve existing data, indexes, event ingestion compatibility, and human-readable event/status values. Do not add a separate unknown-events table or any additional table without approval.

## 4. Approved package direction

No packages are to be installed during requirements/planning.

### Approved package decisions

The current manifests contain the approved runtime, security, management, and
backend regression packages. Do not install packages during documentation work.
The current frontend intentionally does **not** contain `@playwright/test`;
browser verification uses the OpenCode Playwright MCP and Chrome DevTools MCP.
Exact current versions are authoritative in both package manifests and lockfiles.

Frontend, 4:

- `antd`
- `@ant-design/icons`
- `@tanstack/react-query`
- `dayjs`

Backend, 9:

- `bcryptjs`
- `helmet`
- `express-rate-limit`
- `zod`
- `cookie-parser`
- `pino`
- `pino-http`
- `node-cron`
- `@inquirer/prompts`

Development/testing:

- `vitest`
- `supertest`
- `@types/supertest`
- `@types/cookie-parser`
- `pino-pretty`

Reuse existing React, React Router, Axios, Express, mysql2, Socket.IO, dotenv, CORS, ApexCharts, PapaParse, Edge TTS, Kokoro, and tsx packages. Use Node.js built-in `crypto` for token generation/hashing. Do not add Redux, JWT, Prisma, Sequelize, Redis, or another UI framework without approval. Compatibility must be checked with Context7 before any future installation.

## 5. Super Admin creation CLI

Required command:

```text
npm run super-admin
```

Proposed implementation entrypoint: `backend/scripts/createSuperAdmin.ts`.

Use `@inquirer/prompts` for masked interactive inputs:

- Full name
- Email
- Password
- Confirm password

Use `bcryptjs` for hashing, `zod` for validation, `mysql2` for database access, and existing `tsx` for execution.

Acceptance rules:

- Validate email and password and require matching confirmation.
- Never print/log passwords or overwrite an existing account.
- Reject duplicate Super Admin email.
- Insert `client_id = NULL`, `role = super_admin`, `status = active`, `reset_permission = allowed`.
- Do not expose a public Super Admin registration endpoint.

### 5.1 Super Admin password policy

- Minimum 12 characters.
- Maximum 72 UTF-8 bytes to respect bcrypt's input limit; never silently truncate.
- Spaces, uppercase, lowercase, numbers, and special characters are allowed.
- Do not require arbitrary character-composition rules.
- Reject common and easily guessed passwords using the local application blocklist.
- Do not trim or otherwise modify entered passwords.
- Password confirmation is mandatory and validated during the interactive prompt.
- Apply this policy to future account creation, password change, and password reset flows. Existing password verification is not revalidated against this creation policy.

### 5.2 Interactive CLI validation and duplicate handling

- Validate full name, email, and password directly in the interactive prompt callbacks.
- Normalize email by trimming and lowercasing before availability checks and storage.
- Super Admin creation input must already be lowercase; uppercase input is rejected with a correction message rather than silently converted. Login input remains normalized consistently.
- Reject malformed email before querying the database.
- Check both active and inactive Super Admin accounts before the password prompt completes.
- Display `User already exists with this email address. Please enter a different email address.` for an existing Super Admin email.
- Require explicit `Create Super Admin account?` confirmation with a default of `No`.
- Preserve the final concurrency-safe database lock and duplicate check; never overwrite an existing account.

## 6. Authentication and login

Provide two independent login routes using the existing Curovox login design:

### Client Login

- Route: `/login`
- Client User mode is fixed; no Super Admin selector or link is displayed.

- Client code
- Email address
- Password

### Super Admin Login

- Route: `/super-admin`
- Super Admin mode is fixed; no Client User selector or link is displayed.

- Email address
- Password
- No client code

The backend must validate credentials, user status, client status, and client-code/user relationship. Successful Super Admin login redirects to the Super Admin Dashboard. Successful client-user login redirects to the authorized Live Monitor. The existing backend login API remains the authorization boundary; route visibility is not treated as security.

When the authoritative login rate limiter returns HTTP 429, both login routes display the server-provided retry time and a live `mm:ss` countdown, disable submission, and retain the absolute expiry across refresh and login-route navigation without changing rate-limit thresholds.

Before login, reuse the existing Curovox Navbar visual design, logo/branding, theme toggle, and fullscreen functionality. Hide authenticated-only navigation, reset controls, connection status, active count, reports, and logout. Do not open unauthorized Socket.IO alert subscriptions or start alert audio before authentication.

## 7. Session management

Use server-side sessions backed by `user_sessions`:

- Maximum validity is exactly 7 days from successful login.
- No inactivity-based automatic logout.
- No silent automatic extension.
- Refresh, browser close/reopen, and backend restart preserve a valid stored session.
- Use secure HttpOnly cookies, appropriate SameSite, and Secure cookies in production.
- Add CSRF protection for cookie-authenticated state-changing requests.
- Validate sessions for every protected API and authenticated Socket.IO connection.
- Use `node-cron` for expired-session maintenance, not as the primary authorization check.
- Enforce expiry server-side for already-connected Socket.IO sessions even when no new HTTP request occurs; do not rely solely on a frontend countdown or cron.
- Enforce Force Logout and user/client deactivation immediately for connected sockets, subscriptions, APIs, active state, and playback.

Warn 30 minutes before expiry with a non-blocking banner and countdown. Preserve critical alert visibility during the warning period, and never allow the warning UI to obscure Code Blue or other critical alerts. Provide **Sign In Again**. When authorization ends, show an explicit monitoring-stopped/session-ended message. Reauthentication creates a new seven-day session; it must not silently renew the old one.

Allowed logout reasons:

- `manual_logout`
- `force_logout`
- `password_reset`
- `user_inactive`
- `client_inactive`
- `session_expired`

## 8. Force Logout and continuity

Super Admin can revoke all active sessions for a selected user. Force Logout must:

- Revoke sessions in MariaDB.
- Notify all affected authenticated Socket.IO connections.
- Block subsequent protected API access.
- Stop unauthorized subscriptions and playback.
- Clear sensitive frontend state.
- Show an explicit monitoring-stopped/session-ended message.
- Permit sign-in again if the account and client are still active.

Session expiry and administrative logout must stop unauthorized access and present the approved explicit session-ended message. No clinical handover procedure is required for this local portfolio project.

## 9. Demo Mode Removal — Implemented and Confirmed

Demo Mode has been removed from the current application source and must remain
absent. This is a confirmed removal requirement, not a request to redesign or
retain a tenant-aware demo feature.

Future removal must cover:

- Frontend page, `/demo-mode` route, navigation links/buttons, Navbar badge, and `Alt+Shift+D` shortcut.
- `useDemoShortcut`, Demo Mode-specific components, styles, types, imports, state, and controls.
- Backend `POST /api/demo`, route registration, controller, request validation, types, services, and demo event insertion functionality.
- Unused imports/dependencies that are exclusively required by Demo Mode, without removing shared normal-application functionality.

Do not delete existing `ncb_esp` records, including previously inserted demo records. Preserve real event ingestion, Calling, Emergency, Code Blue, Cancel, Acknowledged, Reset, Live Monitor, priority, audio/TTS, Audio Locked, System Ready, siren, Socket.IO, reports/CSV, Navbar, and light/dark theme behavior. Do not retain or recreate a public demo endpoint for testing.

Removal verification must confirm that `/demo-mode`, `POST /api/demo`, and `Alt+Shift+D` no longer work; no Demo Mode buttons, badges, navigation links, imports, or production references remain; frontend lint/typecheck/build and backend typecheck/build pass; and isolated Vitest, Supertest, and Playwright regression tests show real alert processing is unaffected.

## 10. Super Admin Dashboard and management

Use Ant Design components with Curovox theme mapping:

- `Layout`, `Menu`, `Card`, `Table`, `Form`, `Input`, `Button`, `Select`, `Segmented`, `Modal`, `Tag`, `Alert`, `Tooltip`, `Dropdown`, `notification`, `Pagination`, `Skeleton`, and `Empty`.
- Ant Design supplies the components; all new UI must use the existing Curovox visual identity, including mapped colors, typography, spacing, borders, radii, shadows, hover states, and responsive behavior.
- Sidebar: Dashboard, Clients, Users, Live Monitor, Unknown Events, Reports.
- Summary cards: Total Clients, Active Clients, Total Users, Unknown Events.
- Client overview with relevant status information.
- Account actions: Change Password and Logout.
- Reuse existing ApexCharts where a chart is required.
- Existing theme changes must apply to Ant Design components, modal portals, and notification portals through ConfigProvider integration with `ThemeProvider`.
- Use the existing Curovox light/dark ThemeProvider and existing Navbar on the Login Page. Do not create a separate theme toggle, Demo Mode controls/badges in the redesigned Navbar, or an unnecessary redesign of the existing Live Monitor.

### Client Management

Permanent UI rules: use thin scrollbars across responsive surfaces, equal-height summary cards in each row, reusable Curovox status badges, and original Curovox table colors/interactions and button hover, active, focus, and disabled styling through the existing Ant Design theme context. Preserve approved component dimensions and layouts, inspect original source before introducing styles, and reuse this shared system in future phases.

Scrollbars appear only when necessary and retain the original Curovox accent and transparent track. Modal overflow scrolls internally as needed without unnecessary background page scrollbars.

Administrative table actions reuse semantic Curovox action styling: primary for viewing, warning for editing, danger for deactivation, and success for activation, with accessible contrast and consistent interaction states.

Super Admin can create, edit, view, search, filter active/inactive, activate/deactivate clients, and view each client's users. Deactivation revokes affected client-user sessions and blocks access. Historical alert records are never deleted.

Client code is read-only after creation. Deactivation requires confirmation, sets the client inactive, revokes associated active user sessions, disconnects affected authenticated sockets, and blocks inactive-client login; clients, users, and historical events are preserved. Reactivation does not restore revoked sessions or reactivate individually inactive users. No clinical handover or separate clinical approval is required in this local portfolio project.

### User Management

Super Admin can create/edit/view client users, filter by client, activate/deactivate users, allow/block reset permission, reset passwords, force logout all devices, and view derived online/offline status. Online/offline is derived from authenticated Socket.IO connections and is never stored in a separate database column. Reset-permission changes apply immediately without logout. Password reset hashes the new password and revokes existing sessions.

## 11. Multi-tenant Live Monitor

### Historical Phase 08 monitoring and audio baseline

The following original Phase 08 bullets preserve the historical Live Monitor-only
audio decision. They are superseded by the approved monitoring-continuity
correction below and must not be read as permission to remove continuity from
Client User report surfaces.

- Super Admin monitors one explicitly selected active client at a time. Client Users monitor only their authenticated client's data and never select a client manually.
- Audio initialization and unlocking are restricted to the authenticated, authorized Live Monitor. Super Admin must first select an authorized active client. Login, Dashboard, Clients, Users, Unknown Events, Reports, the Report Form, and every other non-monitoring page must show authorized content directly and must never initialize or play System Ready, alert voice, siren, or monitoring audio.
- Live Monitor attempts an automatic unlock on entry by starting real monitoring playback and using the actual `play()` result. Unlocked state is never assumed before playback succeeds. If the browser blocks playback, the original AUDIO LOCKED screen (Navbar, heading, subtitle, button, layout, typography, themes, responsiveness) appears and the manual ENABLE AUDIO button remains the fallback. There is no app-wide click-to-unlock listener, no premature unlocked state, and duplicate automatic attempts are prevented.
- The original Code Blue fullscreen appears only when an active Code Blue exists **and** monitoring audio is successfully unlocked. While audio is locked, the AUDIO LOCKED screen stays visible and the active Code Blue is not discarded. Unlocking then shows the Code Blue fullscreen and plays System Ready followed by the highest-priority active alert (including Code Blue) without overlap. No audio-locked controls appear inside the Code Blue overlay.
- Refresh and re-entry recheck real playback eligibility rather than trusting a stored flag: allowed with no alerts → idle screen; allowed with Calling/Emergency → alert grid; allowed with Code Blue → Code Blue fullscreen; blocked → AUDIO LOCKED. The unlock boolean is not persisted.
- System Ready plays once per successful monitoring audio initialization, only on the authorized Live Monitor, never overlapping alert voice or siren, followed by the latest highest-priority active alert. Playback errors are handled and stale callbacks are invalidated.
- Leaving Live Monitor stops playback and clears pending callbacks; returning rechecks eligibility and automatically unlocks again when the browser permits it, without forcing a manual unlock. System Ready must not overlap alert audio.
- Session revocation, expiry, user/client deactivation, and unauthorized client selection immediately stop monitoring and audio. The explicit session-ended state takes precedence over Audio Locked, Code Blue, and other monitoring visuals.
- Super Admin audio is limited to the selected client. Switching clients stops the previous client's audio, clears alert state, invalidates stale callbacks, and initializes only the newly selected client. Reset affects all active alerts of the authenticated user's client or the Super Admin's selected client, subject to server-side authorization and confirmation.
- The Super Admin Live Monitor selector row may include only the selected tenant's real-time active-alert count and the existing rectangular Reset Alerts control. The count uses active frontend state, clears on tenant switch, includes Calling/Emergency/Code Blue, and the reset confirmation identifies the selected tenant and states that other tenants are unaffected. These controls must not alter the original monitor grids, Code Blue design, Navbar, sidebar, slider, or Client User monitor.
- Client User monitoring must preserve the original Live Monitor layout and fullscreen Code Blue behavior. Super Admin monitoring must preserve the original single-alert and multiple-alert grid, ordering, sizing rules, responsive behavior, and latest Code Blue selection/display logic; only the Super Admin Code Blue container is confined to the available management content area so it cannot cover the NavBar, sidebar, or client selector. No additional Code Blue grids, counters, room indicators, tabs, carousels, or controls are introduced.
- Preserve alert priority (Code Blue, Emergency, Calling), Edge TTS primary with Kokoro fallback, pronunciation, siren sequencing, strict location matching, tenant audio isolation, MP3 validation, atomic publication, protected audio access, the separate authenticated presence-only namespace, and remove Demo Mode completely. These are approved target requirements, not evidence of implementation.

### Current approved monitoring continuity

- Client User monitoring is one authenticated, tenant-scoped lifecycle shared by
  Live Monitor, Dashboard, Date Range Form, and Generated Reports. Normal
  navigation preserves one authorized socket, alert state, audio controller, and
  unlock state; it must not create duplicate monitoring sockets or playback
  controllers.
- Client User Code Blue audio continues while report surfaces remain visible.
  The original fullscreen Code Blue presentation remains on Live Monitor.
- Super Admin monitoring remains selected-client scoped: one explicitly selected
  active tenant per browser tab. Switching selection clears the previous tenant's
  alert/audio scope and initializes only the newly selected tenant.
- Login remains silent. Automatic unlock uses the real playback result, and the
  original Live Monitor Audio Locked screen/manual Enable Audio fallback remains
  available.

Client users receive only their authorized client events. Super Admin may select a client and view that client's Live Monitor.

Tenant isolation is mandatory at:

1. Database query predicates.
2. Backend API authorization.
3. Socket.IO subscription/connection authorization.
4. In-memory active-alert state.
5. Audio generation and static audio delivery.
6. Report pairing/generation.
7. Reset operations.

Never trust a frontend-supplied `client_code` without checking the authenticated principal. Review existing room/device/audio identity keys for collisions across clients, locations, and devices. Preserve existing alert priority and lifecycle while adding tenant scope.

## 12. Unknown Events

Add a Super Admin-only Unknown Events page using `ncb_esp`:

- NULL `client_code`
- Empty `client_code`
- Unrecognized `client_code`
- Inactive `client_code`

Do not create `unknown_events`, silently discard events, assign them arbitrarily, or expose them to ordinary client users. Any client/device mapping must be authorized and verified.

## 13. Reports

Preserve existing report calculations, event pairing, date behavior, and CSV export. Add authorized client-wise filtering:

- Super Admin can select a client.
- Client users can access only their own client reports.
- Query-level authorization must precede report processing.
- Review date-range boundaries and room/device pairing collisions across clients.
- Any calculation change requires documented reason and approval.

## 14. Existing business logic to preserve

Before implementation, read and verify `docs/PROJECT_CONTEXT.md` against source. Preserve:

- Calling, Emergency, Code Blue, acknowledgement, cancel, reset, Bed Module, Toilet Module, Room/non-room announcements.
- Audio Locked/unlock/System Ready behavior, Emergency siren, Code Blue fullscreen, Edge/Kokoro fallback, queueing, and Socket.IO reconnect.
- Existing report generation, CSV export, idle screen, light/dark theme, responsive design, and Navbar behavior.

Tenant adaptation must be authorization-scoped and must not silently change announcement text or alert behavior. Known defects are documented separately and are not automatically approved requirements. Critical visual alert visibility while audio is locked requires explicit approval; session-warning UI must not obscure critical alerts.

## 15. Security and observability

Use:

- `bcryptjs` for password hashes.
- Helmet for HTTP headers.
- Express Rate Limit for authentication protection.
- Zod for backend input validation.
- Cookie Parser for session cookies.
- Pino/Pino HTTP for structured logs.
- Parameterized SQL.

Protect every authenticated API and Socket.IO path. Never log passwords, raw tokens, cookies, credentials, or sensitive hospital information. Never expose database credentials to the frontend.

No additional audit table or audit-management module is authorized.

## 16. MCP and verification

Use existing planned MCP servers only:

1. Playwright for isolated browser/UI verification.
2. Chrome DevTools for browser debugging/performance.
3. MySQL for authorized local read-only/approved database operations.
4. Context7 for package documentation and compatibility.

Future runtime testing must use isolated local test data and must not trigger real hospital alerts.

## 17. Testing requirements

Plan Playwright, Vitest, Supertest, and Chrome DevTools verification for:

- Super Admin CLI, duplicate email, Super Admin login, client login, invalid client code/credentials, inactive client/user.
- Password reset, reset permission, force logout across browsers.
- Fixed seven-day expiry, 30-minute warning, persistence, refresh/close/reopen, backend restart.
- API, Socket.IO, audio, reset, and report cross-client isolation.
- Unknown Events, client reports, existing alert lifecycle, Code Blue, Audio Locked/unlock.
- Light/dark theme, Navbar, responsive layouts, Ant Design portal theming.

## 18. Pending approval decisions

These are deliberately not resolved by this requirements document:

- Session history retention period.
- Critical alert visibility while audio is locked: resolved by the approved Phase 08 decision — the AUDIO LOCKED screen stays visible and the active Code Blue is preserved, then the Code Blue fullscreen appears once playback succeeds.
- Verified unknown-event escalation procedure.

No extra tables, columns, audit modules, or features may be added to resolve these without approval.

## 18A. Phase 09 Unknown Events

- The Super Admin-only Unknown Events page is read-only and uses current client status to classify `ncb_esp` records: `NULL`, empty, or whitespace-only codes are Missing Client Code; unmatched non-empty codes are Invalid Client Code; codes matching inactive clients are Inactive Client. Events matching active clients are valid tenant events and must not appear.
- The page provides backend summary totals, server-side search/filtering, date-range filtering, deterministic received-time pagination, a read-only event details modal, and DD-MM-YYYY plus 12-hour `hh:mm:ss AM/PM` presentation for original and database-received timestamps.
- Unknown events must never enter tenant monitoring, Socket.IO delivery, generated audio/TTS, active-alert state, or reset operations. No event record, schema, table, mapping, or client assignment may be changed in this phase.
- Phase 09 refresh strategy: React Query refreshes every 30 seconds while open and on window focus; no aggressive polling.

## 19. Final scope confirmation

| Requirement | Confirmed value |
|---|---|
| Application database tables | 4 |
| Total database columns | 44 |
| Current approved dependency direction | Existing package manifests and lockfiles |
| Frontend management packages | `antd`, `@ant-design/icons`, `@tanstack/react-query`, `dayjs` |
| Backend security/management packages | `bcryptjs`, `helmet`, `express-rate-limit`, `zod`, `cookie-parser`, `pino`, `pino-http`, `node-cron`, `@inquirer/prompts` |
| Backend regression packages | `vitest`, `supertest`, `@types/supertest`, `@types/cookie-parser`, `pino-pretty` |
| Browser verification | Playwright MCP and Chrome DevTools MCP; no `@playwright/test` |
| MCP servers | 4 |
| Original implementation phases | 12 (historical phase records) |
| Improvement phases | 6 |
| Current phase boundary | Improvement Phase 06 pending; do not start without approval and verification |
| Super Admin creation | `npm run super-admin` |
| Session validity | 7 days |
| Session expiry warning | 30 minutes |
| Inactivity logout | Disabled |
| Automatic session extension | Disabled |
| Force Logout | Required |
| UI components | Ant Design |
| Visual theme | Existing Curovox theme |
| Login Navbar | Existing Curovox Navbar |
| Demo Mode | Removal confirmed |
| `audit_logs` table | Rejected |
| `reset_logs` table | Rejected |
| Separate audit module | Rejected |
