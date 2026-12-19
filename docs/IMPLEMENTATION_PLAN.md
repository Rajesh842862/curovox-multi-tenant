# Curovox MultiTenant Implementation Plan

**Project context:** Personal local learning, development, demonstration, and portfolio project only; not intended for clinical use or hospital deployment. No clinical handover workflow or hospital operational approval is required. Security, tenant isolation, data integrity, and approved technical requirements remain mandatory.

**Status:** Phases 01–12 implementation and verification evidence are recorded as completed in this plan. Release preparation is pending separate Git approval.
**Captured:** 2026-12-04  
**Requirements:** `docs/REQUIREMENTS.md`  
**Current application reference:** `docs/PROJECT_CONTEXT.md`

Historical phase entries retain their original checkpoint wording and limitations. The consolidated phase summary and latest verification entries are the current reference. This plan is ordered to protect existing alert behavior and prevent tenant data leakage.

## Release-readiness reference

- The completed MultiTenant source is present in `backend/` and `frontend/`; no application source or database structure is being changed for release preparation.
- The current repository snapshot has no local Git commit history. This is an accepted release-preparation limitation; no history will be recreated.
- No automated test files are present. The backend `npm test` script remains documented and correctly reports that no test files were found.
- `AGENTS.md` is a repository instruction file and is intended to be included in the release. Local credentials, `.env` files, `credential.md`, `opencode.json`, runtime caches, generated audio, logs, build output, and browser artifacts remain excluded.
- The current root `README.md` is the operational starting point for future sessions; the three project documents remain the authoritative requirements and implementation-history references.

## Client Login slider enhancement

**Status:** Implemented and browser-verified; retained in the current source as an approved Client Login surface.

**Scope:** Add a client-only healthcare image slider beside the existing login form. The Super Admin login, NavBar, authentication/session behavior, shared monitor slider, backend, APIs, and database remain unchanged.

**Changed files:** `frontend/src/components/ClientLoginSlider.tsx`, `frontend/src/pages/LoginPage.tsx`, and `frontend/src/style/management.css`.

**Implementation:** Reused the eight existing healthcare image URLs and alt text with Swiper's default horizontal slide behavior, 5-second autoplay, looping, pagination, lazy subsequent images, eager first image, touch movement, image fallback, responsive client-only layout, eight headings rendered inside their corresponding slides, and reduced-motion autoplay handling. No custom effect, speed override, heading animation, dynamic heading state, or Swiper transform override is used.

**Verification:** Frontend TypeScript and production build pass. Lint passes with the pre-existing TanStack Virtual incompatible-library warning. Playwright verified Swiper's default `slide` effect, default transition duration, autoplay delay, loop, touch support, headings moving with their slides, reduced-motion behavior, validation errors, responsive layouts at all requested viewport sizes, and no horizontal overflow. Screenshots are stored directly in `ui-screenshots/` using `client-login-native-default-*` filenames.

**Known limitation:** The browser test environment blocked some external image hosts, so fallback rendering was observed for blocked images; source URLs were preserved and no production image URL was changed.

**Latest UI refinement:** Reduced the desktop inter-column gap, retained an approximate 55:45 split with responsive outer padding, optimized slider height below the NavBar, applied a 10px slider radius, refined responsive heading typography/wrapping and spacing above pagination, and limited the readability gradient to the lower heading area. Swiper behavior and all application functionality remain unchanged.

**Latest screenshots:** `ui-screenshots/client-login-spacing-dark-1440x900.png`, `ui-screenshots/client-login-spacing-light-1440x900.png`, `ui-screenshots/client-login-spacing-dark-390x844.png`, and `ui-screenshots/client-login-spacing-light-390x844.png`.

**Final layout refinement:** Added a centered 1600px maximum content container, responsive 24–64px desktop padding, 32–48px column gap, 1.4:1 landscape slider ratio, 12px radius, tablet stacking rules, mobile-landscape sizing, and balanced mobile spacing. The final viewport matrix was captured in both themes and packaged as `ui-screenshots/curovox-client-login-final-layout.zip`.

**Accessibility refinement:** Added only Swiper's official `A11y` module and non-visual slide/pagination labels in `frontend/src/components/ClientLoginSlider.tsx`; native animation, autoplay, loop, pagination, loading, reduced-motion behavior, and layout remain unchanged. TypeScript, lint, build, and browser accessibility smoke verification passed.

**Final equal-height alignment verification:** The scoped client-login CSS uses a content-sized CSS Grid row determined by the natural login card; the slider has no desktop intrinsic height or aspect-ratio constraint and stretches into the resulting row. The card remains `align-self: center` and is not stretched. Browser measurements matched height, top, and bottom edges at 1920×1080, 1440×900, 1366×768, and 1024×768 with 0px differences, including validation messages. Mobile remains stacked with independent slider/card heights and no horizontal overflow. Fresh evidence is in `ui-screenshots/client-login-equal-height-final-light-1440x900.png`, `ui-screenshots/client-login-equal-height-final-dark-1440x900.png`, and `ui-screenshots/client-login-equal-height-final-light-390x844.png`.

**Multi-resolution correction:** Added an explicit `max-content` desktop grid row and a position-relative slider wrapper with an absolutely positioned `inset: 0` Swiper viewport. The natural card height remains the only desktop row-height contributor; Swiper slides and images fill that height with `object-fit: cover`. Playwright measurements passed across Full HD, QHD, 4K, ultrawide, WQXGA, DCI 2K, laptop, tablet, and mobile matrices. Validation and an invalid-credentials error alert both preserved 0px alignment differences. Zoom-equivalent CSS viewport checks passed at 80–150%; the 200% equivalent correctly used the existing stacked mobile layout with normal vertical scrolling. Fresh multiresolution screenshots are stored as `ui-screenshots/client-login-multires-*.png`.

**Screen-space utilization refinement:** Capped the client-login container at 1320px, capped the card grid track at its actual 430px width, reduced the effective desktop gap to 32–40px, and added capped desktop-only responsive form rhythm through `clamp()` padding and field spacing. The natural card remains the height source and is never forced to viewport height; equal-height alignment and mobile layout remain intact. At 1440×900, visible gap decreased from 111.16px to 36px and top/bottom whitespace decreased from 178.46/190.48px to 155.36/167.37px. Fresh light/dark evidence is stored as `ui-screenshots/client-login-space-after-*.png`.

**Approved complete Client Login redesign:** Replaced the disconnected client slider/card presentation with one responsive `client-login-workspace`: a 60:40 split below the unchanged NavBar, immersive left Swiper panel, integrated right-side client portal form, security icon, portal label, supporting copy, authorized-access note, and copyright footer. Existing form logic, validation, auth/session behavior, theme system, images, headings, and native Swiper behavior remain preserved. Desktop, 2K, 4K, ultrawide, tablet, and mobile screenshots are packaged in `ui-screenshots/curovox-client-login-redesign-final.zip`.

**Dynamic viewport-height refinement:** Added only the conditional `auth-shell--client` class and client-scoped flex sizing. The unchanged NavBar retains its natural rendered height; the client main area flexes into the remaining shell space, and the existing unified workspace fills it with 12px top/bottom shell margins. Stacked tablet/mobile rules retain natural content height and scrolling. Browser measurements verified normal resizing from 1440×900 to 1920×1080 to 1366×768, fullscreen entry, validation errors, both themes, and all required desktop resolutions. The short-height desktop rhythm was tightened so 1280×720 also fits without scroll. Updated evidence is packaged in `ui-screenshots/curovox-client-login-dvh-final.zip`.

**Responsive width and mobile utilization refinement:** Expanded the client workspace ceiling from 1600px to 3200px for large monitors while preserving the 60:40 split and 460px form maximum. Large-monitor workspace widths measured 3200px at 5120×1440, 3840×2160, and 3440×1440, with balanced outer margins and no horizontal overflow. Mobile/tablet workspace width now uses the available content width with 12px tablet or 8px phone shell margins; 390px measured 364px, and mobile slider heights measured 210.8px, 194.4px, and 180px at 390/360/320px. Updated light/dark evidence is packaged in `ui-screenshots/curovox-client-login-width-final.zip`.

**Final responsive layout and border refinement:** Preserved the desktop flex-height 60:40 layout and changed only the client-scoped stacked breakpoints to equal CSS Grid rows (`repeat(2, minmax(0, 1fr))`) so the slider and login panel are exactly equal height on tablet/mobile while the natural page scrolls when content exceeds the viewport. Removed the conflicting short-height slider rule, retained unclipped validation/form content, and aligned the unified workspace border/shadow treatment with the existing Curovox navigation surface (`4px` radius and matching shadow). Final Playwright checks covered all requested desktop resolutions plus tablet/mobile portrait and landscape sizes, both themes, required-field validation, Swiper defaults, and overflow. Evidence is packaged in `ui-screenshots/curovox-client-login-final-refinement.zip`.

**Inner login card refinement:** Added a client-only `client-login-card` inside the existing right-side workspace. The existing intro, fields, button, validation/authentication alerts, and authorized-access note remain in order inside the card; a theme-aware divider separates the form from the authorized note, and only the copyright footer sits outside the card. The inner card is content-sized, centered, and keeps the existing form width where available. Final browser verification covered Full HD, QHD, 4K, ultrawide, laptop, tablet, mobile, small mobile, both themes, required-field validation, invalid-credentials alert, equal outer rows, no horizontal overflow, and unchanged Swiper parameters. Final evidence is packaged in `ui-screenshots/curovox-client-login-inner-card-final.zip`.

**Client heading reveal animation:** Added only a scoped CSS `clip-path` reveal to `.client-login-slider__caption`, triggered by Swiper's default `.swiper-slide-active` class. The heading reveals left-to-right over 900ms with a 200ms delay and cubic-bezier easing; the final state is fully visible. No Swiper options, image transitions, autoplay timing, pagination, headings, or layout were changed. Swiper MCP documentation confirmed the default React demo and `slideActiveClass` default (`swiper-slide-active`); `slideChangeTransitionStart` was inspected as the transition-start event, but no event handler was needed. Playwright verified all eight pagination transitions, autoplay loop progression, desktop/tablet/mobile screenshots, and reduced-motion behavior (animation disabled, heading immediately visible). Evidence is packaged in `ui-screenshots/curovox-client-login-heading-reveal.zip`.

**Mobile slider spacing fix:** Increased only the mobile (`max-width: 760px`) caption bottom offset from the existing 30px rhythm to 50px, producing a measured 20px gap before the unchanged pagination dots at 320px, 360px, 390px, 430px, and 760px widths. Desktop and tablet spacing remained unchanged; slider dimensions, heading animation, pagination styling/behavior, images, and autoplay were preserved. No new screenshots were required for this CSS-only correction.

## Post-Phase 12 monitoring continuity correction

**Status:** Implemented; refresh-lock correction verified by code review and frontend validation. Browser refresh evidence is limited by temporary fixture-session cleanup.

**Scope:** Correct Client User monitoring state and audio continuity across Live Monitor, Dashboard, Date Range Form, and Generated Reports without changing the database schema, report calculations, alert lifecycle, or tenant authorization.

**Root cause:** `frontend/src/context/AlertProvider.tsx` was globally mounted, but its monitoring socket effect depended on `pathname`. Route navigation therefore ran effect cleanup, disconnected the tenant socket, cleared the active-alert state, and recreated the connection. Separate pathname-dependent audio effects also invalidated unlock and playback state outside `/`.

**Approved behavior:** The shared provider now keeps one authorized Client User monitoring socket, alert snapshot, audio controller, and unlock state across normal navigation. Dashboard/report surfaces retain actual Navbar connection status and active count; Code Blue audio continues while the current report page remains visible, and the existing fullscreen Code Blue visual remains on Live Monitor. Super Admin monitoring remains selected-client scoped.

**Changed files:** `frontend/src/context/AlertProvider.tsx`, `frontend/src/components/AudioLockedState.tsx`, `frontend/src/components/DashBoard.tsx`, `frontend/src/components/Form.tsx`, and `frontend/src/components/Reports.tsx`.

## Refresh Audio Locked correction

**Root cause:** After refresh, `AlertProvider` correctly reset `isUnlocked` and retried autoplay. However, only Live Monitor rendered the existing Audio Locked fallback. Dashboard, Date Range Form, and Generated Reports rendered their normal content when autoplay rejected, so the locked state was invisible on those routes.

**Minimum fix:** Added `AudioLockedState`, which reuses the exact existing `idle-container`, `idle-text`, `enable-btn`, labels, and `enableAudio` handler for authenticated Client Users when the tenant socket is connected, audio is not checking, and `isUnlocked` is false. It replaces only the content below the existing Navbar and leaves Super Admin, socket lifecycle, alert state, playback priority, navigation, Code Blue, and report logic unchanged.

**Validation:** Frontend typecheck, lint, and production build pass; lint reports only the existing TanStack Virtual incompatible-library warning. Temporary browser verification credentials and users were removed; no `ncb_esp` rows or schema were changed. A fresh authenticated browser refresh screenshot could not be completed after the temporary session was invalidated during cleanup.

## Separate login route correction

**Status:** Implemented and browser-verified; historical entry retained after final implementation review.

**Scope:** Replace the pre-authentication segmented selector with fixed role-specific login routes while preserving the existing authentication API, session cookies, authorization, rate limiting, validation, and protected application routes.

**Routes:** `/login` renders only Client User fields and submits `mode: "client"`. `/super-admin` renders only Super Admin fields and submits `mode: "super_admin"`. Existing backend repository queries already enforce the role-specific credential boundary.

**Changed files:** `frontend/src/pages/LoginPage.tsx`, `frontend/src/Layouts/RootLayout.tsx`, `frontend/src/components/NavBar.tsx`, `frontend/src/components/SessionWarning.tsx`, and `frontend/src/auth/loginRoutes.ts`.

**Historical checkpoint:** The original entry requested explicit UI/final implementation approval. The implementation is retained in the current source; no database or package changes are required.

### Separate login route verification evidence

**Verification date:** 2026-12-12

- `/login` displayed only Client User fields: Client Code, Email Address, Password, visibility control, and Sign In. No Super Admin text or selector was present.
- `/super-admin` displayed only Email Address, Password, visibility control, and Sign In. No Client Code or Client User text was present.
- Required-field validation passed on both routes.
- Invalid credentials returned the existing generic error on both routes.
- A valid temporary Client User session navigated to `/`, restored on browser refresh, and showed the existing connected Live Monitor.
- A Client User visiting `/super-admin` was redirected to `/`; a valid temporary Super Admin session navigated to `/admin` and restored after refresh.
- Super Admin credentials submitted to `/login` with a client code were rejected; Client User credentials submitted to `/super-admin` were rejected.
- Client User logout returned to `/login`; Super Admin logout returned to `/super-admin` through the role-aware logout path.
- Fresh screenshots were captured for both routes in dark/light desktop, tablet, and mobile themes. Files are in the root `ui-screenshots/` folder using `login-separation-` filenames.
- Backend authentication tests passed: 10/10. Frontend typecheck/build and backend typecheck/build passed. Frontend lint passed with the existing TanStack Virtual warning.
- Temporary accounts and sessions were removed after testing. Final local counts showed zero `login.separation.*` users; `ncb_esp` was not modified.

**Remaining limitation:** Forced session expiry and account-deactivation redirects were not induced during this browser run; the existing session lifecycle and server-side revocation test suites remain unchanged and were not modified by this UI routing correction.

## Login rate-limit countdown correction

**Status:** Implemented and browser-verified; historical entry retained after final implementation review.

**Root cause:** The login UI displayed the backend's generic 429 message but discarded the response status and `Retry-After` header, leaving users without the authoritative retry time and leaving the button enabled.

**Minimum fix:** `SessionProvider` now preserves 429 status and `Retry-After` metadata. `LoginPage` converts the header to an absolute expiry timestamp, stores only that timestamp for refresh/navigation continuity, updates the compact existing Ant Design Alert every second, disables Sign In while active, and clears the message automatically at expiry. The alert is rendered immediately below the Sign In button in three lines. The existing `express-rate-limit` configuration already emits `Retry-After` through `standardHeaders: "draft-8"`; thresholds and backend authentication logic were not changed.

**Changed files:** `frontend/src/auth/loginRateLimit.ts`, `frontend/src/context/SessionProvider.tsx`, and `frontend/src/pages/LoginPage.tsx`.

**Verification:** A real HTTP 429 returned `Retry-After: 900` and `RateLimit: "5-in-15min"; r=0; t=900`. Both `/login` and `/super-admin` displayed the retry time, live countdown, and disabled Sign In below the button, with three-line text. Countdown persistence and decrement after browser refresh were verified across desktop, tablet, and mobile viewports in dark and light themes. Fresh screenshots for all 12 route/theme/viewport combinations were captured directly in `ui-screenshots/` with `login-rate-limit-below-button-` filenames. Frontend typecheck passed; frontend lint passed with the existing TanStack Virtual warning. The full 15-minute expiry and post-expiry successful-login path were not waited through in the browser run; the expiry cleanup is implemented from the absolute timestamp and successful authentication remains covered by the backend suite. No project configuration, schema, or package changes were made.

## Monitoring session-ended toast correction

**Status:** Implemented; authenticated multi-account browser reproduction remains pending authorized test credentials.

**Root cause:** During normal logout, the backend correctly revoked the previous session and emitted `manual_logout` to sockets associated with that session before the logout response returned. The frontend still considered the old session generation current, so `AlertProvider` treated the expected teardown as an unexpected session ending, stored the session-ended error, and `App` displayed it after a subsequent login. `PresenceBridge` also discarded the server reason and converted normal logout into `session_expired`.

**Minimum correction:** `AlertProvider` now treats only `manual_logout` as expected previous-session teardown, clears the previous monitoring/audio/error state, and leaves genuine expiry and authorization-revocation events on the existing session-ended path. `PresenceBridge` preserves the backend reason and ignores only `manual_logout`. Monitoring errors are cleared whenever authenticated identity scope changes, preventing stale state from crossing account or client transitions.

**Changed files:** `frontend/src/context/AlertProvider.tsx`, `frontend/src/components/PresenceBridge.tsx`.

**Verification:** Frontend typecheck, lint, and production build passed; lint retains only the existing TanStack Virtual warning. Backend typecheck/build passed. The complete backend suite passed (76 tests, 17 skipped). Playwright entered the application through `/` and reached `/login`; no source, database, configuration, or live alert data was modified. Authenticated 10-cycle same-user, same-client, cross-client, and cross-role browser verification could not be completed without authorized test credentials. No screenshots were required because the correction changes lifecycle behavior rather than visible layout.

## Cross-phase guardrails

