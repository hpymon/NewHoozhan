import { getPublished, type KnowledgeDocument } from "../../../entities/knowledge/model/document.ts";
import { codeCases, type CodeScenario } from "../../code/model/code.ts";
import type { Person } from "../../session/model/roles.ts";
import { journeySeed } from "./seed.ts";

export interface LearningTask { id: string; title: string; resourceIds: string[] }
export interface LearningStage { id: string; title: string; subtitle: string; tasks: LearningTask[] }
export interface LearningPath { id: string; job: string; title: string; stages: LearningStage[] }
export interface AssignedTask extends LearningTask { stageId: string; custom?: boolean }
export interface LearningResource { id: string; title: string; docId?: string; gitKey?: CodeScenario; time: string }
export interface JourneyState {
  paths: Record<string, LearningPath>;
  resources: LearningResource[];
  overrides: Record<string, AssignedTask[]>;
  done: Record<string, string[]>;
  read: Record<string, string[]>;
}
export interface JourneyStage extends Omit<LearningStage, "tasks"> {
  tasks: AssignedTask[]; total: number; count: number; percent: number; completed: boolean;
}
export function initialJourneyState(): JourneyState { return structuredClone(journeySeed); }
export function ratioPct(count: number, total: number): number {
  return total > 0 ? count === total ? 100 : Math.min(99, Math.max(0, Math.round(count / total * 100))) : 0;
}
export function tasksFor(state: JourneyState, person: Person): AssignedTask[] {
  const path = Object.hasOwn(state.paths, person.job) ? state.paths[person.job] : undefined;
  if (!path) return [];
  const tasks = [...path.stages.flatMap((stage) => stage.tasks.map((task) => ({ ...task, stageId: stage.id }))), ...(state.overrides[person.id] ?? []).filter((task) => path.stages.some((stage) => stage.id === task.stageId)).map((task) => ({ ...task, custom: true }))];
  return [...new Map(tasks.map((task) => [task.id, task])).values()];
}
export function buildJourney(state: JourneyState, person: Person) {
  const path = Object.hasOwn(state.paths, person.job) ? state.paths[person.job] : undefined;
  const tasks = tasksFor(state, person);
  const done = new Set(state.done[person.id] ?? []);
  const stages: JourneyStage[] = (path?.stages ?? []).map((stage) => {
    const assigned = tasks.filter((task) => task.stageId === stage.id);
    const count = assigned.filter((task) => done.has(task.id)).length;
    return { ...stage, tasks: assigned, total: assigned.length, count, percent: ratioPct(count, assigned.length), completed: assigned.length > 0 && count === assigned.length };
  });
  const count = tasks.filter((task) => done.has(task.id)).length;
  const total = tasks.length;
  const next = stages.findIndex((stage) => stage.total > 0 && !stage.completed);
  return { path, stages, total, count, percent: ratioPct(count, total), activeIndex: next < 0 ? Math.max(0, stages.length - 1) : next, completedStages: stages.filter((stage) => stage.completed).length, finished: total > 0 && count === total };
}
export function setTaskDone(state: JourneyState, person: Person, taskId: string, checked: boolean): JourneyState {
  if (person.appRole !== "new" || !tasksFor(state, person).some((task) => task.id === taskId)) return state;
  const ids = new Set(state.done[person.id] ?? []);
  if (checked) ids.add(taskId); else ids.delete(taskId);
  return { ...state, done: { ...state.done, [person.id]: [...ids] } };
}
export function toggleResourceRead(state: JourneyState, person: Person, id: string): JourneyState {
  if (person.appRole !== "new" || !state.resources.some((resource) => resource.id === id) || !tasksFor(state, person).some((task) => task.resourceIds.includes(id))) return state;
  const ids = new Set(state.read[person.id] ?? []);
  if (ids.has(id)) ids.delete(id); else ids.add(id);
  return { ...state, read: { ...state.read, [person.id]: [...ids] } };
}
export function resolveResource(resource: LearningResource | undefined, docs: readonly KnowledgeDocument[]) {
  const doc = docs.find((item) => item.id === resource?.docId);
  const version = doc && getPublished(doc);
  return doc && version ? { doc, version } : undefined;
}
export const JOURNEY_QUERY_KEY = ["onboarding", "local"] as const;
export const JOURNEY_STORAGE_KEY = "hoozhan:onboarding:demo";
interface StorageAdapter { getItem(key: string): string | null; setItem(key: string, value: string): void }
function isRecord(value: unknown): value is Record<string, unknown> { return typeof value === "object" && value !== null && !Array.isArray(value); }
function isIdMap(value: unknown): value is Record<string, string[]> {
  return isRecord(value) && Object.values(value).every((ids) => Array.isArray(ids) && ids.every((id: unknown) => typeof id === "string"));
}
function isResource(value: unknown): value is LearningResource {
  return isRecord(value) && typeof value.id === "string" && typeof value.title === "string" && typeof value.time === "string" && ((typeof value.docId === "string" && value.gitKey === undefined) || (value.docId === undefined && typeof value.gitKey === "string" && Object.hasOwn(codeCases, value.gitKey)));
}
function isLearningTask(value: unknown): value is LearningTask {
  return isRecord(value) && typeof value.id === "string" && typeof value.title === "string" && Array.isArray(value.resourceIds) && value.resourceIds.every((id: unknown) => typeof id === "string");
}
function isTask(value: unknown): value is AssignedTask {
  return isLearningTask(value) && "stageId" in value && typeof value.stageId === "string";
}
function isStage(value: unknown): value is LearningStage {
  return isRecord(value) && typeof value.id === "string" && typeof value.title === "string" && typeof value.subtitle === "string" && Array.isArray(value.tasks) && value.tasks.every(isLearningTask);
}
function isPath(value: unknown, job: string): value is LearningPath {
  if (!isRecord(value) || typeof value.id !== "string" || value.job !== job || typeof value.title !== "string" || !Array.isArray(value.stages) || !value.stages.every(isStage)) return false;
  const stageIds = value.stages.map(stage => stage.id);
  const taskIds = value.stages.flatMap(stage => stage.tasks.map(task => task.id));
  return new Set(stageIds).size === stageIds.length && new Set(taskIds).size === taskIds.length;
}
function isPaths(value: unknown): value is Record<string, LearningPath> {
  return isRecord(value) && Object.entries(value).every(([job, path]) => Boolean(job.trim()) && !["__proto__", "constructor", "prototype"].includes(job) && isPath(path, job));
}
function isOverrides(value: unknown): value is Record<string, AssignedTask[]> {
  return isRecord(value) && Object.values(value).every(tasks => Array.isArray(tasks) && tasks.every(isTask));
}
// Migrate module 08–11 records without losing progress or mentor overrides.
export function createJourneyRepository(storage: () => StorageAdapter) {
  return {
    read(): JourneyState {
      try {
        const raw = storage().getItem(JOURNEY_STORAGE_KEY);
        const state = initialJourneyState();
        if (raw === null) return state;
        const data: unknown = JSON.parse(raw);
        if (!isRecord(data) || !isIdMap(data.done) || !isIdMap(data.read)) throw new Error("Invalid onboarding records");
        if (data.paths !== undefined && !isPaths(data.paths)) throw new Error("Invalid learning paths");
        const paths = data.paths ?? state.paths;
        if (data.overrides !== undefined || data.resources !== undefined) {
          if (!isOverrides(data.overrides) || !Array.isArray(data.resources) || !data.resources.every(isResource)) throw new Error("Invalid mentor assignments");
          return { ...state, paths, done: data.done, read: data.read, overrides: data.overrides, resources: data.resources };
        }
        return { ...state, paths, done: data.done, read: data.read };
      } catch (error) { throw new Error("خواندن پیشرفت محلی ناموفق بود. اطلاعات موجود بازنویسی نشده است.", { cause: error }); }
    },
    write(state: JourneyState): void {
      try { storage().setItem(JOURNEY_STORAGE_KEY, JSON.stringify({ paths: state.paths, done: state.done, read: state.read, overrides: state.overrides, resources: state.resources })); }
      catch (error) { throw new Error("ذخیره پیشرفت محلی ناموفق بود.", { cause: error }); }
    },
  };
}
export const journeyRepository = createJourneyRepository(() => globalThis.localStorage);
