import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { BookOpen, CheckCircle2, ChevronLeft, ChevronRight, Clock3, FileText, FolderOpen, Plus, Search, ShieldCheck } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { getPublished } from "../../../entities/knowledge/model/document";
import { formatNumber } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/shared/ui/dialog";
import { ErrorState, LoadingState } from "@/shared/ui/state";
import { knowledgeRepository } from "../api/repository";
import { KNOWLEDGE_QUERY_KEY } from "../api/knowledge-contract";
import { emptyFilters, pendingVersion, statusLabels, versionStatuses, type CatalogLookups, type DocumentFilters } from "../model/knowledge";
import { DocumentForm } from "./document-form";
import { DocumentDetails, VersionSummary } from "./document-details";
import "./knowledge.css";

const tallQuery = "(min-height: 880px)";
function subscribeHeight(listener: () => void) { const query = window.matchMedia(tallQuery); query.addEventListener("change", listener); return () => query.removeEventListener("change", listener); }
function getTall() { return window.matchMedia(tallQuery).matches; }
function AddDocument({ lookups }: { lookups: CatalogLookups }) {
  const [open, setOpen] = useState(false);
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button variant="primary"><Plus size={19} aria-hidden="true" /> افزودن سند</Button></DialogTrigger><DialogContent title="افزودن سند" description="ثبت منبع دانش برای بررسی مدیر"><DocumentForm lookups={lookups} onDone={() => setOpen(false)} onCancel={() => setOpen(false)} /></DialogContent></Dialog>;
}
export function KnowledgePage() {
  const [filters, setFilters] = useState<DocumentFilters>(emptyFilters);
  const [page, setPage] = useState(0);
  const tall = useSyncExternalStore(subscribeHeight, getTall, () => false);
  const pageSize = tall ? 6 : 4;
  const query = useQuery({ queryKey: [...KNOWLEDGE_QUERY_KEY, filters, page, pageSize], queryFn: ({ signal }) => knowledgeRepository.catalog({ filters, page, pageSize }, signal), placeholderData: keepPreviousData });
  function update<K extends keyof DocumentFilters>(key: K, value: DocumentFilters[K]) { setFilters((previous) => ({ ...previous, [key]: value })); setPage(0); }
  if (query.isPending) return <LoadingState />;
  if (query.isError || !query.data) return <ErrorState onRetry={() => { void query.refetch(); }} />;
  const view = query.data;
  const { total, published, pending } = view.counts;
  return <div className="knowledge-page">
    <header className="knowledge-heading"><div><div className="overline">فضای کاری هوژان · دانش سازمانی</div><h1>مستندات سازمانی</h1><p className="mini">منابع، مشخصات و تاریخچه نسخه‌ها در یک فضای یکپارچه</p></div><AddDocument lookups={view.lookups} /></header>
    <section className="knowledge-banner" aria-label="خلاصه کتابخانه"><div className="knowledge-banner-copy"><span className="knowledge-banner-icon"><BookOpen size={27} aria-hidden="true" /></span><div><h2>دانش معتبر، همیشه در دسترس</h2><p><ShieldCheck size={15} aria-hidden="true" /> فقط نسخه منتشرشده قابل استفاده در پاسخ است.</p><small>{knowledgeRepository.mode === "demo" ? "محیط نمونه · ذخیره محلی، بدون ارسال فایل به سرور" : "کتابخانه سازمانی · داده سرویس"}</small></div></div><div className="knowledge-metrics"><div><FolderOpen size={18} aria-hidden="true" /><strong>{formatNumber(total)}</strong><span>کل منابع</span></div><div><CheckCircle2 size={18} aria-hidden="true" /><strong>{formatNumber(published)}</strong><span>منتشرشده</span></div><div><Clock3 size={18} aria-hidden="true" /><strong>{formatNumber(pending)}</strong><span>در انتظار مدیر</span></div></div></section>
    <section className="card knowledge-list" aria-label="فهرست منابع"><div className="knowledge-list-heading"><h2><FolderOpen size={20} aria-hidden="true" /> فهرست منابع</h2><span className="mini" aria-live="polite">{query.isFetching ? "در حال به‌روزرسانی… · " : ""}{formatNumber(view.total)} نتیجه از {formatNumber(total)} منبع</span></div>
      <div className="knowledge-filters"><label className="knowledge-search"><Search size={18} aria-hidden="true" /><input aria-label="جست‌وجوی منابع" placeholder="عنوان، برچسب یا متن منتشرشده…" value={filters.search} onChange={(e) => update("search", e.target.value)} /></label><select aria-label="فیلتر محصول" value={filters.product} onChange={(e) => update("product", e.target.value)}><option value="all">همه محصولات</option>{view.lookups.products.map((item) => <option key={item}>{item}</option>)}</select><select aria-label="فیلتر وضعیت" value={filters.status} onChange={(e) => update("status", e.target.value)}><option value="all">همه وضعیت‌ها</option>{versionStatuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}</select><Button size="sm" variant="ghost" onClick={() => { setFilters(emptyFilters); setPage(0); }}>پاک‌کردن</Button></div>
      <table className="knowledge-table"><thead><tr><th scope="col">سند و برچسب‌ها</th><th scope="col">محصول</th><th scope="col">ثبت‌کننده</th><th scope="col">نسخه قابل استفاده</th><th scope="col">نسخه در انتظار</th><th scope="col">عملیات</th></tr></thead><tbody>{view.items.map((doc) => <tr key={doc.id}><td><div className="knowledge-document-cell"><span className="knowledge-file"><FileText size={19} aria-hidden="true" /></span><div className="knowledge-document-copy"><strong title={doc.title}>{doc.title}</strong><div className="knowledge-tags" title={doc.tags.join("، ")}>{doc.tags.length ? doc.tags.join(" · ") : "بدون برچسب"}</div></div></div></td><td><span className="pill teal">{doc.product}</span></td><td><strong className="knowledge-truncated" title={doc.uploader}>{doc.uploader}</strong><div className="mini">{doc.kind}</div></td><td><VersionSummary version={getPublished(doc)} /></td><td><VersionSummary version={pendingVersion(doc)} /></td><td><DocumentDetails doc={doc} lookups={view.lookups} /></td></tr>)}</tbody></table>
      {!view.items.length && <div className="knowledge-empty"><Search size={25} aria-hidden="true" /><strong>منبعی با این فیلترها پیدا نشد.</strong><Button size="sm" onClick={() => { setFilters(emptyFilters); setPage(0); }}>نمایش همه منابع</Button></div>}
      <footer className="knowledge-pagination"><span className="mini" aria-live="polite">صفحه {formatNumber(view.page + 1)} از {formatNumber(view.pageCount)} · {formatNumber(view.total)} منبع</span><div className="row"><Button size="sm" disabled={query.isFetching || view.page === 0} onClick={() => setPage(view.page - 1)}><ChevronRight size={16} aria-hidden="true" /> قبلی</Button><Button size="sm" disabled={query.isFetching || view.page + 1 >= view.pageCount} onClick={() => setPage(view.page + 1)}>بعدی <ChevronLeft size={16} aria-hidden="true" /></Button></div></footer>
    </section>
  </div>;
}
