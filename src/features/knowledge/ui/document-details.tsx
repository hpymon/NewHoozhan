import { useQuery } from "@tanstack/react-query";
import type { KnowledgeRepository } from "../api/knowledge-contract";
import { Eye, FileText, Plus } from "lucide-react";
import { useState } from "react";
import { getPublished, type DocumentVersion, type KnowledgeDocument } from "../../../entities/knowledge/model/document";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/shared/ui/dialog";
import { knowledgeRepository } from "../api/repository";
import { pendingVersion, statusLabels, type CatalogLookups } from "../model/knowledge";
import { DocumentForm } from "./document-form";
import { SourceReferenceLinks } from "./source-reference-links";
import "./knowledge.css";

function Status({ version }: { version: DocumentVersion }) { return <span className={`knowledge-status status-${version.status}`}>{version.status === "pending" ? "در انتظار تایید مدیر" : statusLabels[version.status]}</span>; }
export function VersionSummary({ version, history = false }: { version?: DocumentVersion | undefined; history?: boolean }) {
  return version ? <div className="knowledge-version"><Status version={version} /><small><bdi>v{version.v}</bdi> · {history ? `${version.date} · ${version.note}` : version.status === "published" ? (version.content.trim() ? "متن قابل بازیابی" : "فقط مشخصات") : version.date}</small></div> : <span className="mini">—</span>;
}
export function DocumentDetails({ doc: initialDoc, lookups, history = false, compactDetails = false, repository = knowledgeRepository, loadDetail }: { repository?: KnowledgeRepository; loadDetail?: (id: string, signal?: AbortSignal) => Promise<KnowledgeDocument>; doc: KnowledgeDocument; lookups: CatalogLookups; history?: boolean; compactDetails?: boolean }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"details" | "revision" | string>("details");
  const detail = useQuery({ queryKey: ["knowledge", "document-detail", initialDoc.id], enabled: open && Boolean(loadDetail), queryFn: ({ signal }) => loadDetail ? loadDetail(initialDoc.id, signal) : Promise.resolve(initialDoc) });
  const doc = loadDetail ? detail.data ?? initialDoc : initialDoc;
  const close = () => { setOpen(false); setMode("details"); };
  const published = getPublished(doc), pending = pendingVersion(doc);
  const selected = mode.startsWith("version:") ? doc.versions.find((v) => v.v === mode.slice(8)) : undefined;
  return <Dialog open={open} onOpenChange={(value) => { setOpen(value); setMode("details"); }}>
    <DialogTrigger asChild><Button size="sm" className={history ? undefined : "knowledge-details-action"} aria-label={`${history ? "تاریخچه" : "جزئیات"} ${doc.title}`}>{!history && <Eye size={15} aria-hidden="true" />}{history ? "تاریخچه" : "جزئیات"}</Button></DialogTrigger>
    <DialogContent title={mode === "revision" ? "ثبت نسخه جدید" : doc.title} description={mode === "revision" ? doc.title : `${doc.product}${repository.mode === "demo" ? " · داده نمونه محلی" : ""}`}>
      {loadDetail && detail.isPending ? <p role="status">در حال دریافت جزئیات…</p> : loadDetail && detail.isError ? <div role="alert">دریافت جزئیات ناموفق بود. <Button onClick={() => { void detail.refetch(); }}>تلاش مجدد</Button></div> : mode === "revision" ? <DocumentForm repository={repository} doc={doc} lookups={lookups} onDone={close} onCancel={() => setMode("details")} /> : selected ? <div className="stack">
        <div className="row wrap"><Status version={selected} /><span className="pill"><bdi>v{selected.v}</bdi></span><span className="pill">{selected.date}</span></div>
        <section><h3>شرح تغییرات</h3><p className="doc-body">{selected.note || "—"}</p></section>{doc.description && <section><h3>توضیحات سند</h3><div className="doc-body">{doc.description}</div></section>}{selected.reviewNote && <p className="mini">نظر مدیر: {selected.reviewNote}</p>}{selected.reviewedBy && <p className="mini">بررسی‌کننده: {selected.reviewedBy}{selected.reviewDate && ` · تاریخ بررسی ${selected.reviewDate}`}</p>}
        {selected.filename && <p className="mini">نام فایل: <bdi>{selected.filename}</bdi> {repository.mode === "demo" && " (فایل اصلی ذخیره نشده است)"}</p>}
        <div className="doc-body">{selected.content || "متن قابل نمایش ثبت نشده؛ فقط مشخصات سند موجود است."}</div>
        <SourceReferenceLinks sources={selected.relatedSources ?? []} /><Button onClick={() => setMode("details")}>بازگشت به تاریخچه</Button>
      </div> : <div className="stack">
        <div className="notice"><FileText size={18} aria-hidden="true" /><span>ثبت‌کننده: <b>{doc.uploader}</b>{!compactDetails && <> · نوع: {doc.kind}</>}</span></div>
        {doc.description && <section><h3>توضیحات سند</h3><div className="doc-body">{doc.description}</div></section>}
        <div className={compactDetails ? undefined : "knowledge-version-grid"}><section className="knowledge-detail-card"><h3>نسخه قابل استفاده</h3><VersionSummary version={published} history={history} />{!published && <p className="mini">تا تأیید مدیر در پاسخ‌ها استفاده نمی‌شود.</p>}</section>{!compactDetails && <section className="knowledge-detail-card"><h3>نسخه پیشنهادی</h3><VersionSummary version={pending} history={history} />{!pending && <p className="mini">در انتظار بررسی نیست.</p>}</section>}</div>
        <h3>تاریخچه نسخه‌ها</h3>
        <div className="knowledge-history">{[...doc.versions].reverse().map((version) => <div className="knowledge-history-row" key={version.v}><span className="file-icon"><FileText size={19} aria-hidden="true" /></span><div className="grow"><strong><bdi>v{version.v}</bdi></strong><p className="mini">{version.date} · {version.note}{history && version.reviewNote && ` · ${version.reviewNote}`}</p></div><Status version={version} /><Button size="sm" onClick={() => setMode(`version:${version.v}`)} aria-label={`مشاهده نسخه ${version.v}`}>مشاهده</Button></div>)}</div>
        <div className="knowledge-form-actions"><Button variant="primary" disabled={Boolean(pending)} onClick={() => setMode("revision")}><Plus size={16} aria-hidden="true" /> ثبت نسخه جدید</Button>{pending && <p className="mini">ابتدا منتظر تصمیم مدیر بمانید.</p>}</div>
      </div>}
    </DialogContent>
  </Dialog>;
}
