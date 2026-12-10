# Module 12 — Job learning paths

## Scope and implementation
- Route `/paths` is a lazy-loaded manager-only demo route. `/paths?job=Backend` (or any existing job) selects that template; changing jobs resets the selected stage and task page.
- V24's role chips, path title, four stages, add/edit/delete task dialogs, source details and 3/5/7 rows by desktop height are preserved. No path deletion, stage CRUD, stage reordering, or real backend integration.
- New job: trim, nonempty, exact unique name, reject `__proto__`, `constructor`, `prototype`. Create V24 legacyPath template, four stages and eight tasks. Rename only changes the path title. Task title: trimmed 1–180 characters, optional document and Git source references.
- `bindLearningSources` and `learningSourceRefs` share the mentor's existing source rules: validate document active published revision and sample Git commit; the manager form rereads the local catalog immediately before save; preserve selected existing resource aliases; deduplicate refs; no document binaries or real Git requests. Document preview follows published active revision. For production persist the exact Git commit and revalidate source authorization at save time.
- Shared `JourneyState` stored under `hoozhan:onboarding:demo`: paths, resources, overrides, done, read. Older module-08–11 records without paths migrate to seed paths without resetting progress. Invalid path structure fails closed. Template updates write local storage and update `JOURNEY_QUERY_KEY`. Delete removes completion for the matching job only; mentor-specific assignments and other jobs stay unchanged. Current demo manager sees all sample people; backend must enforce actual scope. No historical audit implementation in this module.
- Seed p1: 3/9 (33%); after adding a shared Backend task: 3/10 (30%); deletion of seed t1 instead: 2/8 (25%); p3 QA remains 4/8 (50%). Adding a new job increments the manager's path count. Editing an existing task preserves ID and completion.

## Proposed PHP API (unchanged registry P01–P07; base /api/v1)
| ID | Method and path | Request | Success |
|---|---|---|---|
| P01 | GET /onboarding/paths | optional search/page/page_size | 200 paths with id/job/title/stageCount/taskCount/peopleCount |
| P02 | GET /onboarding/paths/{pathId} | — | 200 path, ordered stages and tasks with resources |
| P03 | POST /onboarding/paths | `{job}` | 201 path with four stages/eight tasks |
| P04 | PATCH /onboarding/paths/{pathId} | `{title}` | 200 same path id/job |
| P05 | POST /onboarding/paths/{pathId}/stages/{stageId}/tasks | `{title,sources:[{id,version}]}` | 201 task with resources |
| P06 | PATCH /onboarding/paths/{pathId}/stages/{stageId}/tasks/{taskId} | same as P05 | 200 updated task, same id |
| P07 | DELETE /onboarding/paths/{pathId}/stages/{stageId}/tasks/{taskId} | — | 204 |

P02 data example shape: `{id,job,title,stages:[{id,title,subtitle,tasks:[{id,title,resources:[{id,title,docId?,gitKey?,time,version?}]}]}]}`. For source writes a published doc example is `{"id":"d1","version":"1.0"}`; Git is `{"id":"git:accident","version":"a7f3c9d"}`. `sources: []` clears bindings; retained bindings keep their stable resource IDs. Proposed HTTP status: 422 validation, 409 duplicate name/stale selection, 403/404 unauthorized or missing per API convention. Scope and ID generation are server decisions; demo's `path_${job}` and local UUIDs are not required production IDs. Server must preserve historical completion/audit and make delete and affected assignments atomic. After mutation refetch P01/P02/J01/J05/R01/M01 as appropriate. Do not send duplicate template task IDs across jobs without the path context. Real HTTP repository is not active.

## Verification
- Module 11 accepted by user: 86 Vitest, 81 Playwright, build/lint/typecheck/bundle and npm audit passed.
- Module 12: 10 additional offline/model test cases; 218 offline tests pass; strict model and typed unit test check (real Node types, minimal Vitest declaration), syntax/local-import and CSS parsing passed. Initial offline RED run recorded missing model behavior; two validation assertions were tightened afterward. Full dependencies unavailable, so no successful browser RED/GREEN or full framework typecheck/lint/build/audit/bundle is claimed. No independent reviewer available.
- Added seven desktop E2E cases: creation/rename/duplicate rejection, source selection/preview/edit and learner progress, deletion and role isolation, access/job handoff, three desktop sizes. Expected cumulative 96 Vitest / 88 Playwright. User must run the full gate before acceptance. Manual functional/visual review against prototype remains deferred until the end of the project.
