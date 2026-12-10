import { buildJourney, ratioPct, type JourneyState } from "../../onboarding/model/onboarding.ts";
import type { Person } from "../../session/model/roles.ts";

export interface ProgressRow { person: Person; view: ReturnType<typeof buildJourney> }
export interface StageProgress { number: number; done: number; total: number; percent: number }
export interface ProgressReport {
  metrics: { people: number; average: number; done: number; total: number; rate: number; completed: number; custom: number };
  rows: ProgressRow[];
  stages: StageProgress[];
  follow: ProgressRow | undefined;
  busiest: StageProgress | undefined;
}

// V24 distinguishes equal weight per person from equal weight per assigned activity.
// The caller supplies the demo roster (mentor: menteesFor; manager: managedReportPeople).
export function buildProgressReport(state: JourneyState, people: readonly Person[]): ProgressReport {
  const rows = people.filter(person => person.appRole === "new").map(person => ({ person, view: buildJourney(state, person) })).sort((a, b) => a.view.percent - b.view.percent);
  let done = 0, total = 0, completed = 0, custom = 0, fractions = 0, eligible = 0;
  const byPosition = new Map<number, { done: number; total: number }>();
  for (const { view } of rows) {
    done += view.count;
    total += view.total;
    if (view.finished) completed++;
    if (view.total > 0) { fractions += view.count / view.total; eligible++; }
    for (const [index, stage] of view.stages.entries()) {
      const position = index + 1;
      const value = byPosition.get(position) ?? { done: 0, total: 0 };
      value.done += stage.count;
      value.total += stage.total;
      byPosition.set(position, value);
      custom += stage.tasks.filter(task => task.custom).length;
    }
  }
  const stages = [...byPosition].map(([number, value]) => ({ number, ...value, percent: ratioPct(value.done, value.total) })).sort((a, b) => a.number - b.number);
  const busiest = [...stages].sort((a, b) => (b.total - b.done) - (a.total - a.done)).find(stage => stage.total > stage.done);
  return {
    metrics: { people: rows.length, average: eligible ? Math.round(fractions / eligible * 100) : 0, done, total, rate: ratioPct(done, total), completed, custom },
    rows,
    stages,
    follow: rows.find(row => row.view.total > 0 && !row.view.finished),
    busiest,
  };
}

// V24 demo manager spans all new employees, regardless of team or mentor.
// This local role check is not server authorization; PHP must supply its approved roster.
export function managedReportPeople(people: readonly Person[], manager: Person | undefined): Person[] {
  return manager?.appRole === "manager" ? people.filter(person => person.appRole === "new") : [];
}
