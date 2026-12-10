# Bridge identities and product-only Implementation Plan

**Goal:** Named cross-team demo users and one taxonomy dimension.
**Architecture:** Keep session identity separate from persisted organization-wide catalog and questions. Normalize legacy records at repository read boundaries. Reuse existing product lists and published-source selectors.
**Tech Stack:** React, Zustand, TanStack Query, TypeScript, Playwright, Vitest.
**Spec:** docs/superpowers/specs/2026-12-07-bridge-product-only-design.md

- Write offline tests for product-only catalog/read/write and wire payloads, legacy chat scope/records, wrong actor/recipient, exact references and named actor attribution. Run red against unchanged model.
- Remove field from document/chat/capture models, seed, validation, UI, source picker, report previews and HTTP adapter. Normalize old catalog/chat objects without touching versions or text.
- Add named Core/QA users to existing demo people. Persist selected team member ID; derive team and profile from selected member. Bridge repository validates actor IDs; records sender and answerer; legacy items keep unknown actor. Use existing team dashboard/notification queries.
- Update existing tests to use named accounts and product-only scope, add browser checks for sender/receiver, profile, reload and absence of obsolete fields. Run complete offline and syntax checks, strict domain TS, full npm gates where dependencies available.
- Update cumulative API document and active contract documentation; package only changed files. No module 14 or real auth. Full browser gate must run on user's system if dependencies unavailable.
