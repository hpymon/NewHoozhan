import { buildProgressReport } from "../../progress-reports/model/progress-report.ts";
import { pendingVersion } from "../../knowledge/model/knowledge.ts";
import type { JourneyState } from "../../onboarding/model/onboarding.ts";
import type { Person } from "../../session/model/roles.ts";
import type { KnowledgeDocument, DocumentVersion } from "../../../entities/knowledge/model/document.ts";
export interface ManagerDashboard {
  metrics: { pathCount: number; peopleCount: number; completedJourneys: number; pendingCount: number; done: number; total: number; rate: number; average: number };
  paths: { id: string; job: string; stageCount: number; taskCount: number }[];
  pending: { doc: KnowledgeDocument; version: DocumentVersion }[];
  people: { person: Person; count: number; total: number; percent: number }[];
}
export function buildManagerDashboard(state: JourneyState, people: readonly Person[], docs: readonly KnowledgeDocument[]): ManagerDashboard {
  const progress = buildProgressReport(state, people);
  const paths = Object.values(state.paths).map(path => ({ id: path.id, job: path.job, stageCount: path.stages.length, taskCount: path.stages.reduce((count, stage) => count + stage.tasks.length, 0) }));
  const pending = docs.flatMap(doc => {
    const version = pendingVersion(doc);
    return version ? [{ doc, version }] : [];
  });
  const rows = progress.rows.filter(row => row.view.total > 0).map(({ person, view }) => ({ person, count: view.count, total: view.total, percent: view.percent }));
  return {
    metrics: { pathCount: paths.length, peopleCount: progress.metrics.people, completedJourneys: progress.metrics.completed, pendingCount: pending.length, done: progress.metrics.done, total: progress.metrics.total, rate: progress.metrics.rate, average: progress.metrics.average },
    paths, pending, people: rows,
  };
}
