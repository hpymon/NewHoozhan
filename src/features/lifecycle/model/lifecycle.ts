import { getPublished, type DocumentVersion, type KnowledgeDocument } from "../../../entities/knowledge/model/document.ts";
import { pendingVersion } from "../../knowledge/model/knowledge.ts";

export interface LifecycleView {
  counts: { active: number; pending: number; rejected: number };
  rows: { doc: KnowledgeDocument; active: DocumentVersion | undefined; pending: DocumentVersion | undefined }[];
}

// Like V24, active and pending count documents, while rejected counts revisions.
export function buildLifecycle(docs: readonly KnowledgeDocument[]): LifecycleView {
  const counts = { active: 0, pending: 0, rejected: 0 };
  const rows = docs.map((doc) => {
    const active = getPublished(doc), pending = pendingVersion(doc);
    if (active) counts.active++;
    if (pending) counts.pending++;
    counts.rejected += doc.versions.filter((version) => version.status === "rejected").length;
    return { doc, active, pending };
  });
  return { counts, rows };
}
