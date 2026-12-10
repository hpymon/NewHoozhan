# Module 08 — مسیر من (Onboarding)

- Route: `/onboard` (existing `new` role only). Uses the existing simulated first-new-person identity, مهسا احمدی.
- V24 seed: four role-specific paths, four stages and eight baseline activities each, five learning resources, one personal mentor task for p1, initial done/read flags.
- Progress counts completed assigned tasks / assigned tasks; round as V24, 100 only when all actual tasks complete, duplicate or stale IDs ignored. Initial p1: 3/9 = 33%, p3: 4/8 = 50%. Reading a resource does not count as completion.
- Task/read records persist under `hoozhan:onboarding:demo`; knowledge content resolves from the existing local catalog's published revision. Missing published source displays an empty state. Corrupt progress storage is not silently overwritten.
- Hero, original mascot SVG, map, stage selection, resume, checklist, previous/next, source dialog, study toggle, mentor and medals. V24's vertical journey flow and resume scrolling intentionally preserved. No new packages, API or backend.
- Future mentor/manager modules can use `buildJourney` and `tasksFor`; this stage does not persist edits to path definitions or add mentor editing, Git references, staff editing, or a new identity switcher.
- User's reports CSS selector-order fix incorporated in the working baseline; not included in this patch because the user already applied it.

## Verification
- `node --experimental-strip-types --disable-warning=ExperimentalWarning --test tests/unit/onboarding.node.mjs`: initial test failed to import the missing model before implementation; after implementation 8/8 pass. `node --experimental-strip-types --disable-warning=ExperimentalWarning --test tests/unit/*.node.mjs`: 190/190 passed.
- Standalone strict TypeScript model check passed. Unit test type check against installed Node declarations and a minimal Vitest test signature passed; not a full framework type check.
- `NODE_PATH=$(npm root -g) npm run test:syntax`: 78 TypeScript files passed. CSS declarations and SVG XML parsed successfully.
- `npm ls --depth=0`: dependencies missing in this environment. Full Biome, Vite, Vitest and browser tests cannot be verified here. Playwright attempted with the local environment, but the available command returned `unknown command 'test'`. Six E2E cases are provided, not claimed passed. No independent reviewer or Context7 tool available. Visual QA deferred per agreement.
- On Windows, run `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run test`, `npm.cmd run build`, `node scripts/check-bundle.mjs`, `npm.cmd audit`, `npm.cmd run test:e2e -- --project=desktop`. Expected totals: 68 Vitest, 61 E2E if all tests pass.
