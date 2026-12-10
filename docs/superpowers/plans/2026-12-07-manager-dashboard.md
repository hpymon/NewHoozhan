# Manager dashboard implementation plan

**Goal:** Migrate V24 managerPage (line 593) into /manager.
**Architecture:** Read the same journey and knowledge snapshots as existing modules; aggregate with buildProgressReport and pendingVersion. Reuse shared report metrics, existing dialog and router guard. No new packages, server calls, credentials, or persistent copies of data.
**Reference:** V24 managerPage, reviewHtml, choose-job; API requirements M01.

## Tasks
- [ ] Write domain tests for seed counts, path totals, exact pending versions, activity updates, empty scope and stale progress. Verify RED, implement buildManagerDashboard and verify GREEN.
- [ ] Write browser tests for seed, source preview, handoff, role changes and desktop overflow. Implement lazy manager dashboard. Keep review preview read-only until module 13; link to /approvals with document/version selection. Path links use /paths?job=... for module 12. Manager report links use existing placeholder until module 14.
- [ ] Reuse V24 manager command gradient and radar; retain responsive row limits (3 at <=800px, 5 otherwise), with exact aggregate values independent of display limit.
- [ ] Add M01 API mapping, bundle assertion and run offline tests, syntax, strict domain typecheck, complete npm checks when dependencies available. Inspect ZIP diff against module 10 and disclose blocked checks.
