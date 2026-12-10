# Module 14 — Manager progress reports (desktop)

## Baseline and scope
Accepted revision 0.5: module 13 + both banner fixes + Vazirmatn Variable + named Bridge accounts/product-only taxonomy. User log: 192 lint files clean, TypeScript pass, Vitest 113/113, production build 5.17 s, shell 494.34 kB (gzip 160.06 kB), lazy chunk budget pass, audit 0 vulnerabilities, Playwright desktop 98/98 with one worker. Two known Zod PURE comments remain build warnings. Actual user's package-lock.json is not included in the reconstructed preview and must be preserved on Windows.

V24 `managerReportsPage` uses the existing progress report workspace with all `appRole === "new"` people and title `گزارش پیشرفت نیروها`. `ManagerProgressPage` now activates `/manager-reports` through a lazy route after the existing manager-only guard; no mentor shortcut. Both manager dashboard and manager report use `managedReportPeople(people, manager)`; non-manager/missing actor yields an empty scope. All sample new employees, across teams and mentor assignments, are included. No extra production authorization is implied. Other roles, layout, metrics, and prior patches unchanged. Report is read-only and uses the same `JOURNEY_QUERY_KEY`, `journeyRepository`, `buildProgressReport`, `IndividualReport` and report pagination as module 10. No new storage or dependency. Existing manager dashboard links lead to the implemented report; individual modal displays actual assigned tasks and completion, no task toggle or mutation. Invalid saved journey uses ErrorState retry without overwriting existing data.

## Calculation and acceptance examples
| State | People | Equal-person average | Done / assigned | Activity completion | Completed journeys | Custom |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Initial V24 | 2 | 42% | 7/17 | 41% | 0 | 1 |
| Add one Backend template task | 2 | 40% | 7/18 | 39% | 0 | 1 |
| Learner completes that new task | 2 | 45% | 8/18 | 44% | 0 | 1 |
| Independent initial + mentor assignment | 2 | 40% | 7/18 | 39% | 0 | 2 |

Initial rows: p1 Mahsa (Core, 3/9, 33%), p3 Sina (QA, 4/8, 50%). Stage percentages 100/50/20/0%, busiest stage 3 (4 remaining); follow p1. Adding a person with no path increments people only, not the equal-person mean or completion denominator; finished is false. Exclude stale/duplicate task IDs and resource read markers. Sort ascending by individual percent. Page size 3/5/7 by existing height rules; totals remain for the entire scope. See module 10 for definitions.

## Backend handoff (proposed, not connected)
Keep all 70 registered operations and product-only taxonomy; no new endpoint. Cumulative DOCX rev 0.6 is the primary registry. Reuse R01 `GET /api/v1/onboarding/reports/progress?scope=managed&page=1&page_size=5` (page/page_size optional; no body). Only manager; derive authorized roster on server from authenticated identity, never from a browser-selected role, team or person ID. The mentor scope remains `mentees`. Real PHP service should calculate all aggregates from one consistent authorized snapshot, then paginate sorted rows; return 401 invalid session, 403 role/scope forbidden, 422 invalid scope/paging, 404 missing/not accessible person for J05. Server decides allowed scope; current V24 local demo deliberately includes Core and QA learners. Return `data` with `metrics`, `rows`, `stages`, `follow`, `busiest`; `meta.total` counts all authorized rows. Row includes Person plus summary (count,total,percent,activeStage,finished); no-path summary has 0/0 and finished=false. `follow` is the first incomplete row with actual assigned tasks, `busiest` the stage with most remaining activities; null when no candidate. Use full same-snapshot aggregates even with limited page size. Example initial metrics and stages (fragment of proposed response):

```json
{
  "metrics": {"people":2,"average":42,"done":7,"total":17,"rate":41,"completed":0,"custom":1},
  "stages": [
    {"number":1,"done":4,"total":4,"percent":100},
    {"number":2,"done":2,"total":4,"percent":50},
    {"number":3,"done":1,"total":5,"percent":20},
    {"number":4,"done":0,"total":4,"percent":0}
  ]
}
```

J05 `GET /onboarding/people/{personId}/journey` for full individual view (only authorized person); S02 existing lookups when needed; no separate API for each chart. R01 and M01 must reflect template P05–P07, personal J06/J07 and completion J02 changes; resource reads do not increase progress. Current frontend reads the full local journey snapshot, not actual HTTP or J05. No real PHP authorization or server transaction yet.

## Verification record
- Unit RED against temporary empty managed-roster scaffold: 3 positive tests failed for expected missing roster; unauthorized case already passed. GREEN: four cases pass. `node --experimental-strip-types --disable-warning=ExperimentalWarning --test tests/unit/*.node.mjs`: 239/239 pass. Existing PHP multipart loopback contract `node --experimental-strip-types --disable-warning=ExperimentalWarning --test tests/contract/php-multipart.node.mjs`: 1/1 pass (not live backend). Total 240 local checks.
- Strict global tsc for progress report/manager model and new unit cases passed. `NODE_PATH=$(npm root -g) node scripts/check-syntax.cjs`: 117 TS/TSX syntax/local import checks pass, not full typecheck. `node --check scripts/check-bundle.mjs` passes. Reviewed exact diffs and route guard, existing layout reused, no new CSS or package changes. Independent reviewer/Context7 unavailable. No claim of full framework verification.
- Browser RED/GREEN blocked (project JS Playwright absent; Python CLI reports unknown command test). Full Biome and Vitest blocked (executables absent); full tsc/build blocked (missing vite/client and node type dependencies); bundle gate blocked (no fresh dist); audit blocked (no resolved package lock here). Windows user must run all gates; do not mark Stable from offline tests. No timeout or worker config modification. New 8 browser tests: dashboard links, seed/detail, template/completion, mentor assignment, all non-manager routes, invalid-storage retry and 3 desktop viewports. Targeted `npm.cmd run test:e2e -- --project=desktop tests/e2e/manager-progress.spec.ts tests/e2e/manager-dashboard.spec.ts --workers=1` expects 14, complete suite expects 117 Vitest and 106 desktop Playwright. Manual functional/visual review of full product deferred by user.
- Revision 0.6 DOCX preserves exactly 70 original method/path registry entries and 22 pages; four changed pages visually reviewed, other 18 pages pixel-identical to prior render.
