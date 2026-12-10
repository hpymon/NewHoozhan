# Module 09 — Mentor onboarding workspace

## Scope
- V24 `/mentor`: greeting and derived team metrics, paged mentee cards, individual stage overview, paged read-only task and resource lists, individual report dialog, add/edit mentor-only activities.
- The selected person remounts the detail view, resetting the selected stage to their first incomplete stage. Mentors cannot mark tasks done or change the shared job path.
- Document and Git selection use the existing SourcePicker with optional local Git references. The chosen published document version is validated at submission; learning resources follow the current published version as in V24. Git references use the exact sample commit, not a connected repository.
- Journey repository migrates previous `{done, read}` data and persists `overrides` and `resources`; one query key synchronizes both routes. User-provided demo data is still local and route guards are not actual security.
- Separate mentor report workspace `/mentor-reports` remains the next module; manager path editing is out of this scope.

## Verification
- Six new node tests: RED 6 failures, GREEN 6 passes. All offline node tests 196/196; syntax/local imports 84 TS files; strict TypeScript for domain and typed test using minimal Vitest declaration (not full application typecheck).
- 6 new Vitest and 5 new Playwright desktop cases supplied (expected totals: 74 and 66). E2E could not run here: local runner unavailable. npm ping failed EAI_AGAIN, offline install ENOTCACHED. Full lint, typecheck, Vitest, Build, bundle and audit must be confirmed on the Windows project. No independent reviewer/Context7 available. No npm dependencies or package config changes.
- Preserve module 07 user CSS correction and module 08 lint patch. Manual and V24 visual QA deferred by agreement.
