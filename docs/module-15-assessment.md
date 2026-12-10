# Module 15 — Assessment / ارزیابی

## Installation
Apply the ZIP to the root of the exact `hoozhan-mahshad.zip` version, replacing only the included files, then restart Vite (`npm run dev`). No dependency or lockfile changes are required. The `.env.assessment.local` file contains the provided private credential; it is ignored by the existing Git rules. Do not share or commit this file or the patch ZIP. Rotate the credential before production. The local Vite proxy injects `X-API-Key` only for the quiz requests, strips cookies, Authorization and X-Organization-ID, and only accepts local quiz requests with a numeric X-User-ID. The existing `/api` proxy and shared API/auth clients are unchanged. The browser reads the signed-in user's id from AuthStore. The local proxy is not a production authentication boundary; on deployment, implement the same `/assessment-api/quizzes/` proxy in an authenticated server that derives user identity itself and verifies organization and document access. Never put the key in VITE_* variables or public JS.

## Flow
- The previous completion-summary content is replaced by real progress; assessment creation is enabled only after the existing learning path is complete.
- One POST per current learning path/source set during the login session, using deduplicated assigned document IDs. No POST when opening the sidebar directly. If there are no assigned documents, show an error instead of requesting quizzes for all organizational content.
- GET checks every 2 seconds while progress is incomplete and the dialog/page is active; transient failures are retried every 5 seconds. Authorization/contract errors stop automatic polling and expose Retry. Closing the dialog pauses checks; reopening resumes the same quiz. User/org changes clear cached state with the existing QueryProvider. A browser refresh discards in-memory active quiz state; it is not yet restored from the server.
- `floor(100 * completed / total)` capped at 99 before exact completion. 100% requires `total > 0` and `completed === total`. Zero/zero is treated as not yet initialized. No artificial timer-based progress.
- At 100%, stop polling and show Start Assessment; navigate to `/assessment`, using the same quiz ID. The new sidebar item is trainee-only and the welcome tour includes it. Assessment displays questions if present in GET; answer submission, grading, history, and attempt persistence are not included in this stage.

## API contract — provisional, not verified against live service
The provided Swagger `/docs` HTML was accessible but the OpenAPI schema was not accessible; sandbox DNS could not resolve the AI host. The adapter uses the following explicit assumptions based on the request and existing source IDs:
- `POST https://ai.hoozhan-ekm.ir/quizzes/` with JSON `{ "document_ids": ["<assigned-document-id>"] }`; reads `id` or `quiz_id`.
- `GET https://ai.hoozhan-ekm.ir/quizzes/{quiz_id}` with `total` and `completed` numeric counts (also recognizes `data`/`quiz` envelopes and `progress`). Optional `questions` display is best-effort.
- Both calls use `X-API-Key` (from the server-only local file) and `X-User-ID` (from current login).
If the AI OpenAPI defines another path or body, adjust `src/features/assessment/api/quiz-api.ts` and the dedicated proxy route in `vite.config.ts`. No live API requests using the credential were made during verification.

## Verification (actual results)
| Command | Original | Patched |
| --- | --- | --- |
| npm run test:offline | 132/132 | 146/146 |
| node --experimental-strip-types --disable-warning=ExperimentalWarning --test tests/unit/*.node.mjs | 265/267 | 279/281 (same 2 failures) |
| node --experimental-strip-types --disable-warning=ExperimentalWarning --test tests/unit/assessment.node.mjs | RED (module missing) | 9/9 |
| TypeScript syntax and local imports for 16 changed/new TS/TSX files | n/a | 0 errors |
| Standalone strict typecheck of quiz-api.ts and assessment.ts | n/a | passed |
| npm run test:syntax | 4 missing imports in existing code/ui/chat-draft-page.tsx | same 4, no new errors |
| npm ci --offline | n/a | blocked: zustand dependency not cached; npm registry DNS unavailable |
| npm run typecheck / build | n/a | blocked: node and vite/client type definitions missing |
| npm run lint / npm test / npm run test:e2e | n/a | blocked by unavailable project dependencies |

The two existing all-Node failures: `the upload tab reuses the complete /docs KnowledgePage`; `the documents tab keeps the same role gate as the /docs route`. They were reproduced on the unmodified input archive. The browser E2E spec was updated to assert 0/50/100, the exact user header and assigned documents, one creation request on reopening, and navigation only after completion; it was not executed. No Superpowers/Context7 tool execution or full browser/runtime verification is claimed. 122 existing source files were verified byte-identical against the uploaded ZIP. No files were deleted. Remaining live-contract/production integration risks are documented above.