- Read `AGENTS.md`, `docs/PROJECT_CONTEXT.md`, `docs/REQUIREMENTS.md`, and this plan at the start of every session and before each phase.
- Use the OpenCode `question` tool for important decisions and wait for explicit user approval. Never assume approval from silence; ask before changing requirements, scope, packages, schema, business logic, security/session rules, tenant isolation, architecture, UI, destructive operations, phase progression, commits, pushes, or deployment.
- For major UI work, complete Playwright/Chrome DevTools verification across desktop, tablet, mobile, and both themes, present screenshots or an accessible preview, and obtain explicit UI approval before marking the work complete.
- Future UI phases must reuse the existing Curovox/Ant Design theme context, thin scrollbars, equal-height summary cards within rows, reusable status badges, and original table and button interaction tokens. Preserve approved layouts and dimensions, and inspect original source before introducing visual styling.
- Scrollbars appear only when needed, remain thin, and follow the original theme accent and transparent track. Handle modal overflow internally without unnecessary background page scrollbars.
- Reuse semantic action-button styling in administrative tables: primary view, warning edit, danger deactivate, and success activate, with readable contrast and consistent interaction states.
- At each phase checkpoint, record completed tasks, changed files, tests, screenshots, known issues, pending tasks, security verification, and the next objective. Then wait for the user's phase decision before continuing.
- Read `AGENTS.md`, `docs/PROJECT_CONTEXT.md`, and `docs/REQUIREMENTS.md` before each phase.
- Do not start with UI filtering: tenant authorization must be designed at database/API/socket/state/audio/report/reset boundaries.
- Preserve existing event ingestion and `ncb_esp` compatibility.
- Use isolated local fixtures/test data; never use real hospital events for tests.
- Never log passwords, raw session tokens, cookies, database credentials, or sensitive hospital data.
- Use parameterized SQL, secure cookies, CSRF protection, validation, structured logs, and fail-closed authorization.
- Keep rollback scripts/backups for every schema or behavior change.
- Every rollback must fail closed: it must never restore unauthorized access to reports, audio files, live alerts, reset operations, protected APIs, or Socket.IO subscriptions. If secure rollback is unavailable, disable the affected new feature safely. Never bypass authentication or tenant isolation to make tests pass.
- Test existing Calling, Emergency, Code Blue, Audio Locked, TTS, report, CSV, and theme flows after each relevant phase.
- Do not mark a phase complete without acceptance evidence and regression results.

### Phase checkpoint decision

The phase cannot advance automatically. After reporting evidence, ask the user to choose one of: **Approve this phase and start the next phase**, **Fix remaining issues before continuing**, **Review implementation details**, or **Stop implementation for now**. A user approval does not replace required tests, security verification, or UI approval.

## Phase 01: Project preparation and package verification

**Status:** COMPLETED — verified and approved by user on 2026-12-04  
**Objective:** Prepare a controlled implementation baseline without installing or changing packages until approval.

**Dependencies:** Approved requirements and implementation approval.

**Files expected to change:** `frontend/package.json`, `frontend/package-lock.json`, `backend/package.json`, `backend/package-lock.json`, possibly package compatibility notes; no source changes until packages are approved.

**Database impact:** None.

**Tasks:**

- Verify current Node/npm/package-lock versions and existing package compatibility.
- Use Context7 to verify approved versions for Ant Design, React Query, dayjs, auth/security/logging packages, and test tools before installation.
- Add only the approved 19 packages after explicit phase approval.
- Add `super-admin` script placeholder only when the CLI phase begins.
- Confirm no Redux/JWT/ORM/Redis/UI framework is introduced.
- Establish test commands, isolated fixtures, environment strategy, and secret handling.
- Inventory all Demo Mode references for the approved removal work; do not delete source during planning.

**Security requirements:** No credentials in manifests or logs; dependency review and lockfile integrity.

**Test cases:** Clean install in isolated worktree; existing frontend lint/build/typecheck; existing backend typecheck/build; package import smoke tests.

**Acceptance criteria:** Approved package versions are documented, installs are reproducible, existing checks pass, and no existing behavior changes.

**Rollback plan:** Restore package manifests/lockfiles and remove only newly approved dependencies; do not alter application source. Rollback must not restore unauthorized reports, audio, alerts, resets, APIs, or sockets; if secure rollback is unavailable, disable the affected feature.

### Phase 01 verification evidence

**Verification date:** 2026-12-04  \
**Implementation status:** COMPLETED with user approval; Phase 02 not started.

**Environment and repository checks:**

- Node.js `v24.11.1`; npm `11.6.3`.
- Repository is on `main`; pre-existing working-tree state contained untracked `docs/` and no application-source diff.
- Frontend and backend remain separate packages; no root installation was performed.
- Four configured MCP servers were verified from `opencode.json`: Context7 documentation lookup, isolated Playwright, isolated Chrome DevTools, and local MySQL. A read-only MySQL `SELECT 1` check succeeded. No credentials are recorded here.

**Compatibility verification:**

- Context7/official package documentation confirmed Ant Design ConfigProvider theming, React Query React 18+/19 compatibility, bcryptjs hashing APIs, Helmet Express middleware, Express Rate Limit Node/Express support, Pino/Pino HTTP middleware, node-cron scheduling, Inquirer masked prompts, Playwright, Vitest, and Supertest usage.
- npm metadata confirmed engine/peer compatibility with Node 24.11.1, React 19.2.4, Vite 7.3.7, Express 5.2.1, TypeScript 7.0.2, and existing `@types/node`.
- No approved package was present before installation. No `--force`, `--legacy-peer-deps`, automatic upgrade, or `npm audit fix` was used.
- The backend lockfile's `qs` resolution changed from `6.16.1` to `6.17.1` because approved `supertest@7.3.2` requires `superagent@10.4.2`, which requires `qs@^6.17.1`. The user explicitly approved retaining this required transitive resolution after dependency-tree review.

**Installed exact versions:**

| Package group | Versions |
|---|---|
| Frontend dependencies | `antd@6.7.2`, `@ant-design/icons@6.3.4`, `@tanstack/react-query@5.108.4`, `dayjs@1.11.23` |
| Frontend devDependencies | `@playwright/test@1.65.2` |
| Backend dependencies | `bcryptjs@3.0.3`, `helmet@8.3.0`, `express-rate-limit@8.7.5`, `zod@4.6.7`, `cookie-parser@1.4.7`, `pino@10.4.0`, `pino-http@11.0.0`, `node-cron@4.6.0`, `@inquirer/prompts@8.8.1` |
| Backend devDependencies | `vitest@5.1.2`, `supertest@7.3.2`, `@types/supertest@7.2.1`, `@types/cookie-parser@1.4.10`, `pino-pretty@13.2.0` |

**Changed files:**

- `frontend/package.json`
- `frontend/package-lock.json`
- `backend/package.json`
- `backend/package-lock.json`

No application source, environment, database, alert, audio, report, theme, or Demo Mode files changed.

**Baseline and post-install tests:**

| Check | Before installation | After installation |
|---|---|---|
| Frontend lint | PASS | PASS |
| Frontend TypeScript | PASS | PASS |
| Frontend build | PASS, existing chunk-size warning | PASS, same chunk-size warning |
| Backend typecheck | PASS | PASS |
| Backend build | PASS | PASS |
| Frontend package imports | Not applicable before packages | PASS |
| Backend package imports | Not applicable before packages | PASS using ESM dynamic import |
| Lockfile integrity dry run | Not applicable | PASS |
| `npm ls --depth=0` | Existing packages resolved | All installed packages resolved |

**Security audit:**

- Frontend before and after: 13 vulnerabilities — 7 moderate, 5 high, 1 critical.
- Backend before and after: 9 vulnerabilities — 2 moderate, 7 high.
- No vulnerability-count increase was observed after installing the approved packages.
- Existing findings were not automatically fixed. Further remediation requires a separate compatibility/security decision.

**Remaining issues and limitations:**

- Existing dependency audit findings remain.
- Frontend build retains the pre-existing large JavaScript chunk warning.
- No runtime browser verification was performed because no application services were started.
- No application test suite exists yet; package import smoke tests passed.

**Phase 01 acceptance state:** Technical verification passed, installation evidence is recorded, and the user approved completion. Phase 02 remains PENDING and must not start automatically.

## Phase 02: Database implementation

**Status:** COMPLETED — verified and approved by user on 2026-12-04  
**Objective:** Add the approved `clients`, `users`, and `user_sessions` schema while preserving `ncb_esp`.

**Dependencies:** Phase 01 compatibility; approved migration/backup procedure; pending schema approval.

**Files expected to change:** New migration/schema SQL location to be approved, `backend/config/db.ts` only if pool settings require it, backend types/repositories after schema exists.

**Database impact:** Create 3 tables, 27 new columns; preserve existing 17-column `ncb_esp`; total target 4 tables/44 columns. Add approved primary, unique, foreign-key, and session indexes. No extra table.

**Tasks:**

- Verify current baseline before migration: only `ncb_esp` exists locally.
- Design FK behavior for client/user/session lifecycle.
- Enforce `clients.client_code` uniqueness.
- Enforce scoped user email uniqueness while handling nullable Super Admin `client_id`.
- Ensure `users.client_id` is null only for Super Admin and non-null for client users.
- Use human-readable ENUMs exactly as requirements specify.
- Add timestamps/defaults/automatic update behavior.
- Preserve `ncb_esp` indexes and ingestion compatibility.
- Do not create `audit_logs`, `reset_logs`, an audit module, or any table/column beyond the approved four-table/44-column target.

**Security requirements:** No destructive migration; backup/restore rehearsal; least-privilege migration credentials; no plaintext password columns beyond `password_hash`.

**Test cases:** Schema introspection; 44-column/table-count verification; duplicate client code; scoped duplicate emails; invalid FK relationships; allowed Super Admin null client; preserved ncb_esp read/write compatibility in isolated data.

**Acceptance criteria:** Four-table target schema exists only after approval, constraints behave correctly, existing ingestion remains compatible, and rollback is tested.

**Rollback plan:** Transactional migration where possible; otherwise drop only newly created target tables in reverse dependency order after backup and approval. Never delete or rewrite `ncb_esp`. Rollback must not restore unauthorized reports, audio, alerts, resets, APIs, or sockets; if secure rollback is unavailable, disable the affected feature.

### Phase 02 verification evidence

**Verification date:** 2026-12-04  
**Implementation status:** COMPLETED with user approval; Phase 03 not started.

**Pre-change baseline:**

- MySQL MCP confirmed the target database as local `curovox_multi_tenant` on MariaDB `10.4.32`.
- Before DDL, only `ncb_esp` existed with 17 columns and 10 records (`sno` range 1–10).
- `ncb_esp.client_code` was confirmed nullable before and remains nullable after migration.

**Backup:**

- Secure local pre-schema dump created before DDL:
  `C:\Users\Rajesh Kumar\AppData\Local\Temp\opencode\curovox_multi_tenant_phase02_pre_schema.sql`
- SHA-256: `C7F573F406DCA5776BF581525E3C8AFF915A8EA11A36EE8D3586BB9488BFB829`
- Backup included the target database, routines, events, and triggers. No production system was accessed.

**Implementation:**

- Added reusable MariaDB schema script: `backend/database/schema.sql`.
- Executed exactly three `CREATE TABLE IF NOT EXISTS` statements through the MySQL MCP server.
- Created only `clients`, `users`, and `user_sessions`; no dummy rows, Super Admin account, audit tables, or reset tables were created.
- `users` uses the approved `UNIQUE (client_id, email)` scoped index. The user approved deferring the single Super Admin email check to Phase 03 transactional server-side validation because MariaDB permits multiple NULL values in a composite unique key.

**Database verification:**

- Exactly 4 base tables: `clients`, `ncb_esp`, `users`, `user_sessions`.
- Exactly 44 columns: `clients` 9, `ncb_esp` 17, `users` 10, `user_sessions` 8.
- Verified approved primary keys, `clients.client_code` uniqueness, scoped user email uniqueness, ENUM values/defaults, timestamps, automatic `updated_at` behavior, and required indexes.
- Verified foreign keys: `users.client_id -> clients.id` and `user_sessions.user_id -> users.id`, both `ON DELETE RESTRICT` and `ON UPDATE CASCADE`.
- Verified `chk_users_client_scope`: Super Admin requires NULL `client_id`; client user requires non-NULL `client_id`.
- Verified no unexpected tables or columns.

**Existing data preservation:**

- `ncb_esp` remained 17 columns with the same schema signature.
- `ncb_esp.client_code` remained nullable.
- Row count remained 10 with `sno` range 1–10.
- Pre- and post-schema dump INSERT fingerprints matched:
  `EBA28751DE655780F44FCC5032435ED088D8C68D6E7B5A720BAE321055CF5F5D`.
- No alert records were inserted, updated, deleted, or otherwise modified.

**Security and limitations:**

- No application source or business logic was changed.
- Existing frontend (13) and backend (9) dependency vulnerabilities remain unresolved from Phase 01; no package upgrades or `npm audit fix` were run.
- A restore rehearsal was not performed because it would require additional database operations; the verified backup remains available for approved rollback procedures.

**Phase 02 acceptance state:** Schema implementation and required database verification passed, and the user approved completion. Phase 03 remains PENDING and must not start automatically.

## Phase 03: Super Admin creation CLI and authentication

**Status:** COMPLETED — verified and approved by user on 2026-12-04  
**Objective:** Provide secure CLI Super Admin creation and role-specific login routes.

**Dependencies:** Phase 02 schema; approved packages from Phase 01.

**Files expected to change:** `backend/scripts/createSuperAdmin.ts`, `backend/package.json`, backend auth/service/controller/route files, shared auth types, frontend login route/components.

**Database impact:** Insert Super Admin only through the CLI; no public registration.

**Tasks:**

- Implement `npm run super-admin` using `@inquirer/prompts`.
- Mask password input, validate with Zod, confirm matching password, hash with bcryptjs.
- Reject duplicate email and never overwrite.
- Implement separate fixed Client Login (`/login`) and Super Admin Login (`/super-admin`) pages using the existing Ant Design login controls without exposing the alternate role on either page.
- Validate client/user status and client-code relationship server-side.
- Establish secure HttpOnly session cookie and hashed session token.
- Redirect Super Admin to dashboard and client user to authorized monitor.

**Security requirements:** Rate limit login; generic credential errors; no password/token logging; CSRF design for cookie state changes; fail closed.

**Test cases:** CLI valid/invalid/mismatch/duplicate; both login routes; invalid code/credentials; inactive client/user; cookie flags; no unauthorized socket subscription.

**Acceptance criteria:** CLI creates only valid Super Admin rows; both modes authenticate correctly; unauthenticated users see only approved pre-login UI.

**Rollback plan:** Disable login routes/feature flag and revoke test sessions; preserve existing monitor source until cutover is approved. Never fall back to unauthenticated reports, audio, alerts, resets, APIs, or sockets; if secure rollback is unavailable, disable the feature.

### Phase 03 verification evidence

**Verification date:** 2026-12-04  
**Implementation status:** COMPLETED with user approval; Phase 04 not started.

**Implemented CLI:**

- Added `backend/scripts/createSuperAdmin.ts`.
- Added command: `npm run super-admin`.
- Prompts for full name, email, masked password, and masked confirmation.
- Validates inputs with Zod, hashes passwords with bcryptjs, and stores only `password_hash`.
- Inserts `client_id = NULL`, `role = super_admin`, `reset_permission = allowed`, and `status = active`.
- Never overwrites an existing account and never creates an account automatically.

**Concurrency-safe uniqueness:**

- Added `MySqlAuthRepository.createSuperAdmin`.
- Uses a MariaDB `GET_LOCK` advisory lock, a transaction, `SELECT ... FOR UPDATE`, duplicate detection, insert, commit, and lock release.
- This closes the race between duplicate checking and insertion while preserving the approved `UNIQUE (client_id, email)` schema.

**Authentication API:**

- Added `POST /api/auth/login`.
- Super Admin mode accepts `{ mode: "super_admin", email, password }`.
- Client mode accepts `{ mode: "client", clientCode, email, password }`.
- Uses Zod validation, parameterized SQL, bcrypt comparison, role checks, active user/client checks, and client association checks.
- Returns the same safe credential error for malformed, invalid, inactive, and unauthorized credentials.
- Applies a 10-request/15-minute Express rate limit with standard headers.
- Success explicitly returns `sessionEstablished: false`; no cookie, token, protected access, Socket.IO subscription, or temporary JWT was introduced. Phase 04 must implement server-side sessions before authenticated access is enabled.

**Changed files:**

- `backend/auth/auth.types.ts`
- `backend/auth/validation.ts`
- `backend/auth/authRepository.ts`
- `backend/auth/authService.ts`
- `backend/auth/authController.ts`
- `backend/auth/auth.test.ts`
- `backend/routes/authRoute.ts`
- `backend/scripts/createSuperAdmin.ts`
- `backend/server.ts`
- `backend/package.json`
- `backend/tsconfig.json`
- `docs/IMPLEMENTATION_PLAN.md`

No frontend, alert, audio, report, theme, Demo Mode, or database schema files were changed.

**Tests and verification:**

- Vitest/Supertest isolated suites: **16 tests passed**.
- Covered valid Super Admin credentials, invalid credentials, malformed input, SQL injection-shaped input, same email across clients, wrong tenant, inactive user/client, password hashing, duplicate Super Admin email, and concurrent duplicate creation.
- CLI tests verify database verification occurs before prompts, both password prompts remain masked with reveal disabled, only a bcrypt hash is passed for creation, pool cleanup runs, Ctrl+C cancellation is recognized without exposing an error, and invalid input callbacks reject before advancing.
- CLI validation now enforces the approved 12-character minimum, 72 UTF-8-byte maximum, local common-password blocklist, no trimming/truncation, immediate confirmation matching, and case-normalized email availability checks across active and inactive Super Admin rows.
- Backend `npm run typecheck`: **PASS**.
- Backend `npm run build`: **PASS**.
- MySQL MCP verification: `users` remains empty (`0` rows); no account was created.
- MySQL MCP verification: schema remains exactly `clients` 9, `ncb_esp` 17, `users` 10, `user_sessions` 8 columns; `ncb_esp` remains at 10 records.

**Security verification and limitations:**

- Passwords are masked in the CLI, hashed with bcryptjs, and never returned by the API.
- API responses omit email, password, password hash, database errors, and session tokens.
- SQL uses parameterized values; no JWT or insecure temporary authentication was added.
- No permanent fixture accounts or `ncb_esp` mutations were used.
- Fixed the CLI terminal display race: `backend/config/db.ts` no longer performs an asynchronous connection test during import. The CLI explicitly awaits `verifyDatabaseConnection()` before displaying prompts; server startup explicitly invokes the same verification to preserve its diagnostic behavior.
- CLI displays `CUROVOX — SUPER ADMIN SETUP`, clear database verification/status messages, clean prompt labels, and cancellation output. Database pools are closed in the CLI `finally` block.
- Before insertion, the CLI displays a password-free account summary and requires `Create Super Admin account?` with default `No`; declining creates no row.
- Database schema verification checks the three required authentication tables before prompts. Email availability checks use the existing parameterized repository query, while final insertion retains the MariaDB advisory-lock transaction.
- Email queries explicitly use case-insensitive comparison (`LOWER(email)`) in addition to shared trim/lowercase normalization, covering active and inactive Super Admin rows without changing tenant-scoped schema constraints.
- Confirmation now uses the installed Inquirer's native masked `password({ validate })` lifecycle. Empty confirmation reports `Please confirm your password.` and mismatches report `Passwords do not match. Please try again.` directly below the active prompt; the original password is never trimmed or normalized.
- Removed the manual retry loop and console error output that caused completed checkmarks, duplicate prompt lines, and cursor-position artifacts in PowerShell. Inquirer owns validation, redraw, and retry behavior.

