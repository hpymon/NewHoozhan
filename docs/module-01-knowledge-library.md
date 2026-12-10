# Hoozhan — Module 01 / Knowledge Library

## Scope

Desktop-only feature delivery on the verified Stage 01 + lint and performance patches. `/docs` now has catalog search and filters, page-based layout, aggregate counts, document creation, file choice, details and version proposal/history. A reusable published-version Source Picker is exercised on the existing chat draft page; no AI request is sent. The dashboard reads the same demo document catalog. All role guards remain unchanged. Other modules are out of scope. Visual QA across desktop sizes remains to be confirmed on the user's browser.

## Data strategy

Current data uses local demo storage (`hoozhan:knowledge:v1:demo`); only metadata and provided text are persisted, never original binary files. The actual `File` is retained until submission and passed through the repository boundary. TXT/MD can be read locally. Do not enter real confidential data. PDF/Word extraction, real files, lifecycle approval and authenticated services are not yet present. The separate HTTP adapter and PHP contract are in `docs/api/knowledge-v1.md`. Switching requires real backend/auth integration, not a browser-side role flag.

## Install this overlay

Extract at the existing project root (not a new folder). The package deliberately does not contain `package.json`, `package-lock.json`, `node_modules`, `playwright.config.ts`, or user-specific environment settings, so updated Vitest/Zod and local Edge configuration stay intact. No additional npm install is required. If the project is in Git, checkpoint it first.

```powershell
Expand-Archive -LiteralPath "$env:USERPROFILE\Downloads\hoozhan-module-01-knowledge.zip" -DestinationPath . -Force
npm.cmd run lint
npm.cmd run typecheck
node --experimental-strip-types --test tests/unit/domain.node.mjs tests/unit/knowledge.node.mjs tests/unit/knowledge-contract.node.mjs
npm.cmd run test
npm.cmd run build
node scripts/check-bundle.mjs
npm.cmd audit
npm.cmd run test:e2e -- --project=desktop
```

Use the existing Edge or Chrome `channel` setting; do not download another browser if it is blocked. New Vitest tests: 8 (expected total 24). New Playwright desktop scenarios: 8 (expected total 17). These counts refer to defined tests, not verified browser passes. Check 1366×768, 1440×900, 1920×1080; other desktop sizes are future visual QA. No mobile test is requested.

## Verification evidence / limitations

- Offline Node suites cover the existing 119 tests plus knowledge/model and HTTP-contract cases. Full runtime dependency testing is required on the user's PC because npm registry DNS is unavailable in this container (`EAI_AGAIN`). Global TypeScript syntax/import checks and a strict typecheck of the independent domain/HTTP contract files are distinct from the full React build.
- PHP loopback fixture validates multipart transport on PHP 8.4.24. It does not replace an integration test with real PHP server/auth. Real package signature verification remains blocked by user's 403. No new dependency changes in the overlay.
- No separate reviewer agent is available in this environment; author review is not an independent review. Context7 is not exposed here; official PHP documentation was consulted instead. Design uses explicit contracts, not dependency changes.
