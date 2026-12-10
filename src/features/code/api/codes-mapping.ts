// The /codes response is independent of /documents. Keep its normalization here.
import type { KnowledgeDocument, RagStatus } from "../../../entities/knowledge/model/document";
import { mapDocument } from "../../knowledge/api/documents-mapping";

type Row = Record<string, unknown>;
const record = (value: unknown): Row | null => value !== null && typeof value === "object" && !Array.isArray(value) ? value as Row : null;
const text = (value: unknown): string => typeof value === "string" || typeof value === "number" ? String(value) : "";
const status = (value: unknown): RagStatus | undefined => value === "ready" || value === "pending" || value === "failed" ? value : undefined;
function version(value: unknown, fallback: string, published: boolean): Row | undefined {
  const v = record(value);
  if (!v && !text(value)) return undefined;
  if (!v) return { id: value, version_number: fallback, status: published ? "published" : "pending" };
  return {
    ...v,
    version_number: v.version_number ?? v.version ?? fallback,
    ...(published ? { is_published: true } : {}),
  };
}
export function mapCode(raw: unknown, user?: { id: number; name: string }, isNew = false): KnowledgeDocument {
  const outer = record(raw);
  if (!outer) throw new Error("ساختار فایل سورس‌کد معتبر نیست.");
  const d = record(outer.code) ?? record(outer.document) ?? outer;
  const publishedRaw = d.published_version ?? d.publishedVersion ?? d.published_version_id ?? d.publishedVersionId;
  const pendingRaw = d.pending_version ?? d.pendingVersion ?? d.pending_version_id ?? d.pendingVersionId;
  const published = version(publishedRaw, text(d.published_version_number ?? d.version_number ?? "1"), true);
  const pending = version(pendingRaw, text(d.pending_version_number ?? d.version_number ?? "1"), false);
  const versions = Array.isArray(d.versions) ? d.versions : [];
  const publishedId = text(d.published_version_id ?? (record(publishedRaw)?.id) ?? (typeof publishedRaw !== "object" ? publishedRaw : undefined));
  const enriched = versions.map(rawVersion => {
    const v = record(rawVersion);
    return v && publishedId && text(v.id) === publishedId ? { ...v, is_published: true } : rawVersion;
  });
  if (published) enriched.push(published);
  if (pending && text(pending.id) !== text(published?.id)) enriched.push(pending);
  const rag = status(record(publishedRaw)?.rag_status ?? record(publishedRaw)?.ragStatus ?? d.rag_status ?? d.ragStatus ?? record(d.current_version)?.rag_status);
  const normalized: Row = {
    ...d,
    title: d.title ?? d.name ?? d.file_name ?? d.original_filename,
    published_version: published,
    pending_version: pending,
    versions: enriched,
    ...(rag ? { rag_status: rag } : {}),
  };
  // The documents mapper expects rag_status on published_version, not on the top-level row.
  if (rag && published) normalized.published_version = { ...published, rag_status: rag };
  const mapped = mapDocument(normalized, user, isNew);
  return rag ? { ...mapped, ragStatus: rag } : mapped;
}
export function codeListResponse(raw: unknown, user?: { id: number; name: string }): { items: KnowledgeDocument[]; last: number } {
  if (Array.isArray(raw)) return { items: raw.map(row => mapCode(row, user)), last: 1 };
  const outer = record(raw);
  if (!outer) throw new Error("فهرست سورس‌کد معتبر نیست.");
  const body = record(outer.data) ?? outer;
  const rows = [body.items, body.data, body.results, outer.items, outer.data].find(Array.isArray);
  if (!Array.isArray(rows)) throw new Error("آرایه فایل‌های سورس‌کد در پاسخ وجود ندارد.");
  const pagination = record(body.meta) ?? record(body.pagination) ?? record(outer.meta) ?? body;
  const lastRaw = pagination.last_page ?? pagination.lastPage ?? pagination.total_pages ?? pagination.totalPages ?? 1;
  const last = Number(lastRaw);
  if (!Number.isSafeInteger(last) || last < 1) throw new Error("صفحه‌بندی سورس‌کد معتبر نیست.");
  return { items: rows.map(row => mapCode(row, user)), last };
}
export function unwrapCode(raw: unknown, user?: { id: number; name: string }, isNew = false): KnowledgeDocument {
  const outer = record(raw);
  if (!outer) throw new Error("جزئیات سورس‌کد معتبر نیست.");
  const data = record(outer.data) ?? outer;
  const row = record(data.code) ?? record(data.document) ?? data;
  return mapCode(data.version && !row.versions ? { ...row, versions: [data.version] } : row, user, isNew);
}
