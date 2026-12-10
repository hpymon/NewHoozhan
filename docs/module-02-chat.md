# Module 02 — از هوژان بپرس

Base: Stage 01 + Module 01 (knowledge library), unchanged package manifests and user Playwright configuration. This overlay implements the existing V24 `chatPage`, `sampleAnswer`, `retrieve`, feedback and escalation workflow. Only desktop is in scope. All initial data is from the existing V24 demo fixtures; mutations are local browser demo records. There is no PHP connection, HTTP endpoint, API-version selection, AI model or new dependency.

## Behavior
- Product/project and optional published-document scope, shared source picker, selected document title/version chips.
- Same V24 word matching (title/tag weighting, body weighting, up to three sources, verbatim excerpt), no fabricated source for no match; exact published or historically archived citation revision preview.
- Suggested questions populate the field; submitting the dashboard question runs local retrieval and navigates to the conversation. The dashboard reflects persisted demo conversation, feedback and escalation counts.
- Feedback: 1–5 stars, required V24 reason, optional note; low ratings show the original prompt. Clear requires confirmation and leaves feedback and escalations intact.
- Escalation: the original form is stored locally, then navigates to the existing Knowledge Bridge route. The inbox and reply flow are not implemented in this module and remain the next module; no notification is sent.
- Existing role guards remain demo UI guards, not backend authorization.

## Verification in the authoring environment
- `node --experimental-strip-types --disable-warning=ExperimentalWarning --test tests/unit/*.node.mjs`: 154 tests passed, including 13 chat tests.
- `NODE_PATH=$(npm root -g) node scripts/check-syntax.cjs`: 49 TypeScript files parsed and local imports resolved. This is not a full typecheck.
- `tsc --noEmit --strict --noUncheckedIndexedAccess --exactOptionalPropertyTypes --noUnusedLocals --noUnusedParameters --module esnext --moduleResolution bundler --target es2022 --lib es2022,dom --allowImportingTsExtensions src/features/chat/api/chat-repository.ts src/features/chat/model/chat.ts src/features/dashboard/api/dashboard-repository.ts`: exit 0.
- Citation revision test was observed failing with missing repository method and then passing. The browser test command was attempted before the UI change but blocked; browser RED/GREEN is not verified. Other existing offline tests were rerun, not claimed as new RED/GREEN tests.
- Full `lint` / `test`: local Biome and Vitest binaries missing. Full `typecheck` / `build`: TS2688 (node and vite/client types not installed). E2E: no local Playwright test runner. No full-browser, visual, build or dependency-size claim is made. Context7 and a separate reviewer subagent were unavailable; the review was a self-review.
- The previously delivered Module 01 archive was compared against the base; its files match byte-for-byte. No dependency manifest, lock file or Playwright config is included.

## Verify on the installed Windows project

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run test
npm.cmd run build
node scripts/check-bundle.mjs
npm.cmd run test:e2e -- --project=desktop
```

Expected, not yet observed on Windows: 33 Vitest tests and 25 desktop E2E tests. Preserve the existing Edge channel configuration. Do not start the next module before user acceptance.
