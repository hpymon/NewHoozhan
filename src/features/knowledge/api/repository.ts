import { demoKnowledgeRepository } from "./knowledge-repository";
import type { KnowledgeRepository } from "./knowledge-contract";
// Composition root. After real authentication and endpoint integration, replace
// this binding with createPhpKnowledgeRepository(). UI/query hooks stay unchanged.
export const knowledgeRepository: KnowledgeRepository = demoKnowledgeRepository;
