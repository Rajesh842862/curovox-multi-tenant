# Curovox Project Context

## Permanent project purpose

Curovox Redesign is the user's personal portfolio, learning, and software development project. It is developed and tested locally for demonstration; it is not intended for hospitals, clinics, or real patient monitoring. Do not add clinical handover workflows or hypothetical hospital deployment requirements. Maintain security, tenant isolation, data integrity, and the approved technical requirements. Existing source-derived descriptions below document application behavior, not intended clinical use.

**Context captured:** 2026-12-04  
**Latest verification:** 2026-12-19; Client User monitoring continuity, separate role-specific login routes, login rate-limit countdown behavior, Client Login layout refinements, and release-readiness metadata were reviewed. Remaining limitations are documented in `docs/IMPLEMENTATION_PLAN.md`.
**Repository baseline:** local branch `main` has no local `HEAD` commit and `git ls-files` is empty. The working tree is being prepared for a new `multi-tenant` release branch; the existing remote `main` history is preserved and has not been modified.

This document records the application as inspected. It does not describe a proposed multi-tenant design or future requirements. Facts marked as verified come from source/configuration or read-only MySQL metadata queries. No credentials, patient records, employee records, or other row contents are included.

## Mandatory approval workflow

Future sessions must read this document together with `docs/REQUIREMENTS.md` and `docs/IMPLEMENTATION_PLAN.md` before implementation. Important architectural, functional, database, security, authentication, tenant-isolation, alert/audio, UI, destructive, phase, commit, push, and deployment decisions require the OpenCode `question` tool and explicit user approval. Silence is not approval. This workflow does not change the verified current application behavior recorded below.

## 1. Project overview

Curovox is a wireless nurse-call monitoring application. A React/Vite browser dashboard receives nurse-call events from an Express/Socket.IO backend. The backend reads the `ncb_esp` event table from the configured MariaDB database, maintains an in-memory active-alert view, generates alert audio, and exposes date-based reports.

There is no root `package.json`, automated test file suite, migration directory, or CI workflow. A root `README.md` documents installation and operation. `frontend/` and `backend/` each have their own package and lockfile.

## 2. Architecture and execution flow

```text
MariaDB ncb_esp
       |
       v
backend/server.ts
  - restores history at startup
  - polls new rows by ascending sno
  - applies alert state transitions
  - emits Socket.IO events
  - queues best-effort TTS
       |                         \
       v                          v
  Express HTTP APIs          backend/public/audio
       |                          |
       +---------- Vite proxy ----+
                    |
                    v
          React frontend / Socket.IO client
```

- `backend/server.ts` creates the Express app and HTTP server, attaches Socket.IO, serves `backend/public`, registers routes, restores active state, and starts polling.
- The frontend mounts `ThemeProvider`, `BrowserRouter`, and `AlertProvider` in `frontend/src/main.tsx`.
- In development, Vite proxies `/api`, `/audio`, and `/socket.io` to `http://localhost:5000`.
- The production Vite base is `/curovox/`; the frontend may use `VITE_SERVER_APP_URL` and `VITE_SOCKET_PATH` for deployment-specific URLs.
- `AlertProvider` remains mounted above authenticated routes. Its Client User monitoring socket, active-alert snapshot, audio controller, and unlock state persist across Live Monitor, Dashboard, Date Range Form, and Generated Reports navigation. The server remains the tenant authorization boundary.

## 3. Technology stack and versions

### Frontend

Declared package ranges are in `frontend/package.json`; installed versions were checked with `npm ls --depth=0`:

- React `19.2.4`; React DOM `19.2.4`
- Vite `7.3.7`; `@vitejs/plugin-react` `5.1.4`
- TypeScript `5.7.3`
- React Router DOM `7.18.4`
- Socket.IO client `4.8.3`
- Axios `1.20.0`
- Tailwind CSS `4.1.18`; `@tailwindcss/vite` `4.1.18`
- ApexCharts `5.10.6`; React ApexCharts `2.1.0`
- TanStack React Virtual `3.13.23`
- PapaParse `5.5.3`
- Swiper `12.1.2`
- Lucide React `0.577.0`
- React Toastify `11.0.5`; Sonner `2.0.7`
- React Intersection Observer `10.0.3`
- ESLint `9.39.5`, `@eslint/js` `9.39.5`, `typescript-eslint` `8.65.0`
- React hooks/refresh ESLint plugins `7.0.1` / `0.4.26`
- React and React DOM type packages `19.2.17` / `19.2.3`
- PapaParse types `5.5.2`; `globals` `16.5.0`

### Backend

Installed versions were checked with `npm ls --depth=0`:

- Node TypeScript runtime/tooling: TypeScript `7.0.2`, `tsx` `4.23.1`, Nodemon `3.1.14`
- Express `5.2.1`, CORS `2.8.6`, dotenv `17.3.1`
- Socket.IO `4.8.3`
- MySQL/MariaDB client `mysql2` `3.24.6`
- Edge TTS client `node-edge-tts` `1.2.11`
- Kokoro `kokoro-js` `1.2.1`
- Hugging Face Transformers `3.8.1`
- MP3 encoder `@breezystack/lamejs` `1.2.7`
- Node/Express/CORS type packages: `@types/node` `26.1.1`, `@types/express` `5.0.6`, `@types/cors` `2.8.19`

Backend TypeScript is CommonJS with strict checking and emits `dist/`. Frontend TypeScript is strict, bundler-resolved, JSX automatic, and no-emit.

## 4. Directory structure

```text
backend/
  config/       db.ts, paths.ts, ttsConfig.ts
  controllers/  report, weekly report, and demo request handlers
  routes/       Express route declarations
  service/      alert state, audio queue, TTS, MP3, ESM, shutdown services
  types/        database/event, report, socket, and demo types
  utils/        reportGenerate.ts
  public/audio/ generated MP3 files; only .gitkeep is tracked
  server.ts     Express, Socket.IO, polling, reset, shutdown, listener
frontend/
  src/
    components/ dashboard, report, alert, navigation, modal, theme/UI components
    context/    alert and theme providers/hooks
    hooks/      demo shortcut
    pages/      DemoMode
    assets/     UI images/GIFs/logos
    types/      frontend API/event types
    App.tsx     live alert screen and Code Blue overlay
    main.tsx    providers and router entrypoint
  vite.config.ts, eslint.config.js, tsconfig.json
docs/
  PROJECT_CONTEXT.md
```

Generated/dependency content excluded from this capture includes `node_modules/`, `dist/`, `.cache/`, Vite output, and binary MP3/model assets.

## 5. Frontend functionality

### Routes

Routes are declared in `frontend/src/Layouts/RootLayout.tsx`:

- `/`: live monitoring screen (`App`)
- `/form`: date-range report form (`Form`)
- `/reports`: generated report table (`Reports`)
- `/dashboard`: today summary and seven-day chart (`DashBoard`)
- `/demo-mode`: demo device control page (`DemoMode`)
- `*`: 404 page; `NotFound` redirects to `/` after 10 seconds

`BrowserRouter` derives its basename from Vite's `BASE_URL`, so production `/curovox/` is handled.

### Live alert screen

`frontend/src/App.tsx`:

- Shows a disconnected screen when Socket.IO is disconnected.
- Requires a user interaction to unlock browser audio.
- Shows an idle image slider when there are no active alerts.
- Renders active alerts in a responsive grid.
- Gives Code Blue the fullscreen overlay path when audio is unlocked. The overlay has its own reset confirmation.
- Displays server errors through React Toastify.
- Uses device type/place type to select bed, toilet, or stethoscope visuals.

`frontend/src/context/AlertProvider.tsx` owns the live state and browser playback:

- Connects with `socket.io-client` to the current origin using `VITE_SOCKET_PATH` (default `/socket.io`).
- Handles `new-alert`, `existing-alerts`, `alert-audio-ready`, `server-error`, `reset-alerts`, connect, disconnect, and connect-error.
- De-duplicates active alerts by room/device source, assigns a local order counter, and sorts by Code Blue, Emergency, Calling, then newer event ordering.
- Higher-priority incoming alerts stop current audio and become the playback head.
- Cancel/Acknowledged/Reset remove the matching room/device alert and advance playback to the next alert.
- Preserves newer live alerts when a reconnect snapshot is older, and avoids replaying unchanged snapshots.
- `resetAlerts()` POSTs to `/api/reset-alerts`, clears local alerts/audio on success.

`ThemeProvider` persists `dark`/`light` in `localStorage` and applies `data-theme` to the document. `NavBar` shows connection status, active count, location, reset action, navigation, fullscreen, theme, and currently also contains the existing Demo Mode badge. `useDemoShortcut` currently toggles Demo Mode with `Alt+Shift+D`. Demo Mode is an existing baseline feature scheduled for removal under the confirmed redesign; it has not been removed in the current application.

### Reports and dashboard

- `Form.tsx` requires both dates, calls `GET /api/report`, stores response data in `AlertProvider`, then navigates to `/reports`.
- `Reports.tsx` renders virtualized rows with `@tanstack/react-virtual`, status/type coloring, duration formatting, and CSV export with PapaParse. Card number and attended columns are intentionally hidden in the UI/CSV.
- `DashBoard.tsx` calls `GET /api/weekly/report`, shows `TodayCounts` and `WeeklyChart`, and returns to `/` if Code Blue becomes active.
- `TodayCounts.tsx` displays total, bed, toilet, emergency, Code Blue, cancelled, acknowledged, and reset counts.
- `WeeklyChart.tsx` renders a seven-point ApexCharts bar chart for total calls; its tooltip also shows bed and toilet counts.

