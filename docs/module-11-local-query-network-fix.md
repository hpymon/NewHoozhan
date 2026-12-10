# Module 11 regression fix: local data when the browser reports offline

## Evidence
All three uploaded Capture traces show successful click actions. Guided mode opens the source picker but leaves it at the loading indicator. Task and file modes leave the save controls disabled (pending). The task input has a missing solution, while file mode has both required values. There is no `/api/` request or recorded JavaScript exception in these traces. The picker and Capture repository read/write only local demo data. The traces do not record `navigator.onLine` or TanStack's internal `isPaused`, so the specific connection state during the original failures remains inferred, not measured.

## Correction
TanStack Query v5 defaults to `networkMode: "online"`; a query or mutation can pause before executing when the browser reports offline. See https://tanstack.com/query/v5/docs/framework/react/guides/network-mode . All currently active repositories are demo/local. The common QueryProvider now uses `networkMode: "always"` for queries and mutations. Existing validation, retry counts, data contracts, persistence and UI are unchanged. Reconnection is no longer needed for these local operations. This is not an offline asset caching/PWA implementation. HTTP-backed queries and mutations must explicitly use `networkMode: "online"` (or restore the online defaults at the integration boundary) when the real backend is connected. No backend endpoint or request/response change is required.

## Regression coverage
Three tests in `tests/e2e/capture-offline.spec.ts` simulate the browser's offline status/event while leaving the local Vite host reachable. They exercise the real app and repositories: select a published source, validate a missing solution and unlock the form, and save a pending experience that survives reload. No previous test is removed or weakened. The existing onboarding test fix is preserved. Expected counts: 86 Vitest, 81 desktop Playwright (9 Capture including its 3 original viewport tests).

## Verification
- Existing uploaded failing traces are evidence of the original symptoms; the new offline-signal tests were authored before changing the provider.
- `node --experimental-strip-types --disable-warning=ExperimentalWarning --test tests/unit/*.node.mjs`: 208/208 passed.
- `NODE_PATH=$(npm root -g) node scripts/check-syntax.cjs`: 97 TypeScript files, syntax/local imports passed.
- npm registry probe failed with EAI_AGAIN. Project dependencies are absent. Vitest and Node Playwright test commands are blocked (Vitest not found; installed non-Node Playwright CLI does not have the test command). No new browser RED/GREEN result, full lint/typecheck, build or audit is claimed here.
- Context7 and independent reviewer tools are unavailable. Self-review of the small diff was performed against the v5 documentation, original sources and all three traces.

Before E2E, run `npm.cmd run build` because Playwright uses Vite preview (dist). Run the targeted tests and all regular gates on the development machine.
