# Stage 01 — Foundation, application shell, team dashboard

## Input audit and decisions

Input: `hoozhan_prototype_v24_admin_center.html` (single offline HTML file). The original React Infrastructure Starter, its Git history, package lock, dependency graph and existing test suite were not supplied. A true audit/refactor of that React repository is therefore impossible. The supplied HTML design, sample data, role navigation and visual assets were used as the migration reference. The original source is unchanged. No external service received the source or sample records.

The prototype has inline style rules, global state and string-generated HTML. Stage 01 replaces the shell and member dashboard with typed React components, feature-based directories, central permissions, shared dialogs and explicit demo state. Original visual assets are reused locally. Pixel-exact parity has not been browser-verified. The remaining routes are named placeholders, not migrated functionality. CSS retained for fidelity is a deliberate transitional decision; shadcn-compatible components/configuration are a foundation, not a fully generated shadcn component library.

## Architecture and boundaries

| Concern | Implementation | Limitation |
|---|---|---|
| React/Vite | React 19, strict TS, Vite 7.3.8, localhost only | Full build awaits npm installation |
| Routing | React Router, centralized allowlist for 20 route IDs across five roles | Client-side guard is only a demo UI restriction |
| Session | Zustand + sessionStorage for demo role only | No login, token lifecycle or server authentication |
| Data | Typed DashboardRepository and TanStack Query, local V24 fixtures | No API calls; server DTO/permissions pending |
| Forms | RHF and Zod for question validation | No AI response, no question transmission |
| Shared UI | Radix dialog, Lucide, Sonner, shared CSS variables, Tailwind configuration | Browser/a11y verification pending |
| Network | Axios client, timeout, normalized safe error messages | Auth/CSRF, API endpoints and trusted origin require Backend agreement |

Date ordering assumes the V24 `YYYY/MM/DD` padded date contract with Persian, Arabic or ASCII digits. Same-date published versions use the last fixture item. A real backend should return a canonical version/current marker or timestamp and a validated DTO. Dashboard counts reflect only fixture data. Profile uses one representative sample person per role, not live identity data.

## Verification evidence (Node 22.16.0, TypeScript 5.8.3)

| Check | Result |
|---|---|
| Offline unit suite — initial baseline | 117/117 passed |
| TDD RED — malformed roles and unordered published versions | 117 passed, 2 failed as expected, exit 1 |
| TDD GREEN — same regression tests after fix | 119/119 passed, exit 0 |
| TS syntax and local imports | 30 files passed, exit 0 (not full typecheck) |
| Strict TS on dependency-free domain modules | Passed, exit 0 |
| npm registry connection | DNS failure; offline installation failed ENOTCACHED |
| Full typecheck | Blocked: missing node and vite/client type packages (TS2688) |
| Vitest suite | Authored, not executed |
| Biome lint | Configured, not executed |
| Production Build | Not executed |
| Playwright desktop/mobile | 9 scenarios per browser profile, 18 planned executions, not executed |
| Full dependency audit / signatures / lockfile | Pending install, not verified |

TDD evidence is in `verification/tdd-red.log` and `verification/unit-green.log`; full typecheck blocker and domain status in adjacent files. No claim is made that every prior implementation step followed a recorded RED/GREEN cycle; explicit verified TDD evidence exists for the two regression changes above.

## Review and next-stage gate

1. Install dependencies on a network-enabled development machine and commit the genuine lock file.
2. Run full typecheck, lint, Vitest, production build and Playwright; fix actual failures before claiming the gate passed.
3. Compare dashboard against V24 at desktop and mobile widths, test role switching and deep-link guards, verify focus and keyboard interaction.
4. Review npm audit/signatures and actual package resolutions. Vite 7.3.8 was chosen because GHSA-p4f5-76q4-ffq7 fixes the affected Vite 7 range through 7.3.7. This is not a guarantee of overall dependency security.
5. Obtain user acceptance before Stage 02. Proposed next feature group: Knowledge Library + reusable source picker + document/version details; no network integration until contracts agreed.

## Development references and tool state

Superpowers is installed in ChatGPT but its executable skills were not exposed in this conversation. Context7 was not connected at delivery. The development methodology was followed for the fresh regression work using the official public guidance, not by claiming tool execution.

- https://github.com/obra/superpowers
- https://github.com/obra/superpowers/blob/main/skills/test-driven-development/SKILL.md
- https://github.com/obra/superpowers/blob/main/skills/verification-before-completion/SKILL.md
- https://vite.dev/guide/
- https://github.com/vitejs/vite/security/advisories/GHSA-p4f5-76q4-ffq7
- https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults
- https://playwright.dev/docs/intro