## 6. Backend functionality

### Database connection

`backend/config/db.ts` calls `dotenv.config()` and creates two pools against the configured database:

- Promise pool `pool` from `mysql2/promise`, connection limit 10.
- Callback pool `callbackPool` from `mysql2`, also connection limit 10, used for shutdown.

Both use `DB_HOST`, `DB_PORT` (default 3306), `DB_USER`, `DB_PASS`, and `DB_NAME`. A connection check logs success/failure at module load. The current backend includes session authentication middleware and login request rate limiting; it does not include an automatic schema migration runner.

### Polling and nurse-call event processing

The polling implementation is in `backend/server.ts`:

- `restoreStateFromHistory()` opens a transaction, reads `MAX(sno)`, replays rows in batches of 500 ordered by `sno`, commits, and sets `lastProcessedSno` only after complete replay.
- `processPendingEvents()` repeatedly selects `sno > lastProcessedSno` ordered ascending, processes each row, and advances the cursor after processing.
- Poll interval is 1,000 ms and batch size is 500.
- `runExclusive()` serializes polling and reset operations.
- Startup retries history restoration until the database is available, then emits `existing-alerts`, schedules missing audio, starts the interval, and optionally prewarms Kokoro.
- Database errors emit `server-error` payloads and retain the cursor rather than skipping to the newest row.

`backend/service/alertState.ts` contains the state rules:

- Start types are effectively `calling`, `emergency`, and `code blue`.
- End types are `cancel`, `acknowledged`, and `reset`.
- `isSameAlertSource()` pairs events by exact `room` and case-insensitive `device_type`.
- `applyAlertEvent()` removes an existing same-source alert; non-end events are unshifted into active state.
- Duplicate active events are detected by matching the source and business payload fields in `isDuplicateActiveAlert()`.
- Priority is Code Blue (1), Emergency (2), Calling (3); unknown types sort after these.
- `sortActiveAlerts()` then sorts by room and descending `sno`.

The server emits `new-alert` for each processed event, including end events; the frontend interprets end events as removals. It emits the active snapshot through `existing-alerts` for startup and new connections.

### Calling, Emergency, Code Blue, and lifecycle

- Calling is a normal active alert and is lowest of the three known priorities.
- Emergency is higher priority and, on the frontend, plays the generated voice followed by the looping/queued siren behavior in `AlertProvider`.
- Code Blue is highest priority. The frontend navigates report/dashboard pages back to `/` when one is active and shows the fullscreen blue overlay on the live screen when audio is unlocked.
- Cancel, Acknowledged, and Reset all remove the same room/device active alert. They do not generate new alert audio.
- The reset endpoint inserts one `reset` row per current active alert into `ncb_esp`, clears in-memory active alerts, emits `reset-alerts`, and leaves the poll cursor for ordered event consumption.
- A `reset` event is also represented in report status/counts, but `reportGenerate()` hides employee identity for reset and cancel reports.

### Reports and event pairing

`backend/utils/reportGenerate.ts` sorts rows by combined `date`/`time`, then `sno`, and pairs events using `${room}_${device_type}`:

- A first start row opens an active call snapshot.
- A later Emergency or Code Blue start on the same source marks escalation time/metadata.
- A matching end row calculates duration in seconds, sets status (`Cancelled`, `Acknowledged`, or `Reset`), and closes the active call.
- Reset and cancel output blank employee identity. Other completed events use the end-row identity when any metadata is present, otherwise the start snapshot.
- Unclosed calls are returned with `duration: null` and status `Running ⏳`.

`reportController.ts` queries rows between `fromDate` and `toDate` inclusive, orders newest first, processes them, and returns processed data plus counts. `weeklyReportController.ts` covers today and the six preceding calendar days, orders rows ascending, returns seven graph points plus today counts. Bed/toilet classification is substring-based and recognizes several toilet labels.

## 7. Database schema (read-only inspection)

The MySQL MCP was used with metadata and aggregate-only queries against `curovox_multi_tenant`. No records or other databases were inspected.

### Database result

- Database: `curovox_multi_tenant`
- Server: MariaDB `10.4.32`
- Tables: only `ncb_esp`
- `ncb_esp` row count at capture: 10
- Event counts, grouped by `LOWER(TRIM(callType))`:
  - `acknowledged`: 1
  - `calling`: 2
  - `cancel`: 2
  - `code blue`: 1
  - `emergency`: 3
  - `reset`: 1
- `client_code`: 10 `NULL`, 0 empty strings, 0 non-empty values at capture.

### `ncb_esp` structure

| Ordinal | Column | Type | Nullable | Default / extra | Key |
|---:|---|---|---|---|---|
| 1 | `sno` | `int(11)` | NO | `auto_increment` | PRIMARY |
| 2 | `room` | `varchar(35)` | NO | none | — |
| 3 | `floor` | `varchar(20)` | NO | none | — |
| 4 | `callType` | `varchar(20)` | NO | none | — |
| 5 | `device_type` | `varchar(30)` | NO | none | — |
| 6 | `card_number` | `varchar(20)` | NO | none | — |
| 7 | `location` | `varchar(50)` | NO | none | — |
| 8 | `tower` | `varchar(20)` | NO | none | — |
| 9 | `placeType` | `varchar(30)` | NO | none | — |
| 10 | `attended` | `varchar(100)` | NO | none | — |
| 11 | `date` | `date` | NO | none | — |
| 12 | `time` | `time` | NO | none | — |
| 13 | `time_of_DB` | `timestamp` | NO | `current_timestamp()` | — |
| 14 | `emp_no` | `varchar(100)` | NO | none | — |
| 15 | `name` | `varchar(100)` | NO | none | — |
| 16 | `designation` | `varchar(100)` | NO | none | — |
| 17 | `client_code` | `varchar(50)` | YES | `NULL` | MUL |

Table options verified from `SHOW CREATE TABLE`: InnoDB, `AUTO_INCREMENT=11`, `utf8mb4`, `utf8mb4_general_ci`.

Indexes:

- `PRIMARY`: unique BTREE on `sno`.
- `idx_client_code`: non-unique BTREE on `client_code`.

### Database use in source

- `server.ts` reads all columns with `SELECT * FROM ncb_esp` for history and polling; rows are cast to `NcbEspRow`.
- `reportController.ts` and `weeklyReportController.ts` read all columns with date filters.
- `demoController.ts` inserts 14 columns and does not set `sno`, `time_of_DB`, or `client_code`.
- The reset handler in `server.ts` inserts the same 14 business columns and does not set `client_code`.
- `SELECT *` retrieves `client_code` from `ncb_esp`, but existing application logic does not explicitly use it for tenant authorization or filtering. It is absent from `backend/types/index.ts` and is not written by the current alert/reset/demo application paths.

## 8. HTTP API inventory

All routes are registered in `backend/server.ts`. CORS uses `FRONTEND_URL`; there is no authentication/authorization middleware.

| Method | Path | Handler / behavior |
|---|---|---|
| GET | `/` | Health-style JSON `{ success: true }`. |
| GET | `/api/report?fromDate=YYYY-MM-DD&toDate=YYYY-MM-DD` | `getAllReports`; validates both dates are present, queries date range, pairs events, returns `data` and counts. |
| GET | `/api/weekly/report` | `getWeeklyReports`; computes today plus six previous days and returns graph/today counts. |
| POST | `/api/demo` | `createDemoAlert`; validates required strings/date/time/call type, inserts a demo event. |
| POST | `/api/reset-alerts` | Inserts reset events for active alerts, clears active state, emits `reset-alerts`. |
| GET | `/audio/*` | Static files from `backend/public/audio`. |

Demo accepts `calling`, `emergency`, `code blue`, `cancel`, and `acknowledged`; the backend's reset endpoint is separate.

## 9. Socket.IO communication

### Server to client

- `existing-alerts`: sorted active snapshot on startup/connection.
- `new-alert`: each database event transformed with an `audio` URL.
- `alert-audio-ready`: emitted after missing audio generation completes for an alert still active.
- `server-error`: `{ success: false, message, time }` for initialization, polling, audio, or queue problems.
- `reset-alerts`: broadcast after reset endpoint handling.

### Client behavior

`AlertProvider` connects to `window.location.origin`, uses the configured path, and permits polling/websocket transports. It displays connection state, retries through Socket.IO's client behavior, reconciles snapshots, and manages browser audio refs. The server uses Socket.IO CORS `FRONTEND_URL`.

## 10. Alert Audio Announcement Rules — Existing Business Logic

This section is a source-derived record of the current announcement behavior. It distinguishes **generated speech text**, the **MP3 filename/cache key**, backend generation, and frontend runtime playback. Do not infer a filename from the spoken sentence: they are built by separate rules.

### Place classification and generated speech

The shared classifier in `backend/service/ttsService.ts` is:

```ts
placeType?.trim().toLowerCase() === "room"
```

Therefore `"Room"`, `" room "`, and `"ROOM"` are Room alerts. Any other value, including an omitted, empty, or differently named place type, is non-room. This same classification controls both speech text and filename shape.

For a Room alert, `buildSpeechText(roomNumber, call_type, device_type, placeType)`:

1. Removes leading alphabetic characters from `roomNumber` with `/^[A-Za-z]+/`.
2. Removes leading zeroes from the remaining value with `/^0+/`; if nothing remains, it uses `"0"`.
3. Spaces every remaining character individually, so room digits are spoken separately.
4. Includes `device_type`.
5. Appends `call_type`, except for Emergency.

Emergency is compared case-insensitively with `call_type.toLowerCase()`. For a Room Emergency, the generated text is only `<spaced room> <device_type>`; the word `emergency` is omitted from the speech sentence.

