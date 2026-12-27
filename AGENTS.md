
# Repository Instructions

## 1. Project Context

- This is the user's personal local portfolio and learning project, not intended for hospital, clinic, or real clinical deployment.
- Do not add clinical handover workflows or hypothetical hospital deployment requirements.
- Preserve application security, tenant isolation, data integrity, and approved application behavior.
- At the beginning of every new or resumed session, read:
  - AGENTS.md
  - docs/PROJECT_CONTEXT.md
  - docs/REQUIREMENTS.md
  - docs/IMPLEMENTATION_PLAN.md
- Distinguish verified current behavior from approved requirements and assumptions.
- Preserve previously completed work and verified testing progress.

## 2. Approval and Question Tool Policy

Use the OpenCode Question Tool only when an important decision genuinely requires user input.

Ask for approval before:

- Changing approved requirements or features.
- Changing application architecture.
- Changing business logic.
- Changing alert or audio behavior.
- Changing authentication or session policies.
- Changing tenant isolation or security policies.
- Changing database schema.
- Installing or removing dependencies.
- Changing approved UI, layout, or theme.
- Performing destructive operations affecting existing data.
- Starting a new implementation phase.
- Committing, pushing, or deploying.
- Resolving a critical blocker that prevents further work.

Questions must:

- Explain the decision clearly.
- Provide meaningful choices.
- Identify the recommended option and reason.
- Include a custom-requirement option.
- Wait for the user's response when approval is required.

If the Question Tool is unavailable, ask directly.

Do not treat silence as approval.

### Avoid Repeated Questions

Do not request repeated approval for:

- Previously approved requirements.
- Routine implementation decisions within approved requirements.
- Routine browser navigation.
- Opening browser tabs or browser contexts.
- Direct URL navigation within the approved scope.
- Routine read-only database queries.
- Previously authorized bounded synthetic test operations.
- Reviewing console, network, or application logs.
- Moving between approved functional tests.
- Moving between functional testing modules.
- Recording test results.
- Non-critical failures that do not prevent remaining tests.
- Previously resolved decisions.

Reuse existing approvals throughout their approved scope.

Never ask the same question repeatedly without a material change in circumstances.

## 3. Implementation Phase Workflow

Implementation phases and functional testing are different activities.

For implementation:

- Follow the approved implementation phases sequentially.
- Read the relevant project documentation before each implementation phase.
- Obtain approval before starting a new implementation phase.
- Perform the required implementation verification.
- Update docs/IMPLEMENTATION_PLAN.md after each verified implementation phase.

At implementation phase completion, report:

- Completed tasks.
- Modified files.
- Verification results.
- Known issues.
- Pending requirements.
- Security verification.
- Next implementation objective.

Obtain approval before beginning the next implementation phase.

Do not apply implementation phase approval requirements to routine functional testing.

## 4. Continuous Functional Testing Workflow

Once the user approves the overall functional testing scope, execute all applicable tests continuously.

Do not request approval before and after every individual test.

Do not divide routine functional testing into approval-gated implementation phases.

Before testing:

- Understand the approved testing scope.
- Review previously completed tests.
- Identify applicable prerequisites.
- Prepare an internal test tracker.
- Verify the required services and tools.
- Verify local environment isolation where synthetic testing is required.
- Verify AI Visual Cursor functionality.

During testing:

- Execute applicable tests continuously.
- Use actual application behavior.
- Record expected and actual results.
- Collect supporting evidence.
- Maintain the internal test tracker.
- Continue independent tests after non-critical failures.
- Record defects without automatically implementing fixes.
- Avoid unnecessary progress interruptions.

Use the following test statuses:

- PASS
- FAIL
- PARTIAL
- BLOCKED
- NOT TESTED

Never mark mocked, simulated, inferred, or unverified behavior as PASS.

If one test fails, continue other independent tests whenever safe and meaningful.

Stop affected testing only when a critical blocker prevents continuation or creates a security or data-integrity risk.

Do not automatically modify application source code to fix defects discovered during testing.

