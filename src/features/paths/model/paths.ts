import type { KnowledgeDocument } from '../../../entities/knowledge/model/document.ts';
import { bindLearningSources, type LearningSourceRef } from '../../onboarding/model/learning-sources.ts';
import type { JourneyState, LearningPath, LearningTask } from '../../onboarding/model/onboarding.ts';
import type { Person } from '../../session/model/roles.ts';

export interface TemplateTaskInput { title: string; sources: LearningSourceRef[]; taskId?: string }
function requireManager(actor: Person) { if (actor.appRole !== 'manager') throw new Error('فقط مدیر تیم مجاز به تغییر قالب است.'); }
function pathFor(state: JourneyState, job: string) {
  const path = Object.hasOwn(state.paths, job) ? state.paths[job] : undefined;
  if (!path) throw new Error('مسیر شغلی یافت نشد.');
  return path;
}
function stageFor(path: LearningPath, stageId: string) {
  const stage = path.stages.find(item => item.id === stageId);
  if (!stage) throw new Error('ایستگاه معتبر انتخاب کنید.');
  return stage;
}
export function createJobPath(state: JourneyState, actor: Person, name: string): JourneyState {
  requireManager(actor);
  const job = name.trim();
  if (!job || Object.hasOwn(state.paths, job) || ['__proto__', 'constructor', 'prototype'].includes(job)) throw new Error('نام نقش شغلی تکراری یا نامعتبر است.');
  const path: LearningPath = { id: `path_${job}`, job, title: `مسیر شروع ${job}`, stages: [
    { id: 's1', title: 'آشنایی با سازمان', subtitle: 'افراد، ابزارها و قوانین اولیه', tasks: [{ id: 't1', title: 'آشنایی با تیم و لیدر', resourceIds: ['r1','r2'] }, { id: 't2', title: 'مطالعه راهنمای شروع', resourceIds: ['r2'] }] },
    { id: 's2', title: 'آشنایی با محصول', subtitle: 'درک مسئله‌ها و ماژول‌ها', tasks: [{ id: 't3', title: 'شناخت ساختار محصول', resourceIds: ['r2','r3'] }, { id: 't4', title: 'مرور مستندات اصلی', resourceIds: ['r3'] }] },
    { id: 's3', title: 'تمرین عملی', subtitle: 'تمرین و پرسش از منتور', tasks: [{ id: 't5', title: 'بررسی یک سناریوی واقعی', resourceIds: ['r3','r4'] }, { id: 't6', title: 'ثبت سؤال‌ها برای منتور', resourceIds: ['r5'] }] },
    { id: 's4', title: 'آماده شروع کار', subtitle: 'جمع‌بندی و کارهای پایانی', tasks: [{ id: 't7', title: 'مرور دسترسی‌های مورد نیاز', resourceIds: ['r2'] }, { id: 't8', title: 'جمع‌بندی مسیر و آماده‌سازی', resourceIds: ['r4'] }] },
  ] };
  return { ...state, paths: { ...state.paths, [job]: path } };
}
export function renameJobPath(state: JourneyState, actor: Person, job: string, value: string): JourneyState {
  requireManager(actor);
  const path = pathFor(state, job), title = value.trim();
  if (!title) throw new Error('نام مسیر الزامی است.');
  return { ...state, paths: { ...state.paths, [job]: { ...path, title } } };
}
export function saveTemplateTask(state: JourneyState, actor: Person, job: string, stageId: string, input: TemplateTaskInput, docs: readonly KnowledgeDocument[]): JourneyState {
  requireManager(actor);
  const path = pathFor(state, job), stage = stageFor(path, stageId), title = input.title.trim();
  if (!title || title.length > 180) throw new Error('عنوان تسک الزامی و حداکثر ۱۸۰ کاراکتر است.');
  const old = stage.tasks.find(task => task.id === input.taskId);
  if (input.taskId && !old) throw new Error('تسک در این مرحله یافت نشد.');
  const { resources, resourceIds } = bindLearningSources(state.resources, input.sources, old?.resourceIds ?? [], docs);
  const task: LearningTask = { id: old?.id ?? `t-${globalThis.crypto.randomUUID()}`, title, resourceIds };
  const tasks = old ? stage.tasks.map(item => item.id === old.id ? task : item) : [...stage.tasks, task];
  return { ...state, resources, paths: { ...state.paths, [job]: { ...path, stages: path.stages.map(item => item.id === stageId ? { ...item, tasks } : item) } } };
}
export function removeTemplateTask(state: JourneyState, actor: Person, people: readonly Person[], job: string, stageId: string, taskId: string): JourneyState {
  requireManager(actor);
  const path = pathFor(state, job), stage = stageFor(path, stageId);
  if (!stage.tasks.some(task => task.id === taskId)) throw new Error('تسک در این مرحله یافت نشد.');
  const done = { ...state.done };
  for (const person of people.filter(person => person.job === job)) if (done[person.id]) done[person.id] = (done[person.id] ?? []).filter(id => id !== taskId);
  return { ...state, done, paths: { ...state.paths, [job]: { ...path, stages: path.stages.map(item => item.id === stageId ? { ...item, tasks: item.tasks.filter(task => task.id !== taskId) } : item) } } };
}
