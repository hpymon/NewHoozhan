# Mentor progress reports implementation plan

**Goal:** Implement V24 `progressReportWorkspace(mentorPeople(), 'mentor', ...)` on the existing `/mentor-reports` route.

**Architecture:** Derive all aggregates from `buildJourney` and the existing journey repository; no extra persisted state. Share the existing individual-report dialog with the mentor page and reuse the knowledge report layout/pagination. Keep the report model usable by the future manager report, but do not implement manager routes now.

**Tech stack:** Existing React/TypeScript/TanStack Query/Radix/CSS, node:test, Vitest and Playwright.

**Spec:** `hoozhan_prototype_v24_admin_center.html`, functions `progressReportWorkspace`, `mentorReportsPage`, `personReportHtml`, `averageProgress`, `ratioPct` (lines 330–335, 573–592, 606).

## Global constraints
Desktop only, existing V24 palette/layout, no API or package/config change, no duplicate journey state. Existing role guard remains authoritative for demo routes. All calculations are based on assigned tasks only. User will run all automated checks on Windows; manual visual verification deferred.

## Review focus
- Equal-person average uses unrounded individual fractions and excludes people without an assigned task; activity rate uses all assigned activities.
- Custom assignments count exactly once; stale/duplicate completion IDs cannot inflate completion.
- Aggregate stages by ordinal position, not name or ID; priority excludes empty and complete paths.
- Empty list, missing path and all-complete cases return meaningful zero/no-priority states.
- Shared dialog opens the selected person's report and restores keyboard focus. Role guard and data scoping preserved.

## Tasks
- [ ] Write `tests/unit/mentor-progress.node.mjs` and matching `mentor-progress.test.ts`; verify initial assertions fail. Implement `buildProgressReport(state, people)` in `src/features/progress-reports/model/progress-report.ts` (seed: 2 people, 7/17 tasks, 42% average, 41% activity completion; four stage aggregates; one custom task). Run RED/GREEN.
- [ ] Create `tests/e2e/mentor-progress.spec.ts`: seed metrics, individual dialog and Escape, task completion and mentor assignment reflected on report, role guard, three desktop sizes. Attempt browser RED; report if runner unavailable.
- [ ] Extract the existing `IndividualReport` to a separate module with an optional trigger, preserving its existing presentation. Use exact report styles and shared pagination/metrics; add lazy `/mentor-reports` route and bundle boundary. Align mentor hero average with report model.
- [ ] Run all node tests, strict model typecheck, syntax/import check, full npm tests/lint/build when dependencies available. Inspect CSS specificity, verify ZIP only contains changes over module 09 + lint fix.