## 5. Final Functional Testing Report

After completing all applicable tests, provide one consolidated report.

Include:

- Total planned tests.
- Total executed tests.
- PASS count.
- FAIL count.
- PARTIAL count.
- BLOCKED count.
- NOT TESTED count.
- Module-wise results.
- Expected and actual behavior.
- UI evidence.
- Database evidence.
- API and Socket.IO evidence where applicable.
- Audio verification where applicable.
- Confirmed defects.
- Recommended corrections.
- Remaining limitations.
- Temporary test records.
- Pending cleanup.
- Existing-data integrity verification.

Do not require user approval after every test or testing module.

Do not claim complete production readiness when critical requirements remain unverified.

## 6. Project Structure and Development Commands

This is a two-package application.

There is no root package task runner.

Run frontend commands from frontend/.

Run backend commands from backend/.

Frontend verification commands:

- npm run lint
- npx tsc --noEmit
- npm run build

Backend verification commands:

- npm run typecheck
- npm run build
- npm test

The backend uses the existing Vitest regression suite.

npm test -- --run is the explicit non-watch form when an additional Vitest argument is required.

Do not install additional packages without approval.

Do not start services or trigger alerts during documentation-only or planning-only work unless requested.

## 7. Existing Database Policy

Use the existing local development database:

curovox_multi_tenant

The approved database schema contains exactly four application tables and 44 columns:

- clients
- users
- user_sessions
- ncb_esp

Do not create additional application databases for routine functional testing.

Do not change the existing database connection configuration without approval.

Do not add tables, audit tables, audit modules, or additional database dependencies without approval.

When database access is required:

- Read the ignored project-root credential.md for local connection metadata and testing instructions.
- Passwords remain only in backend/.env.
- Never expose database credentials.
- Never store plaintext passwords in tracked files.
- Use the existing MySQL MCP for authorized database operations.

Treat ncb_esp as a live event table.

Preserve:

- Existing records.
- Ingestion compatibility.
- Polling order.
- Event identity.
- Event pairing.
- Tenant-safe reset scope.

Do not mutate ncb_esp during read-only investigation.

Controlled synthetic functional testing is permitted only within the approved isolated local development environment.

## 8. Backup and Synthetic Testing Policy

A current restorable backup is recommended before synthetic database mutation testing.

Explain the data-loss risk once when relevant.

The user may explicitly decline a fresh backup and accept the associated risk for bounded synthetic testing in the verified isolated local development environment.

When the user declines a backup:

- Record the decision as an explicit backup waiver.
- Do not claim that backup verification passed.
- Do not repeatedly request a backup.
- Do not repeatedly search for another backup unless requested.
- Do not block ordinary manual login or read-only UI verification solely because a fresh backup is unavailable.

A backup waiver does not authorize destructive operations against existing data.

Before synthetic mutation testing:

- Verify that the environment is isolated from real devices and external clinical systems.
- Confirm the approved synthetic testing scope.
- Identify existing records that must be preserved.
- Use uniquely identifiable test-created records.
- Track exact test-created record IDs.
- Use small realistic workloads.
- Verify actual database persistence.

Never:

- Truncate tables.
- Drop tables.
- Recreate existing tables.
- Modify database schema.
- Perform unrestricted updates.
- Perform unrestricted deletes.
- Modify unrelated existing records.
- Reset unrelated existing alerts.
- Use real clinical systems for synthetic testing.

Do not perform synthetic mutation testing when environment isolation cannot be established.

Bulk stress testing requires separate explicit approval.

## 9. Temporary Test Accounts and Records

When temporary accounts are required within an approved testing scope:

- Use the existing Super Admin session.
- Create temporary clients through the actual Clients Management UI.
- Create temporary users through the actual Users Management UI.
- Assign required permissions using supported application controls.
- Use unique test client codes, names, and email addresses.
- Use securely generated temporary passwords where supported.
- Never expose passwords through chat, logs, screenshots, or documentation.
- Request manual credential intervention only when necessary.

