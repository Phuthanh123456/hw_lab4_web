# HW2 Project Rules

## Scope and workspace

- This project is **Lab 4 HW2 — Full-Stack Esports Fair-Play Appeal Tribunal**.
- Keep every source, configuration, test, and submission document for HW2 under `hw2_lab4_web/`.
- Do not edit HW1 or any sibling homework as part of HW2 work.
- Do not initialize a nested Git repository in this directory. The repository root is the Lab 4 parent directory.
- Do not use or search for PDF/PPT assignment files; use the supplied specification and this project's contract.

## Required product behavior

- Support player dossiers for canonical player IDs `himass` and `tanvuu` at `/dossier/:playerID`.
- Keep dossier facts in a canonical `dossierData` source. Derive the Disproportionality Matrix from that source instead of maintaining duplicate matrix state.
- Build the appeal form with React Context so the form fields and validation state have one shared owner. Validation must update as the user edits.
- Implement `useAppealSlaTimer()` using an absolute expiry timestamp. Recompute remaining time from that timestamp on each tick and when the document becomes visible again; do not decrement a stored counter as the source of truth.
- Deliver `AI_FAILURE_AUDIT.md`. Record only observed AI-generated errors, their corrections, and verification evidence. If none are observed, say so rather than inventing examples.

## Contract before implementation

Before application logic is written, document the following in `CONTRACT.md` or README:

- Dossier shape and required fields for both player IDs, including the exact fields consumed by the matrix.
- Matrix metrics, formulas, thresholds, labels, and handling of missing or conflicting dossier evidence.
- Appeal form fields, validation rules, submission response, and user-visible error behavior.
- Backend routes, request/response shapes, persistence model, and how a submitted appeal is associated with a player and session.
- SLA expiry source, timezone representation, expired state, and visibility-resume behavior.

Do not silently invent source facts or scoring formulas. Where the assignment does not define domain values, make an explicit implementation decision in the contract before coding. Mark synthetic dossier data and project-selected policies as such in the product UI and documentation.

## Engineering workflow

- Use **Contract → Fail Test → Implement → Refactor** for core domain logic: dossier/matrix calculations, form validation, and SLA countdown calculations.
- Add a focused failing test for each core behavior before implementing it, then keep the test after the behavior passes.
- Keep dossier calculation, validation, and time calculations in small testable functions/hooks rather than embedding all rules in page markup.
- Keep loading, not-found, empty, validation, pending, success, and server-error states understandable.
- Use semantic controls, labels, visible keyboard focus, and responsive layouts. Check the actual form keyboard path and a narrow viewport when possible.
- Keep secrets out of source control. Provide examples through `.env.example`; ignore real `.env` files.
- Update `TASK_DECOMPOSITION.md` only from work actually completed and verified. Distinguish automated tests, browser checks, mocked services, and real integration checks. Report unavailable services and unrun checks accurately.
- Do not commit or push unless explicitly requested by the user.

## Current stack decision

- Frontend: JavaScript/JSX, React 19, Vite, and React Router v7.
- Backend: JavaScript ES modules, Express, and Mongoose 8 with async/await.
- Use the npm workspace scripts documented in the HW2 root `package.json` and README.
