import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, CircleAlert, ChevronLeft, ChevronRight, Clock3, FileText, FolderOpen, Plus, Search, Trash2, BookOpen, ShieldCheck } from "lucide-react";
import { useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { toApiError } from "@/shared/api/client";
import type { KnowledgeDocument } from "../../../entities/knowledge/model/document";
import { useAuthStore } from "@/features/session/model/auth-store";
import { workspaceRoleFor } from "@/features/session/model/workspace-role";
import { withCreatorName } from "../api/documents-mapping";
import { formatNumber } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/shared/ui/dialog";
import { ErrorState, LoadingState } from "@/shared/ui/state";
import { documentsRepository as knowledgeRepository } from "../api/documents-repository";
import { KNOWLEDGE_QUERY_KEY } from "../api/knowledge-contract";
import { filterDocuments, pageDocuments, emptyFilters, type CatalogLookups, type DocumentFilters } from "../model/knowledge";
import { DocumentForm } from "./document-form";
import { DocumentDetails } from "./document-details";
import { countProcessingStatuses, filterProcessingStatus, ragStatuses, ragStatusLabels, ragStatusClasses } from "../model/processing-status";
import { filterFolder, folderLookups, withFolderName } from "../api/folders-mapping";
import "./knowledge.css";

const tallQuery = "(min-height: 880px)";
function subscribeHeight(listener: () => void) { const query = window.matchMedia(tallQuery); query.addEventListener("change", listener); return () => query.removeEventListener("change", listener); }
function getTall() { return window.matchMedia(tallQuery).matches; }
function AddDocument({ lookups }: { lookups: CatalogLookups }) {
  const [open, setOpen] = useState(false);
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button variant="primary"><Plus size={19} aria-hidden="true" /> افزودن سند</Button></DialogTrigger><DialogContent title="افزودن سند" description="فایل و مشخصات سند جدید را وارد کنید."><DocumentForm repository={knowledgeRepository} lookups={lookups} onDone={() => setOpen(false)} onCancel={() => setOpen(false)} /></DialogContent></Dialog>;
}
// Shared catalog content: the /docs route and source-code upload tab use
// the same report, upload dialog, table, filters and document actions.
export function KnowledgeDocumentsPanel({ embedded = false }: { embedded?: boolean }) {
  const [filters, setFilters] = useState<DocumentFilters>(emptyFilters);
  const [page, setPage] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState<KnowledgeDocument | null>(null);
  const deleteTriggerRef = useRef<HTMLButtonElement | null>(null);
  const cancelDeleteRef = useRef<HTMLButtonElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const tall = useSyncExternalStore(subscribeHeight, getTall, () => false);
  const pageSize = tall ? 6 : 4;
  const organizationId = useAuthStore(s => s.organizationId);
  const userId = useAuthStore(s => s.session?.user.id);
  const role = useAuthStore(s => workspaceRoleFor(s.session, s.organizationId));
  const queryKey = [...KNOWLEDGE_QUERY_KEY, organizationId, userId] as const;
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey, queryFn: ({ signal }) => knowledgeRepository.snapshot(signal), staleTime: 30_000 });
  const foldersQuery = useQuery({ queryKey: ["knowledge-folders", organizationId, userId], queryFn: ({ signal }) => knowledgeRepository.folders(signal), staleTime: 30_000 });
  const needsCreatorNames = query.data?.some(doc => doc.createdById && doc.uploader === doc.createdById) ?? false;
  const creatorsQuery = useQuery({ queryKey: ["knowledge-creator-names", organizationId, userId], queryFn: ({ signal }) => knowledgeRepository.creatorNames(signal), enabled: role === "manager" && needsCreatorNames, staleTime: 60_000, retry: false });
  const deletion = useMutation({
    mutationFn: ({ id }: { id: string; key: typeof queryKey }) => knowledgeRepository.remove(id),
    onSuccess: async (_, { id, key }) => {
      await queryClient.cancelQueries({ queryKey: key, exact: true });
      queryClient.setQueryData<KnowledgeDocument[]>(key, previous => previous?.filter(doc => doc.id !== id));
      setDeleteTarget(null);
      toast.success("سند حذف شد.");
      await queryClient.invalidateQueries({ queryKey: key, exact: true });
    },
    onError: error => toast.error(`حذف سند ناموفق بود. ${toApiError(error).message}`),
  });
  function openDeleteDialog(doc: KnowledgeDocument, trigger: HTMLButtonElement) {
    if (deletion.isPending) return;
    deletion.reset();
    deleteTriggerRef.current = trigger;
    setDeleteTarget(doc);
  }
  function closeDeleteDialog() {
    if (deletion.isPending) return;
    setDeleteTarget(null);
    deletion.reset();
  }
  function confirmDelete() {
    if (!deleteTarget || deletion.isPending) return;
    deletion.mutate({ id: deleteTarget.id, key: queryKey });
  }
  function update<K extends keyof DocumentFilters>(key: K, value: DocumentFilters[K]) { setFilters((previous) => ({ ...previous, [key]: value })); setPage(0); }
  if (query.isPending) return <LoadingState />;
  if (query.isError || !query.data) return <ErrorState onRetry={() => { void query.refetch(); }} />;
  const folders = foldersQuery.data ?? [];
  const docs = query.data.map(doc => {
    const named = creatorsQuery.data ? withCreatorName(doc, creatorsQuery.data) : doc;
    return withFolderName(named, folders);
  });
  const selectedFolder = folders.some(folder => folder.id === filters.product) ? filters.product : "all";
  const view = { ...pageDocuments(filterProcessingStatus(filterDocuments(filterFolder(docs, selectedFolder), { ...filters, product: "all", status: "all" }), filters.status), page, pageSize), lookups: folderLookups(folders) };
  const total = docs.length;
  const counts = countProcessingStatuses(docs);
  const published = docs.filter(doc => doc.versions.some(version => version.status === "published")).length;
  const pending = docs.filter(doc => doc.versions.some(version => version.status === "pending")).length;
  return <div className={`knowledge-page${embedded ? " knowledge-embedded" : ""}`}>
    <header className="knowledge-heading"><div>{embedded ? <h2 ref={headingRef} tabIndex={-1}>اسناد و فایل‌ها</h2> : <h1 ref={headingRef} tabIndex={-1}>مستندات سازمانی</h1>}</div><AddDocument lookups={view.lookups} /></header>
    <section className="knowledge-stats" aria-label="خلاصه کتابخانه">{([{ icon: CheckCircle2, label: ragStatusLabels.ready, value: counts.ready, tone: "teal" }, { icon: Clock3, label: ragStatusLabels.pending, value: counts.pending, tone: "gold" }, { icon: CircleAlert, label: ragStatusLabels.failed, value: counts.failed, tone: "red" }]).map(({ icon: Icon, label, value, tone }) => <div key={label} className="card knowledge-stat"><div><strong>{formatNumber(value)}</strong><p>{label}</p></div><span className={`icon-bg knowledge-${tone}`}><Icon size={25} aria-hidden="true" /></span></div>)}</section>
    {!embedded && <section className="knowledge-banner" aria-label="خلاصه مستندات سازمانی"><div className="knowledge-banner-copy"><span className="knowledge-banner-icon"><BookOpen size={27} aria-hidden="true" /></span><div><h2>دانش معتبر، همیشه در دسترس</h2><p><ShieldCheck size={15} aria-hidden="true" /> فقط نسخه منتشرشده قابل استفاده در پاسخ است.</p><small>{knowledgeRepository.mode === "demo" ? "محیط نمونه · ذخیره محلی، بدون ارسال فایل به سرور" : "مستندات سازمانی · داده سرویس"}</small></div></div><div className="knowledge-metrics"><div><FolderOpen size={18} aria-hidden="true" /><strong>{formatNumber(total)}</strong><span>کل منابع</span></div><div><CheckCircle2 size={18} aria-hidden="true" /><strong>{formatNumber(published)}</strong><span>منتشرشده</span></div><div><Clock3 size={18} aria-hidden="true" /><strong>{formatNumber(pending)}</strong><span>در انتظار مدیر</span></div></div></section>}
    <section className="card knowledge-list" aria-label="فهرست منابع"><div className="knowledge-list-heading"><h2><FolderOpen size={20} aria-hidden="true" /> فهرست منابع</h2><span className="mini" aria-live="polite">{query.isFetching ? "در حال به‌روزرسانی… · " : ""}{formatNumber(view.total)} نتیجه از {formatNumber(total)} منبع</span></div>
      <div className="knowledge-filters"><label className="knowledge-search"><Search size={18} aria-hidden="true" /><input aria-label="جست‌وجوی منابع" placeholder="عنوان یا متن منتشرشده…" value={filters.search} onChange={(e) => update("search", e.target.value)} /></label><select aria-label="فیلتر محصول" value={selectedFolder} disabled={!foldersQuery.data} onChange={(e) => update("product", e.target.value)}><option value="all">همه محصولات</option>{folders.map(folder => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</select><select aria-label="فیلتر وضعیت" value={filters.status} onChange={(e) => update("status", e.target.value)}><option value="all">همه وضعیت‌ها</option>{ragStatuses.map((status) => <option key={status} value={status}>{ragStatusLabels[status]}</option>)}</select><Button size="sm" variant="ghost" onClick={() => { setFilters(emptyFilters); setPage(0); }}>پاک‌کردن</Button></div>
      {foldersQuery.isError && <p className="mini" role="alert">دریافت محصولات ناموفق بود. <Button size="sm" onClick={() => { void foldersQuery.refetch(); }}>تلاش مجدد</Button></p>}
      {foldersQuery.isPending && <p className="mini" role="status">در حال دریافت محصولات…</p>}
      {foldersQuery.isSuccess && !folders.length && <p className="mini">محصولی برای این سازمان تعریف نشده است.</p>}
      <table className="knowledge-table"><thead><tr><th scope="col">سند</th><th scope="col">محصول</th><th scope="col">ثبت‌کننده</th><th scope="col">وضعیت پردازش</th><th scope="col">عملیات</th></tr></thead><tbody>{view.items.map((doc) => <tr key={doc.id}><td><div className="knowledge-document-cell"><span className="knowledge-file"><FileText size={19} aria-hidden="true" /></span><div className="knowledge-document-copy"><strong title={doc.title}>{doc.title}</strong></div></div></td><td><span className="pill teal">{doc.product}</span></td><td><strong className="knowledge-truncated" title={doc.uploader}>{doc.uploader}</strong></td><td>{doc.ragStatus ? <span className={`knowledge-status ${ragStatusClasses[doc.ragStatus]}`}>{ragStatusLabels[doc.ragStatus]}</span> : <span className="mini">—</span>}</td><td><div className="knowledge-row-actions"><DocumentDetails repository={knowledgeRepository} loadDetail={knowledgeRepository.detail} doc={doc} lookups={view.lookups} /><Button size="sm" className="knowledge-delete" aria-label={`حذف سند ${doc.title}`} disabled={deletion.isPending} onClick={(event) => openDeleteDialog(doc, event.currentTarget)}><Trash2 size={15} aria-hidden="true" />{deletion.isPending && deletion.variables?.id === doc.id ? "در حال حذف…" : "حذف"}</Button></div></td></tr>)}</tbody></table>
      {!view.items.length && <div className="knowledge-empty"><Search size={25} aria-hidden="true" /><strong>منبعی با این فیلترها پیدا نشد.</strong><Button size="sm" onClick={() => { setFilters(emptyFilters); setPage(0); }}>نمایش همه منابع</Button></div>}
      <footer className="knowledge-pagination"><span className="mini" aria-live="polite">صفحه {formatNumber(view.page + 1)} از {formatNumber(view.pageCount)} · {formatNumber(view.total)} منبع</span><div className="row"><Button size="sm" disabled={query.isFetching || view.page === 0} onClick={() => setPage(view.page - 1)}><ChevronRight size={16} aria-hidden="true" /> قبلی</Button><Button size="sm" disabled={query.isFetching || view.page + 1 >= view.pageCount} onClick={() => setPage(view.page + 1)}>بعدی <ChevronLeft size={16} aria-hidden="true" /></Button></div></footer>
    </section>
    <DialogPrimitive.Root open={deleteTarget !== null} onOpenChange={(open) => { if (!open) closeDeleteDialog(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="dialog-overlay" />
        <DialogPrimitive.Content
          className="dialog-content knowledge-delete-dialog"
          dir="rtl"
          onOpenAutoFocus={(event) => { event.preventDefault(); cancelDeleteRef.current?.focus(); }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const trigger = deleteTriggerRef.current;
            if (trigger?.isConnected && !trigger.disabled) trigger.focus();
            else headingRef.current?.focus();
          }}
          onEscapeKeyDown={(event) => { if (deletion.isPending) event.preventDefault(); }}
          onPointerDownOutside={(event) => event.preventDefault()}
        >
          <span className="knowledge-delete-dialog-icon"><Trash2 size={26} aria-hidden="true" /></span>
          <DialogPrimitive.Title className="knowledge-delete-dialog-title">حذف سند</DialogPrimitive.Title>
          <DialogPrimitive.Description className="knowledge-delete-dialog-description">
            آیا از حذف این سند مطمئن هستید؟
          </DialogPrimitive.Description>
          <div className="knowledge-delete-dialog-document"><FileText size={20} aria-hidden="true" /><strong>{deleteTarget?.title}</strong></div>
          <p className="knowledge-delete-dialog-note">پس از حذف، سند از فهرست منابع خارج خواهد شد.</p>
          {deletion.isError && <p className="knowledge-error" role="alert">حذف سند ناموفق بود. {toApiError(deletion.error).message}</p>}
          <div className="knowledge-delete-dialog-actions">
            <button ref={cancelDeleteRef} type="button" className="btn secondary" disabled={deletion.isPending} onClick={closeDeleteDialog}>انصراف</button>
            <Button className="knowledge-delete-confirm" disabled={deletion.isPending} onClick={confirmDelete}>
              <Trash2 size={17} aria-hidden="true" />{deletion.isPending ? "در حال حذف…" : "حذف سند"}
            </Button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  </div>;
}

// Route-level wrapper; no permissions are imposed on the shared catalog itself.
export function KnowledgePage() {
  return <KnowledgeDocumentsPanel />;
}