**CLI bug-fix verification:**

- Root cause: the manual retry loop accepted the confirmation prompt as complete, then printed validation errors outside Inquirer's renderer. That produced completed checkmarks and cursor/rendering artifacts in PowerShell. The fix returns validation messages from the native callback so Inquirer keeps the prompt active and redraws it correctly.
- Isolated coverage includes empty confirmation, incorrect confirmation, exact case-sensitive match, spaces/special characters, repeated retries, Ctrl+C propagation, final confirmation gating, uppercase email normalization, malformed email rejection, and no account insertion in test fixtures.
- Backend `npm test -- --run`: **PASS, 16 tests**. Backend typecheck: **PASS**. Backend build: **PASS**.
- An attempted Windows redirected-stdin process run was not treated as a passing PTY test because redirected stdin does not provide raw terminal key events and the process was interrupted before prompt completion. No account was created. A true Windows PTY run remains a local verification limitation of this environment.
- Context7 verification confirmed the installed `@inquirer/prompts` password API supports `mask`, `toggleMask`, and `validate`; validation strings are rendered below the active prompt and the prompt remains retryable.
- Manual verification command for a real Windows terminal: `cd backend; npm run super-admin`. Use a lowercase test email, enter a temporary password, test empty/mismatched/correct confirmation, then answer `n` at the final confirmation. Do not use a production database.
- Latest targeted change: removed the manual `process.stdin.resume()` block suspected of interfering with Inquirer's own readline lifecycle. The implementation now uses two plain sequential native password prompts with no custom stdin handling, cursor manipulation, or arbitrary delay.
- Focused verification after removing manual stdin handling: **16 tests passed**, backend typecheck **PASS**, backend build **PASS**. Actual PowerShell confirmation remains pending user verification; Phase 03 is not complete.
- Temporary Inquirer-only diagnostic for manual isolation: `C:\Users\Rajesh Kumar\AppData\Local\Temp\opencode\inquirer-password-repro.ts`.
- Targeted password-flow redesign: `backend/scripts/maskedPasswordPrompt.ts` now keeps Password and Confirm Password in one raw-key session, masks characters, handles backspace/Enter/Ctrl+C, validates each stage, and moves to the confirmation field immediately after the first valid Enter. This replaces only the problematic sequential Inquirer password prompts; name/email/confirmation/account workflows remain unchanged.
- Root cause identified from the installed `@inquirer/core` lifecycle and the PowerShell reproduction: closing the first Inquirer password prompt and creating a second readline owner caused a Windows/Node raw-key handoff that required a second Enter. The single-session reader removes that handoff while preserving the two visible prompt stages.
- Focused verification after the redesign: **18 tests passed**, backend typecheck **PASS**, backend build **PASS**. Temporary diagnostic files were removed. Interactive PowerShell verification is still required; Phase 03 remains pending.
- Final confirmation fix: Password, Confirm Password, account summary, and final Y/N approval now share one controlled raw-key lifecycle in `promptSuperAdminSetup`. There is no handoff to a second Inquirer confirmation/readline owner.
- Root cause of the final one-Enter delay: the custom raw-key password flow handed stdin to a new Inquirer confirm/readline owner after the account summary, reproducing the same Windows handoff delay. Keeping the final decision in the same listener removes that transition while preserving default-No, invalid-input retry, Ctrl+C, and explicit approval.
- Focused verification after final confirmation redesign: **18 tests passed**, backend typecheck **PASS**, backend build **PASS**. Actual PowerShell verification is still required; Phase 03 remains pending.
- Final prompt rendering fix: removed the custom `y`/`n` output writes from `promptSuperAdminSetup`; Windows PowerShell supplies the single terminal echo while the listener retains the normalized decision internally. Password and confirmation handling were not changed.
- Focused verification after the duplicate-character fix: **18 tests passed**, backend typecheck **PASS**, backend build **PASS**. Final PowerShell verification remains pending; Phase 03 remains pending.
- User-confirmed final PowerShell verification passed: one visible `Y`, immediate Y+Enter creation, N+Enter cancellation, and blank Enter defaulting to No. The user created the first local Super Admin through the approved CLI; no credentials are recorded here.
- Phase 03 cleanup completed: no temporary Phase 03 diagnostic files remained. The temporary reproduction scripts had already been removed; permanent files in `backend/scripts/` (`createSuperAdmin.ts`, `createSuperAdmin.test.ts`, `maskedPasswordPrompt.ts`, `maskedPasswordPrompt.test.ts`) were preserved. No unrelated temporary files were removed.
- Targeted `backend/scripts` cleanup completed: removed the obsolete `promptAccountCreationConfirmation`, obsolete `promptMaskedPasswordPair`, unused `PasswordPair` type, and redundant tests for those abandoned implementations. Preserved the required `promptSuperAdminSetup`, CLI regression tests, masked prompt tests, and authentication tests. No files were removed from the required runtime/test set.
- Session cookies, CSRF protection, session persistence, protected-resource middleware, and Socket.IO authentication were implemented and verified in Phase 04.
- Existing frontend (13) and backend (9) dependency vulnerabilities remain unresolved; no package upgrades or `npm audit fix` were run.

**Phase 03 acceptance state:** CLI, credential verification, tenant checks, rate limiting, isolated tests, cleanup, and manual PowerShell verification passed. The user approved completion. Phase 04 also completed with approval; Phase 05 remains PENDING.

## Phase 04: Session management and Force Logout

**Status:** IN PROGRESS — implementation and verification underway  
**Objective:** Implement fixed seven-day server sessions, expiry warnings, and administrative revocation.

**Dependencies:** Phase 03 authentication and Phase 02 sessions table.

**Files expected to change:** Backend session middleware/service/routes, Socket.IO auth middleware, `frontend/src/context/AlertProvider.tsx` or a new auth context, Navbar/login/session-warning components, cron registration.

**Database impact:** Create/update/revoke/expire `user_sessions`; no new table.

**Tasks:**

- Generate secure random raw tokens with Node crypto, store only hashes.
- Set `expires_at = login_at + 7 days`; never silently extend.
- Validate every protected API/socket handshake and event subscription.
- Add manual logout, force logout, password reset, status/client deactivation revocation.
- Notify all user sockets on force logout and stop subscriptions/playback.
- Add 30-minute non-blocking countdown and Sign In Again.
- Use node-cron for cleanup while retaining request-time expiry enforcement.
- Enforce fixed expiry, Force Logout, and user/client deactivation for already-connected Socket.IO sessions without relying only on frontend countdowns or cron.
- Display an explicit monitoring-stopped message when authorization ends and keep critical alerts visible during the warning period.

**Security requirements:** HttpOnly/SameSite/Secure cookies, CSRF protection, constant-safe token lookup, revocation checks, reason enum validation.

**Test cases:** Fixed expiry, warning threshold/countdown, refresh/close/reopen, backend restart, manual/force/password/client/user revocation, multi-browser notification, no silent extension.

**Acceptance criteria:** Revoked/expired sessions fail APIs and sockets immediately; valid sessions survive refresh/restart; critical monitoring stop is explicit and not silent.

**Rollback plan:** Disable new session middleware only behind controlled configuration, preserve existing rows, and revoke only test sessions. Do not restore unauthorized reports, audio, alerts, resets, APIs, or sockets or an unauthenticated prior path; if secure rollback is unavailable, disable the affected feature.

### Phase 04 implementation evidence

- Added hashed opaque seven-day sessions, HttpOnly/SameSite cookies, CSRF double-submit protection, protected `/me` and logout APIs, Super Admin force-logout, request-time inactive/expiry revocation, authenticated Socket.IO handshakes, socket expiry validation, revocation disconnect events, and the frontend expiry-warning/session-ended foundation.
- No schema changes or `ncb_esp` mutations were made.
- Verification: backend **21 tests passed**, typecheck **PASS**, build **PASS**; frontend lint **PASS**, typecheck **PASS**, build **PASS**. Browser previews were captured at desktop/tablet/mobile sizes; the unauthenticated preview correctly showed `SERVER DISCONNECTED` because anonymous Socket.IO connections are rejected.
- Known limitation: the Phase 05 login page is not part of this phase. The warning's Sign In Again action targets `/login`, and the session expiry context is ready for login-response integration.
- UI approval: user approved the desktop/tablet/mobile Phase 04 preview on 2026-12-04. Activity timestamp writes are throttled to five-minute intervals; expiry and revocation checks remain request/socket enforced.

## Phase 05: Curovox theme integration, Login Page and Super Admin Dashboard

**Status:** COMPLETED — formally approved by user; two verification items deferred to Phase 12  
**Objective:** Add authenticated management UI using Ant Design mapped to the existing Curovox theme.

**Dependencies:** Phase 03 login; Phase 04 session state; approved Ant Design packages.

**Files expected to change:** `frontend/src/main.tsx`, `frontend/src/context/Theme/*`, `frontend/src/index.css`, `frontend/src/Layouts/`, new login/admin layout/dashboard components, `vite`/env only if required.

**Database impact:** Read-only dashboard summary queries.

**Tasks:**

- Integrate Ant Design `ConfigProvider` with existing ThemeProvider and `data-theme` tokens.
- Theme modal/notification portals must update automatically.
- Reuse logo, Navbar theme toggle, fullscreen, fonts, colors, radii, spacing, shadows.
- Add responsive Admin Layout/sidebar and dashboard summary cards.
- Add client overview and account actions.
- Keep existing Live Monitor visual structure unchanged unless required for auth.
- Keep the Login Page on the existing Curovox Navbar with existing light/dark ThemeProvider behavior; do not add Demo Mode controls or badges.

**Security requirements:** Render only authorized modules; no sensitive counts/data before authentication; logout clears client state.

**Test cases:** Light/dark portal theming, login mode switch, responsive sidebar, keyboard/accessibility smoke tests, existing monitor visual regression.

**Acceptance criteria:** New admin surfaces use Ant Design components with Curovox visuals, no duplicate theme toggle exists, and existing routes/theme persistence remain intact.

**Rollback plan:** Remove admin routes/layout behind a feature boundary without exposing protected data; do not restore unauthorized reports, audio, alerts, resets, APIs, or sockets. If secure rollback is unavailable, disable the affected feature.

### Phase 05 implementation evidence

- Final Phase 05 approval: the user formally approved implementation and all UI corrections, and explicitly approved starting Phase 06. Frontend lint, TypeScript (`npx tsc --noEmit`), and build passed after the latest changes; the existing build chunk-size warning remains. Latest targeted UI checks covered the table padding, 8px login prefix spacing, and login mode order in both themes across desktop/tablet/mobile. The Super Admin default and mode-specific validation remain intact.
- **Deferred to Phase 12 integration and final testing, not passed:** manual saved-password autofill in both themes; comparison of an authorized real Super Admin Dashboard and Client Overview against current database values. The latest read-only database check returned 0 clients, 0 active clients, 1 user, 10 unknown events, and 0 client overview rows. Synthetic email autofill passed; it does not verify saved-password autofill.
- Added authenticated login routing for Super Admin and Client User modes using the existing Phase 04 APIs and session cookies.
- Added Ant Design `ConfigProvider` integration mapped to the existing Curovox dark/light theme tokens.
- Added responsive Super Admin layout with collapsible sidebar, mobile Drawer navigation, role display, initials avatar, secure logout, disabled future-phase navigation, and dashboard summary/client overview surfaces.
- Added server-authorized aggregate dashboard APIs: `GET /api/admin/dashboard` and `GET /api/admin/dashboard/clients`; unauthenticated and non-Super-Admin requests fail closed.
- Prevented pre-login alert metadata, Demo Mode shortcut handling, audio/socket subscriptions, and global monitor access. Client users receive a restricted state until Phase 08 tenant isolation.
- Earlier Phase 05 screenshots were superseded by the latest verification captures in `ui-screenshots/`; the old root-level preview names are no longer the review artifact.
- Earlier verification: backend **23 tests passed**; backend typecheck/build **PASS**; frontend lint/typecheck/build **PASS**. The user subsequently rejected the previous UI preview; a new UI approval is required and Phase 05 remains IN PROGRESS.
- Login investigation: the existing account was confirmed active in the configured local database with the requested Super Admin scope. The custom prompt was appending the Windows Enter carriage return to password content before validation; the handler now excludes Enter from password input, and regression tests cover an actual `\r` keypress. The one-time verification script was removed after use; no account data was modified.
- Earlier UI refinement removed duplicate login-card branding and redundant copy, compacted dashboard hierarchy/cards, and added the user dropdown. Those preview images were superseded by the current `ui-screenshots/` verification.
- **Design-system correction in progress:** User rejected the earlier UI approval and Phase 05 completion; the earlier approval does not apply to this correction. Original `index.css` tokens remain canonical. New Ant Design surfaces must use the single centralized Curovox adapter under `ThemeProvider`, and new modules must reuse the shared Navbar/layout/component styling. No arbitrary palettes, duplicate providers, or changes to original tokens without user approval. Compare computed styles in both themes and obtain fresh UI approval before marking Phase 05 complete.
- Source diagnosis: previous adapter passed only three hard-coded values, leaving component backgrounds/headers/selected states to Ant Design defaults; scattered Phase 05 CSS overrides forced a constant sidebar width and mismatched login/admin Navbars. The correction reads original CSS tokens into Ant Design, reuses `NavBar` for login and management, restores original `index.css` without changing its token/monitor rules, scopes management styling to `frontend/src/style/management.css`, uses original count/table/form tokens, and retains server-side authorization.
- Previous dashboard screenshots containing `12 / 10 / 84 / 3` and `CURO-01 / CURO-02` used isolated Playwright API fixtures, **not real database rows**. New dashboard preview filenames explicitly include `FIXTURE`. A separate unauthenticated request to the real local dashboard API returned **401**, as expected; an authorized real-account API data comparison remains unverified in this correction (no credential or live database changes were made).
- Earlier corrected previews are superseded by `ui-screenshots/phase05-*.png`. Dashboard and admin navigation screenshots use synthetic `/api/auth/me` and `/api/admin/dashboard` responses; login screens use an unauthenticated `/api/auth/me` fixture and synthetic input.
- Browser checks: desktop 1440×900, tablet 1024×768, mobile 390×844; zero page-level horizontal overflow. Sidebar changes from 232px to 68px when collapsed; mobile Drawer surface matches `--card`. Escape closes the keyboard-opened user dropdown; both login modes render their required fields. Theme toggle updates CSS and Ant Design on React render; the transient synchronous DOM read immediately inside the click event can precede the React commit.
- Browser-computed token checks (light/dark): Navbar `--card` = `rgba(255,255,255,.72)` / `rgb(17,17,17)`, left border `--accent` = `rgb(26,58,143)` / `rgb(23,207,239)`; page `--bg` = white / `rgb(10,10,10)`; sidebar `--card` and selected menu `--accent-bg` = `rgb(221,234,255)` / `rgba(23,207,239,.094)` with selected text `--accent`; count card `--count-bg` = white / `rgba(255,255,255,.05)` and count icons use the matching `--accent`, `--count-success`, `--count-purple`, `--count-warning`; table header `--table-header` = `rgb(26,58,143)` / `rgb(26,26,26)` with white text in both; table rows `--table-bg` = `rgba(255,255,255,.85)` / `rgb(13,13,13)`; login input `--form-input-bg` = `rgba(255,255,255,.9)` / `rgb(17,17,17)` and border `--form-input-border` = `rgba(26,58,143,.3)` / `rgb(51,51,51)`; primary button `--accent` = `rgb(26,58,143)` / `rgb(23,207,239)`; segmented selected `--accent-bg` with `--accent` text; dropdown popup `--cardconfimBox` = white / `rgb(17,17,17)` with readable `--text`; mobile Drawer `--card` = `rgb(17,17,17)` in dark mode. All listed values matched original CSS variables in browser inspection.
- Corrected-phase frontend lint, TypeScript and production build **PASS** (existing chunk-size warning remains). Login form fields were populated with synthetic values in both themes; automatic browser password-manager autofill itself was not available to exercise. No backend/DB/schema, nurse-call alert/audio, auth/session, or package changes were made in this correction. Real authenticated dashboard contents remain unverified without authorized credentials; no account or live records were altered. Awaiting new UI approval; do not mark Phase 05 complete or start Phase 06.
- Screenshot policy for all phases: save UI screenshots directly under project-root `ui-screenshots/` only (no subfolders). Use descriptive phase/component/theme/viewport/state filenames, replace outdated captures of the same state without duplicate collections, and exclude passwords, raw tokens, private browser autofill entries, and sensitive hospital information.
- Phase 05 targeted bug-fix pass (UI approval pending): native Chrome email autofill exposed the Chrome user-agent blue input fill because Ant Design applies `box-shadow: none !important` to focused affix inputs. A login-scoped autofill rule now paints `--form-input-bg` over it, uses `--text` for autofilled glyphs/caret/icons, and keeps focus borders at `--accent`. CDP `Autofill.trigger` with only `preview@example.invalid` confirmed `:-webkit-autofill` on the real Chrome email input in both themes: computed inset cover `rgb(17,17,17)` (dark) / `rgba(255,255,255,.9)` (light), text white / `rgb(10,15,30)`, and matching affix background. Browser password-manager autofill is **not available to automate** through the CDP address-only trigger; targeted manual verification of saved password autofill is still requested before claiming that specific path passes. Never capture private autofill data.
- Responsive fix: collapsed Ant `Menu` items center their icons with measured 0px icon-center offset; `Sider` is 232px expanded and 68px collapsed. The 1439px breakpoint defaults smaller desktop/tablets to collapsed; manual choice persists within a breakpoint and resets on crossing it, preventing a 133px horizontal overflow observed after manual expansion followed by resizing to 1280px. Navbar controls remain logo/toggle left, fullscreen/theme/account right; mobile retains single-row navigation and the original theme toggle. Icon backgrounds now derive individually from existing `--accent`, `--count-success`, `--count-purple`, and `--count-warning`. Mobile Client Overview title/search stack without clipping; table overflow is confined to the table region, and the Curovox-colored scrollbar remains visible.
- Playwright browser matrix verified both themes at 1920×1080, 1440×900, 1280×720, 1024×768, 768×1024, 390×844, and 360×800; resized without reload. The 1920/1440 layouts render four cards in one row, 1024/768 render two per row, mobile stacks four cards. Final retest found no page-level horizontal overflow and no unnecessary vertical scroll at desktop/tablet; mobile vertical scroll is expected for its four-card/table content. Tested empty and populated table fixtures, search empty state, collapsed icon tooltip, dropdown/Drawer, client mode, validation messages, populated synthetic fields, and password visibility toggle. Fixture counts are not real database contents; the real unauthenticated dashboard API still returns 401.
- Screenshots: **36** descriptive PNGs directly inside `ui-screenshots/`, covering both themes, desktop/tablet/mobile, login empty/client/populated synthetic email/native synthetic email autofill, populated **fixture** dashboard, collapsed sidebar, dropdown, Drawer, and empty table. No password or real hospital data appears in captures. Frontend `npm run lint`, `npx tsc --noEmit`, `npm run build`, and `git diff --check` pass; build retains its pre-existing large-chunk warning. Changed in this pass: `AGENTS.md`, `docs/PROJECT_CONTEXT.md`, `docs/IMPLEMENTATION_PLAN.md`, `frontend/src/components/AdminLayout.tsx`, `frontend/src/style/management.css`, and `ui-screenshots/*.png`. No authentication, session, server, schema, alert, audio, package, or Phase 06 changes. Awaiting fresh UI approval.
- Live browser toggle check (no reload): light→dark updated the Navbar `--card`, count `--count-bg`, and table `--table-header` to their original dark values; the mobile Drawer and account dropdown computed `rgb(17,17,17)`, Escape closed the dropdown, and mobile page overflow remained absent. The isolated fixture's Socket.IO connection can log a rejected-handshake warning because it has no real session; no alert operation was triggered.

