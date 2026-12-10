import { useAuthStore } from "@/features/session/model/auth-store";
import { useQuery } from "@tanstack/react-query";
import { Award, ChartNoAxesCombined, Clock3, Compass, FileText, Layers, Shield, Users } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Link } from "react-router";
import { getPublished, type DocumentVersion, type KnowledgeDocument } from "@/entities/knowledge/model/document";
import { demoKnowledgeRepository } from "@/features/knowledge/api/knowledge-repository";
import { CATALOG_SNAPSHOT_KEY } from "@/features/knowledge/ui/source-reference-links";
import { JOURNEY_QUERY_KEY, journeyRepository } from "@/features/onboarding/model/onboarding";
import { managedReportPeople } from "@/features/progress-reports/model/progress-report";
import { ReportMetric } from "@/features/reports/ui/report-primitives";
import { demoPeople } from "@/features/session/model/demo-people";
import { initials, selectPerson } from "@/features/session/model/roles";
import { formatNumber as fmt } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/shared/ui/dialog";
import { ErrorState, LoadingState } from "@/shared/ui/state";
import { buildManagerDashboard } from "../model/manager-dashboard";
import "@/features/reports/ui/reports.css";
import "./manager-dashboard.css";

function subscribeHeight(listener: () => void) {
  const query = window.matchMedia("(max-height: 800px)");
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}
function visibleRows() { return window.innerHeight <= 800 ? 3 : 5; }
function serverRows() { return 3; }
function CompletionRadar({ done, total, rate }: { done: number; total: number; rate: number }) {
  return <div className="manager-radar">
    <progress className="sr-only" aria-label="تکمیل کل فعالیت‌ها" value={rate} max={100}>{rate}%</progress>
    <svg viewBox="0 0 310 210" aria-hidden="true"><title>نمودار تکمیل کل فعالیت‌ها</title>
      <defs><linearGradient id="manager-dashboard-glow"><stop stopColor="#49e6cc"/><stop offset="1" stopColor="#a59bff"/></linearGradient></defs>
      <g fill="none" stroke="#b2f6ec" strokeOpacity=".23"><circle cx="155" cy="105" r="92" strokeDasharray="3 7"/><circle cx="155" cy="105" r="74"/><ellipse cx="155" cy="105" rx="140" ry="47" transform="rotate(-22 155 105)"/><path d="M155 15V195 M35 105H275"/></g>
      <circle cx="155" cy="105" r="66" fill="#1c335a" stroke="#466078" strokeWidth="9"/>
      {rate>0 && <circle cx="155" cy="105" r="66" fill="none" stroke="url(#manager-dashboard-glow)" strokeWidth="9" strokeLinecap="round" pathLength="100" strokeDasharray={`${rate} 100`} transform="rotate(-90 155 105)"/>}
      <g fill="#d5fff1"><circle cx="49" cy="67" r="5"/><circle cx="259" cy="147" r="5"/><circle cx="235" cy="37" r="3"/></g>
      <text x="155" y="104" fill="#fff" fontSize="38" fontWeight="900" textAnchor="middle">{fmt(rate)}٪</text>
      <text x="155" y="127" fill="#c9f8ef" fontSize="12" textAnchor="middle">تکمیل کل فعالیت‌ها</text>
    </svg>
    <div className="manager-radar-label">{fmt(done)} از {fmt(total)} فعالیت · پیشرفت فعالیت‌ها</div>
  </div>;
}

// Read-only handoff. Decisions are recorded only in the exact-version review workspace.
function PendingPreview({ doc, version }: { doc: KnowledgeDocument; version: DocumentVersion }) {
  const current = getPublished(doc);
  const target = `/approvals?${new URLSearchParams({ document: doc.id, version: version.v }).toString()}`;
  return <Dialog><DialogTrigger asChild><Button size="sm" className="manager-row-action" aria-label={`بررسی ${doc.title}`}>بررسی</Button></DialogTrigger>
    <DialogContent title={`بررسی نسخه: ${doc.title}`} description={`${doc.product} · در انتظار تصمیم مدیر`}>
      <div className="stack">
        <div className="row wrap"><span className="pill teal">{doc.product}</span><span className="pill">در انتظار بررسی</span></div>
        <div className="notice">ثبت‌کننده: {doc.uploader} · نسخه پیشنهادی <bdi>v{version.v}</bdi> · تاریخ {version.date}</div>
        <div className="manager-version-pair"><div className="card pad"><strong>نسخه فعلی</strong><h2>{current ? <bdi>v{current.v}</bdi> : "—"}</h2><p className="mini">{current?.note ?? "سند هنوز نسخه منتشرشده ندارد"}</p></div><div className="card pad manager-proposed-version"><strong>نسخه جدید</strong><h2><bdi>v{version.v}</bdi></h2><p className="mini">{version.note}</p></div></div>
        <div><h3>متن نسخه پیشنهادی</h3>{version.filename && <p className="mini">فایل: <bdi>{version.filename}</bdi> (فایل اصلی ذخیره نشده است)</p>}<div className="doc-body">{version.content || "این نسخه متن قابل بازیابی ندارد."}</div></div>
        <p className="mini">پیش‌نمایش فقط برای بررسی است. برای ثبت تصمیم به صندوق تصمیم مدیر برو.</p>
        <div className="row"><Link className="btn primary" to={target}>صندوق تصمیم مدیر</Link></div>
      </div>
    </DialogContent>
  </Dialog>;
}