Track:

- Temporary client IDs.
- Temporary user IDs.
- Temporary session identifiers without exposing session tokens.
- Synthetic event IDs.
- Associated test-created records.

Preserve all unrelated existing accounts and data.

Use actual supported application workflows.

Do not bypass account creation or authentication through unauthorized database modifications.

## 10. Test Data Cleanup

Cleanup must be limited to confirmed test-created records.

Before destructive cleanup:

- Identify exact affected records.
- Explain the cleanup scope.
- Obtain approval.
- Preserve unrelated existing records.

After cleanup:

- Verify temporary records were removed as intended.
- Verify existing records remain unchanged.
- Report any remaining temporary records.

Never perform unrestricted database cleanup.

## 11. Authentication and Session Requirements

Preserve the approved authentication and session behavior.

Enforce:

- Fixed seven-day session expiry.
- Force Logout.
- User deactivation.
- Client deactivation.
- Server-side authorization.
- Existing session revocation behavior.

These requirements must apply to already-connected Socket.IO sessions.

Do not rely only on frontend countdowns or scheduled cleanup.

Never restore insecure or unauthenticated application behavior during rollback.

Never manipulate browser storage, cookies, authentication state, React state, or internal application variables to bypass normal authorization.

## 12. Multi-Tenant Security

Multi-tenant authorization must be enforced server-side at:

- Database boundaries.
- REST API boundaries.
- Socket.IO boundaries.
- Active-alert state.
- Audio authorization.
- Report generation.
- CSV exports.
- Reset operations.

Never trust frontend client_code values as an authorization boundary.

Never rely only on frontend filtering for tenant isolation.

Preserve existing tenant isolation throughout testing and implementation.

Do not expose credentials, raw cookies, session tokens, passwords, or sensitive information in source code, logs, screenshots, or documentation.

## 13. Approved Alert and Audio Behavior

Preserve existing:

- Alert behavior.
- Audio announcements.
- Code Blue behavior.
- Audio Locked behavior.
- Reports.
- CSV exports.
- Theme.
- Responsive layouts.
- Navbar behavior.

Do not change these without an approved requirement.

Current approved Client User audio behavior:

- Login remains silent.
- The authenticated monitoring lifecycle is shared across Live Monitor, Dashboard, Date Range Form, and Generated Reports.
- One authorized tenant-scoped socket, alert state, audio controller, and unlock state persist across normal navigation.
- Automatic audio unlock uses the actual playback result.
- The original AUDIO LOCKED screen and manual ENABLE AUDIO remain the fallback on Live Monitor.
- Client User Code Blue remains the original viewport fullscreen on Live Monitor.
- On report surfaces, the current page remains visible while authorized Code Blue audio continues.
- Refresh and re-entry recheck audio eligibility.
- No audio unlock flag is persisted.
- Session-ended state takes precedence over Audio Locked and Code Blue.

Super Admin monitoring remains selected-client scoped.

The Super Admin selector row may additionally display only:

- The selected tenant's live active-alert count.
- The existing rectangular Reset Alerts control.

Keep this tenant-scoped enhancement out of the Client User monitor.

Preserve all original grids, Code Blue, Navbar, sidebar, slider, alert, and audio behavior.

Do not invent new multiple-tab audio behavior if approved requirements do not define it.

## 14. Unknown Events Requirements

Phase 09 Unknown Events is a Super Admin-only read-only investigation surface.

Classify events using current client state:

- Missing: NULL, empty, or whitespace client code.
- Invalid: unmatched client code.
- Inactive: matched inactive client.

Valid active-tenant events must remain excluded.

Never assign, edit, delete, replay, or mutate ncb_esp records through Unknown Events.

Never deliver unknown events to:

- Tenant monitoring.
- TTS.
- Audio playback.
- Tenant sockets.
- Reset operations.

## 15. Demo Mode Restrictions

Demo Mode has been removed from the current application source.

Preserve the real event ingestion path and historical ncb_esp records.

Do not reintroduce:

