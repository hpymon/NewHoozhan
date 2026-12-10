# Module 14 Manager Progress Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax.

**Goal:** Activate the V24 manager progress report.

**Architecture:** Reuse `ProgressReportWorkspace`, existing `JOURNEY_QUERY_KEY`, `journeyRepository` and `buildProgressReport`. Introduce a manager-specific read scope helper used by the manager report and dashboard composition. No duplicate data or calculation.

**Tech Stack:** Existing React, TypeScript, TanStack Query, Vite, Vitest and Playwright.

**Spec:** `docs/superpowers/specs/2026-12-08-manager-progress-design.md`.

## Global constraints
Desktop only, V24 visual reference, product-only, all prior fixes, no dependency/lock/store/API changes. Keep all existing tests. No real authentication/HTTP. Report route manager-only; actual server scope is pending. Execute final Windows tests with one worker.

## Review focus
- New learner outside mentor's scope is still visible to demo manager; other roles get no managed roster.
- No-path learner counts as a person, not a completed journey or denominator for mean.
- Template task changes and completion use shared data and agree with dashboard.
- Individual report is read-only and restores focus on close.
- Direct route rejects all non-manager roles; malformed local journey data surfaces a recoverable error.

## Tasks
- [x] Add shared `tests/unit/manager-progress-cases.ts` cases and Node/Vitest wrappers; add `tests/e2e/manager-progress.spec.ts` for observable route and integration. Run RED for manager roster selection and attempt browser runner.
- [x] Implement `managedReportPeople(people: readonly Person[], manager: Person | undefined): Person[]` in `progress-reports/model/progress-report.ts`; preserve existing calculations, include only new roles when actor is manager. Use the same helper in manager report and dashboard composition.
- [x] Implement lazy `ManagerProgressPage` (new route module), shared query/error/loading, report title `گزارش پیشرفت نیروها`, no mentor link. Register in `app-router.tsx` and bundle boundary check. Strengthen existing manager dashboard navigation assertion.
- [x] Run new and all offline tests, strict pure-domain TypeScript, syntax/import and build-script checks; attempt all framework gates and document exact outcomes. Verify package diff against accepted product-only baseline. Review routes, read-only dialog and user scope. Update cumulative API DOCX to revision 0.6, retaining all 70 operations. Deliver incremental ZIP only, release Stable after full Windows gate.

Windows full framework gates and Stable publication remain pending. Browser execution was attempted but blocked by missing project dependencies.
