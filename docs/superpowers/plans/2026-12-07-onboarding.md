# My Journey Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement V24's personal learning journey.
**Architecture:** Typed local model and repository; lazy-loaded page; existing published knowledge catalog.
**Tech Stack:** React, TypeScript, TanStack Query, existing Radix dialog and CSS.
**Spec:** docs/superpowers/specs/2026-12-07-onboarding-design.md

## Global Constraints
Desktop only; no dependency or API changes; preserve V24 and prior roles; automatic tests after each module, visual QA at end.

## Review Focus
- Count mentor tasks and not stale or duplicate completion IDs.
- Empty paths do not count as complete; incomplete task counts cannot round to 100%.
- Read flags never change task progress; separate users' records.
- Resource previews show only published revisions; missing document is handled.
- Refresh preserves task/read state and route guards.

### Task 1 — shared model
- [ ] Write and run the offline behavioral tests for `buildJourney`, `setTaskDone`, `toggleResourceRead`, and `resolveResource`.
- [ ] Implement the typed model and local repository with V24 seeds.
- [ ] Run the offline suite and strict model type check.
### Task 2 — UI
- [ ] Write E2E cases for route, task/read persistence, navigation, published sources, desktop overflow.
- [ ] Implement page and styling, register lazy route and budget check.
- [ ] Verify syntax and package patch; run full npm suite where dependencies are available.
