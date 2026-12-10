# Authentication and role-based workspaces

This update is based on the previous Hoozhan-main-auth-roles source and the backend role names supplied by the project owner: `owner`, `trainee`, and `member`. The previous version rejected `owner` because it expected `team_manager`; this release corrects that mapping. It preserves the existing manager dashboard, trainee onboarding dashboard and member dashboard design and local sample repositories. Only the three requested authenticated roles are exposed. Old mentor/admin modules are retained as source but are not routable under these three roles.

## Run locally

Open the extracted Hoozhan-main folder in VS Code, then run `npm.cmd ci` and `npm.cmd run dev`. Use http://localhost:5173. The frontend calls `https://api.hoozhan-ekm.ir/api` directly by default, so the API address does not change with the frontend deployment domain. The Vite `/api` proxy remains available for local deployments configured with `VITE_API_BASE_URL=/api`.

## Required backend contract

Login continues to POST `/api/v1/auth/login` with email/password. The token is stored only in memory. The selected active organization's membership must provide an authorized role. The Swagger page was reachable via the web but did not expose its API schema; direct network access from the editing environment failed DNS resolution. The three role names are confirmed by the user; the response field layout below remains an integration assumption, not a verified live response.

Example response shape (illustrative placeholders only):

```json
{
  "token": "<server-issued-token>",
  "user": { "id": 1, "name": "Example User", "is_active": true },
  "organizations": [
    {
      "id": 10,
      "name": "Example Organization",
      "is_active": true,
      "pivot": { "is_active": true, "role": "owner" }
    }
  ]
}
```

Accepted backend role names (case-insensitive, surrounding whitespace ignored): `owner`, `trainee`, and `member`. They map internally to the existing UI workspace IDs `manager`, `new`, and `team` respectively. The former aliases `team_manager`, `manager`, `new`, `team`, and `team_member` are no longer accepted as server role names. No login email, user ID, or organization owner ID grants a role. Named role objects (`slug`, `code`, `name`, or `key`), named `roles` arrays, `role_name` and `role_slug` are supported. Membership fields are evaluated before global fields. Global user/response role is accepted only when there is one active organization and no scoped role field. Missing, numeric-only, unknown, inactive or conflicting memberships do not grant access. If the API currently returns only a numeric `role_id`, the backend must also return the named role, or the frontend must be updated against its verified role-resolution endpoint. Do not add a default privileged role or client-side selector.

## Navigation

| Role | Existing landing page | Sidebar routes, in requested order |
|---|---|---|
| `owner` (manager UI) | `/manager` | `/paths`, `/manager-reports`, `/approvals`, `/roster`, `/docs`, `/code`, `/reports` |
| `trainee` | `/onboard` | `/onboard`, `/chat`, `/code`, `/team-qa`, `/extract` |
| `member` | `/dashboard` | `/docs`, `/chat`, `/code`, `/team-qa`, `/extract`, `/lifecycle`, `/reports` |

The sidebar logo returns to the role's dashboard so the feature list remains exactly as requested. `/roster` now displays a read-only **sample** team roster instead of the placeholder. The top bar shows the logged-in user's name and assigned role; it no longer lets users switch access roles. The Bridge sample-account selector only changes the local example inbox; it never changes the authenticated user or access role.

All workspace routes require a valid in-memory session, active organization and recognized role. Logged-out direct URLs redirect to `/login` before mounting the workspace; after successful login an allowed internal bookmark can resume, otherwise the correct role's dashboard opens. Logged-in attempts at forbidden/unknown routes return to that role's dashboard. Logout clears local access immediately and attempts server token revocation using Bearer auth. The shared HTTP client attaches Bearer tokens and clears the matching session on a non-logout HTTP 401. Organization selection recomputes access. A hard refresh or new tab requires login again because the original project's memory-only token policy is retained. Persistent sessions need a backend-supported secure session/refresh mechanism.

## Security and integration boundary

This is frontend route-level authorization, not a substitute for backend enforcement. Most domain modules and their storage remain the existing local demo implementation; the sample roster and learning progress are not actual organization-scoped data. Do not enter confidential data. The backend must enforce user, organization, team, role, and record-level authorization for every endpoint and assign roles server-side. The demo role setting in sessionStorage is no longer consulted. React Query cache and unfinished code/capture UI state are cleared on identity/organization changes; local sample datasets are intentionally retained for existing demo workflows.

## Verification in the editing environment

- RED: updated role regression tests before changing the resolver; `node --experimental-strip-types --disable-warning=ExperimentalWarning --test tests/unit/workspace-auth.node.mjs` reproduced the original error (4 failed, 8 passed).
- GREEN: `npm run test:offline` passed 131/131 tests, including the three exact Persian menu orders, complete route permission matrices, supported role-field locations, and fail-closed behavior.
- `node --experimental-strip-types --disable-warning=ExperimentalWarning --test tests/unit/*.node.mjs`: 251/251 passed.
- `NODE_PATH=$(npm root -g) npm run test:syntax`: 124 TypeScript files passed syntax/local-import checks using the available global compiler. This is not a full project typecheck.
- Strict TypeScript check of the pure roles/permissions/workspace-role modules passed, including `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`.
- The locked dependency tree was not available in this environment. `npm ci --offline --ignore-scripts --no-audit --fund=false` failed with `ENOTCACHED` for the locked Zustand package. Full dependency-backed typecheck, Biome, Vitest, production build, and Playwright browser runs remain unverified. No authenticated request was sent to the live backend; no account credentials were used. The updated Playwright fixtures use `owner` rather than `team_manager` and cover unsupported legacy roles. After installing dependencies, run `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run build`, and `npm.cmd run test:e2e -- --project=desktop --workers=1`.
- No dashboard, sidebar, route-permission, token-storage or API endpoint changes were needed in this release. The existing dependency lock is unchanged. The original historical docs are retained. Superpowers/Context7 were not available in this editing environment.

## Manual acceptance checklist

1. Open `/manager` while logged out: the login page must appear.
2. Sign in with a backend account assigned `owner`: the existing manager dashboard opens at `/manager`, with the seven specified sidebar items.
3. Sign out and sign in as `trainee`: `/onboard` opens and only the five trainee sidebar items appear. An internal navigation attempt to a manager-only route returns to `/onboard`.
4. Sign out and sign in as `member`: `/dashboard` opens and only the seven member sidebar items appear. Manager-only routes remain denied.
5. Verify logout prevents subsequent access to protected routes. Under the retained in-memory session policy, a full page reload also returns to login.

If a valid account still shows the missing-role error, inspect the sanitized `POST /api/v1/auth/login` response and verify that a named role is present at one of the supported locations. Never send or log the bearer token or password. Numeric role IDs or roles located outside the supported response schema require the actual backend contract before further changes.