- Demo Mode.
- /demo-mode.
- POST /api/demo.
- Demo Mode badge.
- Alt+Shift+D shortcut.

Use actual synthetic database events for authorized integration testing.

Do not introduce simulated frontend alert states as substitutes for functional acceptance testing.

## 16. UI and Design Requirements

Preserve approved dimensions and layouts.

Inspect the original Curovox source before introducing new visual styling.

Reuse:

- Shared theme adapter.
- Existing theme tokens.
- Thin scrollbars.
- Equal-height cards in the same row.
- Reusable status badges.
- Original table colors and interactions.
- Original button hover states.
- Original button active states.
- Original button focus states.
- Original disabled behavior.

Use Ant Design only for approved new management surfaces.

Map Ant Design through the existing Curovox ThemeProvider.

Do not introduce another theme toggle or UI framework.

Scrollbars must:

- Appear only when needed.
- Remain thin.
- Use the original Curovox accent.
- Use a transparent track in both themes.

Modal overflow must scroll internally when required without unnecessary background page scrollbars.

Administrative table actions should reuse existing semantic styles:

- Primary: viewing.
- Warning: editing.
- Danger: deactivation.
- Success: activation.

Preserve accessible contrast and matching hover/focus behavior.

## 17. UI Implementation Verification

For every new or substantially changed UI:

- Use Playwright and Chrome DevTools as needed.
- Verify desktop, tablet, and mobile layouts.
- Verify light and dark themes.
- Verify responsive behavior.
- Present an accessible preview or explicitly requested screenshots.
- Obtain explicit UI approval before marking implementation complete.

Ask:

"Are you satisfied with this UI, or would you like any changes?"

Repeat verification and approval after requested UI corrections.

Routine testing of existing unchanged UI does not require repeated UI design approval.

## 18. Screenshot Policy

Capture screenshots only when the user explicitly requests them.

Store requested UI verification screenshots directly in:

ui-screenshots/

Do not create subfolders or alternative screenshot folders.

Use descriptive filenames identifying the relevant component, theme, viewport, state, or implementation phase.

Capture fresh screenshots after corrections only when requested.

The user reviews and deletes screenshots manually.

Never restore screenshots deleted by the user.

Never include:

- Passwords.
- Session tokens.
- Private autofill entries.
- Sensitive information.

## 19. Playwright Browser Automation

These rules apply to every future Playwright testing session, including new sessions, resumed sessions, and future repository clones.

Always read AGENTS.md before browser automation.

Use the existing:

tools/ai-visual-cursor.js

Preserve the existing Playwright MCP integration.

Use a visible headed browser.

Wherever supported:

- Move the pointer smoothly toward the target.
- Highlight the target before clicking.
- Show click ripple feedback.
- Type gradually.
- Apply approximately 300ms pacing to explicitly controlled interactions.
- Allow the user sufficient time to observe browser actions.

Do not claim global slow motion or automation-only cursor detection unless verified.

Before starting each browser automation session:

- Verify the AI Visual Cursor is loaded.
- Verify the cursor is active.
- Verify the overlay functions correctly.
- Verify it does not interfere with browser interactions.

Do not repeat cursor verification before every individual test.

If the cursor is missing or not working, inform the user and obtain approval before continuing without it.

Do not modify the existing cursor script or MCP configuration unnecessarily.

## 20. Flexible Browser Navigation

Use realistic human-like browser interactions.

However, human-like navigation does not prohibit direct URL navigation.

Direct URL navigation is authorized whenever appropriate within the approved testing scope.

Permitted operations include:

- Initial application entry.
- Opening the Client Login page.
- Opening the Super Admin Login page.
- Opening required browser tabs.
- Opening independent browser contexts.
- Accessing required application screens.
- Efficient navigation between testing operations.
- Refresh.
- Session restoration.
- Deep-link testing.
- Routing verification.
- Protected-route testing.
- Invalid-route testing.
- Unauthorized-access testing.
- Recovery when normal navigation is unavailable.