## Phase 06: Client Management

**Status:** COMPLETED — formally approved with documented limitations and Phase 08 endpoint deferrals  
**Objective:** Implement secure Super Admin client CRUD and status management.

**Dependencies:** Phase 04 session authorization; Phase 05 admin shell; Phase 02 clients table.

**Approved decision:** Client codes are read-only after creation to protect tenant identification and historical event associations.

**Local portfolio deactivation:** Require confirmation; set the client inactive, revoke associated active sessions, disconnect affected authenticated sockets, and prevent inactive-client login. Preserve clients, users, and historical events. No clinical handover or separate clinical approval is required. Reactivation must not restore revoked sessions or reactivate inactive users.

**Initial implementation:** Added `backend/clients/clientValidation.ts` and `backend/clients/clientValidation.test.ts` for field validation and immutable client codes. Focused validation tests passed (3 tests); backend typecheck passed, but the new validation module is not yet wired into an endpoint. Client APIs, transactional revocation and socket disconnection, frontend management UI, full regression tests, and UI approval remain outstanding.

**Further work in progress:** Added an unmounted client router and repository with Super Admin/CSRF guards, input validation, parameterized queries, and transactional status/session updates. Backend typecheck passes. These files are not yet integrated or verified: client-session creation must be synchronized with deactivation to prevent a concurrent login from creating a session after revocation, and socket disconnection, error handling, automated API/database tests, the frontend UI, and UI approval remain outstanding. Do not expose the router as completed functionality until these checks are addressed.

**Latest Phase 06 work (in progress, not complete):** Client router and management page are now connected. Login session creation and deactivation both lock the client row before session writes; the status update and revocation use one transaction, followed by a client socket-disconnection event. Added focused mocked route, transaction, and lock-order tests; backend suite passed 35 tests, backend typecheck/build passed, and frontend lint/typecheck/build passed before the final duplicate-submit guard. Fixture browser previews cover list layouts, add/edit/details, confirmation and validation in both themes; screenshots are in `ui-screenshots/`. Database metadata read-only verification showed four tables and 44 columns. No live clients or events were changed.

**Outstanding security and verification:** The transaction and login/deactivation concurrency tests use mocked connections, not an isolated real database; actual concurrent SQL behavior and connected-socket revocation have not been end-to-end verified. The existing `backend/routes/reportRoute.ts` is registered without session middleware, so deactivation cannot yet be claimed to block all application access. No report behavior was modified under Phase 06's strict scope. UI approval, remaining browser scenarios, final checks, and phase approval remain pending. Phase 07 has not started.

**Shared UI refinement (approval pending):** Added reusable active/inactive badges, thin themed scrollbars, equal-height responsive detail cards, and shared primary-button interaction styling. The original Reports source uses `--table-bg`, `--table-header`, `--table-border`, and `--table-hover`; its row hover changes the background without a general text-color change. The original Dashboard navigation button uses an accent fill and 10px accent glow on hover; it has no separately defined active state. Dark primary buttons retain dark text on the cyan hover for legibility rather than copying the original white-on-cyan text. Browser fixtures verified both themes and desktop/tablet/390px/360px mobile, equal card sizes, initial modal scroll position, no horizontal overflow, table hover colors, button hover/focus/disabled behavior, and shared Dashboard/Clients badges. Frontend lint, typecheck, and build passed; the existing build-size warning remains. Screenshots are directly in `ui-screenshots/`. This visual verification does not resolve the outstanding Phase 06 security and real database/socket checks.

**Scrollbar and action refinement (UI approval pending):** Restored original `--accent` scrollbar thumbs, transparent tracks, and accent hover glow. Client Details and Add/Edit modal containers use available viewport height with internal scrolling only as needed. Fixture checks at desktop, tablet, 390px and 360px in both themes showed accessible modal footers, locked background scrolling, and no page-level horizontal overflow; a 360×500 form used internal scrolling. Client table actions now use shared primary/warning/danger/success styles with icons and semantic hover glow. Frontend lint, typecheck, and build passed; build-size warning remains. Fresh fixture screenshots are in `ui-screenshots/`. These UI checks do not close the outstanding backend security and integration verification.

**Latest user decisions and verification:** The user approved the current Phase 06 UI and explicitly deferred authorization changes for the Report, Weekly Report, Reset, and Audio endpoints to Phase 08; these endpoint checks are not passed. The user authorized a separate temporary test database for real concurrency verification, but MySQL MCP denied `CREATE DATABASE` for the configured account. No test database was created and no application records were changed. Real database concurrency and real socket revocation remain unverified; client-user sockets are currently rejected until Phase 08 tenant isolation.

**Final Phase 06 integration checkpoint (formal approval pending):** The user subsequently authorized controlled synthetic tests in the existing local database. A fresh pre-test SQL backup was saved at `C:\Users\Rajesh Kumar\AppData\Local\Temp\opencode\curovox_phase06_before_integration.sql` (SHA-256 `AEF25E39BCD31D52AA81DAC3DA7C99461F4AE60D5B3FC23D3AD96604398CA232`). Four explicitly opted-in real-database tests passed: duplicate client code/search/edit; session revocation and reactivation; concurrent login/deactivation using an actual client-row lock; and two synthetic authenticated sockets disconnected in an isolated Socket.IO harness with revoked reconnect rejected. The harness uses the same extracted revocation handler but does not represent the current application client-user socket path, which rejects those connections until Phase 08. Synthetic rows were removed; pre/post fingerprints and row counts matched for all four tables, and metadata confirmed 4 tables/44 columns. Test inserts advanced client/user auto-increment counters. The default backend suite passed 35 tests and skipped the four opt-in database tests; backend typecheck/build and frontend lint/typecheck/build passed. The existing frontend chunk-size warning remains. Report, Weekly Report, Reset and Audio authorization remain explicitly deferred to Phase 08 and have not passed security verification. No Phase 07 work has started.

**Formal approval:** The user approved Phase 06 completion with the stated client-socket limitation and Phase 08 endpoint deferrals, and explicitly authorized starting Phase 07. These deferrals are not security-test passes.

**Files expected to change:** Backend client routes/controllers/services/schemas; frontend client pages/forms/tables; shared types.

**Database impact:** Create/update/read client rows; status changes revoke affected sessions.

**Tasks:**

- Create/edit/view/search/filter clients.
- Validate only code/name as mandatory business inputs.
- Enforce unique client code.
- Activate/deactivate clients.
- Show users belonging to each client.
- On deactivation revoke client sessions and block future access.
- Never delete historical alert rows.

**Security requirements:** Super Admin-only mutations; parameterized SQL; redacted structured logs without sensitive data; fail closed on inactive client.

**Test cases:** CRUD validation, duplicate code, filters/search, status transitions, session revocation, historical ncb_esp preservation.

**Acceptance criteria:** Only authorized Super Admins manage clients; inactive clients cannot authenticate or access monitoring.

**Rollback plan:** Revert UI/API feature and restore prior client status only with approved data operation; no alert deletion or authorization bypass. Do not restore unauthorized reports, audio, alerts, resets, APIs, or sockets; if secure rollback is unavailable, disable the feature.

## Phase 07: User Management and Reset Permission

**Status:** COMPLETED — formally approved with documented historical limitations  
**Objective:** Manage client users, passwords, status, reset permission, and connections.

**Approved presence architecture:** A separate authenticated presence-only Socket.IO namespace may serve client users and Super Admins. Only authorized Super Admins receive presence updates; the namespace must never carry alert, audio, or monitoring data. It must support multiple devices and disconnect on session revocation, password reset, Force Logout, user/client deactivation, and expiry. The existing monitoring namespace continues to reject client users until Phase 08.

**Phase 07 work in progress (not approved or complete):** User management routes, repository, validation, frontend page, and the separate presence namespace have been introduced. Create-time reset permission is blocked; changes are made through edit. Password reset and status changes revoke sessions transactionally, and login checks the verified credential hash under lock. A local pre-test backup is at `C:\Users\Rajesh Kumar\AppData\Local\Temp\opencode\curovox_phase07_before_integration.sql` (SHA-256 `7CF23840C4FBDE8E3B8E3D0EA7549FD8F82199A13F111E3ABEE671EA6E55F1BA`). Six opt-in real-database integration tests passed; synthetic fixtures were removed, and pre/post row counts and aggregate fingerprints matched for all four tables. Synthetic inserts advance auto-increment counters. The isolated presence integration uses actual synthetic user sessions but a synthetic admin identity; it is not a full application browser test. Before the final validation adjustment, the default backend suite passed 43 tests with 10 opt-in tests skipped, backend build passed, and frontend lint/typecheck/build passed; the existing bundle-size warning remains. Fresh browser verification and screenshots in both themes and desktop/tablet/mobile, explicit UI approval, complete security and regression verification, and final checks remain pending. Report, Weekly Report, Reset and Audio authorization remain deferred to Phase 08 and are not security-verified.

**Further browser work, still incomplete:** Playwright rendered a synthetic Super Admin and synthetic user via intercepted API responses. Fresh screenshots in `ui-screenshots/phase07-*.png` cover the user list and Add User at 1440×900, 768×1024, and 390×844 in both themes, plus desktop details, edit, More menu, and Force Logout confirmation. These are fixtures, not authenticated application integration. List/add checks found no document-level horizontal overflow; create did not show Reset Permission and edit did show it. Actual authenticated browser presence, remaining interaction/security/regression scenarios, and UI approval have not yet passed.

**More dropdown correction, UI approval pending:** Applied existing Curovox-derived semantic colors to both labels and icons, subtle semantic hover/active backgrounds, visible keyboard focus and neutral disabled styling. The trigger remains neutral; only the status-appropriate action is shown. Dropdown autofocus enables keyboard navigation. Playwright fixture checks covered active/inactive users in both themes at desktop/tablet/mobile; twelve fresh `phase07-more-*` screenshots are directly in `ui-screenshots/`. Browser-computed enabled text and icon colors matched, and estimated normal-state contrast against menu backgrounds exceeded 5:1. Disabled styling was inspected by temporarily applying the disabled class in the browser, not by exercising an application-disabled action. Frontend lint, TypeScript and build passed; the existing large-chunk warning remains. This correction does not verify actual authenticated presence or the Phase 08 deferrals.

**Dropdown UI approval:** The user approved this dropdown correction and continuation of Phase 07. This is not approval of the entire phase and does not replace the outstanding authenticated presence, security, and regression checks.

**User Management UI approval:** The user also approved the remaining Phase 07 User Management page and forms based on the existing fixture screenshots. This is UI approval only; authenticated browser presence, remaining security/regression verification, and formal Phase 07 completion remain pending.

**User's requested deferral and progression:** The user approved Phase 07 implementation and UI, requested that authenticated-browser presence, remaining security checks, and remaining regression checks be deferred to Phase 12, and explicitly approved starting Phase 08. These checks have not passed. The repository's mandatory completion and sequential-phase rules require verification and security checks before Phase 07 can be marked complete or Phase 08 implementation can begin; user approval does not replace those checks. Accordingly Phase 07 remains IN PROGRESS and Phase 08 remains PENDING until that prerequisite is satisfied.

**Additional security verification:** Added a focused mocked Supertest check for each user-management mutation (create, edit, status, password reset, and force logout). Missing CSRF and an authenticated ordinary user are rejected with 403 before repository mutation in each case. `npx vitest run users/userRoute.test.ts` passed 5 tests; backend typecheck passed. This is isolated middleware coverage, not authenticated browser or real-database verification. The user subsequently directed that all remaining Phase 07 verification be completed before Phase 08.

**Isolated database blocker:** The user requested real-database verification only in an isolated test database, with no production data or configuration changes. Read-only metadata shows the configured account's schema-level privileges only for `curovox_multi_tenant`; the visible generic `test` schema has no tables but no schema-level grants for this account. A previous attempt to create a dedicated database was denied. No separate authorized writable database has been verified; authenticated database-backed browser testing and remaining integration checks remain pending. Do not use the application database as a substitute without a new explicit instruction.

**Updated user instruction:** The user explicitly reauthorized the existing local `curovox_multi_tenant` database for controlled Phase 08 integration tests under `credential.md` (backup, unique synthetic fixtures, test-only cleanup and integrity checks), rejected provisioning a separate database, and again requested deferring remaining Phase 07 checks to Phase 12. No database writes were performed in response. Phase 07's outstanding mandatory security and verification checks remain unpassed; the repository's phase-progression rules still prevent marking it complete or beginning Phase 08 until those checks are addressed.

**Latest Phase 07 verification:** A fresh local database backup was created at `C:\Users\Rajesh Kumar\AppData\Local\Temp\opencode\curovox_phase07_browser_20261205_012801.sql` (SHA-256 `DAF13A9220E4A1330D929B859EFC108D5462283FD8189CEA94CA0DF341CB74D0`). No database fixtures or writes were performed in this verification step. Added an isolated Socket.IO test for expiry of an already-connected presence socket; `npx vitest run session/presence.test.ts` passed 2 tests, and backend typecheck passed. The expiry test uses synthetic authentication and a stubbed expiry query; it is not a real authenticated browser or database-expiry test. Authenticated browser, real-database revocation/expiry, remaining security/regressions, and formal phase completion are still pending.

**Real-database expiry verification:** A new backup was created at `C:\Users\Rajesh Kumar\AppData\Local\Temp\opencode\curovox_phase07_expiry_20261205_012939.sql` (SHA-256 `7447C68FA713476C36BD95CB342595AAD1AAAA4C88C7FE94F9D55FCDFB1E60F9`). One targeted opt-in integration test passed using a synthetic client/user/session and the real session repository and presence namespace in an isolated Socket.IO harness. The already-connected socket received `session_expired` and disconnected; database session status became expired and reconnect was rejected. This was not a browser or full application-server test. Test-created records were removed; pre/post counts and aggregate fingerprints matched across all four tables. Synthetic inserts advanced client/user auto-increment counters. No historical events or existing account records were modified by the test. Authenticated browser presence and remaining security/regression checks remain pending.

**Running-application browser blocker:** Listeners were detected on local ports 5000 and 5173; their ownership and data isolation have not been established. The current application automatically opens the global monitoring socket for a Super Admin (`frontend/src/context/AlertProvider.tsx:295-303`), and the server sends its global active-alert snapshot (`backend/server.ts:531-545`). The global click-to-unlock handler also remains present (`frontend/src/context/AlertProvider.tsx:68-98`). Thus opening the actual administrative application is not established to use synthetic monitoring data only, and could receive or play existing alert data. `AGENTS.md:13-15` requires preserving alert behavior and protecting the live event table; `docs/REQUIREMENTS.md:420` requires isolated local fixtures and no real alert triggering. No actual authenticated-browser test was run or claimed passed. Owner input is needed on an isolated application runtime before proceeding.

**Owner-approved test boundary:** The owner approved a narrowly scoped isolated test-only application runtime with alert polling and the monitoring socket disabled, retaining real authentication, presence and database repositories. Results from that runtime must be identified as such and not represented as a full normal-server monitoring test. Implementation and verification of this test runtime are pending.

**Authenticated browser verification in the isolated runtime:** Added `backend/users/userBrowser.integration.test.ts`; it serves the built frontend and real authentication, user/client management and presence modules, while disabling monitoring and polling and limiting account detail access to synthetic fixtures. Two targeted Playwright/Chrome tests passed: real client/admin login, presence online/offline with two tabs and two browser contexts, ordinary-user management API denial, Force Logout of both devices, reset-permission refresh, password reset, user deactivation, client deactivation, and browser session expiry. The expiry browser fixture deliberately creates a short-lived synthetic session; production login's seven-day policy was not altered. This is not a normal monitoring-server test. The first run could not launch a bundled Chromium; installed Chrome was used instead without installing packages. Earlier attempts exposed the production base-path namespace bug; `frontend/src/components/PresenceBridge.tsx` now connects to the origin's `/presence` namespace using the configured Socket.IO transport path. It also rechecks the session after a presence handshake error to avoid leaving stale authenticated UI when revocation races connection. Frontend lint, typecheck and build and backend typecheck/build passed; the existing frontend chunk warning remains.

**Integrity limitation and remaining work:** A backup before these runs is at `C:\Users\Rajesh Kumar\AppData\Local\Temp\opencode\curovox_phase07_authbrowser_20261205_013427.sql` (SHA-256 `8038C352BA822E7CB002D34543E8FD6D0CA1F5BD061140211CE42FBBF00DA885`). Test contexts and test-only server were closed, test fixtures were removed, and a read-only metadata query confirmed zero `p07b_` client/user fixtures and exactly four tables/44 columns. Client, user and `ncb_esp` row counts and aggregate fingerprints matched the pre-test baseline. `user_sessions` count stayed at 35 but its aggregate fingerprint changed from `3683177536` to `3458872835`; the cause is not established and existing-session integrity cannot be claimed passed. Existing application listeners were active during testing. Synthetic inserts advanced client/user auto-increment counters. An earlier browser attempt received a 500 on user deactivation, followed by successful attempts; its cause was not captured and must not be declared resolved solely on a rerun. Investigate the fingerprint difference and intermittent failure, complete remaining security/regression verification, and obtain formal phase approval before Phase 08.