For a non-room alert, no room-prefix removal or zero removal is done, no digit spacing is done, and `device_type` is excluded. The generated text is exactly:

```text
<roomNumber> <call_type>
```

The implementation does not special-case Code Blue speech. Code Blue follows the normal Room rule and includes `code blue`; for non-room Code Blue it follows the non-room rule and excludes the device type.

### Required source-derived speech examples

These examples describe generated speech text only:

| Input | Generated speech text |
|---|---|
| `A0107` + `Bed Module` + `calling` + Room | `1 0 7 Bed Module calling` |
| `A0107` + `Toilet Module` + `calling` + Room | `1 0 7 Toilet Module calling` |
| `A0107` + `Bed Module` + `emergency` + Room | `1 0 7 Bed Module` |
| `A0107` + `Bed Module` + `code blue` + Room | `1 0 7 Bed Module code blue` |
| `Consultant 1` + `calling` + non-room placeType | `Consultant 1 calling` |
| `Consultant 1` + `emergency` + non-room placeType | `Consultant 1 emergency` |

For example, `A0107` becomes `107` after prefix/zero removal, then `1 0 7` after digit spacing. The device type is still written exactly as supplied for Room speech; only the room transformation is applied.

### MP3 filename generation and reuse

`generateAudioFilename()` applies `sanitizeFilenameSegment()` to the room, device, and call strings. Sanitization replaces `/` and `\` with `_`, removes `..`, collapses whitespace runs to a single space, and trims the segment. It does **not** apply the speech room transformation: the filename retains the original alphabetic prefix and leading zeroes.

- Room: `<sanitized room>_<sanitized device>_<sanitized call>.mp3`
- Non-room: `<sanitized room>_<sanitized call>.mp3`

Using the examples above, representative Room filenames are:

- `A0107` + `Bed Module` + `calling` → `A0107_Bed Module_calling.mp3`
- `A0107` + `Bed Module` + `emergency` → `A0107_Bed Module_emergency.mp3`
- `A0107` + `Bed Module` + `code blue` → `A0107_Bed Module_code blue.mp3`

The representative non-room filename for `Consultant 1` + `calling` is `Consultant 1_calling.mp3`; the device type is excluded. These filenames are cache/storage identifiers, not speech text.

`AudioTtsService.generateWithDetails()` first calls `audioFileIsReady()`, which reads the expected path and validates complete MP3 Layer III frames through `readValidMp3()`. A valid existing file is reused and no TTS engine is called. The backend's `audioKeyForAlert()` uses this same generated filename for queue de-duplication and active-alert lookup.

### Engine selection and publication

- Edge TTS is always the primary engine. `EdgeTtsEngine` writes each attempt to a unique temporary file using the configured voice, output format, pitch, rate, volume, and timeout.
- Edge output must pass MP3 validation before publication. Retryable Edge failures are retried using the configured retry count/backoff/budget; permanent failures fall through without retrying.
- Kokoro is the fallback when Edge does not produce a result. It is configured in `backend/config/ttsConfig.ts`, loads lazily, uses CPU, caches its model under `KOKORO_CACHE_DIR`, serializes inference, converts PCM to MP3, validates it, and publishes it.
- Both engines publish through the MP3 validation/atomic publication path. A publication error is not silently replaced by a fallback result.
- Default configuration is read from environment variables: audio queue concurrency `2`, queue maximum `1000`, Edge retry count `2`, Edge retry budget `45000` ms, Kokoro enabled by default, and Kokoro prewarm disabled by default.

### Backend queue and announcement timing

`backend/server.ts` makes alert state and Socket.IO delivery the critical path:

1. `processEvent()` applies the event and emits `new-alert`.
2. For non-end events only, `enqueueAudioForAlert()` queues generation after emission.
3. The queue checks that the alert is still active before generating, checks for a valid MP3 again inside the queue, and emits `alert-audio-ready` only if the alert remains active after generation.

`AudioTaskQueue` is process-local, bounded, concurrent, and key-deduplicated. Its configured default concurrency is 2 and maximum queued size is 1000. Duplicate keys are coalesced. When full, audio work is dropped and `AUDIO_QUEUE_FULL` is reported, but the alert remains active. Historical replay does not re-announce each historical row; only the final active set is scheduled for missing-audio recovery after the snapshot is emitted.

The backend queue itself is not priority-sorted. Frontend playback priority is applied in `frontend/src/context/AlertProvider.tsx`:

1. Code Blue
2. Emergency
3. Calling
4. Unknown types (`99`)

Within the same room/device source, a new event replaces the prior alert. Across sources, newer `sno`/local order determines ordering after priority. A higher-priority incoming alert stops current playback and becomes the head. Lower-priority alerts wait; they are played when they reach the head.

### Frontend playback and siren behavior

Baseline (superseded by the Phase 08 note above): the browser was audio-unlocked by the user. `enableAudio()` plays the base-path `System Ready.mp3`, then starts the first current alert if one exists. `playAlertSound()` uses the backend-provided `alert.audio` URL, stops the current voice/siren first, and plays one alert voice.

When that voice ends:

- If there are no active alerts, playback stops.
- If the current head is not Emergency, `playAlertSound(nextAlert)` starts the current head.
- If the current head is Emergency, `sirensound.mp3` is played using a separate audio element. When the siren ends, the enclosing voice playback function resumes. This is the exact current callback behavior; the source does not describe it as a separate backend queue item.

If an MP3 is not ready when a restored alert is first played, the frontend records the playback failure. The matching `alert-audio-ready` event retries only when that alert is still the current playback head and does not interrupt unrelated audio that is already playing.

### Cancel, Reset, and Acknowledged audio behavior

- Backend `isEndCallType()` treats `cancel`, `acknowledged`, and `reset` as end types. `enqueueAudioForAlert()` immediately skips them, so no new announcement is generated for an end event.
- The backend still emits `new-alert` for the end event after applying the state transition.
- The frontend removes the matching room/device source for all three end types. If other alerts remain, it plays the new head; otherwise it stops voice and siren playback.
- The Reset Alerts UI calls `POST /api/reset-alerts`. On success the frontend immediately stops audio and clears local alert state; the server also broadcasts `reset-alerts`, which performs the same client-side clear.
- A backend reset inserts reset rows for active alerts; those rows are consumed in normal `sno` order. Cancel and Acknowledged events follow the same no-new-audio end-event path.

### Audio source references

- Speech and filename rules: `backend/service/ttsService.ts` — `isRoom`, `sanitizeFilenameSegment`, `generateAudioFilename`, `buildSpeechText`, `AudioTtsService.generateWithDetails`.
- Queueing and event timing: `backend/server.ts` — `enqueueAudioForAlert`, `processEvent`, `recoverAudioForActiveAlerts`, `reportAudioDrop`.
- Runtime configuration: `backend/config/ttsConfig.ts` — `ttsConfig`.
- Browser priority/playback/end handling: `frontend/src/context/AlertProvider.tsx` — `priorityMap`, `playAlertSound`, `handleNewAlert`, `handleAudioReady`, `resetAlerts`.
- Queue implementation and MP3 validation: `backend/service/audioQueue.ts`, `backend/service/mp3.ts`.

## 11. Code Blue Lifecycle, Audio Locked and Critical Alert Behavior

This section records the pre-Phase-08 baseline critical-alert behavior from source inspection. It is retained as historical context, not as the current mandate. Runtime browser behavior was **NOT TESTED** for the original documentation task because no service was started and no alert/reset action was performed.

### Current Phase 08 behavior (supersedes the baseline below)

The following approved changes are now implemented and verified in the browser. Where the baseline text below conflicts with this list, this list governs.

- Audio initializes only on the authenticated, authorized Live Monitor. Login, Dashboard, Clients, Users, Unknown Events, Reports, the Report Form, and other non-monitoring pages render authorized content directly and never play System Ready, alert voice, siren, or monitoring audio.
- Live Monitor attempts an automatic unlock on entry by starting real monitoring playback and checking the actual `play()` result. The unlocked state is never set before playback succeeds. If the browser blocks playback, the original AUDIO LOCKED screen appears and the manual ENABLE AUDIO button remains the fallback. There is no app-wide click-to-unlock listener, and duplicate automatic attempts are suppressed per client/audio generation.
- The Code Blue fullscreen renders only when an active Code Blue exists **and** monitoring audio is successfully unlocked. While locked, the AUDIO LOCKED screen stays visible and the active Code Blue is preserved in state. Unlocking shows the fullscreen and plays System Ready followed by the highest-priority active alert (including Code Blue) without overlap. The Code Blue overlay contains no audio-locked controls.
- Refresh/re-entry rechecks real playback eligibility: allowed with no alerts → idle; allowed with Calling/Emergency → alert grid; allowed with Code Blue → fullscreen; blocked → AUDIO LOCKED. No unlock boolean is persisted.
- System Ready plays once per successful monitoring audio initialization, never overlapping alert voice or siren, followed by the latest highest-priority active alert. Playback errors are handled and stale callbacks are invalidated.
- Leaving Live Monitor stops playback and clears pending callbacks; returning rechecks and automatically unlocks when the browser permits, without a forced manual unlock.
- Session revocation, expiry, user/client deactivation, and unauthorized client selection stop monitoring and audio immediately. The session-ended screen is rendered above every route and takes precedence over Audio Locked, Code Blue, and other visuals.
- Super Admin switching stops the previous client's audio, clears alert state, invalidates stale callbacks, and initializes only the newly selected client. Super Admin audio remains limited to the selected client.
- Client User Code Blue remains the original viewport-covering overlay. Super Admin Code Blue uses the same original visual, asset, selection, and reset behavior but is positioned inside the Live Monitor content area; the management NavBar, sidebar, and client selector remain visible. Calling, Emergency, mixed-alert, and multiple-Code-Blue grids retain the original arrangement and ordering.
- The Super Admin selector row also shows the selected tenant's active alert count and reuses the original Reset Alerts styling and API. The count is derived from the active alert state, not historical rows; the control is disabled without a ready connected selection or active alerts, and the confirmation names the selected tenant and preserves tenant isolation.

### Code Blue lifecycle: database to browser

```text
ncb_esp row with callType = "code blue"
        |
        v
