# Module 11 — Manager dashboard

## Scope and V24 traceability
- Reference: `hoozhan_prototype_v24_admin_center.html`, `managerPage()` (line 593), `reviewHtml()`, `choose-job`.
- `/manager` uses the existing manager-only demo route guard. The manager command hero, activity-weighted radar, four KPIs, three panels and bottom average retain the V24 layout, colors and copy. At viewport heights <= 800 px each panel shows 3 rows; otherwise 5, without truncating aggregate metrics.
- Use the existing `JOURNEY_QUERY_KEY`, `journeyRepository`, `CATALOG_SNAPSHOT_KEY`, `demoKnowledgeRepository`, `demoPeople`, `buildProgressReport`, `pendingVersion`. No copied state or new storage keys.
- Scope is the full V24 sample roster and catalog, not actual permission enforcement. People without assigned tasks count as new people but not as completed or in the active-progress panel; the average excludes people with no activities.
- Buttons navigate to `/paths`, `/paths?job=<job>`, `/manager-reports`, `/approvals`. The preview opens the exact pending revision, shows the current published version and proposed content, and links to `/approvals?document=<id>&version=<version>`. These destinations are existing placeholder routes until modules 12, 13 and 14. Decisions are not performed in module 11. No new access rights, data mutation, real AI, API calls or packages.
- File names and text are available in the local catalog; original binary files are not retained in the demo.

## Proposed backend contract (M01 — existing API requirements document)
`GET /api/v1/dashboard/manager` — authorized manager only. No required input fields. PHP must determine identity and authorized scope on the server; do not trust a role/team supplied by the UI. Return `200` with the aggregate snapshot. Proposed keys inside `data`: `pathCount`, `peopleCount`, `completedJourneys`, `pendingCount`, `done`, `total`, `rate`, `average`, `paths[]`, `pending[]`, `people[]`. The existing local model keeps metrics in `metrics` and nested document/version objects; the future adapter must map the agreed DTO. Sample metrics (all V24 demo records):

```json
{
  "data": {
    "pathCount": 4,
    "peopleCount": 2,
    "completedJourneys": 0,
    "pendingCount": 2,
    "done": 7,
    "total": 17,
    "rate": 41,
    "average": 42
  }
}
```

The example omits arrays for brevity. `paths` needs id, job, stageCount, taskCount. `pending` needs document id, title, product/project, pending version identifier and sufficient metadata for the preview (or a separate authorized version-details read). `people` needs id, name, job, count, total and percent. Order pending and path lists as in the catalog/templates; progress rows by ascending percent. Dashboard totals must cover the entire authorized dataset, not just visible preview rows. Empty metrics are zero as in V24. Completion rate = completed assigned tasks / assigned tasks; average = mean of each eligible person's exact completion ratio, rounded once. Do not count read-resource markers as completed tasks. Follow the shared ratio rounding from module 10, including never showing a partial journey as 100%.

Read-only dependencies: P01 `GET /onboarding/paths`, R01 shared onboarding report and A01 pending review queue in `Hoozhan_Backend_API_Requirements_V24.docx`. Reuse their domain data, not separate duplicated records. Actual route naming, response validation, authorization scope and authentication remain subject to backend agreement. No HTTP adapter is activated by this patch. Template changes and approve/reject actions belong to their own modules.

## Verification
Baseline: 203 offline tests. New model tests first failed 5/5 against the empty scaffold, then passed 5/5. Full offline suite: 208/208. TypeScript standalone strict domain check, syntax/local import check of 96 TS files and PostCSS parse of 60 CSS rules passed. Five new Vitest tests and six Playwright cases (including 3 desktop viewports) are supplied for execution on the user's installed environment. `npm run test` and `npm run lint` exit 127 here because Vitest/Biome are unavailable. Full app typecheck, production build, bundle size, audit, Playwright and visual comparison are not verified here. Independent reviewer and Context7 are unavailable. No dependency or config changes.