export function ManagerDashboardPage() {
  const userName = useAuthStore((state) => state.session?.user.name);
  const journey = useQuery({ queryKey: JOURNEY_QUERY_KEY, queryFn: () => journeyRepository.read() });
  const catalog = useQuery({ queryKey: CATALOG_SNAPSHOT_KEY, queryFn: () => demoKnowledgeRepository.list() });
  const limit = useSyncExternalStore(subscribeHeight, visibleRows, serverRows);
  if (journey.isError || catalog.isError) return <ErrorState onRetry={() => { void journey.refetch(); void catalog.refetch(); }} />;
  if (journey.isPending || catalog.isPending || !journey.data || !catalog.data) return <LoadingState />;
  // V24 demo manager sees all sample people and documents. The future PHP API must enforce actual scope.
  const manager = selectPerson(demoPeople, "manager");
  const { metrics, paths, pending, people } = buildManagerDashboard(journey.data, managedReportPeople(demoPeople, manager), catalog.data);
  const name = userName?.trim().split(/\s+/)[0] ?? "مدیر تیم";
  return <div className="manager-workspace">
    <section className="manager-command" aria-label="مرکز فرماندهی رشد تیم">
      <div className="manager-command-copy"><div className="manager-kicker"><Compass size={17} aria-hidden="true"/> مرکز فرماندهی رشد تیم</div><h1>سلام {name}، <span className="manager-title-highlight">آینده تیم از تصمیم‌های امروز تو شکل می‌گیرد.</span></h1><p className="manager-command-description">مسیر رشد نیروها، دانش به‌روز و آمادگی تیم را در یک نگاه مدیریت کن.</p><div className="manager-actions"><Link className="btn primary" to="/paths"><Compass size={17} aria-hidden="true"/> طراحی مسیرهای شغلی</Link><Link className="btn secondary" to="/manager-reports"><ChartNoAxesCombined size={17} aria-hidden="true"/> تحلیل پیشرفت نیروها</Link></div></div>
      <CompletionRadar done={metrics.done} total={metrics.total} rate={metrics.rate}/>
    </section>
    <section className="manager-kpis" aria-label="شاخص‌های مدیریت"><ReportMetric label="مسیرهای شغلی" value={fmt(metrics.pathCount)} icon={Compass} tone="purple"/><ReportMetric label="نیروهای جدید" value={fmt(metrics.peopleCount)} icon={Users} tone="blue"/><ReportMetric label="مسیر تکمیل‌شده" value={fmt(metrics.completedJourneys)} icon={Award} tone="teal"/><ReportMetric label="نسخه نیازمند تصمیم" value={fmt(metrics.pendingCount)} icon={Clock3} tone="gold"/></section>
    <div className="manager-panels">
      <section className="card manager-panel" aria-label="مسیرهای شغلی"><header className="manager-panel-head"><div><span className="overline">طراحی رشد</span><h2>مسیرهای شغلی</h2></div><Link className="btn ghost sm" to="/paths">همه مسیرها</Link></header><div className="manager-panel-list">
        {paths.length ? paths.slice(0,limit).map(path => <div className="manager-list-row" key={path.id}><span className="manager-row-icon manager-row-purple"><Layers size={17} aria-hidden="true"/></span><div className="grow"><strong className="manager-row-title" title={path.job}>{path.job}</strong><small className="manager-row-meta">{fmt(path.stageCount)} ایستگاه · {fmt(path.taskCount)} تسک</small></div><Link className="btn secondary sm manager-row-action" aria-label={`تنظیم ${path.job}`} to={`/paths?${new URLSearchParams({ job: path.job }).toString()}`}>تنظیم</Link></div>) : <p className="manager-empty">مسیر شغلی تعریف نشده است.</p>}
      </div></section>
      <section className="card manager-panel" aria-label="صندوق تصمیم مدیر"><header className="manager-panel-head"><div><span className="overline">کیفیت دانش</span><h2>صندوق تصمیم مدیر</h2></div><Link className="btn ghost sm" to="/approvals">بررسی همه</Link></header><div className="manager-panel-list">
        {pending.length ? pending.slice(0,limit).map(({doc,version}) => <div className="manager-list-row" key={doc.id}><span className="manager-row-icon manager-row-gold"><FileText size={17} aria-hidden="true"/></span><div className="grow"><strong className="manager-row-title" title={doc.title}>{doc.title}</strong><small className="manager-row-meta">نسخه <bdi>v{version.v}</bdi> · <bdi>{doc.product}</bdi></small></div><PendingPreview doc={doc} version={version}/></div>) : <p className="manager-empty">همه نسخه‌ها بررسی شده‌اند.</p>}
      </div></section>
      <section className="card manager-panel manager-team-panel" aria-label="پیشرفت نیروها"><header className="manager-panel-head"><div><span className="overline">همراهی و رشد</span><h2>پیشرفت نیروها</h2></div><Link className="btn ghost sm" to="/manager-reports">گزارش</Link></header><div className="manager-panel-list">
        {people.length ? people.slice(0,limit).map(({person,count,total,percent}) => <div className="manager-list-row" key={person.id}><span className="manager-row-avatar" aria-hidden="true">{initials(person.name)}</span><div className="grow"><strong className="manager-row-title" title={person.name}>{person.name}</strong><small className="manager-row-meta">{person.job} · {fmt(count)}/{fmt(total)} فعالیت</small><span className="manager-person-meter" aria-hidden="true"><i style={{width:`${percent}%`}}/></span></div><b className="manager-row-percent">{fmt(percent)}٪</b></div>) : <p className="manager-empty">نیروی دارای مسیر ثبت نشده است.</p>}
      </div></section>
    </div>
    <footer className="manager-bottom"><span className="row"><Shield size={17} aria-hidden="true"/> تصمیم‌گیری بر اساس اطلاعات ثبت‌شده مسیرها و اسناد</span><span>میانگین پیشرفت افراد: <b className="manager-average">{fmt(metrics.average)}٪</b></span></footer>
  </div>;
}
