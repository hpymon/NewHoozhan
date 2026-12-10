export interface ActiveQuiz { id: string; pathId: string; documentIds: readonly string[] }
export const activeQuizKey = (organizationId: number, userId: number) => ["assessment", organizationId, userId, "active"] as const;
export const quizStatusKey = (organizationId: number, userId: number, quizId: string | undefined) => ["assessment", organizationId, userId, "status", quizId] as const;
export function assessmentDocumentIds(tasks: readonly { resourceIds: readonly string[] }[], resources: readonly { id: string; docId?: string }[]): string[] {
  const assigned = new Set(tasks.flatMap(task => [...task.resourceIds]));
  return [...new Set(resources.flatMap(resource => assigned.has(resource.id) && resource.docId?.trim() ? [resource.docId] : []))].sort();
}
export function matchesQuiz(quiz: ActiveQuiz | null | undefined, pathId: string, documentIds: readonly string[]): quiz is ActiveQuiz {
  return !!quiz && quiz.pathId === pathId && quiz.documentIds.length === documentIds.length && quiz.documentIds.every((id, index) => id === documentIds[index]);
}

// Quiz creation needs the RAG version IDs, not the learning resource's document IDs.
// Read current metadata only for assessment, without changing shared document mapping.
function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}
function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
function documentPage(raw: unknown): { rows: unknown[]; last: number } {
  if (Array.isArray(raw)) return { rows: raw, last: 1 };
  const root = record(raw);
  const envelope = Array.isArray(root?.data) ? root : record(root?.data);
  if (!envelope || !Array.isArray(envelope.data)) throw new Error("فهرست مستندات برای ارزیابی معتبر نیست.");
  const meta = record(envelope.meta);
  const last = meta?.last_page ?? envelope.last_page ?? 1;
  if (typeof last !== "number" || !Number.isSafeInteger(last) || last < 1) throw new Error("صفحه‌بندی مستندات برای ارزیابی معتبر نیست.");
  return { rows: envelope.data, last };
}
export async function resolveAssessmentVersionIds(documentIds: readonly string[], loadPage: (page: number) => Promise<unknown>): Promise<string[]> {
  const ids = new Set(documentIds.map(id => id.trim()).filter(Boolean));
  if (!ids.size) throw new Error("برای ساخت آزمون، مسیر یادگیری باید منبع مستند داشته باشد.");
  const docs = new Map<string, Record<string, unknown>>();
  for (let page = 1, last = 1; page <= last; page++) {
    const result = documentPage(await loadPage(page));
    last = result.last;
    for (const row of result.rows) {
      const doc = record(row);
      const id = text(doc?.id);
      if (doc && ids.has(id)) docs.set(id, doc);
    }
    if (docs.size === ids.size) break;
  }
  const versions = new Set<string>();
  const problems: string[] = [];
  for (const id of ids) {
    const doc = docs.get(id);
    const name = text(doc?.title) || id;
    if (!doc) { problems.push(`«${name}»: سند یافت نشد یا در دسترس نیست.`); continue; }
    const versionId = text(doc.published_version_id);
    if (!versionId) { problems.push(`«${name}»: نسخه منتشرشده ندارد.`); continue; }
    const published = record(doc.published_version);
    if (published && text(published.id) && text(published.id) !== versionId) {
      problems.push(`«${name}»: اطلاعات نسخه منتشرشده ناسازگار است.`); continue;
    }
    const status = published?.rag_status;
    if (status !== "ready") {
      const message = status === "pending" ? "در حال پردازش است." : status === "failed" ? "خطا در پردازش دارد." : "وضعیت پردازش مشخص نیست.";
      problems.push(`«${name}»: ${message}`); continue;
    }
    versions.add(versionId);
  }
  // Never silently drop a missing/unready document or fall back to doc.id.
  if (problems.length) throw new Error(`ایجاد آزمون ممکن نیست. ${problems.join(" ")}`);
  return [...versions].sort();
}
