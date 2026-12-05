# HW2 Product and API Contract

This document separates requirements supplied for the assignment from project choices made because the assignment did not specify those details.

## Assignment requirements

- Provide dossiers for player IDs `himass` and `tanvuu` at `/dossier/:playerID`.
- Build the appeal form with React Context and validate as fields change.
- Expose an absolute-deadline SLA countdown through `useAppealSlaTimer()` and recalculate when the browser tab becomes visible again.
- Derive the Disproportionality Matrix from dossier data.

The assignment brief supplied for this work did **not** prescribe dossier field names, appeal fields, API routes, matrix formula, or a concrete SLA duration. The choices below are project decisions, not claims about slide requirements or official esports policy.

## Project decisions: identifiers and dossier

- Canonical IDs are lowercase `himass` and `tanvuu`. Route matching normalizes case; any other well-formed ID returns not found.
- Demo dossiers are stored in MongoDB by `server/src/seed.js`; the client does not use an internal dossier fixture. Seed data carries synthetic matrix ratings only and asserts no real team, event, allegation, sanction, or evidence.
- Dossier JSON shape:

```json
{
  "playerID": "himass",
  "displayName": "Himass",
  "teamName": "Example team",
  "eventName": "Example event",
  "case": {
    "caseID": "case-himass-001",
    "allegation": "Illustrative case summary",
    "sanctionType": "Illustrative sanction",
    "sanctionDays": 14,
    "sanctionSeverity": 4,
    "evidenceSummary": "Illustrative evidence summary",
    "evidenceStrength": 2,
    "precedentAlignment": 2,
    "status": "appealable"
  }
}
```

- The example values above show shape only. Seed content must be clearly identified as fictional/illustrative unless verified source material is supplied.
- The current client route fixture contains only the two player IDs/display names and three synthetic 1-5 matrix ratings. It does not assert a team, event, allegation, sanction, or real evidence for either player. Every view using these ratings must identify them as demo inputs and state that the output is not a finding about either player.
- `sanctionSeverity`, `evidenceStrength`, and `precedentAlignment` are integer ratings from 1 (lowest) through 5 (highest). A dossier missing any rating is invalid for matrix calculation and must show an unavailable-data state; the UI must not silently substitute a value.

## Project decision: Disproportionality Matrix

These formula and thresholds are a transparent demonstration heuristic chosen by this project; they are not part of the supplied assignment brief and are not an official tribunal standard.

- Calculate `score = (sanctionSeverity + (6 - evidenceStrength) + (6 - precedentAlignment)) / 3` using the dossier's three 1–5 ratings.
- Display the three input ratings and the resulting score to one decimal place, with a 1–5 scale.
- Label score `>= 4.0` **High disparity**, score `>= 3.0` and `< 4.0` **Review**, and score `< 3.0` **Lower disparity**.
- Higher sanction severity raises the score; stronger evidence and closer precedent alignment lower it. Recalculate from the current dossier data; do not persist a duplicate matrix value.

## Project decision: appeal form and validation

The form uses a React Context provider as the source of form values and current validation results. Validate on every change and again before submit.

| Field | Type | Rule |
|---|---|---|
| `playerID` | string | Required; canonical value `himass` or `tanvuu`. Supplied by the dossier route, not editable. |
| `appellantName` | string | Required; trim whitespace; 2–80 characters. |
| `contactEmail` | string | Required; trim whitespace; valid email syntax; maximum 254 characters. |
| `grounds` | string | Required; trim whitespace; 50–2,000 characters. |
| `requestedOutcome` | string | Required; trim whitespace; 20–500 characters. |
| `evidenceUrls` | string array | Optional; at most 5 non-empty absolute `http:` or `https:` URLs, each at most 2,048 characters. Empty entries are removed before submission. |

- Validation state shape: `{ isValid: boolean, errors: { [fieldName: string]: string } }`. `errors` is empty when all values are valid. The backend uses the same rules and is authoritative on submit.
- Field validation failure returns `400` with the error envelope defined below and does not create a record.
- Draft behavior selected by this project: keep an in-memory draft, touched-field state, and submit-attempt state separately per canonical `playerID` for the lifetime of the app session. Switching dossiers shows only that player's draft; switching back restores it. `playerID` is taken from the active route and is never editable. Reload persistence is not promised by this form-only milestone; successful API persistence is handled by the backend/integration milestone.
- A valid client submit prepares exactly the `POST /api/appeals` request fields above and associates it with the active route's `playerID`. Until API integration is implemented, the UI must say that the payload is prepared but not submitted.
- Validation result is derived synchronously from current form values as `{ isValid, errors }`; do not mirror errors or validity in state. On invalid submit, show the field messages and focus the first invalid editable field in this order: `appellantName`, `contactEmail`, `grounds`, `requestedOutcome`, `evidenceUrls`.

