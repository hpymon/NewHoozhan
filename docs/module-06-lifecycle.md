# Module 06 — Knowledge Lifecycle (V24)

Reference: `hoozhan_prototype_v24_admin_center.html`, `lifecyclePage` (495–499), `docDetailHtml` (446–454), and `versionDetailHtml` (424).

Implements `/lifecycle`, the member-team view, using the existing knowledge repository and the same cache as source references. The three counters are derived from actual local state: number of documents with an active revision, number with a pending revision, and number of rejected revisions (not documents). Every document has its product, project, uploader, active and pending version labels, and its own history trigger. The previous library dialog and revision form are reused; the history view shows revision notes and dates as in V24. Pending proposals do not replace the published source or permit approval/rejection. Manager approval belongs to the later manager module. No API, new dependency, permissions change or duplicate store. The only layout adaptation is the bounded document list to preserve the established desktop workspace; final visual QA is deferred.

## Verification

- Reconstructed isolated source from the complete module 02 archive plus module 02 lint fix and module 03–05 patches (all archives passed unzip integrity checks). Baseline: 172/172 Node offline tests.
- Four new Node tests: RED scaffold had 3 failed assertions and the empty case passed; GREEN: 4/4 passed. Full offline suite after changes: 176/176 passed. Strict TypeScript on lifecycle model and imported domain modules: exit 0. Syntax and static local import checks: 69 files passed. Bundle script parsed successfully.
- Four matching Vitest tests and five Playwright cases added for the final integrated run. Full lint, full TypeScript, Vitest, Vite build, bundle size measurement, npm audit and Playwright were not executed here; the isolated copy has no node_modules, and the user requested full integrated verification after the remaining modules. No claim of browser validation or actual visual equivalence. Independent reviewer and Context7 are not available in this environment. No dependency changes.
- Module 05 was already verified by the user's Windows logs. Its app shell was 488.99 kB; module 06 is not measured until a fresh build. The 500 kB chunk budget stays unchanged.

The archive is incremental over module 05. It can be retained without installation until the final combined release.
