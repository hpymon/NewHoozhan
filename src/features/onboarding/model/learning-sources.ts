import { getPublished, type KnowledgeDocument } from '../../../entities/knowledge/model/document.ts';
import { codeCases, type CodeScenario } from '../../code/model/code.ts';
import type { LearningResource } from './onboarding.ts';

export interface LearningSourceRef { id: string; version: string }
// Preserve all prior resource aliases for a selected source, and validate the exact current revision or sample commit.
export function bindLearningSources(existing: readonly LearningResource[], refs: readonly LearningSourceRef[], previousIds: readonly string[], docs: readonly KnowledgeDocument[]) {
  const resources=[...existing];
  const ids=new Set<string>();
  for (const ref of refs) {
    const gitKey=ref.id.startsWith('git:') ? ref.id.slice(4) as CodeScenario : undefined;
    const git=gitKey && Object.hasOwn(codeCases,gitKey) ? codeCases[gitKey] : undefined;
    const doc=docs.find(d=>d.id===ref.id);
    if (!(git ? git.commit===ref.version : doc && getPublished(doc)?.v===ref.version)) throw new Error('منابع انتخاب‌شده معتبر نیستند.');
    const matches=(r: LearningResource)=>git ? r.gitKey===gitKey : r.docId===ref.id;
    const prior=previousIds.filter(id=>resources.some(r=>r.id===id && matches(r)));
    if (prior.length) { for(const id of prior) ids.add(id); continue; }
    let resource=resources.find(r=>matches(r) && (git || r.title===doc?.title));
    if (!resource) {
      resource=git && gitKey ? {id:`r-${globalThis.crypto.randomUUID()}`,title:`${git.name} · ${git.file}`,time:'مرور کد',gitKey} : {id:`r-${globalThis.crypto.randomUUID()}`,title:doc?.title??'',time:'مطالعه سند',docId:ref.id};
      resources.push(resource);
    }
    ids.add(resource.id);
  }
  return { resources, resourceIds: [...ids] };
}