backend/server.ts poller
  restoreStateFromHistory() or processPendingEvents()
        |
        v
processEvent()
  applyAlertEvent() -> same room/device replacement
  io.emit("new-alert", alertData with /audio/... URL)
  enqueueAudioForAlert() -> backend FIFO TTS work
        |
        v
frontend AlertProvider socket handler
  handleNewAlert()
  assign local order
  sort active alerts by priority
  update alertsRef/state
        |
        +--> App.tsx codeBlue selection
        |      codeBlue && isUnlocked -> full-page overlay
        |
        +--> playAlertSound() when unlocked
               generated MP3 -> browser voice playback
```

1. `backend/server.ts` restores historical rows in ascending `sno` or polls new rows in ascending `sno`.
2. `backend/service/alertState.ts` treats `code blue` as a start type because it is not in `END_CALL_TYPES`. `applyAlertEvent()` removes any existing alert for the exact room and case-insensitive device type, then unshifts the new alert.
3. `toAlertData()` adds an audio URL built by `generateAudioFilename()` and `processEvent()` emits `new-alert` before queueing audio.
4. The frontend `AlertProvider` receives `new-alert`, assigns `data.order = alertCounter.current++`, removes any same-source alert, and sorts the active list with Code Blue priority `1`, Emergency `2`, Calling `3`, and unknown types `99`.
5. `App.tsx` computes `codeBlue` from all active alerts by filtering case-insensitive `callType === "code blue"` and selecting the greatest local `order`.
6. Backend audio generation is independent of the visual branch. It uses the bounded FIFO `AudioTaskQueue`; it does not reorder queued tasks by Code Blue priority. Browser playback uses the frontend priority-sorted active list.

### Priority, interruption, and selection differences

The existing priority values are:

| Alert type | `AlertProvider` priority |
|---|---:|
| Code Blue | 1 |
| Emergency | 2 |
| Calling | 3 |
| Unknown | 99 |

- When a new Code Blue arrives while Calling or Emergency voice/siren playback is active, `newPriority < currentPriority` causes `stopCurrentAudio()` before the state update. The new Code Blue is then played when the state update invokes `playAlertSound(data)`.
- `stopCurrentAudio()` pauses and rewinds both the voice `audioRef` and the siren `sirenRef`, clears their handlers, and clears the current/failure keys.
- For a new alert whose priority is equal to or higher than the current head (`newPriority <= currentPriority`), the incoming event is played immediately. Lower-priority events update state but wait for the head playback path.
- The backend queue is insertion/FIFO based, concurrent, bounded, and keyed by generated filename. It is not a priority queue.
- The visual Code Blue overlay selects the largest frontend `order`, which is the arrival order for live events and the iteration order assigned to the reconnect snapshot. This selection can differ from the audio head selected by priority/sorting and from the backend queue's generation order.
- For a reconnect snapshot, the frontend merges by room/device source, assigns new local orders while iterating the server snapshot, and sorts the resulting active state by priority and descending `sno`. `codeBlue` still selects by the assigned `order`, not directly by maximum `sno`.

### Full-page Code Blue rendering

The first conditional branch in `App.tsx` is:

```tsx
if (codeBlue && isUnlocked) { ... }
```

It runs before the normal `.app-root` branch, including before the `connectionStatus === "disconnected"` check. Consequently, an unlocked active Code Blue renders the Code Blue page even if the connection status is currently disconnected.

The overlay is `.bluecode-screen` from `frontend/src/index.css`:

- `position: fixed; inset: 0; z-index: 10`
- background alternates between `#0a1aff` and `#000a66` with `flash 1s infinite`
- flex column, centered content, `gap: 16px`, white text, `padding: 20px`
- title uses `clamp(1rem, 7vw, 2rem)`, Lucida Sans, letter spacing `0.5em`, and `#ffffff99`
- displayed room uses `clamp(4rem, 15vw, 10rem)`
- device/location text uses `clamp(1.2rem, 4vw, 2.5rem)`, `letter-spacing: 0.15em`, and `#ffffff99`
- the heartbeat asset `frontend/src/assets/wired-outline-1249-heart-beat-loop-cycle.gif` is rendered with Tailwind `size-28`
- the title is literal `CODE BLUE`
- timestamp is rendered in `en-GB` with two-digit date/time parts, 12-hour output, slashes changed to hyphens, and the comma removed
- the active indicator is an outer `border w-4 h-4 rounded-full animate-ping` with an inner `w-2 h-2 bg-blue-100` dot and `ACTIVE` text using `tracking-[5px]`
- the reset control is bottom-centered with `bottom-8`, `px-8 py-3`, translucent `bg-white/10`, `hover:bg-white/20`, `border-white/30`, `rounded-lg`, white text, uppercase tracking, and `backdrop-blur-sm`

### Room/non-room display and visual assets

`App.tsx` uses a local `isRoom()` matching `placeType?.trim().toLowerCase() === "room"`. Its display formatter differs from the TTS text rules:

- Room: removes leading alphabetic characters and leading zeroes, then displays `ROOM <remaining room number>`.
- Non-room: uppercases the original room string and does not add a `ROOM` prefix.

For the Code Blue overlay:

- Non-room Code Blue uses Lucide `Stethoscope` at `size={80}`.
- Room Code Blue selects `BlueCodeBed.png` when `device_type.toLowerCase().includes("bed")`.
- Room Code Blue selects `BlueCodeToilet.png` when the device type contains one of `toilet`, `rest room`, `restroom`, `wash room`, `washroom`, `bath room`, `bathroom`, or `rest`.
- The device type itself is shown below the icon in `.bluecode-location`.
- If a Room device matches neither bed nor toilet labels, no image branch is rendered, although the device text still appears.

The normal alert-card branch is not reached while `codeBlue && isUnlocked` is true. When Code Blue is locked, the normal alert grid is also not reached because the Audio Locked branch wins later in the conditional chain.

### Code Blue speech, repetition, and Emergency siren

Code Blue voice text is generated by `backend/service/ttsService.ts`, not by the visual overlay:

- Room Code Blue: strip leading alphabetic room prefix, strip leading zeroes, space remaining characters individually, then speak `<spaced room> <device_type> code blue`.
- Non-room Code Blue: speak the raw `<roomNumber> code blue`; device type is excluded.
- The MP3 filename/cache key is separate from speech text and follows the existing Room/non-room filename rules documented earlier in this file.
- Edge TTS remains primary and Kokoro fallback remains secondary; the backend emits `alert-audio-ready` only if generation completes while the alert is still active.

While a Code Blue remains the current playback head, the voice `onended` callback reads `alertsRef.current[0]`. If that head is not Emergency, it calls `playAlertSound(nextAlert)` again, so the head voice can repeat continuously while it remains active. A newly arriving higher-priority Code Blue interrupts lower-priority voice/siren playback. Multiple Code Blues are not announced in a round-robin cycle; the current head/selection rules determine what plays.

The siren is **Emergency-only** in the frontend callback. After any voice ends, if the current head is Emergency, `sirensound.mp3` is played through `sirenRef`; after the siren ends, the enclosing `playVoice()` callback resumes. Code Blue does not directly start the siren. Because `playVoice()` is the closure for the current `playAlertSound()` call, the exact source behavior can repeat that voice/siren cycle while an Emergency remains the head.

### Navigation bar and Code Blue reset

The full-page Code Blue return includes only the overlay and `ResetConfirmModal`; `NavBar` is not rendered in that branch. Normal pages have the shared NavBar, but Code Blue takes the early return before it.

The `RESET CODE BLUE` button only opens the generic `ResetConfirmModal`:

1. `App.tsx` sets `showResetModal` to `true`.
2. `ResetConfirmModal` calls `dialog.showModal()` when `isOpen` becomes true.
3. Confirm closes the modal and calls the context `resetAlerts()` function.
4. `AlertProvider.resetAlerts()` sends `POST /api/reset-alerts`.
5. `backend/server.ts` snapshots **all current `activeAlerts`**, not only Code Blue alerts.
6. The backend inserts one `reset` event per active alert into `ncb_esp`, clears its in-memory active list, leaves the poll cursor untouched, emits `reset-alerts`, and returns `{ success: true, resetCount }`.
7. On success, the client stops voice/siren playback and clears all local alerts. The socket broadcast also clears all connected clients.

This is a global reset operation whose entry point is visually labeled for Code Blue; it is not a Code Blue-only reset.

### Cancel, Acknowledged, and Reset events

`alertState.ts` defines `cancel`, `acknowledged`, and `reset` as end types. Backend processing removes the matching room/device active alert and does not enqueue new TTS. The backend still emits `new-alert` for the event; `AlertProvider.handleNewAlert()` removes the matching source, plays the next active head if one exists, or stops all audio if none remain. A separate `reset-alerts` broadcast clears the whole client state after the global reset endpoint.

### Alert restoration and reconnect