**Quiet-baseline follow-up:** The user paused the existing port-5000 backend, verified by a listener check. A fresh backup was saved at `C:\Users\Rajesh Kumar\AppData\Local\Temp\opencode\curovox_phase07_quiet_20261205_014620.sql` (SHA-256 `B8B8C806EAE7D7A64A99B7445C4101608D36904667F68563E6C7EB7E728F1F15`). Two targeted repetitions of the authenticated browser flow passed, including deactivation, with the expiry test deliberately skipped. All four tables' row counts and aggregate fingerprints matched before and after the quiet runs; temporary contexts, sockets, server and synthetic fixtures were cleaned up. Client/user auto-increment counters advanced. This does not identify the cause of the earlier session fingerprint change or prove the earlier deactivation 500 was fixed; a test-only error-code diagnostic was added but the error did not recur. The intermittent failure remains unresolved, so Phase 07 remains in progress.

**Focused investigation of the two unresolved issues:** The original user-deactivation 500 logged only the generic `user_operation_failed` event (`backend/routes/userRoute.ts:102-104`), with no underlying error code or stack; no matching diagnostic was captured at that time. The deactivation transaction locks client then user, updates status and sessions, commits, then emits revocation (`backend/users/userRepository.ts:111-157`). Session authentication also executes a joined session/user/client update and may update `last_activity_at` on active sessions (`backend/session/sessionRepository.ts:80-120`); the presence namespace performs several authentication checks during connection (`backend/session/presence.ts:35-69`). A read-only local administrative InnoDB diagnostic showed a later deadlock timestamped 01:40:55 involving session/client tables and joined session updates. This is evidence of a concurrency risk, but it does not establish the cause of the earlier 01:40:20 user-deactivation 500. The diagnostic's SQL/row details were not recorded. Two later quiet runs passed without reproducing the error. Earlier session fingerprints changed while another backend was active; activity writes are a possible explanation, not a proven cause. With the backend paused, the pre/post fingerprints matched. The original 500 and earlier fingerprint change remain unresolved and are not marked passed. No application behavior was changed during this focused investigation.

**Targeted concurrency follow-up:** After owner approval, added one opt-in test running 20 synthetic session authentication checks concurrently with synthetic client deactivation. The targeted test passed once; it does not reproduce or exclude the earlier deadlock and does not establish the original 500's cause. A fresh backup was saved at `C:\Users\Rajesh Kumar\AppData\Local\Temp\opencode\curovox_phase07_concurrency_20261205_015246.sql` (SHA-256 `8354BB515A459CD104135FE76822ED4166FA536ED855CE908DB5E11B8ED57FC1`). Synthetic records were removed and pre/post counts and aggregate fingerprints matched for all four tables. Client/user auto-increment counters advanced. Phase 07 remains incomplete because the observed deadlock risk and original 500 remain unresolved; no speculative production fix was applied.

**Concurrency investigation continuation:** The owner selected resolution of the concurrency risk before progression. Source review confirms that client status changes lock the client before a joined session/user update, while authentication executes a joined session/user/client update without that explicit lock sequence. The previously captured deadlock is consistent with conflicting lock acquisition, but the exact original user-deactivation 500 remains unattributed. Any remediation must preserve atomic status changes, session revocation and fail-closed authentication, and must be accompanied by targeted concurrency tests. No change to production transaction behavior or new pass claim has yet been made.

**Concurrency remediation and targeted verification:** Session authentication now discovers the session's ownership and then takes locking reads in client → user → session order before evaluating status and expiry. Client status changes and user status/password/Force Logout mutations use a shared whole-transaction helper with at most three attempts, retrying only `ER_LOCK_DEADLOCK`; other failures remain fail-closed. Revocation socket events are emitted only after successful commit. Retry logs contain only a fixed operation label and attempt count, never tokens, credentials, or row details. `backend/session/transactionRetry.ts` and its tests were added; `backend/session/sessionRepository.ts`, `backend/clients/clientRepository.ts`, and `backend/users/userRepository.ts` were updated.

- Focused backend regression: **32 tests passed** across authentication, session/retry/presence, client and user management; backend typecheck/build passed.
- Real MariaDB: two opt-in tests passed, each launching 20 session-authentication operations alongside synthetic client or user deactivation. Both confirmed revoked sessions remain rejected after reactivation. These tests launch operations concurrently but do not force a particular lock interleaving or prove absence of every possible deadlock.
- Isolated authenticated Playwright runtime: **2 tests passed** after the change, covering multi-tab/device presence, role denial, Force Logout, permission refresh, password reset, user/client deactivation and synthetic short-lived session expiry. Monitoring/polling remained disabled in the test runtime.
- Fresh pre-test backup: `C:\Users\Rajesh Kumar\AppData\Local\Temp\opencode\curovox_phase07_lockfix_20261205_015911.sql`, SHA-256 `3FB8CC4B889DB5797B9093D61C0BAC86284D7A953CA1786ACB83C2AD88D04E2F`. Synthetic fixtures were removed; before/after row counts and aggregate fingerprints matched for all four tables, and metadata remained 4 tables/44 columns. Synthetic inserts advanced client/user auto-increment counters.
- The earlier HTTP 500's exact cause remains **unconfirmed**, and the earlier session fingerprint change during concurrent backend activity remains unexplained. The lock-order remediation addresses the demonstrated concurrency risk, not a proven root cause of that particular 500. Report, Weekly Report, Reset, and Audio authorization remain Phase 08 deferrals and are not verified.

**Formal Phase 07 approval:** The owner approved Phase 07 completion with the reported evidence and limitations and authorized starting Phase 08. The historical unknowns and deferred endpoint checks are not marked passed.

**Dependencies:** Phase 06 clients; Phase 04 sessions.

**Files expected to change:** Backend user routes/controllers/services/schemas; frontend user management pages/forms; Socket.IO connection registry; shared types.

**Database impact:** Create/update users; revoke sessions on deactivation/password reset/force logout.

**Tasks:**

- Create/edit/view users by client.
- Activate/deactivate users.
- Allow/block reset permission immediately.
- Reset passwords with bcrypt and session revocation.
- Force Logout all devices.
- Derive online/offline from authenticated Socket.IO connections.
- Never add online status column or display existing passwords.

**Security requirements:** Super Admin authorization; scoped email uniqueness; generic errors; secure password policy; immediate authorization check on reset endpoint.

**Test cases:** User CRUD, client scoping, duplicate scoped email, status, reset permission immediate effect, password reset, force logout multi-device, online/offline disconnect.

**Acceptance criteria:** Management actions are tenant-scoped and immediately enforced without hidden database status columns.

**Rollback plan:** Disable user management routes/UI; preserve existing users/session records; revoke test sessions only. Do not restore unauthorized reports, audio, alerts, resets, APIs, or sockets; if secure rollback is unavailable, disable the feature.

## Phase 08: MultiTenant Live Monitor and audio isolation

**Status:** COMPLETED — approved by user after final UI approval on 2026-12-06  
**Objective:** Restrict live events, active state, reports of live state, audio generation, and reset operations to authorized tenants.

**Current approved decisions (revised; supersede the earlier explicit-unlock-every-time decision):**

- One selected active client for Super Admin; Client Users are scoped from their authenticated session.
- Audio initializes only on the authenticated, authorized Live Monitor. Login, Dashboards, Clients, Users, Unknown Events, Reports, the Report Form, and other non-monitoring pages show authorized content directly and never play System Ready, alert voice, siren, or monitoring audio.
- Live Monitor attempts automatic unlock on entry using the real `play()` result. The original AUDIO LOCKED screen and manual ENABLE AUDIO remain the fallback when the browser blocks playback. No app-wide click-to-unlock listener and no premature unlocked state.
- The Code Blue fullscreen appears only when an active Code Blue exists **and** audio is successfully unlocked. While locked, the original AUDIO LOCKED screen stays visible and the Code Blue is preserved in state; unlocking shows the fullscreen and plays System Ready then the highest-priority alert without overlap. The earlier decision to show a fullscreen Code Blue with an in-overlay unlock control while locked is superseded.
- Refresh/re-entry rechecks eligibility instead of persisting an unlock boolean; returning to Live Monitor auto-unlocks when the browser permits.
- Session revocation, expiry, user/client deactivation, and unauthorized selection stop monitoring/audio immediately, and the session-ended state takes precedence over Audio Locked and Code Blue.
- Selected-client-only Super Admin audio; switching stops previous audio and invalidates stale callbacks; authorized tenant-wide reset with confirmation; preserve Edge TTS, Kokoro, and the isolated presence namespace; Demo Mode removed.
- The user also requires fail-closed Report, Weekly Report, Reset, and Audio authorization, scoped client switching, database integrity verification, browser evidence, and explicit UI and phase approvals.

**Initial fail-closed work:** Added `backend/routes/phase08Guards.ts` before static audio and existing global routes, preventing the unscoped Report, Weekly Report, Reset, and generated Audio handlers from serving requests while tenant-scoped replacements are under construction. Anonymous requests receive 401; authenticated reads receive 503; reset requires a session and CSRF and then returns 503. `backend/routes/phase08Guards.test.ts` passed 2 isolated Supertest tests; backend typecheck passed. This temporarily disables those features for authorized users and is not evidence of tenant-scoped report, reset, or audio functionality. Monitoring socket, state isolation, audio lifecycle, Demo Mode removal, browser tests and UI approval remain pending; do not treat Phase 08 as complete.

**Further implementation in progress:** Removed the Demo Mode route, API registration/controller/type, page, shortcut, and demo-only CSS; existing event records were not touched. Removed global click-to-unlock and added a preliminary route/session/connection audio cleanup and guarded unlock path. The existing global monitoring socket now rejects both roles pending scoped replacement; monitoring and generated audio are temporarily unavailable, including for Super Admin. A fixture-based Playwright smoke check with the audio playback method stubbed recorded zero play calls after Login and Dashboard interactions, and Alt+Shift+D did not navigate or show Demo Mode. This is not actual audible playback or a complete Demo removal/API integration test. Frontend lint/typecheck/build and backend typecheck/build passed; the focused guard suite passed 2 tests and `git diff --check` passed with line-ending warnings. The existing frontend chunk-size warning remains. The temporary frontend test server was stopped. Tenant resolution/state/socket/audio/reset, selected-client UI, full audio lifecycle/Code Blue, real authenticated browser verification, responsive screenshots and UI approval remain pending.

**Tenant pipeline foundation (not connected):** Added `backend/clients/activeClientResolver.ts`, `backend/service/tenantAlertState.ts`, and `backend/service/tenantEventProcessor.ts` with isolated tests. Resolution rejects blank or unresolved codes and uses a parameterized active-client lookup under the database collation. The provisional state partitions by client ID and uses room, floor, tower, location, place type, and case-insensitive device type for source identity. The ordered processor advances its cursor only after resolution/state handling, including excluded events, and leaves it unchanged on resolution failure. Eight focused unit tests passed; backend typecheck/build passed. These are unconnected primitives and do not establish live tenant isolation. The legacy global poller is temporarily dormant to prevent unscoped event/audio processing while replacements are constructed; events remain stored for replay. The original source and report pairing use room/device alone; whether end events reliably repeat all added location fields is not established. A read-only aggregate over the existing data showed no such variation in two source groups, which is insufficient to establish the ingestion contract. Do not activate the provisional source-key policy until this material pairing ambiguity is resolved.

**Approved source-matching decision:** The owner chose strict location matching for ending events. A Cancel, Acknowledged, or Reset event with different floor, tower, location, or place type must not clear another source merely because its room/device match. This prevents cross-location clearing; inconsistent event metadata can leave an alert active and must be reported as a limitation rather than silently applying a fallback. This decision applies to the new tenant monitoring state; it does not change Phase 10 report calculations.

**Tenant replay foundation (not connected):** Added `backend/service/tenantReplay.ts` to rebuild isolated state using ordered batches and a database transaction snapshot, excluding unresolved events and returning state only after reaching and committing the high-water mark. Added isolated success and rollback tests. Four focused tenant service suites passed 10 tests and backend typecheck passed. These are mocked repository tests, not a live poller or database integration pass. The old global poller remains dormant; monitoring sockets and audio remain fail-closed.

**Approved client-reactivation recovery:** When a client is reactivated, reconstruct that client's current alert state from its complete stored event history, including events recorded while it was inactive. Nothing is delivered while the client is inactive. Previously revoked sessions are not restored.

**Tenant engine in progress:** `backend/service/tenantMonitoringEngine.ts` now serializes ordered polling and client lifecycle changes; `backend/service/tenantReplay.ts` includes scoped reactivation recovery under an active-client lock. The server starts this tenant engine instead of the old global poller, and client activation/deactivation emits lifecycle signals. It does not publish monitoring or audio; existing global socket and endpoint guards remain fail-closed. Six focused backend suites passed 18 tests after initial server wiring; subsequent targeted reactivation tests passed separately. These are mocked tests, not full tenant monitoring integration. A controlled real-database integration test was added but not run: a separate Node process is listening on port 5000 and could consume synthetic `ncb_esp` rows. No test records were inserted and no backup was needed for that unrun test. A quiet local runtime is required before running it.

**Tenant database check:** After the owner paused the existing backend, a fresh backup was created at `C:\Users\Rajesh Kumar\AppData\Local\Temp\opencode\curovox_phase08_tenant_20261205_022035.sql` (SHA-256 `2474FBA603AC63B7EA2F6FAB2EB75A02330DAF8CA71E16A33D6DB09117E83756`). One opt-in real-MariaDB test passed for overlapping room/device identifiers in two synthetic clients, tenant-scoped cancel, unknown-client exclusion, inactive-client exclusion and full-history reactivation. Test-created event/client rows were removed; counts and aggregate fingerprints matched for all four tables and metadata remained 4 tables/44 columns. `clients` and `ncb_esp` auto-increment counters advanced. This tests the state engine and database repositories, not monitoring sockets, audio, reset authorization, or full application behavior.

**Monitoring boundary foundation (not connected):** Added `backend/session/monitoringNamespace.ts` and an isolated socket test. The module authenticates sessions, derives Client User scope server-side, requires Super Admin selection, validates active clients and session expiry, and invalidates affected selections on client revocation. It is not registered in the application and does not yet deliver live events or audio. Its test and the tenant engine tests passed (4 tests); backend typecheck passed. This is synthetic socket-harness coverage, not actual monitoring integration or a Phase 08 security pass. Further work must implement and verify authorized live delivery, reset and audio before exposing the namespace.

**Monitoring delivery foundation and database check:** The unregistered namespace now queues per-socket live-event delivery and revalidates the session, selected tenant, and active-client status before each emission. An isolated mocked socket test exercises scoped event delivery; this does not establish full application isolation. A targeted real-database socket harness test passed for real synthetic sessions, automatic Client User scope, denied cross-client selection, explicit Super Admin selection, and Force Logout/reconnect denial. No live monitoring/audio path or browser integration was enabled. A fresh backup was saved at `C:\Users\Rajesh Kumar\AppData\Local\Temp\opencode\curovox_phase08_delivery_20261205_022531.sql` (SHA-256 `22D025A791785A3A4120E67D0FE2F17CB0A8C8A2C6E9A5D6850C06A9871CC48B`). Synthetic records were removed and counts/fingerprints matched for all four tables; client/user auto-increment counters advanced. Audio, secure reset, client switching UI, stale delivery races, real browser monitoring, and final security verification remain pending.

**Additional isolated socket checks:** A later targeted real-database harness test inserted synthetic events for two clients with overlapping source labels and observed each event only on its authorized socket. Backup: `C:\Users\Rajesh Kumar\AppData\Local\Temp\opencode\curovox_phase08_live_20261205_022651.sql`, SHA-256 `EAA8F20A1D29F8602C05CEC10CE2A086A305EC4B699092AC97EC65266109AAF8`. Test-created event, session, user and client fixtures were removed; counts and aggregate fingerprints matched before/after for all four tables. Client/user/event auto-increment counters advanced. Three mocked socket tests subsequently passed, including delayed selection after switching and deactivation. These are isolated namespace tests, not the registered application monitoring path or browser verification. The namespace remains unregistered while audio, reset, UI and full authorization work continue.

**Registered tenant monitoring, scoped reset/audio, and browser verification:** The authenticated `/monitor` namespace is now registered in `backend/server.ts`. `backend/session/monitoringSelection.ts` keeps the Super Admin selected client per hashed session token; `backend/service/tenantMonitoringEngine.ts` runs the ordered tenant poller, scoped reset inserts, startup replay, reactivation recovery and tenant-keyed audio generation (`${clientId}:${filename}`); `backend/routes/resetRoute.ts` requires session, CSRF, `resetPermission` for client users, an active client, and the same-session Super Admin selection before inserting strict reset rows with `client_code`; `backend/routes/audioRoute.ts` serves a generated file only when it maps to an event owned by the session's authorized client. Static `/audio` bypass and the old global click-to-unlock listener are gone. The namespace attaches scoped `/audio/<file>` URLs to snapshots and live alerts and revalidates session, tenant, active client and generation before each queued emit.

Focused backend tests: `backend/routes/tenantResetAudio.test.ts` passed 6 tests covering blocked reset permission, a client user resetting only its own client, Super Admin same-session selection (and denial without it), inactive-client rejection, audio serving for the authorized tenant, cross-tenant 404, and anonymous 401. The opt-in real-MariaDB socket test now also asserts that `engine.resetClient` clears only the authorized client, writes reset rows with that `client_code`, and leaves the other client's state intact; it passed. Full backend suite: 74 passed, 17 opt-in skipped; backend typecheck/build passed. Frontend lint, `tsc --noEmit` and build passed; the existing large-chunk warning remains.

Earlier browser verification with synthetic tenants (client user and Super Admin; **superseded design**): the Audio Locked screen appeared before unlock; unlock played System Ready first; live alert voice requested only the authorized tenant's generated file; fetching the other tenant's generated file returned 404; encoded path traversal returned 404; Code Blue stayed visible while audio was locked with its own in-overlay unlock button; switching the monitored client stopped the previous tenant's audio and required a fresh manual unlock; reset wrote reset rows only for the authorized client; a client user without a selector was scoped from the session; the NavBar reset control appeared only with permission/selection and active alerts. The in-overlay unlock control and forced manual re-unlock have since been replaced by the revised automatic-unlock behavior described below. The tenant-isolation observations in this paragraph remain valid.

Per the owner's decision, Dashboard, Reports and Form no longer gate their content behind the old Audio Locked screen. They render without initializing any audio; only Live Monitor keeps the explicit unlock button. Instrumented browser checks recorded zero `Audio.play` calls and zero `/audio/` requests on those pages, and the Dashboard weekly report still shows the approved fail-closed error until Phase 10.

