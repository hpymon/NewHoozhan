# Module 12 — Job learning paths implementation plan

**Goal:** Replace the existing /paths pending page with the V24 manager template editor, using the shared persisted journey state.

**Reference:** `hoozhan_prototype_v24_admin_center.html`: legacyPath, pathsPage, templateTaskForm, taskSourceDetails, resourcesForRefs and manager form handlers. API registry P01–P07. Keep the desktop RTL design, current role guard, demo-only data and all accepted module-11 fixes.

- [ ] Model: create a default four-stage/eight-task path, rename, add/edit/delete template tasks. Only manager, reject invalid jobs/stages/tasks and stale document/Git references. Preserve identity on edit; remove completion only for the deleted template's job. Preserve mentor overrides. Share resource binding with mentor to avoid diverging validation.
- [ ] Persistence: extend existing storage record with paths; migrate module 08–11 records without resetting progress; reject malformed stored path records, do not overwrite on read failure.
- [ ] Model tests: creation/defaults/duplicate/prototype keys, rename, scoped addition with document+Git, edit preserving completion and resource identities, removal across matching job only, invalid actor/refs/stage/task/title, migration and corrupt paths. Run node unit tests before implementation, then green and full offline suite.
- [ ] UI: V24 job chips, gradient path header, stage tabs, paginated task list (3/5/7), resource detail dialog, create/rename/add/edit/delete dialogs with existing SourcePicker and ResourcePreview, URL job handoff, empty/error/loading states. Save to shared repository and query cache. Do not edit mentor-specific tasks here.
- [ ] E2E: create and rename path, add/edit resources and view exact Git commit, delete and reflect progress/dashboard, role guard, desktop dimensions. Run lint, TS, unit, build, bundle, audit, Playwright where available; record blocked checks explicitly.
- [ ] Backend handoff: revise cumulative DOCX with P01–P07 actual behavior, migration, source semantics and current verification status, no new API or integration.
