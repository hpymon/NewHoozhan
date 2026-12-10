# Module 07 - Knowledge quality report (V24)

Reference: `hoozhan_prototype_v24_admin_center.html`, `knowledgeReportsPage` (502-507), `feedbackSourceRecords`, `rateAvg`, `versionDetailHtml` and `reportPageSize`/`reportPaging` (575-581).

The existing team-only `/reports` route is lazy loaded. The dashboard already links to it; no permissions, dependency, API, package or storage schema changes. The report combines the eight original sample feedback records with the same persisted local chat feedback as the dashboard and reads the shared knowledge catalog. It does not duplicate feedback or fabricate AI analytics.

## Behavior

- Four V24 metrics: average stars, all feedback, helpful answers (4-5), and needs improvement (1-2). Satisfaction is the helpful share rounded to a whole percent. Low-rating reasons include 1-3 stars, sorted by descending frequency; the panel displays the top three and an additional reason count.
- Five-star distribution counts, exact document/version effectiveness, and the three V24 insights. Ties follow the V24 catalog/feedback order. Missing document or unreferenced feedback contributes to overall metrics only. A missing historical revision displays the unavailable-version message rather than substituting a newer revision.
- Version details use the exact recorded revision, with status, content, notes, file metadata and related sources. No writes or review actions from the report. Feedback persists across clearing the conversation. The V24 compact desktop layout uses 3/5/7 rows at heights below 790, 790-959, and 960 or greater. Empty calculations show a dash instead of fake scores. Layout, colors and copy follow V24; existing React shell and accessible shared dialog are retained. The global 500 kB chunk budget is unchanged; the route is included in the existing bundle check.

## Verification

- Isolated baseline copied from module 06: 176/176 offline tests passed.
- Six new Node behavioral tests: RED 6 failures, GREEN 6/6 passed. Full offline suite `node --experimental-strip-types --disable-warning=ExperimentalWarning --test tests/unit/*.node.mjs`: 182/182 passed. These include the seeded values (8, 3.8, 5, 2, 63%), rating thresholds, exact archived and missing references, empty state, pagination and real local chat persistence.
- Strict TypeScript on `src/features/reports/model/reports.ts` and imported model types: exit 0. `NODE_PATH=$(npm root -g) node scripts/check-syntax.cjs`: 73 TypeScript files, syntax and static local import checks passed. Bundle script parsed with `node --check`.
- Six matching Vitest tests and six Playwright cases were added for the final integrated run (seeded report and pagination, chat feedback, archived revision, and all three desktop resolutions). `npm run test` could not run here because Vitest is not installed in the isolated copy. Full lint, full TypeScript, Vite build, bundle measurement, audit and browser tests remain unverified. No independent reviewer or visual equivalence verification. Full integrated tests are deferred per user instruction. No new dependencies or library APIs were introduced.

Incremental patch over module 06; no installation required on the user's system until final integration.
