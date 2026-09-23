# Implementation Notes

## 1. What I changed

- Fixed line-item diffing so changes to quantity, unit price, or description are classified as `changed`.
- Implemented list filtering by Change Request status, including a clear message when the active filter has no matches.
- Sorted approval history chronologically without mutating the API response.
- Restricted Approve and Reject to pending requests and users with an approval policy.
- Added required, non-whitespace rejection-reason validation.
- Implemented Approve and Reject calls with submission locking, coherent success updates, and visible failure feedback.
- Kept loading, empty, filtered-empty, loaded, and error states explicit in the templates.
- Reworked the demo UI into a responsive, premium review workspace with a consistent token system, accessible focus states, semantic status treatments, elevated review panels, and a dossier-style detail hierarchy.
- Refined loading, empty, filtered-empty, and error states into compact contextual panels with clearer recovery copy and less visually aggressive error treatment.
- Reloaded the detail view when the selected Change Request ID changes, allowing reviewers to move between queue items without recreating the page.

## 2. Component and state model

The list screen loads organization-scoped summaries from `CrApiService` and exposes a `ViewState<CrSummary[]>` to the template. The status filter remains separate UI state, while `visibleRows` derives the displayed rows from the loaded data without modifying it.

The detail screen loads one organization-scoped Change Request into `ViewState<CrDetail>`. The diff and chronological timeline are derived from the loaded detail. Action state is modeled separately through `submitting`, `actionError`, and the rejection `FormControl`. Successful actions replace the loaded detail with the API response, so status, permissions, and timeline update from one source of truth.

The visual direction is “procurement dossier”: an ivory ledger canvas, ink and indigo for trusted structure, emerald for approval, amber for review, and red only for destructive or error states. Layered shadows and restrained corner radii establish hierarchy without reducing the precision expected from an enterprise workflow. The two-pane layout collapses to one column on smaller screens, and interactive states remain visible for keyboard and pointer users.

## 3. Invariants I keep

| Invariant                                                   | How / where                                                                       |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------- |
| The UI never displays another organization's Change Request | The mock API scopes list and detail requests using the session user               |
| Only pending requests can be approved or rejected           | `canApprove` and `canReject` check `PENDING_APPROVAL`                             |
| Only users with an approval policy can act                  | Both action guards use `canApprovePolicy`                                         |
| Duplicate actions cannot be submitted                       | `submitting` guards the methods and disables the buttons                          |
| Reject always has a meaningful reason                       | Required and non-whitespace validators plus a method-level validity guard         |
| Failed actions do not discard loaded data or form input     | Failures set `actionError`; the current detail and rejection reason remain intact |
| Timeline entries render oldest first                        | A copied audit array is sorted by its ISO timestamp                               |
| Diff calculations do not mutate API data                    | `computeDiff` creates new rows and lookup maps                                    |

## 4. Testing strategy

- Pure unit tests cover added, removed, changed, and unchanged diff classifications, including quantity-, price-, and description-only changes.
- Angular DOM tests cover list loading, loaded, empty, filtered-empty, error, and status-filter behavior.
- Detail DOM tests cover loading, retry, organization access errors, rendered diff rows, totals, timeline ordering, permission and status gating, and rejection validation.
- Action tests cover approval and rejection success, API failures, preserved state after failure, and duplicate-submission prevention.
- Tests use the supplied mock API controls or deterministic pending promises instead of real network calls.
- I did not add browser end-to-end tests because the component tests exercise the required behavior within the assessment's time budget.

## 5. Assumptions

- The provided approval policies authorize both Approve and Reject because the policy model does not define a separate reject action.
- Any approval scope (`u`, `w`, or `o`) is accepted because that is the behavior of the supplied permission helper; organization isolation remains enforced by the API.
- A whitespace-only rejection reason is invalid.
- When filtering produces no rows, the UI shows a filtered-empty message rather than an empty table.
- The Approve control remains visible but disabled when unavailable, matching the provided rendered-behavior test; Reject details are hidden when rejection is unavailable.

## 6. Where I used AI

I used AI to review the assessment requirements, identify edge cases, suggest implementation steps, and draft tests and documentation. I reviewed each change, ran the complete test and build checks, and can explain or modify the submitted code.

## 7. What I would improve with more time

- Add browser-level tests for keyboard navigation and the complete list-to-detail workflow.
- Improve accessibility with clearer action progress announcements and focus management after errors.
- Add cancellation or request identity handling if the real API allows rapid navigation between Change Requests.
- Confirm scope-specific approval semantics with the backend authorization contract instead of treating every approval scope equivalently.

## 8. Final Verification Tests

```
npm test -- --runInBand
npm run lint
npm run typecheck
npm run build
git diff --check
```