- On backend startup, `restoreStateFromHistory()` rebuilds only the final active state from historical rows and emits `existing-alerts`; historical rows are not individually re-announced.
- Missing audio for the restored active set is queued after the snapshot, and `alert-audio-ready` can trigger a retry for the current playback head.
- On a new Socket.IO connection, the server sends `existing-alerts` immediately.
- The frontend merges snapshot alerts by room/device source, preserves a genuinely newer in-memory live alert when a non-empty older snapshot arrives, and treats an empty snapshot as authoritative.
- Repeated snapshots do not restart unchanged audio. A failed/error audio element can be retried for the current head.
- Current Phase 08 behavior (supersedes the baseline): a browser refresh rechecks real playback eligibility. Allowed playback with restored Code Blue shows the fullscreen and plays audio; blocked playback shows the original AUDIO LOCKED screen while the Code Blue remains in state. No unlock boolean is persisted.
- Socket reconnects preserve the current browser unlock state if the page was not refreshed. Snapshot reconciliation can restore the visual active state and may retry the current audio head when unlocked.

### Phase 09 Unknown Events behavior

- `/admin/unknown-events` is rendered inside the existing Super Admin management shell and its API is protected by session authentication and Super Admin authorization.
- The read-only API classifies records from current client state: missing for `NULL`/empty/whitespace codes, invalid for unmatched codes, inactive for matched inactive clients, and excludes valid active-client events.
- It provides backend totals, bounded server-side pagination, combined search/classification/event-type/date filters, deterministic `time_of_DB`/`sno` ordering, and read-only details by original `sno`.
- The UI preserves stored values and formats event and database-received timestamps only at presentation as `DD-MM-YYYY` and `hh:mm:ss AM/PM`. Unknown events are not connected to monitoring, audio, TTS, sockets, or reset paths.

### Audio Locked behavior

`AlertProvider.tsx` initializes both:

```ts
const [isUnlocked, setIsUnlocked] = useState(false);
const isUnlockedRef = useRef<boolean>(false);
```

The state controls React rendering; the ref is read synchronously by event/audio callbacks. Both begin false on every page load.

The exact normal `App.tsx` conditional order is:

```text
if (codeBlue && isUnlocked)
  Code Blue full-page overlay
else
  .app-root + NavBar
    if connectionStatus === "disconnected"
      disconnected screen
    else if !isUnlocked
      Audio Locked screen
    else if alerts.length === 0
      idle Slider
    else
      active alert grid
```

The Code Blue branch is outside the `.app-root` branch and is checked first. The Audio Locked screen is `.idle-container` with:

- `AUDIO LOCKED`
- `CLICK TO ENABLE ALERT`
- `ENABLE AUDIO` button using `.enable-btn`

The CSS uses centered flex layout with `gap: 28px`; dark idle text is `#555`, light idle text is `#8899bb`; the button is transparent with a `1px` `var(--disc-primary)` border and text, and hover fills the primary color with a glow. Baseline note (superseded): the branch was previously reachable from Live Monitor, Dashboard, Report Form, and Reports. Current Phase 08 behavior uses it only on Live Monitor when authorized playback is blocked; non-monitoring pages never initialize audio. Demo Mode has been removed.

### Unlock sequence and pending alerts

Baseline (superseded by the Phase 08 note above): `enableAudio()` set `isUnlockedRef.current = true` and `setIsUnlocked(true)` **before** playing `System Ready.mp3`, called `readyAudio.play().catch(() => {})`, and relied on a one-time global `window` click listener as an app-wide unlock shortcut. Those behaviors are removed.

Current Phase 08 implementation:

1. `attemptAutomaticUnlock()` (and the manual ENABLE AUDIO button) starts real monitoring playback and waits for the actual `play()` promise to resolve before setting the unlocked state. A rejection leaves the app locked and shows the original AUDIO LOCKED screen.
2. A per-client/audio-generation attempt key prevents duplicate automatic attempts. Switching clients, leaving Live Monitor, or a lifecycle change invalidates the key and any stale callbacks.
3. On success, System Ready plays once, then the latest highest-priority active alert is started after it ends. Alert audio never overlaps System Ready, and stale `onended` callbacks from a previous generation are ignored.
4. There is no app-wide click-to-unlock listener. The visible ENABLE AUDIO button is the only manual fallback, and only on authorized Live Monitor.

While locked, Socket.IO continues receiving and storing `new-alert` and `existing-alerts` updates. `handleNewAlert()` still updates `alerts`, `alertsRef`, local orders, and priority sorting, but `playAlertSound()` immediately returns because audio is not unlocked. `handleAudioReady()` also returns while locked. A locked Code Blue remains in state, the AUDIO LOCKED screen stays visible, and its fullscreen overlay and generated voice start only after playback succeeds.

### Critical behavior scenarios

| Scenario | Current result |
|---|---|
| Code Blue arrives while locked | State and order update; Audio Locked screen remains; no Code Blue overlay or alert voice. |
| User enables audio with Code Blue pending (current) | Playback is attempted first; only a successful `play()` unlocks. System Ready then the Code Blue voice plays without overlap and the fullscreen appears. |
| System Ready `play()` rejects (current) | The app stays locked, shows the original AUDIO LOCKED screen, and keeps the Code Blue in state; ENABLE AUDIO remains the manual fallback. |
| Alert arrives after unlock but before System Ready ends (current) | The alert waits for System Ready to finish, so alert voice and siren do not overlap it. |
| Code Blue arrives during Calling/Emergency playback | Current voice/siren is stopped because priority 1 interrupts priorities 2/3; Code Blue is played. |
| Multiple Code Blues active | Visual overlay chooses greatest local `order`; audio uses active-head priority/sorting and backend generation is FIFO, so selection/order can differ. |
| Emergency remains the head after voice | Emergency siren branch runs; the enclosing voice callback resumes after the siren. |
| Cancel/Acknowledged event | Matching room/device alert is removed; no new TTS; next head plays or audio stops. |
| `RESET CODE BLUE` confirmation | Global `POST /api/reset-alerts`; all active alerts are reset, not only Code Blue. |
| Refresh with active Code Blue (current) | Snapshot restores state and playback eligibility is rechecked: allowed → Code Blue fullscreen and audio; blocked → original AUDIO LOCKED screen with Code Blue preserved. |
| Socket reconnect while already unlocked | Snapshot is merged; unchanged audio is not restarted, and failed current-head audio may retry. |

### Verified limitations and source references

Baseline limitations and their Phase 08 status:

- Superseded: critical Code Blue visual was hidden while audio was locked. Phase 08 keeps the AUDIO LOCKED screen and the Code Blue in state, then shows the fullscreen after successful playback.
- Superseded: `System Ready.mp3` rejection was silently ignored. Phase 08 uses the real `play()` result, keeps the app locked on rejection, and offers ENABLE AUDIO as the fallback.
- Superseded: immediate unlock plus a separate ready-audio instance allowed System Ready/alert-audio overlap. Phase 08 sequences System Ready before the highest-priority alert and invalidates stale callbacks.
- Still true: the reset control shown on Code Blue performs a global reset of all active alerts.
- Still true: multiple active alerts are not announced in a round-robin order; the current head/repetition path is used.
- Still true: visual Code Blue selection by local `order` can differ from audio-head selection and backend FIFO generation order.
- Still true: an unlocked Code Blue is checked before the disconnected-screen condition, so it can hide the disconnected screen. Session-ended state is now rendered above every route and does take precedence.

Source references:

- Frontend lifecycle/rendering: `frontend/src/App.tsx`.
- Unlock, socket events, ordering, playback, siren, snapshot/reconnect: `frontend/src/context/AlertProvider.tsx`.
- Generic reset dialog: `frontend/src/components/ResetConfirmModal.tsx`.
- Demo locked branch and alert controls: `frontend/src/pages/DemoMode.tsx`.
- Code Blue/locked CSS: `frontend/src/index.css`.
- Ready/siren assets: `frontend/public/System Ready.mp3`, `frontend/public/sirensound.mp3`.
- Backend event state and priorities: `backend/service/alertState.ts`.
- Polling, Socket.IO, queue scheduling, and global reset: `backend/server.ts`.
- TTS text/file rules and engine selection: `backend/service/ttsService.ts`.
- Bounded FIFO audio work: `backend/service/audioQueue.ts`.

## 12. Existing UI, Theme and Design System

This is a source-based capture of the existing frontend. No UI redesign or token normalization was performed. Runtime browser verification is **NOT TESTED** for this context capture because no local services were started and no alert-producing interactions were performed.

### Permanent design-system rule for new management UI

Future modules must reuse the shared Curovox/Ant Design theme context, thin scrollbars, equal-height summary cards in each row, reusable status badges, and original Curovox table and button interaction tokens. Preserve approved layouts and component dimensions; inspect the original source before introducing visual styles.

Scrollbars appear only when needed, remain thin, and use the original theme accent with a transparent track. Modals handle necessary overflow internally without unnecessary background page scrollbars.

Administrative table actions reuse the shared semantic Curovox action styles: primary for viewing, warning for editing, danger for deactivation, and success for activation, with legible contrast and matching interaction states.

The original `frontend/src/index.css` dark/light CSS variables are the canonical Curovox visual design system. New Ant Design management components must use the centralized `frontend/src/context/Theme/AntThemeProvider.tsx` adapter under the existing `ThemeProvider`, not a second palette or theme provider. Reuse the shared `NavBar`, layout and management component styling. Verify actual computed browser styles in both themes before requesting UI approval. Ask for approval before adding new design tokens or changing original token values. This rule governs future work; the original source-derived observations below remain a record of the pre-management baseline.

