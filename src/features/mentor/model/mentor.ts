import type { KnowledgeDocument } from '../../../entities/knowledge/model/document.ts';
import { bindLearningSources, type LearningSourceRef } from '../../onboarding/model/learning-sources.ts';
import type { AssignedTask, JourneyState } from '../../onboarding/model/onboarding.ts';
import type { Person } from '../../session/model/roles.ts';
export interface MentorTaskInput { title: string; stageId: string; sources: LearningSourceRef[]; taskId?: string }
export function menteesFor(people: readonly Person[], mentor: Person): Person[] {
  return mentor.appRole === 'mentor' ? people.filter(p => p.appRole === 'new' && p.mentor === mentor.name) : [];
}
export function saveMentorTask(state: JourneyState, people: readonly Person[], mentor: Person, personId: string, input: MentorTaskInput, docs: readonly KnowledgeDocument[]): JourneyState {
  const person=menteesFor(people,mentor).find(p=>p.id===personId);
  if (!person) throw new Error('این نیرو تحت راهنمایی شما نیست.');
  const path=state.paths[person.job];
  if (!path?.stages.some(s=>s.id===input.stageId)) throw new Error('ایستگاه معتبر انتخاب کنید.');
  const title=input.title.trim();
  if (!title || title.length>180) throw new Error('عنوان فعالیت الزامی و حداکثر ۱۸۰ کاراکتر است.');
  const overrides=state.overrides[person.id]??[];
  const old=overrides.find(t=>t.id===input.taskId);
  if (input.taskId && !old) throw new Error('فقط فعالیت تکمیلی همین نیرو قابل ویرایش است.');
  const { resources, resourceIds } = bindLearningSources(state.resources, input.sources, old?.resourceIds ?? [], docs);
  const task:AssignedTask={id:old?.id??`x-${globalThis.crypto.randomUUID()}`,title,stageId:input.stageId,resourceIds};
  return {...state,resources,overrides:{...state.overrides,[person.id]:old?overrides.map(t=>t.id===old.id?task:t):[...overrides,task]}};
}