Backups before these runs: `C:\Users\Rajesh Kumar\AppData\Local\Temp\opencode\curovox_phase08_reset_20261205_025024.sql` (SHA-256 `A38999106A83C5025F3EA686EB458B44B2439A197C1F8E1B008C4211292350A3`) and `C:\Users\Rajesh Kumar\AppData\Local\Temp\opencode\curovox_phase08_ui_20261205_025157.sql` (SHA-256 `5AA25957C63B935F97E51683B42252A75D136D6BC97E8CC634CDF2794463E0DC`). Synthetic clients, users, sessions, events and generated audio files were removed. `clients`, `users` and `ncb_esp` row counts and fingerprints matched the pre-test baseline (`3`/`1099714980`, `2`/`2080855695`, `10`/`862507606`). `user_sessions` returned to 36 rows, but its aggregate fingerprint differs because the owner's pre-existing Super Admin session `c520a7dc…` had `last_activity_at` legitimately advanced from `21:20:58` to `21:32:06` by authenticated activity; no test-created session rows remain. Auto-increment counters advanced.

**Revised automatic audio unlock, Code Blue gating, and session-ended precedence (current implementation):**

- `frontend/src/context/AlertProvider.tsx` attempts automatic unlock only on the authenticated, authorized Live Monitor. It starts real monitoring playback and waits for the actual `play()` promise to resolve before setting the unlocked state. A rejected promise leaves the app locked and shows the original AUDIO LOCKED screen; the manual ENABLE AUDIO button remains the fallback. There is no app-wide click-to-unlock listener.
- Duplicate automatic attempts are prevented by a per-client/audio-generation attempt key. Leaving Live Monitor, switching the selected client, or a lifecycle change invalidates the key and stale callbacks.
- System Ready plays once per successful monitoring audio initialization, then the latest highest-priority active alert (Code Blue, Emergency, Calling) starts after it ends, so alert voice/siren never overlaps System Ready.
- The Code Blue fullscreen renders only when `codeBlue && isUnlocked`. While audio is locked, the AUDIO LOCKED screen stays visible and the active Code Blue remains in state. Unlocking shows the fullscreen and plays System Ready then the Code Blue voice. No audio-locked control is rendered inside the Code Blue overlay.
- Refresh and re-entry recheck real playback eligibility instead of trusting a stored flag: allowed with no alerts → idle; allowed with Calling/Emergency → alert grid; allowed with Code Blue → fullscreen; blocked → AUDIO LOCKED.
- Dashboard, Reports, and Form no longer gate content or initialize audio; only Live Monitor initializes audio.
- The explicit session-ended state was moved to `frontend/src/Layouts/RootLayout.tsx`, above every route. Session revocation, expiry, Force Logout, and deactivation show SESSION ENDED with SIGN IN AGAIN before Audio Locked, Code Blue, or stale page content can render. The duplicate per-provider session-ended state was removed from `AlertProvider` and `App.tsx`.

**Owner-reported Super Admin Live Monitor issue — root cause and fix:**

- Root cause: the shared `NavBar` Dashboard action routed a `super_admin` to the client-only `/dashboard` route. On Live Monitor that route fetched a client-scoped weekly report without a client selection and rendered `FAILED TO FETCH DATA`. The issue was navigation, not monitoring/audio isolation.
- Fix: `frontend/src/components/NavBar.tsx` now routes `super_admin` to `/admin`; client users keep `/dashboard`. No monitoring, audio, or tenant-scope behavior changed.
- Evidence: from Super Admin Live Monitor, the Dashboard action landed on `/admin` and rendered the Super Admin dashboard. Returning to Live Monitor preserved the selected client and re-initialized audio normally.

**Revised browser verification with synthetic tenants (client user and Super Admin):**

- Client user: automatic unlock played `System Ready.mp3` then the authorized client's alert voice (instrumented `play()` log). Reload auto-unlocked again. With `System Ready.mp3` playback forced to reject (`NotAllowedError`), the original AUDIO LOCKED screen appeared; ENABLE AUDIO then unlocked and played System Ready then the alert. With an active Code Blue while locked, the AUDIO LOCKED screen stayed visible; unlocking showed the Code Blue fullscreen and played System Ready then the Code Blue voice. Cancelling the Code Blue while locked removed it from state, and unlocking returned to the alert grid. Reset produced the idle screen.
- Super Admin: no audio before client selection; selecting Client A auto-unlocked and showed only A's Code Blue/alerts and audio; switching to Client B stopped A's audio and showed only B's Calling alert/audio; blocked playback after selection showed AUDIO LOCKED in both themes; Code Blue fullscreen and reset worked.
- Non-monitoring pages: Dashboard, Reports, and Form recorded zero `Audio.play` calls and zero `/audio/` requests in both themes.
- Session-ended: Force Logout during monitoring produced the SESSION ENDED screen in dark and light themes, ahead of Audio Locked/Code Blue.
- Responsive: no horizontal overflow at 1440, 834, or 390 px in the verified states.

Fresh screenshots are directly in `ui-screenshots/` with the `phase08r-` prefix and cover: client alert grid, idle, Audio Locked, Code Blue locked/unlocked/cancelled, session-ended, disconnected, loading; Super Admin select-client, selected idle, Audio Locked, Code Blue, client switching; and Dashboard/Reports/Form without audio — across light/dark and desktop/tablet/mobile where applicable.

**Latest backup and database integrity:** A fresh pre-test backup is at `C:\Users\Rajesh Kumar\AppData\Local\Temp\opencode\curovox_phase08_audio_20261205_031657.sql` (SHA-256 `071C83FA4D197F2477FD34FC2D1D258F9FFEF14CE2471147D61A920368744D3E`). Synthetic clients 48/49, users 64–66, their sessions, `ncb_esp` sno 33–55, and generated audio files `0841`–`0851`/`0941` were removed. Current counts equal the backup (clients 3, users 2, `ncb_esp` 10, `user_sessions` 36); the session-ID set has no extra or missing rows, and no `P08R%` fixture remains. The owner's pre-existing Super Admin session `c520a7dc…` had `last_activity_at` advanced by authenticated activity; auto-increment counters advanced. The `A0201` audio files predate this run and were left in place.

**Known limitations:** strict location matching can leave an alert active if an ending event repeats different floor, tower, location or place type; a newly detected alert's TTS file may return 404 for roughly a second before generation publishes it, and the frontend retries when `alert-audio-ready` arrives; Dashboard/Weekly Report and Reports remain fail-closed until their Phase 10 scoped replacements. Chromium in this environment permits autoplay, so the blocked-playback paths were exercised by forcing `System Ready.mp3` playback to reject; this is a simulation, not a real browser autoplay denial. Browser audio was muted and audible output was not independently verified. The existing frontend large-chunk build warning remains. UI and formal Phase 08 approval are still pending.

**Latest original-UI consistency retest:** Inspected the original `HEAD:frontend/src/App.tsx` before correcting containment. Real Chrome Playwright verification passed for Client User and Super Admin single Calling, multiple Calling, single Emergency, mixed Calling/Emergency, and multiple Code Blue scenarios. The original 1x1, 2x2, and 2x1 grid arrangements, card classes, ordering, assets, and responsive sizing remained unchanged; multiple Code Blue rendered one latest-event Code Blue without a new grid or counter. The Super Admin content Code Blue stayed within the management content bounds, did not cover the NavBar, and had no clipped content. Fresh screenshots were written directly to `ui-screenshots/` with `phase08-retest-` names, including client and Super Admin mixed alerts, multiple Calling, single Emergency, and multiple Code Blue.

**Latest implementation correction and integrity check:** The Super Admin monitor shell now constrains only the Live Monitor route to the available admin height, while the shared Client User monitor remains layout-transparent. Content Code Blue uses proportional containment sizing only to prevent the original bottom reset button and device label from overlapping; fullscreen Client User Code Blue is unchanged. Frontend lint, TypeScript, and build passed; backend typecheck and build passed. The synthetic marker `p08r_20261206092940` was removed, including its 432 generated test event rows, users, clients, and sessions. Post-cleanup counts are clients 3, users 2, `ncb_esp` 10, user_sessions 38, and zero `p08r_` events. Genuine audible output was not independently verified; the available Chromium automation profile permitted autoplay, so strict browser autoplay denial remains an environmental limitation.

**Focused Super Admin selector-row enhancement:** Added only a tenant-scoped active-alert count and the existing rectangular Reset Alerts control to the right side of the existing Monitor client selector. The count follows the live active state and clears on selection changes; the button is disabled when no tenant, no active alerts, disconnected monitoring, or a reset request is in progress. The existing confirmation modal now accepts optional tenant context and states the selected client, code, count, and that other tenants are unaffected; Client User modal copy remains unchanged. Real Chrome checks passed for Calling + Emergency + Code Blue count, reset confirmation, successful scoped reset, disabled-after-reset state, tenant switching, desktop overflow, and tablet/mobile zero-state layout. Fresh screenshots use `phase08-retest-super-admin-selector-count-*` names. Synthetic fixture marker `p08r_20261206101439` was removed; post-cleanup counts remained clients 3, users 2, `ncb_esp` 10, user_sessions 38, with zero `p08r_` events.

**Mobile-only correction:** Added responsive CSS at the existing `max-width: 480px` breakpoint so the count and Reset Alerts controls share equal widths, consistent heights, balanced spacing, and no horizontal overflow. Desktop and tablet rules were not changed. Real browser checks passed at 320, 360, 390, and 430 px in both dark and light themes; fresh screenshots use `phase08-retest-super-admin-selector-count-mobile-{theme}-{width}` names. No functionality, backend, database, audio, selector, Navbar, alert-grid, or Code Blue code changed for this correction.

**Formal Phase 08 approval:** The user approved the corrected mobile UI and formally approved Phase 08 completion on 2026-12-06. Phase 09 planning is authorized; no Phase 09 implementation has started.

**Dependencies:** Phases 02–07; verified client mapping procedure; explicit approval for alert-state changes.

**Files expected to change:** `backend/server.ts`, `backend/service/alertState.ts`, TTS/audio services, DB query/repository layer, Socket.IO auth/subscription middleware, frontend AlertProvider/Auth context/routes/Navbar.

**Database impact:** Read/write existing `ncb_esp.client_code` only through authorized mappings; no new event table.

**Tasks:**

- Address the explicitly deferred Report, Weekly Report, Reset, and Audio endpoint authorization gaps; no Phase 06 check should be treated as having passed for these endpoints.

- Require authenticated tenant context for all alert queries and socket subscriptions.
- Add SQL predicates for client scope and validate Super Admin selected-client scope.
- Include tenant identity in active-alert and audio cache keys to prevent collisions.
- Restrict static/audio delivery and `alert-audio-ready`.
- Scope reset inserts and in-memory state to the authorized client.
- Preserve priority, Code Blue, Audio Locked, TTS, reconnect, and end-event semantics.
- Prevent login/session warnings from obscuring critical alerts.
- Remove backend Demo Mode route/controller/validation/types/services and `/api/demo` registration after dependency tracing; never delete historical demo rows.

**Security requirements:** Defense in depth at every listed boundary; reject frontend client-code spoofing; no cross-client event/audio leakage; fail closed on missing mapping.

**Test cases:** API/socket/audio/reset/state isolation across two clients; same room/device collision across clients; Super Admin client switching; reconnect; Code Blue; Audio Locked; emergency siren; cancel/ack/reset.

**Acceptance criteria:** A client user can never receive another client's event, report, audio, or reset effect; existing alert behavior remains unchanged within a tenant.

**Rollback plan:** Disable tenant monitor feature and preserve existing ingestion; never bulk-reassign or delete events. Restore prior code only after stopping unauthorized subscriptions safely, and never restore unauthorized reports, audio, alerts, resets, APIs, or sockets. If secure rollback is unavailable, disable the affected feature.

## Phase 09: Unknown Events

**Status:** IN PROGRESS — implementation and verification complete; UI and formal Phase 09 approval pending  
**Objective:** Surface unmapped/invalid `client_code` events to Super Admin without arbitrary assignment.

**Dependencies:** Phase 08 tenant mapping and Super Admin UI.

**Files expected to change:** Backend scoped query/service/controller/routes; frontend Unknown Events page/table; shared types.

**Database impact:** Read-only `ncb_esp` queries; no `unknown_events` table.

**Tasks:**

- Classify NULL, empty, unrecognized, and inactive codes.
- Restrict page/API to Super Admin.
- Preserve source event data and visibility for authorized escalation.
- Document mapping/escalation workflow separately as an approval dependency.

**Security requirements:** Do not expose unknown events to client users; avoid sensitive row logging; authorize every query.

**Test cases:** Four classifications, no arbitrary assignment, inactive mapping, pagination, authorization denial, no event loss.

**Acceptance criteria:** Unknown events are visible to authorized administrators and never silently discarded or assigned.

**Rollback plan:** Remove route/UI only; retain source events and no data mutation. Do not restore unauthorized reports, audio, alerts, resets, APIs, or sockets; if secure rollback is unavailable, disable the feature.

**Implemented files:** `backend/unknownEvents/unknownEventsRepository.ts`, `backend/routes/unknownEventsRoute.ts`, `backend/server.ts`, `frontend/src/pages/UnknownEventsPage.tsx`, `frontend/src/components/AdminLayout.tsx`, `frontend/src/Layouts/RootLayout.tsx`, and `frontend/src/style/management.css`.

**Implemented behavior:** Current-state missing/invalid/inactive classification; valid active-client exclusion; Super Admin-only read-only list/details APIs; backend totals; bounded pagination; combined backend search, classification, event-type, and inclusive date filtering; deterministic received timestamp plus `sno` ordering; existing Curovox table/cards/modal/theme shell; 30-second React Query refresh and focus refresh; no monitoring/audio/TTS integration.

**Verification evidence:** Backend typecheck/build and frontend lint/typecheck/build passed. Authorized local backup: `C:\Users\Rajesh Kumar\AppData\Local\Temp\opencode\curovox_phase09_20261206113348.sql`, SHA-256 `56FC20F7200282B6CF4615ECEA388B031E0D15A2823895AC4F544B4988689B7C`. Synthetic fixtures covered NULL, empty, whitespace, invalid, inactive, valid-active, event types, AM/PM, midnight/noon, employee values, and differing timestamps. API checks passed: unauthenticated `401`, Super Admin list/filter access `200`, Client User access `403`, valid active event excluded, summary totals matched their three classifications, and inactive details included the matched client. Fixtures were removed by marker `p09_20261206113409`; final counts matched backup (clients 3, users 2, user_sessions 49, `ncb_esp` 71), with zero marker rows.

**Screenshots:** Fresh `phase09-unknown-events-*` and `phase09-event-details-*` screenshots were written directly to `ui-screenshots/` for dark/light desktop, tablet, and 320/360/390/430px mobile states, including search and missing/invalid/inactive details. Loading/error-state captures were not completed because the temporary authenticated state expired during the final capture attempt; functional loading/error rendering remains implemented but visually unverified. UI approval and formal Phase 09 approval remain pending.

## Phase 10: Client-wise Reports

**Status:** IMPLEMENTED — UI approved; awaiting formal phase approval  
**Objective:** Add tenant-authorized reporting while preserving existing calculations and CSV behavior.

**Dependencies:** Phase 08 isolation; Phase 05 admin UI; Phase 09 mapping where relevant.

**Files expected to change:** Report controllers/services/query layer, report types, frontend Form/Reports/Dashboard/Admin report pages.

**Database impact:** Read-only scoped `ncb_esp` queries.

**Tasks:**

- Add Super Admin client selector.
- Derive client scope from authenticated context for client users.
- Preserve existing pairing, counts, date boundaries, virtualized table, and CSV columns.
- Review room/device pairing collisions across tenants.
- Keep unknown-event handling separate from ordinary client reports.

**Security requirements:** Authorization before report processing/export; no client-code trust from query/body alone; no cross-tenant CSV.

**Test cases:** Client/Super Admin ranges, boundary dates, pairing, CSV, unknown/inactive code exclusion or approved handling, cross-client denial.

**Acceptance criteria:** Existing report output remains compatible within scope and no report/export crosses tenant boundaries.

**Rollback plan:** Disable client-wise filter and restore existing report route behavior without altering event data, but never restore unauthorized reports, audio, alerts, resets, APIs, or sockets. If secure rollback is unavailable, disable the affected feature.

### Phase 10 verification evidence

**Verification date:** 2026-12-06

- Reporting refresh policy approved: Today’s Summary and Weekly Summary refresh every 30 seconds while visible and on window focus; generated historical reports remain stable until regenerated.
- Added authenticated, server-side report scope resolution. Client Users are bound to their session client; Super Admin requests require an active `clientId` and validate it against `clients`.
- Both report endpoints scope `ncb_esp` through the selected active client before lifecycle processing. Existing `reportGenerate()` pairing and inclusive local IST date boundaries remain in use.
- Restored the original report workflow with the tenant-aware Super Admin selector, date-range form, virtualized report table, and CSV export mapping.
- Backend API fixture verification passed: Super Admin selection required (`400` without selection), two synthetic tenants returned separate equivalent results, Client User returned only its session tenant, and a cross-tenant `clientId` override returned `403`.
- Synthetic fixture cleanup passed: only Phase 10-created client/user/session/event rows were removed; final counts were clients `3`, users `2`, and `ncb_esp` `71`. One pre-existing/browser-created session remained in the local session table and was not deleted.
- Backend tests: `74 passed`, `17 skipped`; frontend TypeScript and build passed; frontend lint passed with the existing TanStack Virtual compatibility warning.
- Browser evidence captured under `ui-screenshots/phase10-*` for selected-client dark desktop, dark mobile, and light desktop views. Browser verification found and fixed a missing selected-client query parameter on the date-range link.

