# HW2 Task Decomposition

**Project:** Lab 4 HW2 — Full-Stack Esports Fair-Play Appeal Tribunal
**Workspace:** `hw2_lab4_web/`
**Overall status:** Implementation and automated checks complete; real MongoDB end-to-end verification remains blocked by the unavailable database service.

## Milestones

| # | Milestone | Work and acceptance evidence | Status |
|---|---|---|---|
| 1 | Contract and scaffold | Document dossier, appeal, matrix, API, persistence, and SLA decisions. Scaffold React 19/Vite/React Router v7 and Express/Mongoose 8 workspaces. | Done — see `CONTRACT.md`; `npm run build` passes. |
| 2 | Routing, dossier, and matrix | Implement dynamic `/dossier/:playerID` routes, direct deep-link loading, invalid-ID state, active navigation, and pure matrix derivation from dossier data. | Done — client tests cover both IDs, invalid ID, dossier switching, and distinct matrix outputs. Browser preview showed Himass dossier and demo matrix data. |
| 3 | Appeal form | Implement Context-owned drafts, synchronous validation, accessible errors, invalid-submit focus, route-bound payload, request state, success/error behavior, and per-player draft isolation. | Done — client tests cover empty/invalid/corrected values, first-invalid focus, submit payload, switched dossiers, pending duplicate submit, network failure, and retry. Browser keyboard check reached and submitted the valid form using Tab, typing, and Enter against a temporary preview API. |
| 4 | SLA timer | Derive countdown from persisted absolute deadline; refresh on interval and visibility resume; clear old timers/listeners on deadline change/unmount. | Done — fake-clock tests cover time progression, hidden-tab jump/visibility resume, deadline change, exact expiration, and cleanup. Expiry is clamped at zero and has a clear expired state. |
| 5 | Backend and integration | Implement async Express/Mongoose API, seed, server validation, persisted appeal and immutable 72-hour SLA deadline, and frontend integration. | Implemented and automated route/model-contract tests pass. Real MongoDB seed, live GET/POST/reload persistence, and integrated reload checks remain blocked: MongoDB is not installed/on PATH, `127.0.0.1:27017` was unreachable, and no `MONGODB_URI` is configured. |
| 6 | Testing and submission docs | Run build and test suites; inspect desktop and narrow responsive layout, keyboard flow, API errors, and deadline behavior; complete README and audit. | Done for available checks. Production build, 28 client tests, 14 backend tests, desktop preview, narrow DevTools viewport, keyboard invalid-focus and successful-submit paths passed. Real MongoDB-backed browser submit/reload remains unverified. |

## Core logic workflow

Apply **Contract → Fail Test → Implement → Refactor** to matrix calculations, appeal validation, and SLA calculations. Keep focused tests with the implementation and distinguish test doubles from live database evidence.

## Verification record

- Client production build: `npm run build` — passed (Vite 7.3.8).
- Client tests: `npm run test --workspace client -- --reporter=dot` — 6 test files, 28 tests passed.
- Backend tests: `npm test --workspace server` — 14 tests passed. HTTP tests inject model doubles; model tests validate local Mongoose schemas/index declarations. They do not exercise a Mongo server.
- `node --check` for server entry and seed scripts passed in the previous implementation stage. `npm audit` reported 0 vulnerabilities in that stage.
- Browser desktop preview: opened `/dossier/himass` in Chrome. The dossier, 4.0/5 demo matrix, SLA inactive state, and appeal form rendered. API response for this visual/keyboard preview came from a temporary non-persistent local preview handler, not MongoDB.
- Browser keyboard path: Tab navigation, keyboard text entry, Enter submit with invalid data, focus transfer to the first invalid field, keyboard correction, and Enter submit with valid data were observed. The preview handler returned `preview-only`; this does not verify appeal persistence.
- Responsive preview: Chrome DevTools docking reduced the content viewport below the 700px breakpoint. The sidebar switched to the mobile layout and the form fields stacked in one column. The matrix table showed its intended horizontal scroll region. This was a browser viewport check, not a physical mobile-device test.
- SLA hidden-tab changes, deadline updates, and exact expiry were checked with Vitest fake clocks and dispatched `visibilitychange`; actual background-tab behavior was not separately tested on a mobile device.
- API error and retry states, server field errors, duplicate submit lock, and draft preservation after failed submit are covered by client tests using API mocks.
- `npm run start --workspace server` and `npm run seed --workspace server` were attempted previously and stopped with the expected clear `MONGODB_URI is required` message. No real `.env` was created and no database connection string is present.
- No real MongoDB integration run, Mongo seed, live database-backed appeal submit/reload, or real-device mobile test has passed in this environment.
