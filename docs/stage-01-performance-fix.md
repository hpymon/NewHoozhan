# Stage 01 — route code splitting

Apply after `hoozhan-stage-01-lint-fix.zip`. No changes to package.json, package-lock.json, or node_modules.

- Lazy-load the dashboard and chat after the existing role guard, with a content-level Suspense fallback.
- Move error normalization into an API module that does not import environment configuration or create an HTTP client. Keep the existing API client export for compatibility. The environment is validated when the actual API client is imported rather than on every app launch.
- Enable Vite's production manifest and add a real output check for dynamic route entries, entry dependency closure, and the 500 kB per-file JavaScript budget. Report shell and per-route total JS sizes separately; a smaller shell does not prove a smaller total dashboard payload.
- Add six Vitest regression cases for API error mapping. The old 10 Vitest cases are retained.

## Verification

The existing 119 offline tests, TypeScript syntax/static local imports, and Node syntax checks ran in the authoring environment. The bundle checker was tested on deliberately eager, valid lazy, and oversized synthetic fixtures. A real production build, full TypeScript, Biome, new Vitest cases and Playwright have not been run against the patch because dependencies are not installed in the authoring environment. Context7/Superpowers tools are not available here; the changes follow the official React lazy and Vite 7 manifest docs and test-first validation of the checker.

From the project directory on Windows:

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run test
npm.cmd run build
node scripts/check-bundle.mjs
```

The build must be fresh. Do not increase the warning threshold or suppress Rollup warnings to pass the check. If any command fails, stop and send the output.

After those pass:

```powershell
npx.cmd --no-install playwright install chromium
npm.cmd run test:e2e
npm.cmd audit
```

Package provenance verification remains blocked by the earlier HTTP 403. A passing build is not evidence that package signatures are verified, or that the demo-only access guard enforces backend authorization.
