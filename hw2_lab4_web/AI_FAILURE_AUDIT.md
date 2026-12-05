# AI Failure Audit — HW2

This audit records only AI-generated implementation errors that were directly observed, corrected, and checked. It is not a list of hypothetical risks.

## Observed failures

1. The first portal test draft queried a nested score as one text node and queried navigation globally; those assumptions failed against the rendered DOM (the score contains a nested span, and test renders were not cleaned between cases). The tests now query the rendered container, scope links to the dossier navigation, and call Testing Library cleanup after each case. The final client suite passes all 28 tests.
2. The first `AppealFormContext.js` draft used JSX inside a `.js` file, which Vite rejected during test collection. The provider now returns `createElement(...)` while keeping the requested `.js` filename. The final client suite and production build pass.
3. The first combined form/dossier test queried `role="status"` globally after submit, which matched both the SLA panel and form result. The assertion now scopes the query to the appeal form region. The final client suite passes all 28 tests.

## Verification status

The corrections above were verified by the final frontend build and client test suite. Backend tests pass separately. The audit does not count an environment limitation (MongoDB unavailable) or the temporary preview API as an AI implementation defect. A text-encoding display issue seen in an earlier PowerShell output was also excluded because it was not a source-file defect.
