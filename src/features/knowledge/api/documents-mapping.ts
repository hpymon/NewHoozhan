import type { KnowledgeDocument, DocumentVersion } from "../../../entities/knowledge/model/document.ts";
export function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("پاسخ سرویس مستندات معتبر نیست.");
  return value as Record<string, unknown>;
}
const str = (v: unknown, fallback = ""): string => typeof v === "string" ? v : typeof v === "number" ? String(v) : fallback;
export function mapDocument(raw: unknown, currentUser?: { id: number; name: string }, newDocument = false): KnowledgeDocument {
  const d = object(raw);
  const id = str(d.id), title = str(d.title);
  if (!id || !title) throw new Error("شناسه یا عنوان سند در پاسخ موجود نیست.");
  const publishedVersion = d.published_version ?? d.publishedVersion;
  const ragStatus = publishedVersion && typeof publishedVersion === "object" && !Array.isArray(publishedVersion) ? object(publishedVersion).rag_status : undefined;
  const pendingVersion = d.pending_version ?? d.pendingVersion;
  const versions = [...(Array.isArray(d.versions) ? d.versions : []), publishedVersion, d.current_version ?? d.currentVersion, d.latest_version ?? d.latestVersion, pendingVersion].filter(Boolean);
  const mapped = new Map<string, DocumentVersion>();
  const documentState = str(d.review_status ?? d.approval_status ?? d.review_state ?? d.approval_state ?? d.status).trim().toLowerCase().replace(/[ -]/g, "_");
  for (const rawVersion of versions) {
    const v = object(rawVersion);
    const number = str(v.version_number ?? v.version ?? v.v ?? v.id, newDocument ? "1.0" : "");
    const state = str(v.review_status ?? v.approval_status ?? v.review_state ?? v.approval_state ?? v.status ?? (versions.length === 1 ? documentState : undefined)).trim().toLowerCase().replace(/[ -]/g, "_");
    const published = rawVersion === publishedVersion || (str(v.id) !== "" && str(v.id) === str(d.published_version_id)) || v.is_published === true || (state === "approved" && str(v.id) !== "" && str(v.id) === str(d.current_version_id));
    const pending = rawVersion === pendingVersion || (str(v.id) !== "" && str(v.id) === str(d.pending_version_id));
    const status = state === "rejected" ? "rejected" : pending || ["pending", "pending_approval", "pending_review", "awaiting_approval", "awaiting_review", "submitted", "waiting_for_approval"].includes(state) ? "pending" : published || state === "published" ? "published" : state === "archived" || state === "approved" ? "archived" : newDocument ? "pending" : undefined;
    if (!number || !status) continue;
    const date = new Date(str(v.created_at ?? v.date));
    const filename = str(v.original_filename ?? v.original_name ?? v.file_name ?? v.filename);
    if (mapped.has(number) && !pending && !published && !state) continue;
    mapped.set(number, { v: number, status, date: Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("fa-IR-u-ca-persian").format(date) : "—", note: str(v.change_summary ?? v.change_description ?? v.change_note ?? v.change_log ?? v.changelog ?? v.note ?? v.description, "—"), content: str(v.content), ...(filename ? { filename } : {}) });
  }
  // created_by is authoritative; legacy creator data is only used when it is absent.
  const hasCreator = Object.hasOwn(d, "created_by");
  const uploader = hasCreator ? d.created_by : d.creator ?? d.uploader ?? d.uploaded_by ?? d.user;
  const creator = uploader && typeof uploader === "object" && !Array.isArray(uploader) ? object(uploader) : undefined;
  const scalar = str(uploader).trim();
  const uploaderId = str(creator?.id ?? (typeof uploader === "number" || /^\d+$/.test(scalar) ? uploader : undefined) ?? (!hasCreator ? d.created_by_id ?? d.user_id ?? d.uploaded_by_id : undefined)).trim();
  const uploaderName = str(creator?.name).trim() || (typeof uploader === "string" && !/^\d+$/.test(scalar) ? scalar : "");
  const name = uploaderName || (uploaderId && uploaderId === String(currentUser?.id) ? currentUser?.name : undefined) || uploaderId || (newDocument && !hasCreator ? currentUser?.name : undefined) || "—";
  const description = str(d.description);
  const folder = d.folder && typeof d.folder === "object" && !Array.isArray(d.folder) ? object(d.folder) : undefined;
  const folderId = str(d.folder_id ?? folder?.id);
  if (!mapped.size && (newDocument || ["pending", "pending_approval", "pending_review", "awaiting_approval", "awaiting_review", "submitted", "waiting_for_approval"].includes(documentState))) {
    const date = new Date(str(d.created_at));
    mapped.set("1.0", { v: "1.0", status: "pending", date: Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("fa-IR-u-ca-persian").format(date) : "—", note: "—", content: "" });
  }
  if (newDocument && ![...mapped.values()].some(v => v.status === "pending" || v.status === "rejected")) {
    const first = [...mapped.values()][0];
    mapped.clear();
    mapped.set(first?.v ?? "1.0", { ...(first ?? { v: "1.0", date: "—", note: "—", content: "" }), status: "pending" });
  }
  return { id, title, product: str(folder?.name ?? d.product, "—"), ...(folderId ? { folderId } : {}), tags: Array.isArray(d.tags) ? d.tags.filter((t): t is string => typeof t === "string") : [], uploader: name, ...(uploaderId ? { createdById: uploaderId } : {}), ...(description ? { description } : {}), ...(ragStatus === "ready" || ragStatus === "pending" || ragStatus === "failed" ? { ragStatus } : {}), kind: str(d.kind ?? d.mime_type, "—"), versions: [...mapped.values()] };
}
export function unwrapDocument(raw: unknown, currentUser?: { id: number; name: string }, newDocument = false) { const body = object(raw); const payload = object(body.data ?? body); const doc = object(payload.document ?? payload); return mapDocument(payload.document && payload.version && !doc.versions ? { ...doc, versions: [payload.version] } : doc, currentUser, newDocument); }
export function listResponse(raw: unknown, currentUser?: { id: number; name: string }) {
  if (Array.isArray(raw)) return { items: raw.map((item) => mapDocument(item, currentUser)), last: 1 };
  const body = object(raw);
  const envelope = Array.isArray(body.data) ? body : object(body.data ?? body);
  if (!Array.isArray(envelope.data)) throw new Error("فهرست مستندات معتبر نیست.");
  const meta = envelope.meta ? object(envelope.meta) : envelope;
  const last = Number(meta.last_page ?? 1);
  if (!Number.isSafeInteger(last) || last < 1) throw new Error("صفحه‌بندی مستندات معتبر نیست.");
  return { items: envelope.data.map((item) => mapDocument(item, currentUser)), last };
}

// The member endpoint returns only active members of the selected organization.
export function mapCreatorNames(raw: unknown): Map<string, string> {
  const rows = Array.isArray(raw) ? raw : object(raw).data;
  if (!Array.isArray(rows)) throw new Error("فهرست اعضا معتبر نیست.");
  const names = new Map<string, string>();
  for (const row of rows) {
    const member = object(row);
    const id = str(member.id).trim(), name = str(member.name).trim();
    if (id && name) names.set(id, name);
  }
  return names;
}
export function withCreatorName(doc: KnowledgeDocument, names: ReadonlyMap<string, string>): KnowledgeDocument {
  if (!doc.createdById || doc.uploader !== doc.createdById) return doc;
  const name = names.get(doc.createdById);
  return name ? { ...doc, uploader: name } : doc;
}
