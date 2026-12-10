import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, CircleHelp, Clock3, FileText, RefreshCw, TriangleAlert, type LucideIcon } from "lucide-react";
import { demoKnowledgeRepository } from "@/features/knowledge/api/knowledge-repository";
import { demoLookups } from "@/features/knowledge/model/knowledge";
import { DocumentDetails } from "@/features/knowledge/ui/document-details";
import { CATALOG_SNAPSHOT_KEY } from "@/features/knowledge/ui/source-reference-links";
import { formatNumber } from "@/shared/lib/utils";
import { ErrorState, LoadingState } from "@/shared/ui/state";
import { buildLifecycle } from "../model/lifecycle";
import "./lifecycle.css";

function Stat({ label, value, icon: Icon, tone }: { label: string; value: number; icon: LucideIcon; tone: "teal" | "gold" | "coral" }) {
  return <div className="card lifecycle-stat"><div><p>{label}</p><strong>{formatNumber(value)}</strong></div><span className={`icon-bg lifecycle-${tone}`}><Icon size={22} aria-hidden="true" /></span></div>;
}

export function LifecyclePage() {
  const query = useQuery({ queryKey: CATALOG_SNAPSHOT_KEY, queryFn: () => demoKnowledgeRepository.list() });
  if (query.isPending) return <LoadingState />;
  if (query.isError || !query.data) return <ErrorState onRetry={() => { void query.refetch(); }} />;
  const { counts, rows } = buildLifecycle(query.data);
  return <div className="lifecycle-page">
    <header className="lifecycle-heading"><div><h1>نسخه‌ها و تغییرات دانش</h1><p className="mini">وضعیت هر سند و تفاوت نسخه فعال با نسخه در انتظار را به‌سادگی ببین.</p></div><span className="pill lifecycle-blue">مشاهده نسخه‌ها</span></header>
    <section className="lifecycle-stats" aria-label="وضعیت نسخه‌ها">
      <Stat label="اسناد دارای نسخه فعال" value={counts.active} icon={CheckCircle2} tone="teal" />
      <Stat label="نسخه در انتظار مدیر" value={counts.pending} icon={Clock3} tone="gold" />
      <Stat label="نسخه‌های ردشده" value={counts.rejected} icon={TriangleAlert} tone="coral" />
    </section>
    <section className="card lifecycle-history" aria-label="تاریخچه اسناد">
      <div><h2 className="row"><RefreshCw size={19} aria-hidden="true" /> تاریخچه اسناد</h2><p className="mini">شماره نسخه و وضعیت هر تغییر شفاف است.</p></div>
      <div className="lifecycle-list">
        {rows.length ? rows.map(({ doc, active, pending }) => <div className="lifecycle-row" key={doc.id}>
          <span className="icon-bg lifecycle-blue"><FileText size={19} aria-hidden="true" /></span>
          <div className="lifecycle-document grow"><strong>{doc.title}</strong><p className="mini"><bdi>{doc.product}</bdi> · {doc.uploader}</p></div>
          <div className="row wrap lifecycle-versions">{active ? <span className="pill lifecycle-active">فعال: <bdi>v{active.v}</bdi></span> : <span className="pill">نسخه فعال ندارد</span>}{pending && <span className="pill lifecycle-waiting">در انتظار: <bdi>v{pending.v}</bdi></span>}</div>
          <DocumentDetails doc={doc} lookups={demoLookups} history />
        </div>) : <p className="lifecycle-empty">هنوز سندی ثبت نشده است.</p>}
      </div>
    </section>
    <div className="notice lifecycle-notice"><CircleHelp size={18} aria-hidden="true" /><span>مسئول تأیید نسخه‌های جدید <b>مدیر تیم</b> است؛ کاربر تیم می‌تواند نسخه ثبت کند اما تأیید یا رد نکند.</span></div>
  </div>;
}
