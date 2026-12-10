import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Clock3, FileText, GitBranch, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { codeCases } from "@/features/code/model/code";
import { demoKnowledgeRepository } from "@/features/knowledge/api/knowledge-repository";
import { CATALOG_SNAPSHOT_KEY } from "@/features/knowledge/ui/source-reference-links";
import { buildLifecycle } from "@/features/lifecycle/model/lifecycle";
import { ReportMetric } from "@/features/reports/ui/report-primitives";
import { formatNumber as fmt } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/shared/ui/dialog";
import { ErrorState, LoadingState } from "@/shared/ui/state";
import { ReviewDialog } from "./review-dialog";
import "@/features/reports/ui/reports.css";
import "./approvals.css";

function GitVersions() {
  return <section className="card pad approvals-panel" aria-label="مراجع نسخه Git"><header className="card-head"><div><h2 className="row"><GitBranch size={19} aria-hidden="true"/> مراجع نسخه Git</h2><p className="mini">مرور تغییرات کد و مشاهده مرجع Commit برای آموزش نیروها</p></div><span className="pill approval-waiting">مخزن واقعی متصل نیست</span></header>
    <div className="approval-git-grid">{Object.values(codeCases).map(git => <article className="card pad approval-git-card" key={git.commit}><span className="icon-bg purple"><GitBranch size={21} aria-hidden="true"/></span><h3>{git.name}</h3><p className="mini"><bdi>{git.file}</bdi></p><div className="row wrap"><span className="pill purple"><bdi>Commit {git.commit}</bdi></span><span className="pill">نمونه</span></div>
      <Dialog><DialogTrigger asChild><Button aria-label={`مشاهده نسخه ${git.name}`}>مشاهده نسخه</Button></DialogTrigger><DialogContent title={`مرجع Git · ${git.name}`} description="مرجع فنی نمونه محلی"><div className="stack"><div className="notice"><GitBranch size={18} aria-hidden="true"/><span>مرجع نمونه محلی؛ وضعیت مخزن واقعی، Branch و آخرین Commit هنوز دریافت نشده است.</span></div><h3>{git.name}</h3><div className="row wrap"><span className="pill purple"><bdi>Commit {git.commit}</bdi></span><span className="pill teal"><bdi>{git.file}</bdi></span></div><p className="mini"><bdi>{git.method} · {git.lines}</bdi></p><p>{git.answer}</p><pre dir="ltr" className="doc-body approval-code">{git.code}</pre><DialogClose asChild><Button variant="primary">بستن</Button></DialogClose></div></DialogContent></Dialog>
    </article>)}</div>
  </section>;
}
export function ApprovalsPage() {
  const [tab, setTab] = useState<"docs" | "git">("docs");
  const [params, setParams] = useSearchParams();
  const query = useQuery({ queryKey: CATALOG_SNAPSHOT_KEY, queryFn: () => demoKnowledgeRepository.list() });
  const docId = params.get("document"), versionId = params.get("version");
  function closeReview() { setParams({}, { replace: true }); }
  function selectTab(next: "docs" | "git") { setTab(next); if (docId || versionId) closeReview(); }
  const view = query.data ? buildLifecycle(query.data) : undefined;
  const pending = view?.rows.flatMap(row => row.pending ? [{ doc: row.doc, current: row.active, proposed: row.pending }] : []) ?? [];
  const selected = pending.find(row => row.doc.id === docId && row.proposed.v === versionId);
  const stale = Boolean(docId || versionId) && !selected && !query.isFetching && Boolean(view);
  return <div className="approvals-page">
    <header className="approvals-heading"><div><h1>{tab === "docs" ? "بررسی نسخه‌های جدید" : "بررسی نسخه‌ها"}</h1><p className="mini">{tab === "docs" ? "سند جدید یا نسخه جدید تا تصمیم مدیر منتشر نمی‌شود. در این صفحه دلیل تأیید یا رد ثبت می‌گردد." : "تاریخچه اسناد و مراجع فنی Git در یک فضا."}</p></div>{tab === "docs" && view && <span className="pill approval-waiting">{fmt(view.counts.pending)} مورد در انتظار</span>}</header>
    <fieldset className="approval-tabs" aria-label="نوع نسخه"><Button variant={tab === "docs" ? "primary" : "secondary"} aria-pressed={tab === "docs"} onClick={() => selectTab("docs")}><FileText size={17} aria-hidden="true"/> نسخه‌های اسناد</Button><Button variant={tab === "git" ? "primary" : "secondary"} aria-pressed={tab === "git"} onClick={() => selectTab("git")}><GitBranch size={17} aria-hidden="true"/> نسخه‌های Git</Button></fieldset>
    {tab === "git" ? <GitVersions/> : query.isPending ? <LoadingState/> : query.isError || !view ? <ErrorState onRetry={() => { void query.refetch(); }}/> : <>
      <section className="approvals-stats" aria-label="شاخص‌های بررسی"><ReportMetric label="در انتظار تصمیم" value={fmt(view.counts.pending)} tone="gold" icon={Clock3}/><ReportMetric label="نسخه‌های منتشرشده" value={fmt(view.counts.active)} tone="teal" icon={CheckCircle2}/><ReportMetric label="نسخه‌های ردشده" value={fmt(view.counts.rejected)} tone="coral" icon={TriangleAlert}/></section>
      {stale && <div className="notice approval-warning" role="status">نسخه درخواست‌شده دیگر در انتظار بررسی نیست. برای تصمیم جدید، نسخه مورد نظر را از فهرست انتخاب کنید.</div>}
      <section className="card pad-lg approvals-panel" aria-label="صندوق بررسی مدیر"><h2 className="row"><FileText size={19} aria-hidden="true"/> صندوق بررسی مدیر</h2><p className="mini">نسخه فعال قبلی، اگر موجود باشد، با انتشار نسخه جدید جایگزین می‌شود.</p>
        <div className="approval-list">{pending.length ? pending.map(({ doc, current, proposed }) => {
          const open = selected?.doc.id === doc.id && selected.proposed.v === proposed.v;
          return <div className="approval-row" key={`${doc.id}:${proposed.v}`}><span className="icon-bg approval-waiting"><FileText size={20} aria-hidden="true"/></span><div className="grow approval-copy"><strong>{doc.title}</strong><p className="mini"><bdi>{doc.product}</bdi> · ثبت‌کننده: {doc.uploader} · نسخه پیشنهادی <bdi>v{proposed.v}</bdi></p><div className="row wrap">{current ? <span className="knowledge-status status-published">نسخه فعلی <bdi>v{current.v}</bdi></span> : <span className="pill">سند جدید</span>}<span className="knowledge-status status-pending">در انتظار مدیر</span></div></div>
            <Dialog open={open} onOpenChange={next => { if (next) setParams({ document: doc.id, version: proposed.v }, { replace: true }); else if (open) closeReview(); }}><DialogTrigger asChild><Button variant="primary" size="sm" aria-label={`بررسی نسخه ${doc.title}`}>بررسی نسخه</Button></DialogTrigger>{open && <ReviewDialog doc={doc} version={proposed} close={closeReview}/>}</Dialog>
          </div>;
        }) : <div className="approval-empty"><CheckCircle2 size={32} aria-hidden="true"/><strong>همه نسخه‌ها بررسی شده‌اند.</strong></div>}</div>
      </section>
    </>}
  </div>;
}
