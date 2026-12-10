# Persian typography — global UI improvement

## Scope

- Use the existing Persian font preference as a bundled variable webfont rather than depending on fonts installed on the user's operating system.
- Added exactly one runtime dependency: `@fontsource-variable/vazirmatn` pinned to `5.3.0`. Official package documentation: https://fontsource.org/fonts/vazirmatn/use ; license OFL-1.1. Install through npm; no font binaries are included in this patch. Vite serves the installed webfont locally in dev and production builds; no runtime CDN is used.
- Load once in `src/main.tsx`. Prefer `Vazirmatn Variable` through the existing `--font` and `--font-sans` tokens and apply to the Sonner toaster as well. Preserve old fallback stack, Persian RTL, all existing text sizes/weights/line heights and layout geometry. The variable face covers weights 100–900; existing heavier CSS weights above 900 use the maximum available face. Preserve the technical monospace declarations for Git and Java references/samples.
- No backend contract changes, mock-data changes, or API calls. No changes to the previously delivered experience and code banner corrections.
- This patch is a preview update, not a released Stable version. The user's existing package-lock.json is not included or replaced; npm must update it with the pinned font package.

## Installation and verification (Windows PowerShell)

Stop the running dev server with Ctrl+C in its own terminal, then apply this patch in the project root and run:

```powershell
npm.cmd install --ignore-scripts
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run test
npm.cmd run build
node scripts/check-bundle.mjs
npm.cmd audit
npm.cmd run test:e2e -- --project=desktop --workers=1
```

Expected: 105 Vitest tests and 98 desktop E2E tests for the module-13 preview including both banner fixes and this typography regression. Module 14 is not included. Do not mark the release Stable until the entire gate is confirmed. Start the preview with `npm.cmd run dev`, and refresh the browser, not the editor.

## Verification evidence in authoring environment

- Static Chromium probe using the actual token and code CSS: RED (original body font stack omitted the bundled variable family); GREEN (body, heading, input, button, dialog and toaster inherit the new family; code and source reference retain monospace). This verifies CSS inheritance only, not actual font-file loading or full app visual appearance.
- All 227 offline Node tests passed; TypeScript syntax/local imports passed for 110 files; CSS parsed with PostCSS.
- Added `tests/e2e/typography.spec.ts` to assert that the Persian regular and heavy font faces really load, all browser font requests use the app origin, forms/dialogs inherit the family, and technical source text remains monospace. Full E2E test not run: npm dependencies absent. Lint/Vitest blocked by missing executables; full typecheck/build blocked by missing Node and Vite types. npm registry lookup failed with EAI_AGAIN, so the new package could not be installed or its font bytes verified here. Actual font rendering, full desktop overflow regression, audit and bundle gate require the user's environment. No claim of full application verification.
