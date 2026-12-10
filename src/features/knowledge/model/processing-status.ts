import type { KnowledgeDocument, RagStatus } from "../../../entities/knowledge/model/document.ts";

export const ragStatuses = ["ready", "pending", "failed"] as const;
export const ragStatusLabels: Record<RagStatus, string> = {
  ready: "پردازش شده", pending: "در حال پردازش", failed: "خطا در پردازش",
};
export const ragStatusClasses: Record<RagStatus, string> = {
  ready: "status-published", pending: "status-pending", failed: "status-rejected",
};
export function countProcessingStatuses(docs: readonly KnowledgeDocument[]): Record<RagStatus, number> {
  const counts = { ready: 0, pending: 0, failed: 0 };
  for (const doc of docs) {
    if (doc.ragStatus !== undefined) counts[doc.ragStatus]++;
  }
  return counts;
}
export function filterProcessingStatus(docs: readonly KnowledgeDocument[], status: string): KnowledgeDocument[] {
  return docs.filter(doc => status === "all" || doc.ragStatus === status);
}
