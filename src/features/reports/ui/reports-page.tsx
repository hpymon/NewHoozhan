import { useQuery } from "@tanstack/react-query";
import { BookOpen, ChartNoAxesCombined, CheckCircle2, ChevronLeft, ChevronRight, CircleHelp, FileText, MessageCircle, Star, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { CHAT_QUERY_KEY, chatRepository } from "@/features/chat/api/chat-repository";
import { demoSeed } from "@/features/dashboard/model/demo-data";
import { demoKnowledgeRepository } from "@/features/knowledge/api/knowledge-repository";
import { statusLabels } from "@/features/knowledge/model/knowledge";
import { CATALOG_SNAPSHOT_KEY, SourceReferenceLinks } from "@/features/knowledge/ui/source-reference-links";
import { formatNumber } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/shared/ui/dialog";
import { ErrorState, LoadingState } from "@/shared/ui/state";
import { buildKnowledgeReport, paginateReport, type ReportRow } from "../model/reports";
import "@/features/knowledge/ui/knowledge.css";
import { ReportMetric, ReportBar, ReportInsight } from "./report-primitives";
import { useReportPageSize } from "./use-report-page-size";
import "./reports.css";

const dash = "\u2014";
const five = formatNumber(5);
const rating = (value: number | null) => value === null ? dash : `${formatNumber(value)} / ${five}`;
function VersionDetails({ row }: { row: ReportRow }) {
  const { doc, revision, version } = row;
  return <Dialog><DialogTrigger asChild><Button size="sm" aria-label={`مشاهده ${doc.title} v${version}`}>مشاهده</Button></DialogTrigger>
    <DialogContent title={`${doc.title} \u00b7 v${version}`} description={`${doc.product}`}>
      {revision ? <div className="stack"><div className="row wrap"><span className={`knowledge-status status-${revision.status}`}>{statusLabels[revision.status]}</span><span className="pill report-blue"><bdi>v{revision.v}</bdi></span><span className="pill teal">{doc.product}</span></div><p className="mini">{revision.date} · {doc.uploader}</p>{revision.filename && <div className="notice"><FileText size={17} aria-hidden="true" /><span>نام فایل: <bdi>{revision.filename}</bdi> (فایل اصلی ذخیره نشده است)</span></div>}<div><h3>محتوای ثبت‌شده نسخه</h3><div className="doc-body">{revision.content || "متن قابل مطالعه یا جست‌وجو برای این نسخه ثبت نشده است."}</div></div><div><h3>یادداشت تغییرات</h3><p>{revision.note || dash}</p></div>{revision.reviewNote && <div className="notice"><CheckCircle2 size={17} aria-hidden="true" /><span>{revision.reviewNote}</span></div>}<SourceReferenceLinks sources={revision.relatedSources ?? []} /></div> : <p className="notice">نسخه مورد نظر در داده‌های فعلی موجود نیست.</p>}
      <div className="mt-2"><DialogClose asChild><Button>بستن</Button></DialogClose></div>
    </DialogContent></Dialog>;
}
export function ReportsPage() {
  const [page, setPage] = useState(0);
  const size = useReportPageSize();
  const docs = useQuery({ queryKey: CATALOG_SNAPSHOT_KEY, queryFn: () => demoKnowledgeRepository.list() });
  const chat = useQuery({ queryKey: CHAT_QUERY_KEY, queryFn: () => chatRepository.read() });
  if (docs.isPending || chat.isPending) return <LoadingState />;
  if (docs.isError || chat.isError || !docs.data || !chat.data) return <ErrorState onRetry={() => { void docs.refetch(); void chat.refetch(); }} />;
  const { metrics, distribution, lowCount, reasons, rows } = buildKnowledgeReport(docs.data, [...demoSeed.feedback, ...chat.data.feedback]);
  const paged = paginateReport(rows, page, size);
  const topReason = reasons[0], topDocument = rows[0];
  return <div className="report-workspace">
    <header className="report-head"><div><span className="overline"><ChartNoAxesCombined size={15} aria-hidden="true" /> مرکز تحلیل و گزارش‌ها</span><h1>گزارش کیفیت پاسخ‌ها</h1><p>اثربخشی پاسخ‌ها، رضایت کاربران و نسخه‌های نیازمند بهبود.</p></div></header>
    <section className="report-kpis" aria-label="مرکز تحلیل و گزارش‌ها"><ReportMetric label="میانگین امتیاز" value={rating(metrics.average)} icon={Star} tone="gold" /><ReportMetric label="بازخورد ثبت‌شده" value={formatNumber(metrics.total)} icon={MessageCircle} tone="blue" /><ReportMetric label="پاسخ مفید" value={formatNumber(metrics.good)} sub="۴ یا ۵ ستاره" icon={CheckCircle2} tone="teal" /><ReportMetric label="نیازمند بهبود" value={formatNumber(metrics.bad)} sub="۱ یا ۲ ستاره" icon={TriangleAlert} tone="coral" /></section>
    <div className="report-panels">
      <section className="card report-panel report-analysis" aria-label="رضایت کاربران"><div className="report-panel-head"><h2><ChartNoAxesCombined size={19} aria-hidden="true" /> رضایت کاربران</h2></div>
        {distribution.map(({ stars, count }) => <ReportBar key={stars} label={`${formatNumber(stars)} ستاره`} value={count} total={metrics.total} tone={stars < 3 ? "red" : stars === 3 ? "gold" : "teal"} />)}
        <div className="report-divider" /><h3>دلایل امتیاز پایین</h3>
        {reasons.length ? reasons.slice(0, 3).map((reason) => <ReportBar key={reason.name} label={reason.name} value={reason.count} total={lowCount} tone="purple" />) : <p className="mini">هنوز دلیلی ثبت نشده است.</p>}
        {reasons.length > 3 && <small className="mini">{formatNumber(reasons.length - 3)} دلیل دیگر</small>}
      </section>
      <section className="card report-panel report-table-panel" aria-label="اثربخشی سندها و نسخه‌ها"><div className="report-panel-head"><div><h2><BookOpen size={19} aria-hidden="true" /> اثربخشی سندها و نسخه‌ها</h2><p>بازخورد مربوط به نسخه استفاده‌شده در پاسخ</p></div></div>
        <div className="report-table-wrap"><table className="report-table"><thead><tr><th scope="col">سند</th><th scope="col">نسخه</th><th scope="col">بازخورد</th><th scope="col">امتیاز</th><th scope="col">جزئیات</th></tr></thead><tbody>
          {paged.rows.length ? paged.rows.map((row) => <tr key={JSON.stringify([row.doc.id, row.version])}><td><strong className="report-doc-name" title={row.doc.title}>{row.doc.title}</strong><small className="report-doc-meta"><bdi>{row.doc.product}</bdi></small></td><td><span className="pill report-blue"><bdi>v{row.version}</bdi></span></td><td>{formatNumber(row.count)}</td><td><span className="pill report-gold">{rating(row.average)}</span></td><td><VersionDetails row={row} /></td></tr>) : <tr><td colSpan={5}>هنوز بازخوردی ثبت نشده است.</td></tr>}
        </tbody></table></div>
        <footer className="report-pager">{paged.pageCount > 1 ? <><Button size="sm" variant="ghost" disabled={paged.page === 0} onClick={() => setPage(paged.page - 1)}><ChevronRight size={15} aria-hidden="true" /> قبلی</Button><span aria-live="polite">{formatNumber(paged.page + 1)} از {formatNumber(paged.pageCount)} · {formatNumber(paged.total)} مورد</span><Button size="sm" variant="ghost" disabled={paged.page + 1 >= paged.pageCount} onClick={() => setPage(paged.page + 1)}> بعدی <ChevronLeft size={15} aria-hidden="true" /></Button></> : <span aria-live="polite">{formatNumber(paged.total)} مورد</span>}</footer>
      </section>
    </div>
    <div className="report-insights"><ReportInsight label="نرخ رضایت" value={metrics.satisfaction === null ? dash : `${formatNumber(metrics.satisfaction)}\u066a`} sub={`${formatNumber(metrics.good)} پاسخ با امتیاز ۴ یا ۵`} icon={CheckCircle2} tone="teal" /><ReportInsight label="پرتکرارترین دلیل امتیاز پایین" value={topReason?.name ?? dash} sub={topReason ? `${formatNumber(topReason.count)} بازخورد` : "بدون دلیل ثبت‌شده"} icon={CircleHelp} tone="gold" /><ReportInsight label="سند با بیشترین بازخورد" value={topDocument?.doc.title ?? dash} sub={topDocument ? `${formatNumber(topDocument.count)} بازخورد برای نسخه v${topDocument.version}` : "بدون بازخورد"} icon={BookOpen} tone="purple" /></div>
  </div>;
}
