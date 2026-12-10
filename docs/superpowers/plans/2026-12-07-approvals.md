# Knowledge Review Implementation Plan

**Goal:** Deliver module 13 on the confirmed module 12 baseline.

**Architecture:** Extend existing demo repository with exact-revision decision, reuse lifecycle read model, and invalidate shared knowledge/dashboard queries after each successful write. Lazy route, existing Radix dialog and existing Git model.

**Tech Stack:** React, TypeScript, TanStack Query, Vite, existing CSS and tests.

**Spec:** docs/superpowers/specs/2026-12-07-approvals-design.md

## Global constraints
- Same V24 desktop UI and data; no new dependencies, no live backend, no new role or storage key.
- Preserve current history and references; don't trust demo role as server authorization.

## Tasks
- [ ] Write `tests/unit/approvals-cases.ts` plus offline/Vitest adapters; run red for `repo.review(id, version, {decision,reviewNote}, actor)`; assert exact version, archived history, rejection, whitespace, stale, actor and storage failures, metadata-only and downstream reads.
- [ ] Implement `DocumentVersion` optional review metadata and `reviewVersion` in knowledge model; add `review` to existing demo repository. Run green and strict model typecheck.
- [ ] Write E2E `approvals.spec.ts`: dashboard deep link, approve/archive and persisted source, reject required reason/preserved version, new document, Git preview and role guard, three desktop sizes. Run if available; keep exact selectors aligned to app. Add lazy `/approvals` route, `approvals-page.tsx`, `review-dialog.tsx`, CSS, update version history view and bundle route check.
- [ ] Update existing Word API handoff (A01/A02 plus shared G01/G02), preserve all endpoint IDs, record actual verification and limitations. Run offline suite, syntax, strict models, project gate when available. Review package diff, inspect rendered Word and deliver incremental ZIP.
