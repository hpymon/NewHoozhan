import { getPublished, type KnowledgeDocument } from '../../../entities/knowledge/model/document.ts';
import { codeCases } from '../../code/model/code.ts';
import type { SourceReference } from '../../knowledge/model/knowledge.ts';
import type { LearningSourceRef } from './learning-sources.ts';
import type { JourneyState, LearningTask } from './onboarding.ts';

export const gitLearningSources: SourceReference[] = Object.entries(codeCases).map(([key, git]) => ({ id: `git:${key}`, title: `${git.name} · ${git.file}`, product: 'CLC', kind: 'Git', version: git.commit, searchable: true }));
export function learningSourceRefs(state: JourneyState, docs: readonly KnowledgeDocument[], task?: LearningTask): LearningSourceRef[] {
  const refs = (task?.resourceIds ?? []).flatMap(id => {
    const resource = state.resources.find(r => r.id === id);
    if (resource?.gitKey) return [{ id: `git:${resource.gitKey}`, version: codeCases[resource.gitKey].commit }];
    const doc = docs.find(d => d.id === resource?.docId);
    const version = doc && getPublished(doc);
    return doc && version ? [{ id: doc.id, version: version.v }] : [];
  });
  return [...new Map(refs.map(ref => [ref.id, ref])).values()];
}
