export interface DocumentVersion {
  v: string; status: "published" | "pending" | "archived" | "rejected";
  date: string; note: string; content: string; filename?: string; reviewNote?: string; reviewedBy?: string; reviewDate?: string; relatedSources?: { id: string; version: string }[];
}
export type RagStatus = "ready" | "pending" | "failed";
export interface KnowledgeDocument {
  id: string; title: string; product: string; tags: string[];
  uploader: string; kind: string; versions: DocumentVersion[];
  createdById?: string; folderId?: string; description?: string; ragStatus?: RagStatus;
}
export function getPublished(doc: KnowledgeDocument): DocumentVersion | undefined {
  let latest: DocumentVersion | undefined;
  for (const version of doc.versions) {
    if (version.status === "published" && (!latest || normalizeDigits(version.date) >= normalizeDigits(latest.date))) {
      latest = version;
    }
  }
  return latest;
}
export function normalizeDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => String(digit.charCodeAt(0) - (digit >= "۰" ? 0x06f0 : 0x0660)));
}
