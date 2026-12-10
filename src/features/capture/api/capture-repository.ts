import { activeTeamPerson } from "../../session/model/demo-identity.ts";
import { getPublished, type KnowledgeDocument } from "../../../entities/knowledge/model/document.ts";
import { demoKnowledgeRepository } from "../../knowledge/api/knowledge-repository.ts";
import { products, validAttachmentName, type DocumentMeta } from "../../knowledge/model/knowledge.ts";
import { captureQuestions, type CaptureDraft } from "../model/capture.ts";
interface CaptureCatalog { list(): Promise<KnowledgeDocument[]>; addBridgeDocument(doc: KnowledgeDocument): Promise<KnowledgeDocument> }
const modeLabels = { chat: "گفت‌وگو", file: "فایل", task: "متن تسک" } as const;
export function createCaptureRepository(catalog: CaptureCatalog, meta: () => DocumentMeta) {
  return { async save(draft: CaptureDraft): Promise<KnowledgeDocument> {
    const values = draft.values.map((value) => value.trim());
    if (!values[0] || !values[2]) throw new Error("مشکل و راه‌حل را در خلاصه کامل کن.");
    if (values.some((value) => value.length > 2000)) throw new Error("هر بخش خلاصه حداکثر ۲۰۰۰ کاراکتر است.");
    if (!products.some((product) => product === draft.product)) throw new Error("محصول معتبر انتخاب کن.");
    if (draft.attachment && !validAttachmentName(draft.attachment)) throw new Error("نام یا نوع فایل معتبر نیست.");
    const docs = await catalog.list();
    if (!draft.sources.every((source) => docs.some((doc) => doc.id === source.id && getPublished(doc)?.v === source.version))) throw new Error("منابع انتخاب‌شده دیگر معتبر نیستند.");
    const { id, uploader, date } = meta();
    const content = captureQuestions.map(({ label }, index) => values[index] ? `${label}: ${values[index]}` : "").filter(Boolean).join("\n");
    return catalog.addBridgeDocument({ id, title: `تجربه: ${values[0].slice(0, 55)}`, product: draft.product, tags: [values[4] || "تجربه"], uploader, kind: "متن", versions: [{ v: "1.0", status: "pending", date, note: `تجربه ثبت‌شده از ${modeLabels[draft.mode]}`, content, ...(draft.attachment ? { filename: draft.attachment } : {}), relatedSources: [...new Map(draft.sources.map((ref) => [JSON.stringify([ref.id, ref.version]), ref])).values()] }] });
  } };
}
export const captureRepository = createCaptureRepository(demoKnowledgeRepository, () => ({ id: globalThis.crypto.randomUUID(), uploader: activeTeamPerson().name, date: new Intl.DateTimeFormat("fa-IR-u-ca-persian", { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()) }));