## Project decision: SLA

- SLA means the target deadline for the tribunal's **first response**, not a guarantee of final resolution.
- On successful appeal creation, the server sets `submittedAt` to current UTC time and `slaExpiresAt` to exactly 72 hours after `submittedAt`. This 72-hour period is a project choice, not an assignment-specified duration.
- Persist timestamps as BSON dates and return UTC ISO-8601 strings (ending in `Z`). The browser countdown derives remaining milliseconds from `slaExpiresAt` and current wall-clock time.
- At zero or below, display `Expired` and zero remaining time. Recompute immediately on `visibilitychange` when the page becomes visible; the absolute deadline remains authoritative after reload or sleep.
- No server-clock endpoint or time offset is defined by this project. The client parses the returned UTC timestamp to epoch milliseconds and calculates `Math.max(0, deadlineEpochMs - Date.now())` using the device clock. The countdown does not claim server-clock synchronization; device clock accuracy is a known limitation. Demo dossiers without a submitted appeal have no deadline and show an inactive/not-started state.

## Project decision: API

All API responses use JSON. Successful responses have the shapes below; errors use a common envelope.

### `GET /api/dossiers/:playerID`

- `200 OK`: `{ "dossier": Dossier, "matrix": MatrixResult, "latestAppeal": Appeal | null }`. `dossier.slaExpiresAt` is a response projection of the latest saved appeal's immutable `slaExpiresAt`, or `null` when no appeal exists.
- `400 Bad Request`: malformed/empty player ID (`INVALID_PLAYER_ID`).
- `404 Not Found`: valid ID with no dossier (`DOSSIER_NOT_FOUND`).
- `500 Internal Server Error`: unexpected server/storage failure (`INTERNAL_ERROR`).
- Dossier records have a stable order only where a list is returned; this endpoint returns one dossier. Matrix values are calculated from the dossier on read.

### `POST /api/appeals`

Request JSON:

```json
{
  "playerID": "himass",
  "appellantName": "Example appellant",
  "contactEmail": "appellant@example.com",
  "grounds": "At least fifty characters explaining the grounds for this illustrative appeal.",
  "requestedOutcome": "At least twenty characters describing the requested outcome.",
  "evidenceUrls": []
}
```

- `201 Created`: `{ "appeal": Appeal }`, including generated `appealID`, `playerID`, submitted form fields, `status: "submitted"`, `submittedAt`, and `slaExpiresAt`.
- `400 Bad Request`: invalid JSON shape, unknown fields, or field validation failure (`VALIDATION_ERROR` with `fieldErrors`).
- `404 Not Found`: no dossier for the valid `playerID` (`DOSSIER_NOT_FOUND`).
- `409 Conflict`: an appeal is already pending for the same player/case (`APPEAL_ALREADY_PENDING`).
- `500 Internal Server Error`: unexpected server/storage failure (`INTERNAL_ERROR`).

### Error envelope

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Please correct the highlighted fields.",
    "fieldErrors": {
      "grounds": "Enter between 50 and 2000 characters."
    }
  }
}
```

`fieldErrors` is optional and appears for form validation errors. Do not expose stack traces, database connection strings, or internal exception details.

### Additional endpoint

- `GET /api/health` is an operational scaffold endpoint selected by this project. It returns `200 OK` and `{ "status": "ok" }` when the Express process is responsive. It is not an assignment-required product endpoint.

## Project decision: persistence

- Mongoose 8 models: `Dossier` and `Appeal`. Store the dossier ratings as dossier fields; calculate matrix results at request time.
- Each appeal references its dossier/player and stores validated submitted fields, status, `submittedAt`, and `slaExpiresAt`. The absolute deadline is persisted with the appeal; GET returns that same value through both `latestAppeal.slaExpiresAt` and the dossier response projection, and never computes a fresh deadline during reload.
- Enforce at most one pending appeal per dossier with an appropriate database constraint or race-safe application check; map a duplicate pending submission to `409 APPEAL_ALREADY_PENDING`.
- Validation, not-found, conflict, and unexpected errors follow the API status/envelope contract above.
