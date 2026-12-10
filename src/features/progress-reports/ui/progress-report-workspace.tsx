import { Award, ChartNoAxesCombined, CheckCircle2, ChevronLeft, ChevronRight, Compass, Sparkles, TrendingUp, Users } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { IndividualReport } from "@/features/mentor/ui/individual-report";
import type { JourneyState } from "@/features/onboarding/model/onboarding";
import { paginateReport } from "@/features/reports/model/reports";
import { ReportBar, ReportInsight, ReportMetric } from "@/features/reports/ui/report-primitives";
import { useReportPageSize } from "@/features/reports/ui/use-report-page-size";
import { initials, type Person } from "@/features/session/model/roles";
import { formatNumber as fmt } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { buildProgressReport } from "../model/progress-report";
import "@/features/reports/ui/reports.css";
import "./progress-report.css";

function CompletionRing({ done, total, rate }: { done: number; total: number; rate: number }) {
  return <>
    <progress className="sr-only" aria-label="تکمیل کل فعالیت‌ها" value={rate} max={100}>{rate}%</progress>
    <div className="report-ring-wrap">
      <div className="report-ring" aria-hidden="true" style={{ background: `conic-gradient(#09a78a 0 ${rate}%, #e2ddfa ${rate}% 100%)` }}><div><strong>{fmt(rate)}٪</strong><small>تکمیل کل فعالیت‌ها</small></div></div>
      <div className="report-ring-info"><strong>{fmt(done)} <small>از {fmt(total)}</small></strong><span>وزن برابر فعالیت‌ها</span></div>
    </div>
    <div className="report-legend"><span><i aria-hidden="true" /> انجام‌شده {fmt(done)}</span><span><i className="remaining" aria-hidden="true" /> باقی‌مانده {fmt(total - done)}</span></div>
  </>;
}

// The report itself is read-only and shared by mentor and manager with their respective rosters.
export function ProgressReportWorkspace({ people, state, title, mentorLink = false }: { people: readonly Person[]; state: JourneyState; title: string; mentorLink?: boolean }) {
  const [page, setPage] = useState(0);
  const size = useReportPageSize();
  const { metrics, stages, rows, follow, busiest } = buildProgressReport(state, people);
  const paged = paginateReport(rows, page, size);
  return <div className="report-workspace progress-report-workspace">
    <header className="report-head"><div>{mentorLink && <span className="overline"><ChartNoAxesCombined size={15} aria-hidden="true" /> مرکز تحلیل و گزارش‌ها</span>}<h1>{title}</h1>{mentorLink && <p>وضعیت یادگیری، پیشرفت افراد و فعالیت‌های باقی‌مانده در یک نگاه.</p>}</div>{mentorLink && <Link className="btn secondary sm" to="/mentor"><Compass size={17} aria-hidden="true" /> آنبوردینگ نیروها</Link>}</header>
    <section className="report-kpis" aria-label="شاخص‌های پیشرفت"><ReportMetric label="نیروهای جدید" value={fmt(metrics.people)} icon={Users} tone="blue" /><ReportMetric label="میانگین پیشرفت افراد" value={`${fmt(metrics.average)}٪`} icon={TrendingUp} tone="purple" sub="وزن برابر افراد دارای مسیر" /><ReportMetric label="فعالیت‌های انجام‌شده" value={fmt(metrics.done)} icon={CheckCircle2} tone="teal" sub={`از ${fmt(metrics.total)} فعالیت`} /><ReportMetric label="مسیر تکمیل‌شده" value={fmt(metrics.completed)} icon={Award} tone="gold" /></section>
    <div className="report-panels">
      <section className="card report-panel report-analysis" aria-label="وضعیت کل فعالیت‌ها"><div className="report-panel-head"><h2><ChartNoAxesCombined size={19} aria-hidden="true" /> وضعیت کل فعالیت‌ها</h2><span className="mini">{fmt(metrics.total)} فعالیت</span></div>
        <CompletionRing done={metrics.done} total={metrics.total} rate={metrics.rate} />
        <div className="report-divider" /><h3>پیشرفت ایستگاه‌ها <small className="mini">بر اساس ترتیب مرحله</small></h3>
        {stages.length ? stages.map(stage => <ReportBar key={stage.number} label={`ایستگاه ${fmt(stage.number)} · ${fmt(stage.done)}/${fmt(stage.total)}`} value={stage.percent} total={100} suffix="٪" />) : <p className="mini">مسیر فعالی وجود ندارد.</p>}
      </section>
      <section className="card report-panel report-table-panel" aria-label="پیشرفت افراد"><div className="report-panel-head"><div><h2><Users size={19} aria-hidden="true" /> پیشرفت افراد</h2><p>مرتب‌شده بر اساس میزان پیشرفت</p></div></div>
        <div className="report-table-wrap"><table className="report-table"><thead><tr><th scope="col">نام و نقش</th><th scope="col">ایستگاه فعلی</th><th scope="col">پیشرفت</th><th scope="col">جزئیات</th></tr></thead><tbody>
          {paged.rows.length ? paged.rows.map(({ person, view }) => <tr key={person.id}><td><div className="report-person"><span className="report-avatar" aria-hidden="true">{initials(person.name)}</span><div><strong>{person.name}</strong><small>{person.job} · {person.team}</small></div></div></td><td>{view.total === 0 ? "بدون فعالیت" : view.finished ? "تکمیل مسیر" : view.stages[view.activeIndex]?.title ?? "—"}</td><td><div className="report-progress-cell"><b>{fmt(view.percent)}٪ <small className="mini">{fmt(view.count)}/{fmt(view.total)}</small></b><div className="report-bar-track" aria-hidden="true"><i style={{ width: `${view.percent}%` }} /></div></div></td><td><IndividualReport person={person} view={view} state={state} trigger={<Button size="sm" aria-label={`مشاهده ${person.name}`}>مشاهده</Button>} /></td></tr>) : <tr><td colSpan={4}>نیرویی برای گزارش وجود ندارد.</td></tr>}
        </tbody></table></div>
        <footer className="report-pager">{paged.pageCount > 1 ? <><Button size="sm" variant="ghost" disabled={paged.page === 0} onClick={() => setPage(paged.page - 1)}><ChevronRight size={15} aria-hidden="true" /> قبلی</Button><span aria-live="polite">{fmt(paged.page + 1)} از {fmt(paged.pageCount)} · {fmt(paged.total)} مورد</span><Button size="sm" variant="ghost" disabled={paged.page + 1 >= paged.pageCount} onClick={() => setPage(paged.page + 1)}>بعدی <ChevronLeft size={15} aria-hidden="true" /></Button></> : <span aria-live="polite">{fmt(paged.total)} مورد</span>}</footer>
      </section>
    </div>
    <div className="report-insights"><ReportInsight label="اولویت همراهی" value={follow?.person.name ?? "—"} sub={follow ? `${fmt(follow.view.percent)}٪ پیشرفت مسیر` : "فردی با مسیر باز وجود ندارد"} icon={Users} tone="purple" /><ReportInsight label="ایستگاه با بیشترین فعالیت باقی‌مانده" value={busiest ? `ایستگاه ${fmt(busiest.number)}` : "—"} sub={busiest ? `${fmt(busiest.total - busiest.done)} فعالیت باقی‌مانده` : metrics.total > 0 ? "۰ فعالیت باقی‌مانده" : "مسیر فعال وجود ندارد"} icon={Compass} tone="gold" /><ReportInsight label="فعالیت‌های تکمیلی" value={fmt(metrics.custom)} sub="افزوده‌شده به مسیر افراد" icon={Sparkles} tone="teal" /></div>
  </div>;
}

