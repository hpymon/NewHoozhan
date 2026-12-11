// Code-only API repository. Knowledge /docs remains unchanged.
// Verify /codes mutation endpoints against the backend contract before production use.
import { apiClient } from "@/shared/api/client";
import { useAuthStore } from "@/features/session/model/auth-store";
import { getPublished, type KnowledgeDocument } from "@/entities/knowledge/model/document";
import { filterDocuments, pageDocuments, pendingVersion, type DocumentInput, type VersionInput, type FolderOption } from "@/features/knowledge/model/knowledge";
import type { KnowledgeRepository } from "@/features/knowledge/api/knowledge-contract";
import { validateCodeAttachment } from "./code-upload-validation";
import { mapCreatorNames } from "@/features/knowledge/api/documents-mapping";
import { codeListResponse, unwrapCode } from "./codes-response";
import { appendFolder, filterFolder, folderLookups, mapFolders, withFolderName } from "@/features/knowledge/api/folders-mapping";
const base = "/v1/codes";
const currentUser = () => useAuthStore.getState().session?.user;
// Keep just-created metadata until the list/detail endpoint supplies authoritative versions.
const recent = new Map<string, KnowledgeDocument>();
function scope(id: string) { const { session, organizationId } = useAuthStore.getState(); return `${session?.user.id}:${organizationId}:${id}`; }
function reconcile(doc: KnowledgeDocument): KnowledgeDocument {
  const key = scope(doc.id), created = recent.get(key);
  if (!created) return doc;
  if (doc.versions.some(v => v.status === "pending" || v.status === "rejected" || v.status === "published")) { recent.delete(key); return doc; }
  return { ...doc, versions: created.versions };
}
function headers() {
  return { "X-Organization-ID": "1" };
}
function upload(filename: string, file?: File) {
  if (!file) throw new Error("انتخاب فایل برای ثبت سند الزامی است.");
  if (filename !== file.name) throw new Error("فایل انتخاب‌شده با مشخصات ثبت‌شده مطابقت ندارد.");
  const problem = validateCodeAttachment(file);
  if (problem) throw new Error(problem);
  const body = new FormData();
  body.set("file", file);
  return body;
}

// Only the source-code upload uses this endpoint. The shared DocumentForm
// calls codesRepository.add(); the Knowledge /docs repository stays unchanged.
async function createCode(input: DocumentInput, file?: File): Promise<KnowledgeDocument> {
  const body = upload(input.filename, file);
  body.set("title", input.title.trim());
  body.set("description", input.content.trim());
  if (input.product.trim()) appendFolder(body, input.product);
  // Axios sets the multipart boundary automatically for FormData. The shared
  // apiClient adds Authorization: Bearer <token> and X-Organization-ID: 1.
  const { data } = await apiClient.post<unknown>("/v1/codes", body, { headers: headers() });
  const doc = {
    ...unwrapCode(data, currentUser(), true),
    ...(input.product.trim() ? { folderId: input.product } : {}),
  };
  recent.set(scope(doc.id), doc);
  return doc;
}
export const codesRepository: KnowledgeRepository & { detail(id: string, signal?: AbortSignal): ReturnType<typeof getDetail>; snapshot(signal?: AbortSignal): Promise<KnowledgeDocument[]>; folders(signal?: AbortSignal): Promise<FolderOption[]>; creatorNames(signal?: AbortSignal): Promise<Map<string, string>>; remove(id: string): Promise<void> } = {
  mode: "http",
  async catalog({ filters, page, pageSize }, signal) {
    const [snapshot, folders] = await Promise.all([loadSnapshot(signal), loadFolders(signal)]);
    const docs = snapshot.map(doc => withFolderName(doc, folders));
    return { ...pageDocuments(filterDocuments(filterFolder(docs, filters.product), { ...filters, product: "all" }), page, pageSize), lookups: folderLookups(folders), counts: { total: docs.length, published: docs.filter(getPublished).length, pending: docs.filter(pendingVersion).length } };
  },
  snapshot: loadSnapshot,
  async creatorNames(signal?: AbortSignal) {
    return mapCreatorNames((await apiClient.get<unknown>("/v1/members", { headers: headers(), ...(signal ? { signal } : {}) })).data);
  },
  folders: loadFolders,
  detail: getDetail,
  async sources() { return []; },
  add: createCode,
  async remove(id: string) {
    const key = scope(id);
    await apiClient.delete(`${base}/${encodeURIComponent(id)}`, { headers: headers() });
    recent.delete(key);
  },
  async revise(id: string, input: VersionInput, file?: File) {
    await apiClient.post(`${base}/${encodeURIComponent(id)}/versions`, upload(input.filename, file), { headers: headers() });
    return getDetail(id);
  },
};
async function loadFolders(signal?: AbortSignal): Promise<FolderOption[]> {
  return mapFolders((await apiClient.get<unknown>("/v1/folders", { headers: headers(), ...(signal ? { signal } : {}) })).data);
}
async function loadSnapshot(signal?: AbortSignal): Promise<KnowledgeDocument[]> {
    const h = headers();
    const listed = new Map<string, KnowledgeDocument>();
    let last = 1;
    for (let index = 1; index <= last; index++) {
      const result = codeListResponse((await apiClient.get<unknown>(base, { headers: h, params: { page: index }, ...(signal ? { signal } : {}) })).data, currentUser());
      for (const doc of result.items) listed.set(doc.id, doc);
      last = result.last;
    }
    const docs = [...listed.values()].map(reconcile);
    for (const [key, doc] of recent) {
      if (key === scope(doc.id) && !listed.has(doc.id)) docs.push(doc);
    }
    return docs;
}
async function getDetail(id: string, signal?: AbortSignal): Promise<KnowledgeDocument> {
  return reconcile(unwrapCode((await apiClient.get<unknown>(`${base}/${encodeURIComponent(id)}`, { headers: headers(), ...(signal ? { signal } : {}) })).data, currentUser()));
}