Do not request separate approval for routine direct URL navigation.

Use visible UI controls when testing the actual navigation workflow or required user interaction.

Use:

- Navbar.
- Sidebar.
- Menus.
- Tabs.
- Links.
- Dropdowns.
- Modals.
- Action buttons.
- Client selectors.
- Browser Back and Forward.
- Mobile drawer.

Never use direct URLs to bypass:

- Authentication.
- Authorization.
- Required form submissions.
- Mandatory business workflow steps.

Record whether UI navigation or direct URL navigation was used when relevant to the test objective.

Do not unnecessarily repeat lengthy navigation sequences when direct URL access is sufficient.

## 21. Automatic Login Page Navigation

Reuse existing authenticated browser sessions wherever appropriate.

When authentication is required, automatically open the correct login page using Playwright.

Typical local application URLs:

Client Login:
http://localhost:5173/login

Super Admin Login:
http://localhost:5173/super-admin

Live Monitor:
http://localhost:5173/

Verify the actual frontend port and registered routes before navigation.

When Super Admin login is required:

- Open the Super Admin login URL automatically.
- Do not request permission merely to open the login page.
- Ask the user to complete manual login.
- Wait for successful authentication.
- Continue approved testing automatically.

When Client User login is required:

- Open the Client Login URL automatically.
- Ask the user to complete manual login.
- Wait for successful authentication.
- Continue approved testing automatically.

Never request passwords through chat.

Never bypass authentication.

Do not require another login when an appropriate authenticated session is already available.

## 22. Multiple Tabs and Browser Contexts

Use multiple tabs within the same browser context for shared-session testing.

Use independent browser contexts for separate authenticated users.

Where included in the approved testing scope, verify:

- Same-user multiple-tab behavior.
- Same-tenant multiple-user behavior.
- Different-tenant isolation.
- Background-tab behavior.
- Alert synchronization.
- Audio behavior.
- Socket connection lifecycle.
- Refresh and recovery.
- Selected-client behavior.
- Resource cleanup.

Do not assume that separate tabs represent independent authenticated users.

Do not modify browser storage or internal application state to simulate successful workflows.

## 23. Functional Testing Scope

Follow the user's latest approved testing scope.

Do not automatically expand a focused test request into complete application testing.

If the user requests alert-only testing, focus on Live Monitor alert functionality.

Do not perform unrelated:

- Login/logout acceptance testing.
- Dashboard testing.
- Report testing.
- CSV testing.
- User management acceptance testing.
- General API security testing.

Login and temporary account setup may be performed only as necessary prerequisites.

For approved alert testing, applicable checks include:

- Bed Module calling.
- Toilet Module calling.
- Emergency.
- Code Blue.
- Individual cancellation.
- Acknowledgement.
- Individual reset.
- Re-call after cancellation.
- Multiple simultaneous alerts.
- Same room with different device types.
- Alert card information.
- Active-alert count.
- Calling voice announcements.
- Emergency voice and siren.
- Code Blue priority and fullscreen behavior.
- Audio Locked and Enable Audio.
- Cancellation during audio playback.
- Pending audio queue cleanup.
- Multiple monitoring tabs.
- Multiple monitoring users.
- Tenant-scoped alert delivery.
- Background-tab behavior.
- Reset All on exclusively synthetic active alerts.
- New calls after Reset All.
- Cancellation of new calls after Reset All.
- Alert restoration after refresh.
- Approved backend restart and recovery.
- Responsive alert grid.

Use small realistic synthetic workloads.

Do not perform bulk stress testing without separate approval.

## 24. Real Functional Acceptance Evidence

Use actual rendered UI interactions for functional acceptance testing.

Use supporting evidence from:

- Playwright.
- Chrome DevTools.
- MariaDB.
- REST APIs.
- Socket.IO.
- Application logs.
- Actual audio behavior.

API and database observations support UI acceptance but do not replace required UI verification.

Dedicated API authorization tests are permitted when included in the approved testing scope.

For synthetic events:

