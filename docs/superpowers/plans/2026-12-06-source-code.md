# Source Code Intelligence Implementation Plan

**Goal:** Migrate only the V24 `code` page and its sample interactions.
**Reference:** `hoozhan_prototype_v24_admin_center.html`, lines 483–494, 812–815 (sample cases, page, matching, detail toggle, copy).
**Architecture:** Reusable immutable Git case data and pure local query state; a lazy React route renders the V24 hero, chips, question and result. Existing Radix dialog is the clipboard fallback. No new dependencies, backend requests, APIs, mobile work, or permission changes.
**Tech stack:** Existing React, TypeScript, Zustand, Lucide, Sonner, Vitest and Playwright.

1. Write tests for matching precedence and normalization, no-match, preset reset, evidence toggle and exact references. Run red, implement model, run green and existing tests.
2. Add the page and scoped styles following V24. Test preset, search, no match, details, clipboard fallback and three desktop sizes. Wire existing `/code` route with lazy import. Dashboard link and guard already exist.
3. Add route to bundle verification. Re-run offline suite, syntax/local imports, strict model typecheck and available npm checks. Record blockers. Deliver changed files only, no dependency/config changes.

Review focus: no-match must hide stale evidence; selecting another preset clears search and evidence; Persian/Arabic normalization and priority mirror V24; clipboard denial falls back to readable exact reference; code is rendered as text, not executable markup. Git catalog integration into manager/mentor workflows belongs to their future modules, not this page.
