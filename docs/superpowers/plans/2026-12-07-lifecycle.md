# Lifecycle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Replace only the pending `/lifecycle` screen with V24's document version history.

**Architecture:** Derive the three V24 counters and per-document active/pending versions from the existing local knowledge repository snapshot. Extract the existing document-detail dialog into a shared component, preserving its original library trigger and behavior, so new version submissions remain synchronized with the library.

**Tech Stack:** Existing React, TypeScript, TanStack Query, CSS, Vitest, Playwright.

**Spec:** `hoozhan_prototype_v24_admin_center.html` lines 495–499 (`lifecyclePage`), 446–454 (`docDetailHtml`), and 424 (`versionDetailHtml`). Existing route access rules remain the source of truth.

## Global Constraints

Desktop only; no new dependencies, real endpoints, backend, Git or AI integration. Keep V24 text and workflow. Team users propose but do not approve/reject versions. Do not copy document state. Full browser/build verification is deferred until the end of the remaining modules by the user's request.

## Review Focus

- No documents: all counters zero and an empty state, no exceptions.
- Multiple rejected revisions in one document: count revisions, not documents.
- Pending-only and archived-only documents: no active revision, no unintended retrieval.
- New revision: pending counter updates, active version stays unchanged; submit using existing repository.
- History on long lists and at desktop resolutions: dialog accessible from keyboard, no horizontal overflow, exact revision content.

## Tasks

- [x] Add failing offline and Vitest lifecycle model cases, including repository integration. Run offline tests and confirm intended failing assertions.
- [x] Implement `buildLifecycle(docs: readonly KnowledgeDocument[]): LifecycleView` in `src/features/lifecycle/model/lifecycle.ts`; run full offline suite.
- [x] Add desktop tests of the real route/history/registration and layout.
- [x] Extract `DocumentDetails` and `VersionSummary` without changing the existing knowledge page UI. History trigger uses V24 labels and active/pending note/date, shared revision form.
- [x] Create lazy `LifecyclePage` and scoped CSS using existing snapshot query key, role guard, UI tokens. Add lazy-route bundle budget verification.
- [x] Run strict TypeScript for domain and syntax/import checks; verify archive contents and scoped diff. Record pending full checks honestly.