All UI screenshots for every implementation phase belong directly in the single project-root `ui-screenshots/` folder. Do not create screenshot subfolders or duplicate collections. Name each image by phase, component, theme, viewport, and state where appropriate. Never capture passwords, tokens, private browser autofill entries, or sensitive hospital information.

### Frontend theme architecture

- `frontend/src/main.tsx` renders `ThemeProvider` outside `BrowserRouter`, `AlertProvider`, and `RootLayout`, so the theme is available to every existing route.
- `frontend/src/context/Theme/ThemeContext.ts` creates the nullable `ThemeContext`.
- `frontend/src/context/Theme/useTheme.ts` reads the context and throws if used outside `ThemeProvider`.
- `frontend/src/context/Theme/ThemeProvider.tsx` owns the `Theme` state (`"dark"` or `"light"`), reads `localStorage.getItem("theme")`, and defaults to `"dark"` when no saved value exists.
- `setTheme()` updates React state and writes the selected value to the `theme` localStorage key.
- A `useEffect` sets `document.documentElement.dataset.theme` through `document.documentElement.setAttribute("data-theme", theme)`.
- `frontend/index.html` also applies the saved theme synchronously before React mounts, preventing the initial document from using the wrong theme after refresh.
- `ThemeToggle.tsx` mirrors the current theme in local `pressed` state and calls `setTheme(newVal ? "dark" : "light")`. Its `aria-pressed` value drives the CSS sun/moon/star/cloud transition.
- `ThemeProvider` is shared by Live Monitor, Dashboard, Report Form, Reports, the login page, and the Super Admin management pages. Demo Mode has been removed. `NotFound` uses mostly hard-coded inline dark styling and does not consume `useTheme`; its `NavBar` is not rendered.

Tailwind CSS is integrated through `@tailwindcss/vite` in `frontend/vite.config.ts` and `@import "tailwindcss";` in `frontend/src/index.css`. Components use both Tailwind utility classes and the CSS custom properties in `index.css`; there is no separate Tailwind config or external design-token package.

### Global CSS and typography

`frontend/src/index.css` is the main visual stylesheet. It imports Tailwind and Google Fonts:

- `Bebas Neue`
- `Share Tech Mono`
- `Roboto Condensed`
- `Poppins`

The default `.app-root` uses `"Share Tech Mono", monospace`; headings and labels selectively use Bebas Neue, Roboto Condensed, Poppins, Helvetica, or Arial. The global reset uses `box-sizing: border-box`, disables browser image dragging, and applies theme color/background/border transitions broadly to `*` and pseudo-elements. `html` uses a thin accent scrollbar and `scroll-behavior: smooth`.

### Theme token reference

The following values are taken from `:root` (dark default) and `[data-theme="light"]` in `frontend/src/index.css`. Values are not inferred or normalized.

#### Core, navigation, forms, and reports

| Token | Dark default | Light theme | Used for |
|---|---|---|---|
| `--bg` | `#0a0a0a` | `white` | Page background |
| `--card` | `#111` | `rgba(255, 255, 255, 0.72)` | Cards/topbar |
| `--cardconfimBox` | `#111` | `rgb(255, 255, 255)` | Reset modal |
| `--text` | `#fff` | `#0a0f1e` | Main text |
| `--accent` | `#17cfef` | `#1a3a8f` | Main accent, headings, controls |
| `--accent-bg` | `#17cfef18` | `#ddeaff` | Accent button backgrounds |
| `--border` | `#2a2a2a` | `rgba(180, 200, 230, 0.7)` | General borders |
| `--badge-bg` | `#ff444418` | `#1a3a8f` | Active-alert badge background |
| `--badge-text` | `#ff4444` | `#ffffff` | Active-alert badge text/border |
| `--location-bg` | `#8b5cf618` | `#ddeaff` | Location/demo badge |
| `--location-text` | `#8b5cf6` | `#1a3a8f` | Location/demo badge text |
| `--location-border` | `#8b5cf655` | `rgba(26, 58, 143, 0.35)` | Location/demo badge border |
| `--back-bg` | `#ff9f1a18` | `#fde8e8` | Back control background |
| `--back-text` | `#ff9f1a` | `#c0392b` | Back control text |
| `--back-border` | `#ff9f1a` | `rgba(192, 57, 43, 0.4)` | Back control border |
| `--form-bg` | `#0d0d0d` | `rgba(255, 255, 255, 0.8)` | Date form card |
| `--form-border` | `#353333` | `rgba(180, 200, 230, 0.7)` | Date form border |
| `--form-input-bg` | `#111` | `rgba(255, 255, 255, 0.9)` | Date inputs |
| `--form-input-border` | `#333` | `rgba(26, 58, 143, 0.3)` | Date input border |
| `--form-primary` | `#ff4444` | `#1a3a8f` | Primary form token |
| `--form-primary-bg` | `#ff444418` | `rgba(26, 58, 143, 0.08)` | Primary form background |
| `--form-danger` | `#ff4444` | `#c0392b` | Destructive controls |
| `--form-danger-bg` | `#ff444418` | `rgba(192, 57, 43, 0.08)` | Destructive backgrounds |
| `--form-success` | `#22c55e` | `#1a7a3c` | Submit/success controls |
| `--form-success-bg` | `#22c55e18` | `rgba(26, 122, 60, 0.08)` | Submit background |
| `--form-transparent` | `#353333` | `transparent` | Form border utility |
| `--table-bg` | `#0d0d0d` | `rgba(255, 255, 255, 0.85)` | Report table |
| `--table-header` | `#1a1a1a` | `#1a3a8f` | Report header |
| `--table-border` | `#333` | `rgba(180, 200, 230, 0.6)` | Report grid |
| `--table-hover` | `#222` | `rgba(26, 58, 143, 0.05)` | Selected/hovered row |
| `--csv` | `#22c55e` | `#1a7a3c` | CSV button |
| `--csv-bg` | `#22c55e18` | `rgba(26, 122, 60, 0.1)` | CSV button background |

#### Counts, states, and utility tokens

| Token | Dark default | Light theme | Used for |
|---|---|---|---|
| `--count-bg` | `rgba(255, 255, 255, 0.05)` | `#ffffff` | Dark count cards / light count cards |
| `--count-border` | `var(--border)` | `#dee2e6` | Count-card borders/dividers |
| `--count-success` | `#22ff88` | `#198754` | Total/calling |
| `--count-danger` | `#ff4444` | `#dc3545` | Emergency |
| `--count-info` | `#3b82ff` | `#0055d4` | Code Blue |
| `--count-warning` | `#f7750a` | `#ff9800` | Cancelled |
| `--count-purple` | `#a852ff` | `#6f42c1` | Acknowledged |
| `--count-reset` | `#22d3ee` | `#087990` | Reset |
| `--count-bed` | `#fa15b5` | `#ec4899` | Bed |
| `--count-toilet` | `#14b8a6` | `#84cc16` | Toilet |
| `--pastel-success` | not defined in dark block | `#dcfce7` | Total Calls card |
| `--pastel-danger` | not defined in dark block | `#fee2e2` | Emergency card |
| `--pastel-info` | not defined in dark block | `#dbeafe` | Code Blue card |
| `--pastel-warning` | not defined in dark block | `#ffedd5` | Cancelled card |
| `--pastel-purple` | not defined in dark block | `#f3e8ff` | Acknowledged card |
| `--pastel-reset` | not defined in dark block | `#cffafe` | Reset card |
| `--pastel-bed` | not defined in dark block | `#fbccf28b` | Bed/toilet card |
| `--pastel-blue` | not defined in dark block | `#cffafe` | Report reset card |
| `--disc-primary` | `var(--accent)` | `#dc3545` | Disconnected screen |
| `--disc-secondary` | `#555` | `#6c757d` | Disconnected subtitle |
| `--disc-bg-line` | `rgba(255, 255, 255, 0.05)` | `rgba(0, 0, 0, 0.05)` | Scanline overlay |
| `--loader-main` | `var(--accent)` | `#1a3a8f` | Loader fill/glow |
| `--loader-bg` | `rgba(255, 255, 255, 0.4)` | `rgba(26, 58, 143, 0.15)` | Loader liquid |
| `--loader-track` | `var(--text)` | `#0a0f1e` | Loader track |
| `--neon-purple` | `#e02af4` | `#5b21b6` | No-results action |
| `--neon-purple-bg` | `#a55eea18` | `rgba(91, 33, 182, 0.08)` | No-results action background |
| `--btn-disabled-bg` | `#2b2b2b` | `#e5e7eb` | Disabled buttons |
| `--btn-disabled-text` | `#888` | `#9ca3af` | Disabled button text |
| `--btn-disabled-border` | `#444` | `#d1d5db` | Disabled button border |
| `--text-muted` | `rgba(255, 255, 255, 0.982)` | `rgba(86, 87, 91, 0.6)` | Muted explanatory text |

Theme-toggle-only tokens are `--slide-ease: cubic-bezier(0.4, -0.3, 0.6, 1.3)`, `--easing`, `--speed: 0.35s`, `--width: clamp(80px, 3vw, 100px)`, `--ar: 8 / 3`, `--ray: hsl(0 0% 100% / 0.5)`, `--sun: hsl(47, 91%, 58%)`, `--moon: hsl(212, 13%, 82%)`, and `--crater: hsl(221, 16%, 68%)`. `[aria-pressed="true"]` sets `--dark: 1` for the toggle animation.

### Typography, spacing, radius, shadows, and breakpoints

