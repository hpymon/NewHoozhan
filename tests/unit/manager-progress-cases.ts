import assert from "node:assert/strict";
import { demoSeed } from "../../src/features/dashboard/model/demo-data.ts";
import { buildManagerDashboard } from "../../src/features/manager/model/manager-dashboard.ts";
import { menteesFor, saveMentorTask } from "../../src/features/mentor/model/mentor.ts";
import { initialJourneyState, setTaskDone } from "../../src/features/onboarding/model/onboarding.ts";
import { saveTemplateTask } from "../../src/features/paths/model/paths.ts";
import { buildProgressReport, managedReportPeople } from "../../src/features/progress-reports/model/progress-report.ts";
import { demoPeople } from "../../src/features/session/model/demo-people.ts";
import type { Person } from "../../src/features/session/model/roles.ts";

const manager = demoPeople.find(p => p.appRole === "manager");
const mentor = demoPeople.find(p => p.appRole === "mentor");
const learner = demoPeople.find(p => p.id === "p1");
if (!manager || !mentor || !learner) throw new Error("Missing V24 people");
const managed = manager;
const mentoring = mentor;
const p1 = learner;

export const managerProgressCases: readonly (readonly [string, () => void])[] = [
  ["manager includes new people from other teams and mentors, but not team members", () => {
    const other: Person = { ...p1, id: "outside-mentor", name: "نیروی نمونه", team: "Analysis", mentor: "منتور دیگر" };
    const people = [...demoPeople, other];
    const roster = managedReportPeople(people, managed);
    assert.deepEqual(roster.map(person => person.id), ["p1", "p3", "outside-mentor"]);
    assert.deepEqual(menteesFor(people, mentoring).map(person => person.id), ["p1", "p3"]);
    const report = buildProgressReport(initialJourneyState(), roster);
    assert.deepEqual(report.metrics, { people: 3, average: 28, done: 7, total: 25, rate: 28, completed: 0, custom: 1 });
    assert.equal(report.follow?.person.id, "outside-mentor");
  }],
  ["non-manager or missing actor cannot obtain a managed roster", () => {
    for (const actor of demoPeople.filter(person => person.appRole !== "manager")) assert.deepEqual(managedReportPeople(demoPeople, actor), []);
    assert.deepEqual(managedReportPeople(demoPeople, undefined), []);
  }],
  ["manager report and dashboard use the same seed and changed template totals", () => {
    const roster = managedReportPeople(demoPeople, managed);
    const original = initialJourneyState();
    const state = saveTemplateTask(original, managed, "Backend", "s2", { title: "تمرین مشترک گزارش", sources: [] }, demoSeed.documents);
    const task = state.paths.Backend?.stages.find(stage => stage.id === "s2")?.tasks.find(item => item.title === "تمرین مشترک گزارش");
    if (!task) throw new Error("Missing template assignment");
    const done = setTaskDone(state, p1, task.id, true);
    for (const [snapshot, expected] of [[original, [42, 7, 17, 41]], [state, [40, 7, 18, 39]], [done, [45, 8, 18, 44]]] as const) {
      const report = buildProgressReport(snapshot, roster);
      const dashboard = buildManagerDashboard(snapshot, roster, demoSeed.documents);
      assert.deepEqual([report.metrics.average, report.metrics.done, report.metrics.total, report.metrics.rate], expected);
      assert.deepEqual([dashboard.metrics.average, dashboard.metrics.done, dashboard.metrics.total, dashboard.metrics.rate], expected);
      assert.equal(report.metrics.people, 2);
      assert.equal(report.rows.find(row => row.person.id === "p3")?.view.percent, 50);
    }
  }],
  ["personal activity and no-path learner contribute correctly without modifying saved data", () => {
    const withoutPath: Person = { ...p1, id: "no-path", name: "نیروی بدون مسیر", job: "Unknown", mentor: "منتور دیگر" };
    const roster = managedReportPeople([...demoPeople, withoutPath], managed);
    const state = saveMentorTask(initialJourneyState(), demoPeople, mentoring, "p1", { title: "تمرین شخصی گزارش", stageId: "s2", sources: [] }, demoSeed.documents);
    const before = structuredClone(state);
    const report = buildProgressReport(state, roster);
    assert.deepEqual(report.metrics, { people: 3, average: 40, done: 7, total: 18, rate: 39, completed: 0, custom: 2 });
    assert.equal(report.rows[0]?.person.id, "no-path");
    assert.equal(report.rows[0]?.view.finished, false);
    assert.equal(report.follow?.person.id, "p1");
    assert.deepEqual(state, before);
    assert.deepEqual(buildProgressReport(state, managedReportPeople([], managed)).metrics, { people: 0, average: 0, done: 0, total: 0, rate: 0, completed: 0, custom: 0 });
  }],
];
