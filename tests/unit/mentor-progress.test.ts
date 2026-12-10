import assert from "node:assert/strict";
import { test } from "vitest";
import { demoPeople } from "../../src/features/session/model/demo-people.ts";
import type { Person } from "../../src/features/session/model/roles.ts";
import { buildJourney, initialJourneyState, setTaskDone, type JourneyState } from "../../src/features/onboarding/model/onboarding.ts";
import { menteesFor, saveMentorTask } from "../../src/features/mentor/model/mentor.ts";
import { buildProgressReport } from "../../src/features/progress-reports/model/progress-report.ts";
import { demoSeed } from "../../src/features/dashboard/model/demo-data.ts";
const mentor = demoPeople.find(p => p.id === "p2");
const p1 = demoPeople.find(p => p.id === "p1");
const p3 = demoPeople.find(p => p.id === "p3");
if (!mentor || !p1 || !p3) throw new Error("Missing V24 people");
const people = menteesFor(demoPeople, mentor);
test("V24 distinguishes equal-person average from activity-weighted rate", () => {
  const report = buildProgressReport(initialJourneyState(), people);
  assert.deepEqual(report.metrics, { people: 2, average: 42, done: 7, total: 17, rate: 41, completed: 0, custom: 1 });
  assert.deepEqual(report.rows.map(row => [row.person.id, row.view.percent]), [["p1", 33], ["p3", 50]]);
  assert.equal(report.follow?.person.id, "p1");
});
test("different job stage names aggregate by stage position and remaining work", () => {
  const report = buildProgressReport(initialJourneyState(), people);
  assert.deepEqual(report.stages.map(stage => [stage.number, stage.done, stage.total, stage.percent]), [[1,4,4,100],[2,2,4,50],[3,1,5,20],[4,0,4,0]]);
  assert.equal(report.busiest?.number, 3);
});
test("adding then completing a mentor task updates both denominators and report without copying state", () => {
  const original = initialJourneyState();
  const assigned = saveMentorTask(original, demoPeople, mentor, "p1", { title: "تمرین گزارش", stageId: "s2", sources: [] }, demoSeed.documents);
  const report = buildProgressReport(assigned, people);
  assert.deepEqual(report.metrics, { people: 2, average: 40, done: 7, total: 18, rate: 39, completed: 0, custom: 2 });
  const id = assigned.overrides.p1?.find(task => task.title === "تمرین گزارش")?.id;
  if (!id) throw new Error("Missing assigned task");
  const finished = buildProgressReport(setTaskDone(assigned, p1, id, true), people);
  assert.deepEqual(finished.metrics, { people: 2, average: 45, done: 8, total: 18, rate: 44, completed: 0, custom: 2 });
  assert.equal(finished.rows.find(row => row.person.id === "p3")?.view.percent, 50);
});
test("exact fractions are averaged once and people without a path are excluded only from the average", () => {
  const state = initialJourneyState();
  const tasks = Array.from({length:7}, (_,i) => ({id:`test-${i}`,title:`Task ${i}`,resourceIds:[]}));
  state.paths.Example = {id:"example",job:"Example",title:"Example",stages:[{id:"stage",title:"Stage",subtitle:"",tasks}]};
  const a: Person = {...p1, job:"Example"};
  const b: Person = {...p3, job:"Example"};
  const empty: Person = {...p1, id:"empty",job:"No path"};
  state.done = {p1:["test-0"],p3:["test-0","test-1"]};
  const report = buildProgressReport(state,[a,b,empty]);
  assert.equal(report.metrics.people,3);
  assert.equal(report.metrics.average,21);
  assert.equal(report.metrics.rate,21);
  assert.equal(report.follow?.person.id,"p1");
  assert.equal(report.rows[0]?.person.id,"empty");
});
test("stale and duplicate done IDs, unrelated people and read markers cannot inflate progress", () => {
  const state = initialJourneyState();
  state.done.p1?.push("t1","deleted"); state.read.p1?.push("r2");
  const report = buildProgressReport(state,[...people,mentor]);
  assert.equal(report.metrics.done,7);
  assert.equal(report.metrics.people,2);
  assert.equal(report.metrics.custom,1);
});
test("complete journeys have no follow-up person or remaining stage", () => {
  let state: JourneyState = initialJourneyState();
  for (const person of people) for (const task of buildJourney(state,person).stages.flatMap(stage => stage.tasks)) state = setTaskDone(state,person,task.id,true);
  const report = buildProgressReport(state,people);
  assert.equal(report.metrics.average,100);
  assert.equal(report.metrics.rate,100);
  assert.equal(report.metrics.completed,2);
  assert.equal(report.follow,undefined);
  assert.equal(report.busiest,undefined);
});
test("empty scope has zero metrics, no stages and no follow-up", () => {
  const report = buildProgressReport(initialJourneyState(),[]);
  assert.deepEqual(report.metrics,{people:0,average:0,done:0,total:0,rate:0,completed:0,custom:0});
  assert.deepEqual(report.rows,[]);
  assert.deepEqual(report.stages,[]);
  assert.equal(report.follow,undefined);
  assert.equal(report.busiest,undefined);
});