- Verify the actual committed database row.
- Track its exact record ID.
- Verify backend processing.
- Verify authorized Socket.IO delivery.
- Verify frontend display.
- Verify audio behavior where applicable.

Do not attribute an application failure to event processing before verifying that the expected event actually exists in the database.

Ask the user to confirm actual audible playback when required.

Group audio confirmations wherever practical.

Do not mark actual audible playback as PASS solely because:

- An audio file was generated.
- An audio file was downloaded.
- A playback event was recorded.

## 25. Reset and Recovery Testing

Perform Reset All only within the approved testing scope.

Before Reset All:

- Verify the selected tenant.
- Verify the affected active alerts.
- Confirm that the affected active set contains exclusively approved synthetic alerts.

Never reset unrelated existing alerts.

Verify applicable reset behavior:

- Active-alert cleanup.
- Pending audio cleanup.
- Running audio behavior.
- Tenant isolation.
- Multiple-tab synchronization.
- New calling events after reset.
- Cancellation of newly generated events.

Backend, database, and network interruption testing requires an approved isolated test scope.

Do not interrupt real devices or external systems.

Verify actual recovery before reporting success.

Do not treat one successful restart as proof that an intermittent recovery defect has been permanently resolved.

## 26. Tool Usage

Use the existing approved tools.

Context7:

- Official technical documentation.
- Package compatibility.
- Framework guidance.

Playwright:

- Visible browser automation.
- Actual rendered UI interaction.
- Functional testing.

Chrome DevTools:

- Console inspection.
- Network inspection.
- Socket.IO evidence.
- Debugging.
- Performance verification.
- Resource observations.

MySQL MCP:

- Authorized database inspection.
- Approved bounded synthetic testing.
- Exact record verification.
- Approved cleanup.

Question Tool:

- Important unresolved decisions.
- Manual intervention.
- Critical blockers.
- Required approvals.

Do not install additional tools or packages without approval.

## 27. Code Quality and Architecture

Write human-readable TypeScript.

Use:

- Meaningful names.
- Clear module structures.
- Maintainable implementation.
- Useful comments explaining important business logic.

Preserve the existing application architecture unless an architectural change is explicitly approved.

Preserve the approved package list.

Do not introduce unnecessary abstractions, dependencies, frameworks, or modules.

Run appropriate verification before changing implementation status.

Do not automatically implement fixes discovered during testing.

## 28. Documentation and Completion

Maintain consistency between:

- AGENTS.md
- README.md
- docs/PROJECT_CONTEXT.md
- docs/REQUIREMENTS.md
- docs/IMPLEMENTATION_PLAN.md
- Database setup documentation.
- Actual application behavior.

Update implementation documentation after approved implementation changes.

Routine functional testing does not require repeated documentation updates unless requested.

Do not mark implementation complete until:

- Approved requirements are addressed.
- Required tests are completed.
- Important decisions are resolved.
- UI approval is obtained where applicable.
- Security checks are completed.
- Documentation is consistent.
- Known limitations are reported.

User approval never replaces actual testing or security verification.

## 29. Git and Deployment Restrictions

Never commit without explicit user approval.

Never push without explicit user approval.

Never deploy without explicit user approval.

Never include:

- Credentials.
- Passwords.
- Session tokens.
- Private configuration.
- Database backups.
- Generated temporary test artifacts.
- Sensitive information.

Preserve existing unrelated changes in the working tree.

Do not revert unrelated user changes.

## 30. Final Operating Principle

Execute approved work efficiently.

Avoid unnecessary questions, repeated approvals, repeated preparation, and artificial interruptions.

Use the existing application, existing local database, existing tools, and approved workflows.

Automatically navigate to necessary application URLs.

Preserve human-like visible browser interactions.

Complete all applicable approved functional tests continuously.

Report actual results and limitations in one consolidated final report.

Ask only when meaningful user input, mandatory intervention, or important approval is genuinely required.

Never compromise application security, tenant isolation, existing-data integrity, or verified test accuracy for convenience.