- Final retest corrections: compacted the Reports Overview selector, kept the seven-card grid shared by Overview and Generated Reports, fixed `/admin/reports/*` Sidebar selection, removed full-viewport report wrappers from the management shell, and made generated report loading/empty/error states settle from the URL-scoped request.
- Client `1003 — test1` verification passed: zero summary counts and empty weekly data remained valid; a date-range request returned successfully with zero records and rendered the original No Records Found illustration/message instead of an indefinite loader.
- Reporting navigation verification passed for direct route navigation and the generated/form workflow; Reports remained the active Sidebar item on `/admin/reports`, `/admin/reports/form`, and `/admin/reports/generated`.
- Fresh retest screenshots are stored directly in `ui-screenshots/` with the `phase10-retest-*` prefix, including selected/empty overview, actual generated records, client 1003 empty state, light/dark themes, desktop, tablet, and mobile evidence.
- Client User Reports Overview correction: restored the Client User-only two-column desktop layout with Weekly Call Summary on the left and Date-wise Reports Overview on the right, while retaining the seven-card desktop row and responsive stacking below the tablet breakpoint. Super Admin reporting styles remain separately scoped and unchanged.
- Client User verification passed in dark and light themes at desktop, tablet, and mobile widths. The chart/date-wise sections were side-by-side at 1024px, stacked at 390px, and mobile evaluation reported no horizontal overflow. Fresh correction screenshots use the `phase10-client-retest-*` prefix.
- Follow-up original-layout correction: compared the initial commit's `TodayCounts` and `WeeklyChart` geometry and restored the Client User flex-wrap card row, original 192px card dimensions and 24px gaps, full-width content, 720px chart maximum, 320px chart height, original lower-section spacing, and unconstrained desktop date-wise alignment. The Super Admin `.reporting-overview` rules were not changed.
- Fresh original-layout comparison screenshots are stored directly in `ui-screenshots/` with the `phase10-client-layout-correction-*` prefix. Browser checks passed in dark/light desktop, tablet, and mobile themes: seven cards are 192px square in the desktop row, the desktop date-wise heading remains on one line, responsive lower content stacks without horizontal overflow, and the Bed/Toilet card retains the original internal layout.
- Client User Generated Reports table correction: restored the original single TanStack Virtual row mechanism with stable `sno` item keys for the normal Client User route, retained 53px rows and overscan 5, and scoped a viewport-aware internal table height to the non-embedded Client User surface. The table height is capped by available viewport space and by the authorized row count for small datasets, while horizontal and vertical scrolling remain inside the table.
- Generated table verification passed with the existing authorized 24-row dataset: 17 visible headers remained aligned, 14 rows were rendered in the viewport with the rest virtualized, the internal scroll position changed smoothly in both axes, the sticky header stayed at the table top, row selection toggled on/off, and the complete report data remains the source for CSV mapping. Empty-date API checks returned zero records without changing data.
- Browser-only virtualization stress verification passed with an in-memory 200-row expansion of the authorized response: the table viewport stayed bounded at 458px, the virtual body represented all 200 rows, only 14 rows rendered, all 17 headers remained present, and horizontal scrolling remained internal. No database or API source data was changed.
- Fresh light/dark desktop, tablet, and mobile screenshots are stored directly in `ui-screenshots/` with the `phase10-client-generated-table-*` prefix. Super Admin table behavior remains guarded by the existing embedded path; the new client table class, height variable, and stable-key option are excluded from the embedded Super Admin surface.
- Follow-up table-height correction: increased only the normal Client User table viewport to a dynamic target of approximately 15 existing 53px rows plus the sticky header at standard desktop height, with reduced caps for tablet and mobile. The table remains an internal scroll viewport and does not change row height, columns, virtualization, CSV data, or Super Admin styling.
- Fresh final screenshots are stored directly in `ui-screenshots/` with the `phase10-client-generated-table-height-*` prefix. Browser metrics passed in dark and light themes: desktop viewport 848px (approximately 15 rows), tablet viewport 620px, mobile viewport 470px, sticky header remained at the table top after scrolling, 17 columns remained present, and horizontal scrolling stayed internal.
- Client User profile/logout integration: added a compact Ant Design initials avatar after the existing theme toggle, a read-only profile dropdown showing the authenticated name, `User` label, email, assigned client name/code, and logout action, plus a themed confirmation modal. Super Admin's existing management account control remains unchanged.
- Added the minimal authenticated `GET /api/auth/profile` lookup for email and assigned client name/code without changing the existing `/api/auth/me` identity contract. Logout now surfaces failed requests instead of clearing the local session on an unsuccessful response; successful logout continues to revoke the current session, dispatch session-ended cleanup, and replace-navigate to Login.
- Client browser verification passed: profile data loaded from the authenticated session, dropdown opened below the avatar without horizontal overflow, the 32px desktop and 28px mobile avatar sizes were verified at 320/360/390/430px, dropdown and logout modal were checked in dark/light themes, Cancel preserved the session, and confirmed Logout redirected to `/login`.
- Fresh profile screenshots are stored directly in `ui-screenshots/` with the `phase10-user-profile-*` prefix, including dark/light desktop dropdowns, dark/light logout modals, and dark/light desktop/tablet/mobile viewport captures. Existing Super Admin markup/styles were preserved by role-scoping the new profile branch.
- Session lifecycle regression correction: confirmed that the backend created a valid replacement session (`/api/auth/me` returned `200` after re-login), while delayed `session-ended` callbacks from the revoked monitor/presence sockets and stale unauthorized request handlers could still dispatch the unscoped global browser event after the new login. The backend's session-cookie replacement and session-ID revocation boundaries were not the cause.
- Added a frontend session-generation boundary in `frontend/src/context/sessionLifecycle.ts`. Login, successful manual logout, monitor/presence socket callbacks, delayed presence/report `401` handlers, and React Query cache clearing now carry or validate the generation that created them. Old generations are ignored; legitimate current-generation expiry, force logout, deactivation, and password-revocation events still surface the existing Session Ended state. Manual logout is explicitly cleanup-only and does not show that state.
- Browser regression passed for Client User: Login → Logout → Login returned to the Live Monitor, the fresh `/api/auth/me` response was `200`, the stale pre-login socket event did not display Session Ended, and the manual logout event did not display Session Ended. Existing backend session/force-logout/deactivation/expiry tests remained green.
- Session regression files: `frontend/src/context/sessionLifecycle.ts`, `frontend/src/context/SessionProvider.tsx`, `frontend/src/main.tsx`, `frontend/src/components/PresenceBridge.tsx`, `frontend/src/context/AlertProvider.tsx`, and `frontend/src/components/Reports.tsx`. No package, schema, server authorization, profile UI, Navbar, report, alert, audio, or monitoring design changes were made.
- Login mode correction: investigation found no `localStorage`, `sessionStorage`, or navigation-state retention; `LoginPage` owned the mode as local state and initialized it to `super_admin`. The initializer now defaults to `client` only. Manual mode switching and authentication submission behavior are unchanged.
- Login browser verification passed after Client User logout: Client User was selected on the initial Login page and after refresh, switching to Super Admin hid Client Code, switching back restored it, and the default remained Client User in both dark and light themes. No backend/API/schema changes were made.

**Known limitations:** Formal phase approval is still required. The frontend build retains the existing large-chunk warning, and lint retains the existing TanStack Virtual “Compilation Skipped” warning. Full Phase 11 security/performance review remains pending.

## Configuration audit and centralization

**Status:** IMPLEMENTED — verification in progress; Phase 11 remains pending

- Audited all source `process.env` and `import.meta.env` usage, `.env`/`.env.example` keys, database pools, authentication/session settings, rate limiting, polling, Socket.IO boundaries, Edge/Kokoro TTS, audio queues, logging, reports, Unknown Events, React Query, Vite, and CLI/test startup paths.
- Added typed backend validation in `backend/config/environment.ts` using the existing dotenv and Zod packages. Configuration is parsed once before dependent services initialize; invalid ports, URLs, booleans, ranges, enums, and required database values fail startup with sanitized messages.
- Centralized approved backend operational settings across database pool sizing, login rate-limit thresholds, fixed seven-day sessions, session validation/activity cadence, alert polling, audio authorization lookback, audio output path, logging level/pretty mode, shutdown timeout, and existing TTS settings.
- Centralized approved frontend build-time/development settings in `frontend/src/config/environment.ts` and `frontend/vite.config.ts`: app base path, development port, backend proxy target, refresh interval, socket path, server URL, and session warning duration.
- Replaced the tracked `backend/.env.example` database credential with a safe placeholder. Existing ignored `.env` values were preserved; new non-secret keys were added without printing secret values.
- No new rate-limit policies were added. Login remains 10 requests per 15 minutes using the existing in-process IP-keyed limiter and standard headers. Roles, permissions, tenant isolation, alert rules, report calculations, schema/table names, Socket.IO authorization, and TTS fallback order remain source-controlled.
- Backend changes require a backend restart. Frontend development changes require a Vite restart; production frontend changes require a new build. No hot reload or settings UI was introduced.

**Configuration verification:** Backend typecheck/build/tests passed (`74 passed`, `17 skipped`); frontend TypeScript/build passed; frontend lint passed with the existing TanStack Virtual warning; invalid numeric, boolean, URL, and Vite port configurations failed with sanitized actionable errors; `.env` and `.env.example` key sets were synchronized without exposing values. The frontend build retains the existing large-chunk warning.

## Phase 11: Comprehensive security, logging and performance verification

**Status:** IMPLEMENTED — verification complete; UI approved; formal Phase 11 approval pending  
**Objective:** Verify security controls, observability, and critical monitoring performance before integration.

**Dependencies:** Phases 01–10 implementation candidates.

**Files expected to change:** Security middleware, logger configuration, validation schemas, test suites, performance documentation/configuration.

**Database impact:** Read-only verification plus controlled session maintenance in isolated test DB only.

**Tasks:**

- Configure Helmet, rate limits, Zod, cookie parsing, Pino/Pino HTTP, CSRF, secure cookies.
- Review authorization paths and structured log redaction; do not add audit tables or an audit-management module.
- Profile Socket.IO, alert polling, TTS queue, report queries, and Ant Design portal rendering with Chrome DevTools.
- Check error responses do not leak credentials/row-sensitive information.
- Verify rejected audit-table/module proposals remain absent; retain only Pino/Pino HTTP application logging and `user_sessions` login/logout history.

**Security requirements:** Threat-model auth/session/tenant/audio/reset paths; verify force logout and expiry are fail-closed.

**Test cases:** OWASP-style auth/session checks, rate limits, CSRF, cookie flags, cross-tenant fuzzing, load/latency, log redaction, browser performance.

**Acceptance criteria:** Security and performance evidence is recorded; no critical isolation or monitoring continuity issue remains unapproved.

**Rollback plan:** Revert only verified middleware/config changes; retain evidence and do not disable controls or restore unauthorized reports, audio, alerts, resets, APIs, or sockets to make tests pass. If secure rollback is unavailable, disable the affected feature.

### Phase 11 implementation and verification evidence

**Implementation date:** 2026-12-06

- Added carefully scoped Helmet headers in `backend/server.ts`: CSP compatible with same-origin application assets, WebSocket connections, generated audio, inline Ant Design/Curovox styles, fonts, images, GIFs, and chart rendering; `X-Content-Type-Options`, frame protection, referrer policy, and cross-origin resource policy are enabled. HSTS remains disabled outside `production`, so local HTTP development is not forced to HTTPS.
- Added centralized `pino-http` request logging using the existing `LOG_LEVEL`, `LOG_PRETTY`, and Pino logger. Request IDs are generated or safely bounded from `X-Request-Id`; request bodies, cookies, authorization headers, CSRF headers, and sensitive query values are redacted. Socket.IO and audio request completion logs are suppressed to avoid repetitive noise.
- Added `backend/middleware/httpErrorHandler.ts` for escaped Express errors. Existing route-level response bodies remain intact; unexpected errors return stable sanitized messages while detailed diagnostics stay in structured logs.
- Added an explicit `100kb` JSON body limit. Oversized requests return HTTP 413; malformed JSON returns a sanitized HTTP 400 response.
- Consolidated key database, authentication, alert, socket, shutdown, audio queue, and TTS operational messages through the existing Pino logger. No logging package, audit table, external service, or retention policy was added.
- Added route-level lazy loading in `frontend/src/Layouts/RootLayout.tsx` for dashboards, reports, management pages, and the not-found page. The Live Monitor and Login paths remain eager to protect monitoring startup and authentication behavior. The visible fallback is limited to route chunk loading.
- Preserved the documented TanStack Virtual integration. The remaining lint message is the React Compiler `incompatible-library` warning at `frontend/src/components/Reports.tsx`; no unsupported workaround or global rule suppression was introduced.
- Updated `backend/users/userBrowser.integration.test.ts` to use the visible Super Admin login mode and deterministic URL assertions. The previous failure was a stale test assumption that conflicted with the approved Client User default.
- Updated `AGENTS.md` with permanent real-user navigation, direct-URL separation, responsive/theme verification, screenshot, and UI approval rules.

**Performance measurements:**

| Measurement | Before | After | Result |
|---|---:|---:|---|
| Main frontend JavaScript chunk | 2,167.20 kB | 1,115.57 kB | 48.5% smaller |
| Main frontend gzip size | 665.43 kB | 359.76 kB | 45.9% smaller |
| Largest remaining chunk | 2,167.20 kB | 1,115.57 kB | Warning remains, but reduced |
| Frontend production build | PASS, 9.23 s | PASS, 20.92 s | Build time varies by local cache/workload |
| Backend startup health | HTTP 200 | HTTP 200 | Preserved |
| Oversized JSON request | Implicit behavior | HTTP 413 | Explicit bounded behavior |

No fabricated database latency, alert polling, TTS, CPU, memory, or React-render measurements are reported. The code audit found serialized polling, bounded audio concurrency, duplicate task coalescing, and cleanup timers already in place; no behavior-changing tuning was justified.

**Security and database verification:**

- Runtime header verification passed in local HTTP development; HSTS was absent as intended.
- Error responses for malformed and oversized requests were sanitized.
- Existing auth, CSRF, session, tenant, audio, reset, Socket.IO, report, and Unknown Events tests remained passing.
- Fresh local database backup created before integration testing:
  `C:\Users\Rajesh Kumar\AppData\Local\Temp\opencode\curovox_multi_tenant_phase11_pre_integration.sql`
- Pre/post table row-count and CRC fingerprints matched exactly after cleanup. No existing records or `ncb_esp` rows changed.
- Synthetic UI and integration fixtures were removed using exact identifying predicates.

**Test results:**

- Backend unit/regression suite: **74 passed, 17 skipped** when opt-in integrations were disabled.
- Backend full opt-in suite with database and system-Chrome browser integration: **93 passed, 0 skipped**.
- Backend typecheck: **PASS**.
- Backend build: **PASS**.
- Frontend TypeScript: **PASS**.
- Frontend lint: **PASS with one existing TanStack Virtual warning**.
- Frontend production build: **PASS with reduced chunk-size warning**.
- `git diff --check`: **PASS** apart from normal Windows line-ending notices.

**Browser workflows:**

- Normal navigation was performed from the application entry page using visible controls: Super Admin login mode, Sidebar Dashboard → Clients → Users → Live Monitor → client selector → Unknown Events → Reports → profile menu → Logout; Client User login → Dashboard → Back → profile menu → Logout.
- Direct URLs were used only by the pre-existing isolated browser integration for dedicated session/presence testing and were not used to bypass normal navigation.
- Desktop, tablet, mobile, light-theme, and dark-theme checks passed. Fresh screenshots are stored directly in `ui-screenshots/`:
  - `phase11-admin-dashboard-dark-desktop.png`
  - `phase11-live-monitor-dark-desktop.png`
  - `phase11-client-monitor-light-mobile.png`
  - `phase11-login-light-mobile.png`
  - `phase11-login-light-tablet.png`
- The only browser console errors observed were expected unauthenticated `/api/auth/me` checks and existing externally hosted slider image requests blocked by the browser inspection environment. No application navigation or API failure was observed during the authenticated workflow.

**Dependency audit status:**

- Frontend remains at **13 vulnerabilities**: 1 critical, 5 high, 7 moderate.
- Backend remains at **9 vulnerabilities**: 7 high, 2 moderate.
- No package upgrades, lockfile changes, `npm audit fix`, or force remediation were performed during Phase 11.
- Separate remediation recommendations are required for React Router, Socket.IO/Engine.IO/`ws`, ESLint development dependencies, and Kokoro/Transformers/Sharp/ONNX Runtime. Kokoro-related fixes currently have no direct audit fix and require compatibility testing before any decision.

**Remaining limitations:** The React Compiler/TanStack Virtual warning, reduced-but-still-large shared frontend chunk, existing dependency vulnerabilities, and externally hosted slider assets remain documented. Phase 12 has not started. No commit, push, or deployment was performed.

## Phase 12: Complete integration and regression testing

**Status:** COMPLETED — verified and approved by user on 2026-12-06  
**Objective:** Demonstrate the complete approved system without real hospital events.

**Dependencies:** All prior phases, approved pending decisions, isolated local fixtures.

**Files expected to change:** Test fixtures/specs, CI/task configuration only if approved, final status documentation.

**Database impact:** Isolated test database only; production/local live database remains untouched.

**Tasks:**

- Run unit tests with Vitest.
- Run API/auth tests with Supertest.
- Run browser flows with Playwright.
- Use Chrome DevTools for responsive/theme/performance checks.
- Run existing frontend lint/typecheck/build and backend typecheck/build.
- Exercise all requirements and existing business logic regression scenarios.
- Verify Demo Mode removal: `/demo-mode` is unavailable, `POST /api/demo` is unavailable, `Alt+Shift+D` does nothing, no Demo Mode controls/badges/imports/references remain, and no historical `ncb_esp` records were deleted.
- Record evidence, known limitations, and user approvals.

**Security requirements:** Test credentials/tokens are synthetic and isolated; no production access; no real alert/reset operations.

**Test cases:** Full matrix from `REQUIREMENTS.md`: auth, sessions, force logout, isolation, unknown events, reports, alerts, Code Blue, Audio Locked, theme, Navbar, responsive UI.

**Acceptance criteria:** All mandatory tests pass or have explicit approved exceptions; no phase is marked complete without evidence.

**Rollback plan:** Do not deploy until evidence is approved. If integration fails, keep the current baseline and roll back only new feature boundaries/data migrations under approved procedure; never restore unauthorized reports, audio, alerts, resets, APIs, or sockets. If secure rollback is unavailable, disable the affected feature.

### Phase 12 verification evidence

**Verification date:** 2026-12-06

#### Requirements traceability summary

| Requirement area | Status | Implementation/evidence | Limitation |
|---|---|---|---|
| Database target and preservation | Passed | `backend/database/schema.sql`; MySQL metadata and aggregate fingerprints | Auto-increment values are not treated as data fingerprints |
| CLI, authentication, password policy, rate limiting | Passed | `backend/auth/`, `backend/scripts/`, auth tests, real browser login modes | Saved-password-manager autofill is not automatable here |
| Seven-day sessions, CSRF, logout, Force Logout, expiry | Passed | `backend/session/`, session/user/browser integration suites | Long-duration wall-clock expiry was verified through controlled fixtures/tests |
| Client and user administration | Passed | `backend/clients/`, `backend/users/`, route/database/browser suites and visible UI workflows | No production deployment test performed |
| Tenant-scoped monitoring, reset, audio authorization | Passed | `backend/service/tenant*`, `backend/session/monitoringNamespace.ts`, reset/audio tests and opt-in integrations | Audible output cannot be independently verified in this environment |
| Alert lifecycle and source matching | Passed | Tenant state/processor/replay/engine tests and database integration coverage | Strict location matching intentionally leaves inconsistent end events active |
| Code Blue and Audio Locked behavior | Passed | AlertProvider/Code Blue implementation and Phase 08 browser evidence | Browser autoplay denial was simulated by rejecting `play()`, not independently induced |
| Demo Mode removal | Passed | No source references; `/demo-mode` rendered 404; `/api/demo` did not succeed; Alt+Shift+D had no effect | Unauthenticated `/api/demo` returns 401 through fail-closed routing rather than a 404 |
| Unknown Events | Passed | `backend/unknownEvents/`, `UnknownEventsPage`, Super Admin-only API/UI checks | Existing historical events are intentionally read-only |
| Reports and CSV | Passed | `backend/reporting/`, report pages, scoped API/integration/browser evidence | Large shared frontend chunk remains |
| Security middleware and logging | Passed | Helmet/Pino/error-handler runtime checks and regression test | Dependency advisories remain unresolved |
| Responsive/theme/navigation behavior | Passed | Real entry-page browser navigation, desktop/tablet/mobile screenshots, dark/light checks | No UI code was changed in Phase 12 |
| Production configuration/build | Passed | Backend/frontend builds, `/curovox/` production base-path check, env-key synchronization | No deployment was performed |
| Failure/recovery behavior | Passed | Socket/session/retry/route regression coverage and browser logout/re-entry checks | Full external TTS outage and independently audible recovery remain environment-limited |

