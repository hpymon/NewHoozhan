# Module 10 — Mentor progress reports (desktop)

## Scope
Implements the V24 `mentorReportsPage` / `progressReportWorkspace` on `/mentor-reports`. Uses the existing mentor demo scope and shared `JOURNEY_QUERY_KEY`, with no new API, storage key, dependency or permission. The manager route is not implemented in this module.

## Metrics and behavior
- Four V24 KPIs: new employees, equal-person average, completed activities, completed journeys. The exact individual ratios are averaged once and people without assigned activities are excluded only from the average.
- Completion ring uses equal activity weights: completed / assigned activities. Stage percentages aggregate by ordinal position across job paths. Custom mentor tasks count once; stale/duplicate completion IDs and reading flags do not count.
- Table ordered ascending by progress, current stage (or completed/no activity), individual report with original shared task details and keyboard close. Height-based pagination 3 / 5 / 7 rows. Insights show the first incomplete eligible person, busiest remaining stage and custom assignments. Ties follow stage order as V24. All-complete or empty reports have no follow-up priority.
- V24 seed: 2 people, 42% average, 7/17 activities = 41%, 0 completed journeys, 1 custom assignment, stage completion 100/50/20/0%, busiest stage 3.
- Shared report metric/bar/insight components and page-size hook are extracted without changing knowledge report values or UI. Individual report dialog is shared with the existing mentor workspace. Mentor hero uses the exact same average. CSS report and mentor lint fixes from earlier stages preserved. The report workspace is reusable for a future manager route. No additional features beyond V24.

## Verification
- RED: `node --experimental-strip-types --disable-warning=ExperimentalWarning --test tests/unit/mentor-progress.node.mjs`: 7 failed assertions against minimal scaffold; GREEN: 7/7 passed after implementation.
- Full offline suite: `node --experimental-strip-types --disable-warning=ExperimentalWarning --test tests/unit/*.node.mjs`: 203/203 passed.
- `NODE_PATH=$(npm root -g) node scripts/check-syntax.cjs`: 92 TypeScript files parsed and local imports resolved (not whole-app typecheck).
- Strict TypeScript: new progress-report model and new unit test passed with global tsc, installed Node types, minimal Vitest test signature; no claim of full application typecheck.
- New CSS parsed successfully with tinycss2 and cssselect2; `node --check scripts/check-bundle.mjs` passed. Manual diff review; no independent reviewer or Context7 tool available.
- `npm ping --fetch-retries=0 --fetch-timeout=5000`: EAI_AGAIN. `npm install --ignore-scripts --offline`: ENOTCACHED for @biomejs/biome. No installed project dependencies. npm lint/test unavailable (biome/vitest missing), typecheck/build unavailable (node and vite/client types missing), Playwright JS runner unavailable (unknown command test). Browser tests written but RED/GREEN browser execution unverified; no full bundle/audit result for this module. User must run all commands on Windows. Expected counts: 81 Vitest, 72 desktop E2E. Manual visual verification deferred per user.
