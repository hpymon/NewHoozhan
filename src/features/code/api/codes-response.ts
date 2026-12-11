// Normalize the /codes API envelope and statuses without changing /documents.
import { listResponse, unwrapDocument } from "@/features/knowledge/api/documents-mapping";
import type { KnowledgeDocument } from "@/entities/knowledge/model/document";

type Row = Record<string, unknown>;
const asRow = (value: unknown): Row | undefined =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? value as Row : undefined;

function normalizeStatus(value: unknown): unknown {
  if (value === "processing" || value === "queued" || value === "in_progress" || value === "pending") return "pending";
  if (value === "completed" || value === "success" || value === "ready") return "ready";
  if (value === "error" || value === "failed") return "failed";
  return value;
}

export function normalizeCode(raw: unknown): unknown {
  const row = asRow(raw);
  if (!row) return raw;
  const published = asRow(row.published_version);
  const publishedId = row.published_version_id;
  const rootStatus = row.rag_status;
  const normalizedPublished = published
    ? { ...published, rag_status: normalizeStatus(published.rag_status ?? rootStatus) }
    : typeof publishedId === "string" && publishedId
      ? { id: publishedId, version_number: row.version_number ?? 1, approval_status: "approved", rag_status: normalizeStatus(rootStatus) }
      : row.published_version;
  return {
    ...row,
    published_version: normalizedPublished,
    ...(Array.isArray(row.versions) ? { versions: row.versions.map(version => {
      const v = asRow(version);
      return v ? { ...v, rag_status: normalizeStatus(v.rag_status) } : version;
    }) } : {}),
  };
}

// Laravel paginator: { current_page: 1, data: [...], last_page: N }
// Some environments wrap it once more in { data: { data: [...] } }.
export function codeListResponse(raw: unknown, user?: { id: number; name: string }): { items: KnowledgeDocument[]; last: number } {
  if (Array.isArray(raw)) return listResponse(raw.map(normalizeCode), user);
  const envelope = asRow(raw);
  if (!envelope) throw new Error("پاسخ فهرست سورس‌کد معتبر نیست.");
  const page = Array.isArray(envelope.data) ? envelope : asRow(envelope.data) ?? envelope;
  const rows = Array.isArray(page.data) ? page.data : Array.isArray(page.items) ? page.items : undefined;
  if (!rows) throw new Error("آرایه data در پاسخ سرویس سورس‌کد یافت نشد.");
  const meta = asRow(page.meta) ?? page;
  const last = Number(meta.last_page ?? page.last_page ?? 1);
  if (!Number.isSafeInteger(last) || last < 1) throw new Error("اطلاعات صفحه‌بندی سرویس سورس‌کد معتبر نیست.");
  return listResponse({ data: rows.map(normalizeCode), last_page: last }, user);
}

export function unwrapCode(raw: unknown, user?: { id: number; name: string }, newDocument = false): KnowledgeDocument {
  const envelope = asRow(raw);
  const data = envelope ? (asRow(envelope.data) ?? envelope) : raw;
  const item = asRow(data);
  const payload = item ? (asRow(item.code) ?? asRow(item.document) ?? item) : data;
  return unwrapDocument(normalizeCode(payload), user, newDocument);
}
