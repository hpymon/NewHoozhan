# Module 03 — Knowledge Bridge

Scope: the existing V24 `teamQaPage`, `teamQaForm`, answer, close, and convert-to-document actions, shared Source Picker, chat handoff, team notification count, and dashboard counters. All data is local demo data. No new API, endpoint or package. Desktop only. No real notifications or authorization.

The initial demo team is Analysis, retained from the previously tested React workspace. Changing the demo team updates the bridge, chat sender, dashboard and profile context. Existing Module 02 local conversation and escalations remain readable. Converted Q&A is stored as a pending document in the local knowledge library, with exact question and answer source version references. An idempotent document identifier prevents duplicates when the conversation write fails and the user retries.

## Verification
- Existing baseline: user's 33 Vitest / 25 E2E pass and lint/typecheck/build success after Module 02 fix. Extracted baseline Node tests: 154/154.
- New offline suite: 161/161 (7 additional tests). First six new domain behaviors failed before implementation; retry check was added during review and passed.
- TypeScript syntax and import check: 55 files. Strict dependency-free model/repository TypeScript check passed.
- npm registry unreachable in execution environment (EAI_AGAIN); offline installation ENOTCACHED. Actual Biome, full TypeScript, Vitest, build, bundle checks, browser and visual comparison not verified here. Independent reviewer and Context7 unavailable; self-review performed.
- New Vitest tests: 6; new desktop Playwright tests: 6. Expected counts 39 and 31, respectively, subject to execution.
- Keep existing package.json, package-lock.json, node_modules and Playwright Edge configuration. Run lint, typecheck, test, build, bundle check and desktop E2E in the existing project root.