#### Database safety and preservation

- Fresh pre-test backup:
  `C:\Users\Rajesh Kumar\AppData\Local\Temp\opencode\curovox_multi_tenant_phase12_pre_integration.sql`
- SHA-256: `5135E6038A543C6C11CFB6B343556C86632857D40B41DA27E5552E1ADBB05CEA`
- Backup size: 31,918 bytes.
- Fresh baseline and post-cleanup counts/fingerprints matched exactly:
  - `clients`: 3 / `7511295193`
  - `users`: 4 / `13920942393`
  - `user_sessions`: 81 / `168127621710`
  - `ncb_esp`: 71 / `158425868588`
- Exactly four base tables and 44 columns remained. No `ncb_esp` rows were inserted, updated, or deleted. Synthetic Phase 12 UI fixtures were removed by exact IDs and identifying emails.
- The prior Phase 11 snapshot had 80 sessions; the current fresh Phase 12 baseline has 81. This is reported as legitimate prior session activity/state, not silently normalized or deleted.

#### Automated verification

- Backend default suite: **27 files, 76 passed, 17 skipped**.
- Backend full opt-in suite: **27 files, 93 passed, 0 skipped**.
- Backend typecheck: **PASS**.
- Backend build: **PASS**.
- Frontend TypeScript: **PASS**.
- Frontend lint: **PASS with one known TanStack Virtual React Compiler warning**.
- Frontend production build: **PASS**; largest shared chunk 1,115.57 kB / 359.76 kB gzip.
- `git diff --check`: **PASS** apart from Windows line-ending notices.
- Dependency audits: frontend **13** vulnerabilities (1 critical, 5 high, 7 moderate); backend **9** (7 high, 2 moderate). No package or lockfile changes were made.

#### Runtime and browser evidence

- Local runtime health returned HTTP 200 with request ID, CSP, CORP, Referrer-Policy, `nosniff`, and frame protection headers. HSTS was absent in local HTTP development as intended.
- Restricted CORS preflight returned 204 with the configured frontend origin and credentials.
- Malformed JSON returned HTTP 400 without exposing parser details.
- Real entry-page navigation used visible controls for Super Admin Dashboard → Clients → Users → Live Monitor/client selector → Unknown Events → Reports → Logout, then Client User Live Monitor → Dashboard → theme toggle/mobile resize → profile/logout confirmation.
- Direct navigation was used only for the permitted Demo Mode invalid-route check. `/demo-mode` rendered the 404 page; `Alt+Shift+D` did not navigate or expose Demo Mode.
- Fresh Phase 12 screenshots are directly in `ui-screenshots/`:
  - `phase12-login-light-desktop.png`
  - `phase12-super-admin-monitor-dark-desktop.png`
  - `phase12-client-monitor-dark-desktop.png`
  - `phase12-client-dashboard-light-mobile.png`
- No visible UI implementation changed during Phase 12; separate UI-change approval is not required. Final visual verification is complete.

#### Known limitations and deferred decisions

- Frontend and backend dependency vulnerabilities remain documented. React Router, Socket.IO/Engine.IO/`ws`, ESLint tooling, and Kokoro/Transformers/Sharp remediation require a separate package-change decision.
- TanStack Virtual remains compatible at runtime but emits the existing React Compiler warning.
- Genuine audible output, independently induced autoplay denial, and saved browser password-manager autofill cannot be proven by this environment.
- Existing externally hosted slider image requests may be blocked by the browser inspection environment; this does not affect authenticated navigation or tenant API checks.
- No commit, push, deployment, schema change, package upgrade, or Phase 12 UI/business-logic change was performed.

#### Dependency remediation review

The user requested a remediation review without authorizing package changes. Current installed paths and recommendations are:

| Finding | Current path | Candidate action | Decision/risk |
|---|---|---|---|
| React Router high findings | `react-router-dom 7.18.4` → `react-router 7.18.4` | Evaluate patch `7.18.7` | Low-to-moderate risk; retest BrowserRouter, basename, deep links, lazy routes, and protected redirects |
| Socket.IO/Engine.IO/`ws` high findings | Socket.IO `4.8.3` → Engine.IO `6.6.11` → `ws 8.21.1` | Evaluate coordinated Socket.IO `4.8.4` client/server patch | Must retest authenticated `/monitor` and `/presence`, reconnect, expiry, and tenant selection; do not use npm's unrelated downgrade suggestion |
| Transformers/Kokoro/Sharp/ONNX high findings | Transformers.js `3.8.1`, Kokoro `1.2.1`, Sharp `0.34.5`, ONNX Runtime `1.21.0` | Separate compatibility investigation toward current Transformers.js `4.3.2` dependency set | No direct audit fix; production audio fallback/model behavior could regress |
| ESLint/TypeScript tooling moderate findings | Frontend development dependency chain | Separate dev-tool patch review | Does not ship in the runtime bundle; verify lint/compiler behavior |

`npm outdated` also reports unrelated newer packages. No broad update is recommended during final stabilization. No `npm audit fix`, `npm audit fix --force`, manifest edit, or lockfile edit was performed.

## Status summary

| Phase | Status |
|---|---|
| 01 Project preparation/package verification | COMPLETED |
| 02 Database implementation | COMPLETED |
| 03 Super Admin CLI/authentication | COMPLETED |
| 04 Session management/Force Logout | COMPLETED |
| 05 Theme/Login/Admin Dashboard | COMPLETED |
| 06 Client Management | COMPLETED |
| 07 User Management/Reset Permission | COMPLETED |
| 08 MultiTenant Live Monitor/audio isolation | COMPLETED |
| 09 Unknown Events | COMPLETED — final approval evidence recorded |
| 10 Client-wise Reports | COMPLETED — final approval evidence recorded |
| 11 Security/logging/performance verification | COMPLETED |
| 12 Integration/regression testing | COMPLETED |

## Error-handling enhancement work

### Phase 1 — Backend logging and schema validation

**Status:** Implemented and verified; awaiting user phase approval.

- Added read-only validation for the required tables and named columns.
- Added sanitized structured error context for operational logs.
- Improved approved route, polling, Socket.IO/session, transaction cleanup, TTS, and shutdown error logging.
- Preserved existing retry, recovery, transaction, tenant, socket, and audio behavior.
- Verification: backend tests 80 passed/17 skipped; typecheck and build passed.

### Phase 2 — API error responses

**Status:** Implemented and verified; awaiting user phase approval.

- Added additive API error responses with stable codes and development-only sanitized technical detail.
- Standardized centralized and report error responses while preserving existing status codes, messages where compatibility mattered, and successful response shapes.
- Added safe report access codes and removed raw TTS technical errors from Socket.IO payloads.
- Verification: backend tests 81 passed/17 skipped; typecheck and build passed.

### Phase 3 — Frontend error feedback

**Status:** Implemented; automated checks passed; browser/UI verification pending.

- Distinguished genuine unauthenticated session restoration from network, server, and malformed-response failures.
- Added defensive Fetch error parsing for dashboard failures and meaningful date-range report messages with session-expiry handling.
- Added existing Toastify feedback for CSV export failures.
- Added existing notification feedback for actionable monitoring connection and audio playback failures.
- Preserved existing loading cleanup, Audio Locked fallback, successful report/CSV behavior, and existing Console statements.
- Verification: frontend typecheck and build passed; lint passed with the existing TanStack Virtual warning.

### Phase 4 — Regression and browser verification

**Status:** Automated and mocked-browser verification completed; authenticated live-role and live-alert coverage remains limited; UI approval pending.

- Backend tests: 81 passed/17 skipped; backend typecheck/build passed.
- Frontend typecheck/build passed; lint passed with the existing TanStack Virtual warning.
- Read-only startup output verified database connectivity and schema validation: 4 required tables, 0 missing tables, 0 missing columns.
- Production-mode API helper output excluded technical error detail; development-mode output included the sanitized technical message and stable database code.
- Browser entry flow, invalid login feedback, session-restore failure feedback, monitoring connection feedback, defensive dashboard error handling, and report failure feedback were verified with Playwright.
- Screenshots were saved directly under `ui-screenshots/` with `phase4-` filenames.

#### Phase 4 limitations

- No live authenticated Super Admin or Client User browser workflow was run in this phase because no test credentials were used and no live alert was induced.
- No database outage, missing-table mutation, deadlock, TTS provider outage, or browser audio failure was deliberately triggered.
- Safe route mocks were used for malformed/failed API and session-restoration browser scenarios.
- A pre-existing process occupied port 5000 during one service-start attempt; the structured shutdown path logged the actual `EADDRINUSE` exception and schema verification output. The existing local service was not forcibly interrupted.

### Deferred error-handling findings

EH-010 (database timeout policy), EH-014 (callback-pool monitoring), and EH-020 (React error boundary) remain deferred and unchanged.

## Report generation failure UI enhancement

**Status:** Implemented, browser-verified, and approved by the user.

- Added `frontend/src/components/ReportErrorState.tsx`, reusing the existing disconnected-state classes without modifying the existing `SERVER DISCONNECTED` screen or its CSS.
- Applied the state only to genuine report-generation and generated-report loading failures for Client User and Super Admin report surfaces.
- Successful reports, No Records Found, date validation, permission handling, session expiry, monitoring status, active-alert counts, Audio Locked, Code Blue, Navbar, and Sidebar behavior remain unchanged.
- Playwright verification covered both roles with safe mocked report failures and successful empty-report recovery, including preserved Back navigation.
- Fresh screenshots are stored directly in `ui-screenshots/` using `report-error-` filenames for dark/light desktop, tablet, and mobile states.

### Report generation failure UI correction

**Status:** Implemented, browser-verified, and approved by the user.

- Super Admin report failures now occupy and center within the available management content region; the report-only scanline layer spans that region without changing Navbar or Sidebar styling.
- Mobile and tablet report headings remain centered when wrapped, with protected horizontal padding and no measured horizontal overflow.
- Report subtitles use a slightly stronger report-only contrast treatment while retaining the existing Curovox typography and glow language.
- Client and Super Admin correction screenshots were regenerated for dark/light desktop, tablet, and mobile viewports under `ui-screenshots/` with `-correction` filenames.
- Failure-to-recovery verification showed the report failure state, then the existing No Records Found state after a successful response, and preserved Client User Back navigation.
- In the safe local browser fixture, the monitoring status was `DISCONNECTED` both before and after the mocked report failure and the active-alert text remained `NO ACTIVE ALERTS`. This reflects the unavailable local socket fixture, not a report-induced transition. The report request is isolated to `Reports.tsx`; it does not call monitoring or audio state setters. No live socket/audio alert was induced.

## Targeted error-handling corrections

**Status:** Implemented, verified, and approved by the user on 2026-12-15.

### Confirmed corrections

- `frontend/src/components/Form.tsx`: report requests now capture session generation and request identity at start, clear stale report data, validate successful response shape, ignore stale success/error/loading callbacks, preserve 401 session expiry handling, and reserve the Report Error screen for technical failures. Expected 400/403 responses use existing Toastify feedback.
- `frontend/src/components/Reports.tsx`: generated-report requests now use the same request/session protection and response-shape validation. Technical 500/503, network, malformed, and unexpected processing failures use the approved Report Error screen; expected 400/403 responses do not.
- `frontend/src/context/AlertProvider.tsx`: report state and report data are cleared when authenticated identity scope changes, preventing prior-user report state from persisting.
- `frontend/src/context/SessionProvider.tsx`: login responses now handle HTML, empty, malformed, and unexpected responses safely while preserving 429 `Retry-After` countdown behavior.
- `backend/config/errorContext.ts`, `backend/config/logger.ts`, and `backend/middleware/apiError.ts`: technical diagnostics now use an allow-listed error shape and shared sanitization for messages, stacks, SQL messages, credential/token/header values, duplicate-entry values, SQL value lists, and filesystem paths. Production responses remain public-safe; development responses retain sanitized details.
- Focused backend tests were expanded for nested/sensitive error data and sanitized development detail.

### Verification evidence

- Backend full suite: **83 passed, 17 skipped**; backend typecheck/build passed.
- Frontend typecheck/build passed; lint passed with only the existing TanStack Virtual warning.
- Client User and Super Admin browser fixtures: technical 500 and malformed report responses displayed `REPORT GENERATION FAILED`; expected 400/403 responses did not display that screen; successful empty responses displayed the existing No Records Found state.
- Failure-to-success recovery returned to the existing successful/empty-report state without stale report data.
- Login fixture checks: HTML proxy failure and empty response showed `Unable to sign in.`; 429 with `Retry-After` preserved the existing countdown.
- Stale-session fixture: a delayed User A report 401 did not end the newer session after logout/login transition. The fixture used a safe mocked monitoring connection and did not claim live socket/audio coverage.
- Development API example returned sanitized detail including `Unknown column client_code` without password/token values. Production returned only `success`, safe code, and public message.
- Read-only database counts were checked through MySQL MCP; no tables, columns, or rows were changed.

### Remaining limitation

- **Live connected monitoring/audio regression: NOT VERIFIED.** No reusable authorized test credentials were available, and the local environment did not provide `mysqldump`/`mysql` CLI tooling for the required pre-fixture backup. No synthetic client/user/event fixtures were created, and no live alert or audio playback was induced. The implementation preserves the existing shared `AlertProvider` socket/audio path by code review and mocked browser isolation only.

### Next approved objective

- Complete authorized connected monitoring/audio regression across Client User and Super Admin workflows. This requires either reusable authorized local credentials or explicit approval and tooling for a backed-up synthetic fixture. Do not create fixtures, mutate `ncb_esp`, induce alerts, or claim audio PASS until that prerequisite is available.

## Final connected regression verification

**Status:** Verification completed; no implementation correction identified.

### Safety and environment evidence

- Read `credential.md` and followed the local backup-first procedure.
- XAMPP installation locations were checked. No XAMPP `mysql.exe` or `mysqldump.exe` was found.
- The separate MySQL Server installation was used:
  - `C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe`
  - `C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqldump.exe`
- Pre-fixture backup created before synthetic rows:
  `C:\Users\Rajesh Kumar\AppData\Local\Temp\opencode\curovox-final-regression-pre-fixture.sql`
- Backup size: 32,963 bytes. SHA-256:
  `37A2A4FF3E69860278CE5A2200E86EB391D4B86E8DD30495E31B55FA24796CFF`
  (The backup file remains local and was not added to the repository.)

### Client User evidence

- Manual browser login succeeded without reading, capturing, or storing the password.
- Authenticated identity was verified as Client User, tenant `1001`; the Live Monitor initially showed `CONNECTED` and `NO ACTIVE ALERTS`.
- Synthetic calling event was inserted only for marker location `final_regression_20261215`, room `FINAL-REG-01`, tenant `1001`.
- The real monitoring page received the event and showed `CONNECTED`, `1 ACTIVE`, `CALLING`, and the synthetic room.
- Generated alert audio resource requests were observed for:
  `/audio/FINAL-REG-01_Bed%20Module_calling.mp3`.
- Using visible navigation through Dashboard → Select Date Range, a controlled mocked 503 report response displayed the approved Report Error screen while `CONNECTED`, `1 ACTIVE`, and the active alert remained visible.
- After a synthetic cancel event, the monitor remained connected and returned to `NO ACTIVE ALERTS`; the alert disappeared.

### Super Admin evidence

- Manual Super Admin login succeeded without reading, capturing, or storing the password.
- Visible navigation to Live Monitor and selection of `1001 — Athulya` showed the tenant-scoped `1 ACTIVE ALERT` and synthetic alert.
- Visible navigation to Reports → tenant selection → Select Date Range, with the same controlled mocked 503 report response, displayed the approved Report Error screen.
- Returning through visible navigation to Live Monitor preserved the selected tenant and the active alert.
- A synthetic cancel event reduced the selected tenant to `0 ACTIVE ALERTS`; the alert disappeared.
- Super Admin browser evidence also showed the generated audio resource requests for the synthetic alert.

### Cleanup and preservation

- Exactly four synthetic rows were created (`sno` 679–682): two calling rows and two cancel rows.
- Only those four rows were deleted using the unique marker, room, tenant, and exact IDs.
- Post-cleanup marker query returned zero rows.
- Database remained at exactly four tables and 44 columns; no schema changes were made.
- No implementation source, package, authentication policy, tenant boundary, UI layout, alert logic, or audio behavior was changed during this verification phase.

### Automated checks

- Backend full suite: **83 passed, 17 skipped**.
- Backend typecheck and build: PASS.
- Frontend typecheck and build: PASS.
- Frontend lint: PASS with the existing TanStack Virtual warning only.
- `git diff --check`: no content errors; only existing Windows line-ending warnings.

### Remaining limitation

- Browser evidence confirms the real Socket.IO monitoring path stayed connected and that generated alert audio resources were repeatedly requested before, during, and after the report failure. Human-audible speaker confirmation was not independently available from the browser tooling, so this report records audio playback-path continuity rather than claiming independently witnessed audible PASS.
- Browser console errors during the run were limited to the intentional mocked 503 report response, a transient authentication check during logout/navigation, and pre-existing externally blocked image resources. No confirmed application regression was identified.

## Complete database setup documentation

**Status:** Implemented as documentation; live database was not modified.

- Added `docs/DATABASE_SETUP.sql`.
- The file documents the verified `curovox_multi_tenant` database with four tables and 44 columns in dependency order: `clients` (9), `users` (10), `user_sessions` (8), and `ncb_esp` (17).
- The table definitions, keys, foreign keys, checks, defaults, timestamp behavior, engine, character set, and collation were based on read-only `SHOW CREATE TABLE` and `INFORMATION_SCHEMA` queries.
- The file includes commented dedicated-user setup guidance, backend environment placeholders, the existing `npm run super-admin` procedure, commented sample client/event queries, and read-only verification queries.
- No setup SQL was executed. No database, records, schema, backend/frontend source, packages, commit, push, or deployment was changed.

### Schema comparison

- `backend/database/schema.sql` contains the verified `clients`, `users`, and `user_sessions` definitions but does not create the existing `ncb_esp` table.
- Its foreign-key definitions explicitly include `ON DELETE RESTRICT`; the live `SHOW CREATE TABLE` output omits that clause and uses the engine's default restrictive behavior. `docs/DATABASE_SETUP.sql` follows the live definition while preserving the same observed behavior.
- The live database confirmed `utf8mb4_general_ci`, InnoDB, the expected four tables, and 44 columns.
