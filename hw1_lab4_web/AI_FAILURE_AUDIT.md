# AI Failure Audit — HW1

Audit only records implementation or verification mistakes observed during this HW1 work. Intentional red tests in the test-first workflow are not counted as product failures. MongoDB unavailability is an environment limitation, not an AI failure.

| Observed issue | Correction | Verification and remaining limit |
| --- | --- | --- |
| The early deck handler listened on `window`, so shortcuts were not limited to deck focus and did not skip repeat/input events. | Moved handling to the focusable deck section; added repeat/input checks and conditional `preventDefault()`. | Keyboard helper tests pass in `npm test`; no automated browser focus test has run. |
| The earlier pointer code used horizontal thresholds of 88 px and an upward threshold of 72 px, inconsistent with the specified 50 px boundary. | Changed horizontal recognition to strict `dx > 50` / `dx < -50`; documented the optional upward gesture as an implementation convention. | Boundary, direction and cancel tests pass in `npm test`. |
| The first frontend deck used `client/src/demoProfiles.js` at runtime after the requested API-backed flow was defined. | Removed that module and load profiles/history from the API; demo records now come from the MongoDB seed script. | Client API helper tests pass. Real MongoDB reload/undo verification remains blocked because MongoDB is unavailable. |
| The initial server scaffold allowed startup without `MONGODB_URI` and continued after a failed connection. | Startup now requires the URI, awaits `mongoose.connect(uri)`, and exits with a sanitized configuration/connection error. | Running with `MONGODB_URI` removed produced the required message and exit code 1. A successful database connection has not been tested. |
| One syntax-check command used `src/index.js` relative to the workspace root and failed with `MODULE_NOT_FOUND`. | Re-ran the check using `server/src/index.js` and `server/src/seed.js`. | Both corrected `node --check` commands passed; this was a command-path error, not a source defect. |

No other implementation failure has been confirmed by the checks run for this audit.
