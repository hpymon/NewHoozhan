# Hoozhan frontend engineering contract

## Required workflow
- Apply Superpowers (brainstorm/design, plan, test-driven-development, systematic-debugging, code review, verification-before-completion) and Context7 for dependency documentation whenever the respective skills/tools are accessible. If a tool is inaccessible, explicitly report that and consult version-matched upstream documentation directly. Never imply that an unavailable tool ran.
- Obtain acceptance for the current stage before implementing the next feature group. Work in a small feature branch when a Git repository is available. Preserve existing behavior and the V24 visual reference; never replace functioning code without a reason.
- For a behavior change: write an observable regression test, run it and confirm the intended failure (RED), implement the minimal change (GREEN), run the tests, refactor without changing behavior, then run all relevant checks again. Store the commands and actual outcomes. If a previous change lacks RED evidence, do not claim that it followed TDD retroactively.
- Before delivery: review requirements, keyboard accessibility, RTL/responsiveness, role/route boundaries, error/empty/loading states, and dependencies. A blocked or unexecuted check is not a pass. Request user acceptance only after disclosing blockers.

## Architecture
- `app`: global providers, layout and routing; `features`: domain logic, use cases, UI, repositories; `shared`: generic reusable primitives/config/api; `pages`: route-level composition. Avoid cross-feature internals where possible. New server data goes through typed repository and TanStack Query; Zustand holds client-only state. Prefer React Hook Form and Zod for forms and runtime boundary validation.
- Strict TypeScript; no untyped `any`, raw HTML injection, mock network success, silent catches on critical failures, or credentials in browser storage. Persian RTL UI, semantic HTML and accessible keyboard interaction. Prefer shadcn-compatible primitives and reusable design tokens. Keep CSS from V24 where required for visual fidelity; migrate gradually.
- Login uses the backend; workspace access uses the selected active membership role. Do not restore the old role switcher or trust demo identity for authorization. Frontend guards are not production resource security: server must enforce every resource and tenant boundary. Most domain repositories are still local sample data. No secrets or real customer data in fixtures, storage, VITE_* variables, or third-party tools. Keep tokens in memory and clear user-scoped caches on identity changes.
- Pin reviewed dependencies via the committed package lock after a successful install. Run npm audit and npm audit signatures against the resolved tree; review advisories rather than force upgrades. Keep dev server local. Build is not a deploy.

## Verification
`npm run test:offline`, `npm run test:syntax`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run test:e2e`. Install Playwright Chromium with `npx playwright install chromium` first. Use `npm run test:all` for the integrated gate. Record exact command outputs and failures.

Official workflow: https://github.com/obra/superpowers ; TDD and verification skill docs under its `skills/` folder.