- `.app-root` is a full-height flex column with `padding: 12px 12px 0`, `gap: 10px`, and `font-family: "Share Tech Mono", monospace`.
- Common text sizes use CSS `clamp()`, especially `--font-ReSize: clamp(0.8rem, 1vw, 5rem)`, headings such as `clamp(1.5rem, 2vw, 2rem)`, and report text between approximately `0.8rem` and `2.5rem`.
- The topbar has `padding: 8px 14px`, `min-height: 52px`, `border-radius: 4px`, and a 4px accent left border.
- Alert cards use `border-radius: 6px`, `padding: clamp(6px, 2cqw, 24px)`, `gap: clamp(4px, 2cqw, 10px)`, and `aspect-ratio: 1 / 1`.
- Count cards use Tailwind `w-48 h-48 rounded-2xl shadow-md`; the bed/toilet combined card uses `min-w-48 h-48`.
- Reset modal content uses `width: min(400px, 90vw)`, `padding: 24px 28px 20px`, and `border-radius: 6px`; modal buttons use `border-radius: 4px`.
- Report chart wrapper uses `rounded-md`; report form uses `rounded-xl`; CSV action uses `rounded-lg`; most utility buttons use small or no radius as defined by their classes.
- Shadows include the topbar's two-layer gray shadow, `.rajesh-shadow` (`rgba(60,64,67,0.3)` and `rgba(60,64,67,0.15)`), dark count-card hover glows, modal shadows, and accent-colored hover glows.
- Main responsive breakpoint: `max-width: 885px` changes the topbar to a column layout and wraps/reorders controls. Live monitor mobile detection in `App.tsx` uses `window.innerWidth < 740`; mobile alerts use one grid column and vertical scrolling. CSS also has a `max-width: 360px` small-viewport height rule, and Reports uses an explicit `min-width: 1537px` utility variant for table height.
- A pointer/hover media query `(hover: hover) and (pointer: fine)` enables dark count-card spotlight and lift effects only on mouse-like devices.

### Shared navigation and controls

`NavBar.tsx` renders the selected light/dark logo, the “Wireless Nurse Call Bell” title, Socket.IO connection status, active count, reset control, Demo Mode/location badge, route navigation, fullscreen control, and theme toggle.

- `.status-dot.connected` is green `#38a169` with glow; disconnected is red `#e53e3e` and blinks; connecting is amber `#d69e2e` and blinks. Light connected overrides use `#1a7a3c`.
- `.topbar-badge`, location/back/navigation, fullscreen, and reset controls share small padded pill-like geometry and letter spacing.
- Dashboard navigation uses the accent-colored `.reports-badge`; other routes use orange `.nav-back`. Hover fills the relevant text color and uses a glow.
- `FullscreenToggle.tsx` calls the browser Fullscreen API and listens for `fullscreenchange`; it uses Lucide `Maximize2`/`Minimize2`.
- `ThemeToggle.tsx` is the animated inline SVG sun/moon control. It uses a `clamp(80px, 3vw, 100px)` width and `8 / 3` aspect ratio.

### Live Monitor alert visuals

`App.tsx` renders `.alerts-grid` cards and uses the active alert class from lowercased `callType` (`calling`, `emergency`, or `code-blue`). The backend/frontend priority order is Code Blue, Emergency, Calling; the visual grid follows the sorted active-alert state.

- Base `.alert-card`: centered flex column, square aspect ratio, dark `#0d0d0d` background, `#1e1e1e` border, 6px radius, responsive container-query typography, and clipped overflow.
- Calling: dark mode `#001a12` background with `#00ff88` border/room text and an `0.8s` `callingPulse`. Light mode uses green `#1f8a3a`/`#22c55e` and `0.95s` `lt-calling-pulse`, with white text and shadow.
- Emergency: dark mode `#1a0000` background with `#ff4444` border/room text and an `0.8s` `emergencyPulse`. Light mode uses `#b3261e`/`#ef5350` and `0.95s` `lt-emergency-pulse`, with white text and shadow.
- Code Blue card styling exists as a deprecated `.alert-card.code-blue` variant: `#00131a` background, `#00aaff` border/room text, and `blueBlink` from 5px to 30px glow. In normal unlocked operation, `App.tsx` takes the Code Blue fullscreen branch before rendering the grid.
- Bed and toilet visuals are selected by `device_type` substring matching. Bed uses `CallingBed`, `EmergencyBed`, or `BlueCodeBed`; toilet labels include toilet/restroom/washroom/bathroom/rest variants and use the corresponding toilet asset. Non-room alerts use the Lucide `Stethoscope` instead of bed/toilet images.
- In light mode the current source selects the `BlueCodeBed`/`BlueCodeToilet` image branch for both calling and emergency expressions; this is documented behavior, not an inferred design rule.
- Room display formatting is separate from audio formatting: `App.tsx` displays `ROOM <number>` for `placeType === "Room"` after removing alphabetic prefix/leading zeroes, otherwise it uppercases the raw room string.
- The full-screen Code Blue overlay uses fixed `inset: 0`, blue `#0a1aff`/`#000a66` flashing (`flash 1s infinite`), white typography, a heartbeat GIF, device/stethoscope imagery, an “ACTIVE” marker, timestamp, and bottom-centered “RESET CODE BLUE” button. It has `z-index: 10`.

### Idle, unlock, disconnected, modal, and count states

- With no active alerts, `Slider.tsx` renders a full-height Swiper carousel with `loop`, centered slides, autoplay delay `2500ms`, clickable bullets, and remote healthcare images. The image uses `rounded-lg p-1 object-cover`; there is no theme-specific slider styling.
- Before audio is unlocked, Live Monitor, Dashboard, Reports, and Form show `.idle-container` with “AUDIO LOCKED / CLICK TO ENABLE ALERT” and `.enable-btn`. The idle layout is centered with `gap: 28px`; the dark text is `#555`, light text is `#8899bb`, and the button uses the disconnected accent with hover fill/glow.
- Disconnected Live Monitor shows an electric-bolt icon, “SERVER DISCONNECTED”, and “CONNECTION LOST / ATTEMPTING TO RECONNECT...”. It uses scanlines, an accent glow, and a `dc-flicker` animation; light mode uses red `#dc3545` while dark mode uses the accent cyan.
- `ResetConfirmModal.tsx` uses native `<dialog>`, a custom blurred overlay (native backdrop display is disabled), centered modal content, `modalOverlayIn`/`modalContentIn`, a danger-colored rotate icon, close button, Cancel, and Reset actions. Escape and backdrop clicks cancel. Light mode changes the overlay darkness and cancel/confirm hover treatment.
- `TodayCounts.tsx` and `AlertCounts.tsx` render flex-wrapped 192px count cards with Lucide icons (phone, bed, bath, siren, X, check, reset) plus a heartbeat GIF for Code Blue. Dark cards use `--count-bg`/`--count-border`; light cards use the pastel tokens. Pointer-capable dark themes add a cursor spotlight and 3px lift; all cards have a 300ms scale-to-109% `#card:hover`.

### Page-wise UI structure

#### 1. Live Monitor (`/`)

Hierarchy: `App` → `NavBar` → disconnected/unlocked/idle/alerts branch → `ToastContainer`; Code Blue uses the separate overlay plus `ResetConfirmModal`. The normal alert view is a responsive CSS grid calculated in `App.tsx` using the square root of alert count; mobile uses one column and vertical overflow. It depends on theme for logos, alert image choices, card colors, toasts, and the Code Blue/bed/toilet visual treatment.

#### 2. Dashboard (`/dashboard`)

Hierarchy: `DashBoard` → `NavBar` → audio-unlock/error/loading/content branch → `TodayCounts` and `WeeklyChart`. It fetches the weekly API once, shows a liquid loader while pending, displays red animated error text on failure, and redirects to `/` when Code Blue is active. The chart uses ApexCharts with theme mode, accent-colored border, a responsive bar width, and a date-range subtitle.

#### 3. Report date selection (`/form`)

Hierarchy: `Form` → `NavBar` → audio-unlock or form content → image and date-range card → date inputs and Clear/Generate buttons → `ToastContainer`. The form uses the theme background/border/text tokens, `NurseWorkingLaptop.png`, native date picker controls, responsive flex-to-column behavior, and navigates to `/reports` after fetching.

#### 4. Report results (`/reports`)

Hierarchy: `Reports` → `NavBar` → audio-unlock/error/loading/no-data/table branch → `AlertCounts`, CSV button, virtualized report table, `ToastContainer`. The table has sticky headers, a minimum width of `350` utility units, horizontal/vertical scrolling, fixed 53px virtual rows, ellipsis for single-line cells, theme table variables, selected/hover row background, and hidden Card Number/Attended columns. The no-data state uses `dataNotFound.png` and a purple retry button.

#### 5. Demo Mode (`/demo-mode`)

Hierarchy: `DemoMode` → `NavBar` → audio unlock or demo heading → five device panels → button grid/RFID display/status legend/device detail cards → Sonner `Toaster`. It uses static images/logos, calls the existing demo API, and has its own `demopage.css` visual system. Light mode panels are white with gray borders; dark mode overrides use `#18181b`, `#303030`, cyan display gradients, dark device cards, and light text. Panel controls have glossy gradients, inset shadows, lift/press transforms, RFID beam/scan animations, and status-dot legends.

`demopage.css` defines Light/Dark legend tokens: light `--legend-bg: #ffffff`, `--legend-border: #d8dde5`, `--legend-text: #111827`; dark `--legend-bg: #202124`, `--legend-border: #3b3b3b`, `--legend-text: #f8fafc`. The panel layout uses one column by default and two columns at the `xl` Tailwind breakpoint.

