import { getPublished, normalizeDigits, type DocumentVersion, type KnowledgeDocument } from "../../../entities/knowledge/model/document.ts";
export { getPublished, normalizeDigits, type DocumentVersion, type KnowledgeDocument } from "../../../entities/knowledge/model/document.ts";
export interface DashboardSeed {
  documents: KnowledgeDocument[];
  feedback: { answerId: string; docId: string; version: string; stars: number; reason: string; note: string }[];
  captureCount: number; chatCount: number;
  teamQuestions: { from: string; to: string; status: "open" | "answered" | "closed" }[];
}
export interface PublishedDocument extends Omit<KnowledgeDocument, "versions"> {
  version: DocumentVersion;
}
export interface DashboardData {
  publishedCount: number; captureCount: number; chatCount: number; feedbackCount: number;
  received: number; sent: number; recent: PublishedDocument[];
}
export function buildDashboard(seed: DashboardSeed, team: string): DashboardData {
  const published = seed.documents.flatMap(({ versions, ...doc }) => {
    const version = getPublished({ ...doc, versions });
    return version ? [{ ...doc, version }] : [];
  });
  const recent = [...published].sort((a, b) => normalizeDigits(b.version.date).localeCompare(normalizeDigits(a.version.date), "en")).slice(0, 3);
  return {
    publishedCount: published.length, captureCount: seed.captureCount,
    chatCount: seed.chatCount, feedbackCount: seed.feedback.length,
    received: seed.teamQuestions.filter((q) => q.to === team && q.status === "open").length,
    sent: seed.teamQuestions.filter((q) => q.from === team && q.status === "open").length,
    recent,
  };
}
export const MAX_QUESTION_LENGTH = 2000;
export function validateQuestion(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return "لطفاً سؤال را وارد کن.";
  if (trimmed.length > MAX_QUESTION_LENGTH) return "سؤال حداکثر ۲۰۰۰ کاراکتر است.";
  return undefined;
}
