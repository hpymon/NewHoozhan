import type { DocumentVersion, KnowledgeDocument } from "../../../entities/knowledge/model/document.ts";
import type { ChatFeedback } from "../../chat/model/chat.ts";

type ReportFeedback = Pick<ChatFeedback, "docId" | "version" | "stars" | "reason">;
export interface ReportRow {
  doc: KnowledgeDocument;
  version: string;
  revision: DocumentVersion | undefined;
  count: number;
  average: number;
}
export interface KnowledgeReport {
  metrics: { average: number | null; total: number; good: number; bad: number; satisfaction: number | null };
  distribution: { stars: number; count: number }[];
  lowCount: number;
  reasons: { name: string; count: number }[];
  rows: ReportRow[];
}
function average(sum: number, count: number): number { return Number((sum / count).toFixed(1)); }

// V24: good = 4/5 stars, bad = 1/2 stars, reasons include all ratings <= 3.
// A missing reference still contributes to the overall metrics, never to another version.
export function buildKnowledgeReport(docs: readonly KnowledgeDocument[], feedback: readonly ReportFeedback[]): KnowledgeReport {
  const distribution = [5, 4, 3, 2, 1].map((stars) => ({ stars, count: 0 }));
  const reasons = new Map<string, number>();
  const groups = new Map<string, Map<string, { count: number; sum: number }>>();
  let sum = 0, good = 0, bad = 0, lowCount = 0;
  for (const item of feedback) {
    sum += item.stars;
    const bucket = distribution.find((entry) => entry.stars === item.stars);
    if (bucket) bucket.count++;
    if (item.stars >= 4) good++;
    if (item.stars <= 2) bad++;
    if (item.stars <= 3) {
      lowCount++;
      if (item.reason) reasons.set(item.reason, (reasons.get(item.reason) ?? 0) + 1);
    }
    if (item.docId !== null && item.version !== null) {
      let versions = groups.get(item.docId);
      if (!versions) { versions = new Map(); groups.set(item.docId, versions); }
      const row = versions.get(item.version) ?? { count: 0, sum: 0 };
      row.count++;
      row.sum += item.stars;
      versions.set(item.version, row);
    }
  }
  const rows = docs.flatMap((doc) => [...(groups.get(doc.id) ?? new Map<string, { count: number; sum: number }>())].map(([version, row]) => ({
    doc, version, revision: doc.versions.find((item) => item.v === version), count: row.count, average: average(row.sum, row.count),
  }))).sort((a, b) => b.count - a.count);
  const total = feedback.length;
  return {
    metrics: { average: total ? average(sum, total) : null, total, good, bad, satisfaction: total ? Math.round(good / total * 100) : null },
    distribution, lowCount, reasons: [...reasons].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count), rows,
  };
}

export function reportPageSize(height: number): number { return height < 790 ? 3 : height < 960 ? 5 : 7; }
export function paginateReport<T>(items: readonly T[], requestedPage: number, size: number) {
  const pageSize = Math.max(1, Math.floor(size));
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.max(0, Math.min(pageCount - 1, Math.floor(requestedPage)));
  return { rows: items.slice(page * pageSize, (page + 1) * pageSize), page, pageCount, total: items.length };
}