Demo Mode is an existing baseline feature scheduled for removal under the confirmed redesign requirements. It has not been removed yet. Future removal must cover the page, `/demo-mode` route, navigation links/buttons/badge, `Alt+Shift+D`, `useDemoShortcut`, demo-specific components/styles/types/imports/state, `POST /api/demo`, and its backend route/controller/validation/types/services. Previously inserted demo rows must remain in `ncb_esp`; removal must not affect real nurse-call ingestion, alerts, audio, reports/CSV, Navbar, or theme behavior.

#### 6. Navigation bar

`NavBar` is shared by all normal pages and is the first visible child of each page's `.app-root`. It stores the last non-empty alert location in `localStorage` under `lastLocation`, shows the current location, and changes the route action between Dashboard and Back based on `useLocation().pathname`. The current baseline also contains a Demo Mode badge and conditional location behavior; those are scheduled for removal in the redesign, not removed in this baseline capture. It uses the current theme logo and shared topbar tokens.

#### 7. Not Found

`NotFound.tsx` is standalone inline-styled UI: dark `#0a0c14` background, Space Mono/DM Sans imported from Google Fonts, indigo/pink blurred orbs, 48px grid, animated 404 glitch, 10-second countdown bar, Home/Back buttons, and automatic navigation to `/`. Its inline styles do not consume the theme variables and it does not render the shared NavBar.

### Existing image and icon assets

Relevant imported assets include Curovox/Tamsen logos, light/dark logos, bed/toilet Calling/Emergency/Blue Code images, `alert.png`, heartbeat GIFs, `NurseWorkingLaptop.png`, `dataNotFound.png`, and other dashboard/demo illustrations under `frontend/src/assets/`. Lucide React supplies navigation, status, alert-count, bed/toilet, siren, modal, and fullscreen icons. `Slider.tsx` additionally loads remote image URLs; the NotFound component imports remote Google Fonts in its inline style.

### UI source references and verification boundaries

- Theme state: `frontend/src/context/Theme/ThemeProvider.tsx`, `ThemeContext.ts`, `useTheme.ts`, `frontend/src/main.tsx`, `frontend/index.html`.
- Theme tokens and shared states: `frontend/src/index.css`.
- Demo-specific tokens and animations: `frontend/src/style/demopage.css`.
- Routes/layout: `frontend/src/Layouts/RootLayout.tsx`.
- Live monitor and alerts: `frontend/src/App.tsx`, `frontend/src/context/AlertProvider.tsx`, `frontend/src/components/Slider.tsx`, `ResetConfirmModal.tsx`.
- Shared navigation: `frontend/src/components/NavBar.tsx`, `FullscreenToggle.tsx`, `ThemeToggle.tsx`.
- Dashboard/report UI: `DashBoard.tsx`, `TodayCounts.tsx`, `WeeklyChart.tsx`, `Form.tsx`, `Reports.tsx`, `AlertCounts.tsx`.
- Demo and 404 UI: `frontend/src/pages/DemoMode.tsx`, `frontend/src/components/NotFound.tsx`.
- Build/proxy/theme base: `frontend/vite.config.ts`, `frontend/tsconfig.json`, `frontend/index.html`.

Verified by source inspection: theme persistence implementation, token values, component hierarchy, class names, responsive CSS/Tailwind breakpoints, and animation declarations. Not verified in a browser: computed styles, actual pixel layout at viewport sizes, remote image/font availability, browser Fullscreen API behavior, audio unlock behavior, and visual rendering of both themes.

## 13. Demo Mode

`frontend/src/pages/DemoMode.tsx` defines five static demo devices and five controls: Call, Emergency, Code Blue, Acknowledged, and Cancel. Each click posts a timestamped payload to `/api/demo`, shows a Sonner promise toast, and disables that device's buttons while loading. It requires audio unlock and displays device/RFID-themed UI. `Alt+Shift+D` toggles the route via `useDemoShortcut`.

The demo data is not a separate storage system: `createDemoAlert()` inserts into the same `ncb_esp` table, after which normal polling and Socket.IO processing handle it.

## 14. Environment variables

Names are listed without values. `backend/.env.example` is the backend reference:

- Database/server: `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASS`, `DB_NAME`, `FRONTEND_URL`, `PORT`, `SHUTDOWN_TIMEOUT_MS`
- Edge TTS: `EDGE_TTS_VOICE`, `EDGE_TTS_OUTPUT_FORMAT`, `EDGE_TTS_PITCH`, `EDGE_TTS_RATE`, `EDGE_TTS_VOLUME`, `EDGE_TTS_TIMEOUT_MS`, `EDGE_TTS_MAX_RETRIES`, `EDGE_TTS_RETRY_BASE_DELAY_MS`, `EDGE_TTS_RETRY_MAX_DELAY_MS`, `EDGE_TTS_RETRY_BUDGET_MS`
- Kokoro: `KOKORO_ENABLED`, `KOKORO_PREWARM`, `KOKORO_MODEL_ID`, `KOKORO_DTYPE`, `KOKORO_VOICE`, `KOKORO_SPEED`, `KOKORO_CACHE_DIR`, `KOKORO_COOLDOWN_MS`, `KOKORO_FAILURE_THRESHOLD`
- Audio: `AUDIO_QUEUE_CONCURRENCY`, `AUDIO_QUEUE_MAX_SIZE`, `TTS_MP3_BITRATE_KBPS`

`frontend/.env.example` defines `VITE_SERVER_APP_URL` and `VITE_SOCKET_PATH`. Environment files are ignored by Git.

## 15. Development and production commands

Run package commands from the package directory:

```powershell
# Install, if dependencies are not already present
cd frontend
npm install
cd ..\backend
npm install

# Development: run each in its own terminal
cd backend
npm run dev

cd frontend
npm run dev

# Verification
cd frontend
npm run lint
npx tsc --noEmit
npm run build

cd backend
npm run typecheck
npm run build

# Production backend after build
cd backend
npm start
```

The backend has a `test` script, but no automated test files are present in the current repository snapshot, so `npm test` reports that no test files were found. `frontend` scripts are `dev`, `build`, `lint`, and `preview`; `backend` scripts are `dev`, `build`, `typecheck`, `test`, `super-admin`, and `start`.

## 16. Existing limitations and known issues

These are observations of the current code, not proposed fixes:

- No authentication or authorization is implemented for HTTP or Socket.IO.
- CORS is configured from a single `FRONTEND_URL`; validation, rate limiting, and request size/security middleware are not present.
- The backend keeps active alert state and the TTS queue in process memory; there is no external queue or shared state.
- Reports pair by `room + device_type`, not by `client_code`, card number, or a database relationship. `client_code` is currently unused and all inspected values were NULL.
- The report/demo handlers use broad `SELECT *` and casts, with no schema validation library.
- There are no automated tests, migrations, CI checks, or documented schema setup in the repository.
- TTS depends on external Edge TTS availability and/or a local/downloadable Kokoro model; generated audio is ignored and is not part of the tracked baseline.
- The live dashboard depends on browser audio permission/unlock. Audio failures are surfaced, but alert delivery is intentionally independent of audio.
- The frontend uses remote image/font URLs in some UI paths, including the idle slider and 404 page.
- A frontend production build emits a Vite chunk-size warning for the main JavaScript bundle; the build still succeeds.
- Source contains some permissive `any` casts and UI behavior is driven by string labels/case normalization.

## 17. Source reference index

- Entrypoints/config: `backend/server.ts`, `backend/config/db.ts`, `backend/config/paths.ts`, `backend/config/ttsConfig.ts`, `frontend/src/main.tsx`, `frontend/src/Layouts/RootLayout.tsx`, `frontend/vite.config.ts`.
- Alert lifecycle: `backend/service/alertState.ts`, `backend/server.ts`, `frontend/src/context/AlertProvider.tsx`, `frontend/src/App.tsx`.
- Reporting: `backend/controllers/reportController.ts`, `backend/controllers/weeklyReportController.ts`, `backend/utils/reportGenerate.ts`, `frontend/src/components/Form.tsx`, `Reports.tsx`, `DashBoard.tsx`, `AlertCounts.tsx`, `TodayCounts.tsx`, `WeeklyChart.tsx`.
- TTS/audio: `backend/service/ttsService.ts`, `edgeTtsEngine.ts`, `kokoroEngine.ts`, `mp3.ts`, `ttsErrors.ts`, `audioQueue.ts`, `esmLoader.ts`.
- Demo: `backend/controllers/demoController.ts`, `backend/routes/demoRoute.ts`, `frontend/src/pages/DemoMode.tsx`, `frontend/src/hooks/useDemoShortcut.ts`.
- Shared shapes: `backend/types/index.ts`, `backend/types/demo.types.ts`, `frontend/src/types/index.ts`.
- UI/theme: `frontend/src/components/NavBar.tsx`, `ResetConfirmModal.tsx`, `FullscreenToggle.tsx`, `ThemeToggle.tsx`, `frontend/src/context/Theme/`, `frontend/src/index.css`, `frontend/src/style/demopage.css`.

## 18. Verification boundaries

Verified:

- Source files, package manifests/lockfiles, TypeScript/Vite/ESLint configuration, environment examples, and Git metadata listed above.
- Frontend lint/build and backend typecheck/build were run previously in this workspace and succeeded; the frontend build produced only the noted chunk-size warning.
- MariaDB version, table list, `ncb_esp` schema/indexes, row count, event-type aggregates, and `client_code` NULL/empty/non-empty aggregates were read through MySQL MCP.

Not verified:

- Runtime behavior against the live app was not exercised in this task.
- No service was started and no database records were written.
- No individual database record values were inspected.
- External Edge TTS availability, Kokoro model inference, browser playback, deployment routing, and production infrastructure were not tested.
