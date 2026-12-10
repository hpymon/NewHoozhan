import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, BookOpen, CalendarDays, ChartNoAxesCombined, Clock3, CodeXml, FileText, MessageCircle, Send, Sparkles, Users, type LucideIcon } from "lucide-react";
import { Link } from "react-router";
import { useAuthStore } from "@/features/session/model/auth-store";
import { useSessionStore } from "@/features/session/model/session-store";
import { formatNumber, persianDate } from "@/shared/lib/utils";
import { Dialog, DialogContent, DialogTrigger } from "@/shared/ui/dialog";
import { ErrorState, LoadingState } from "@/shared/ui/state";
import { dashboardRepository } from "../api/dashboard-repository";
import { type PublishedDocument } from "../model/dashboard";

function Tile({ title, description, to, tone, icon: Icon }: { title: string; description: string; to: string; tone: string; icon: LucideIcon }) {
  return <Link to={to} className={`workspace-tile ${tone}`}><div className="tile-top"><span className="tile-icon"><Icon size={23} aria-hidden="true" /></span><ArrowLeft size={18} aria-hidden="true" /></div><div><h3>{title}</h3><p>{description}</p></div></Link>;
}
function DocumentPreview({ doc }: { doc: PublishedDocument }) {
  return <Dialog><DialogTrigger asChild><button type="button" className="home-doc-row"><span className="file-icon"><FileText size={20} aria-hidden="true" /></span><span className="doc-meta"><strong>{doc.title}</strong><small>{doc.product} · نسخه {doc.version.v}</small></span><ArrowLeft size={17} aria-hidden="true" /></button></DialogTrigger>
    <DialogContent title={doc.title} description={`نسخه منتشرشده ${doc.version.v} · داده نمونه`}><div className="row wrap"><span className="pill teal">منتشر شده</span><span className="pill">{doc.kind}</span><span className="pill">{doc.version.date}</span></div><p className="mini mt-2">بارگذاری‌کننده: {doc.uploader} · {doc.product}</p><p className="muted">{doc.version.note}</p><div className="doc-body">{doc.version.content}</div></DialogContent>
  </Dialog>;
}
export function DashboardPage() {
  const team = useSessionStore((state) => state.teamContext);
  const person = useAuthStore((state) => state.session?.user);
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ["dashboard", team], queryFn: () => dashboardRepository.get(team) });
  if (isPending) return <LoadingState />;
  if (isError || !data) return <ErrorState onRetry={() => { void refetch(); }} />;
  return <div className="home-workspace">
    <header className="home-intro"><div><div className="home-eyebrow">میز کار من · {team}</div><h1>{person?.name ? `سلام ${person.name.split(" ")[0]}، خوش اومدی!` : "سلام، خوش اومدی!"}</h1></div><div className="home-date"><CalendarDays size={16} aria-hidden="true" /> {persianDate()}</div></header>
    <section className="ai-command" aria-label="دستیار دانش هوژان"><div className="ai-copy"><div className="ai-kicker"><Sparkles size={18} aria-hidden="true" /> دستیار دانش هوژان</div><h2>از یک سؤال شروع کن؛<span>به دانش یک سازمان برس.</span></h2>
      <Link to="/chat" className="btn primary ai-prompt-link"><Send size={17} aria-hidden="true" /> از هوژان بپرس</Link></div><div className="knowledge-visual"><img src="/knowledge-orbit.svg" alt="" aria-hidden="true" /></div></section>
    <section aria-label="مسیرهای کاری"><div className="home-section-head"><div><h2>امروز چه کاری انجام می‌دی؟</h2><p>مسیرهای کوتاه برای پیدا کردن، ثبت و به‌اشتراک‌گذاری دانش</p></div><span className="mini">فضای کاری یکپارچه</span></div><div className="home-bento"><Link to="/docs" className="workspace-tile tile-library"><div className="tile-top"><span className="tile-icon"><BookOpen size={24} aria-hidden="true" /></span><ArrowLeft size={18} aria-hidden="true" /></div><div className="tile-copy"><h3>مستندات سازمانی</h3><p>جست‌وجو، مطالعه، افزودن سند و مدیریت نسخه‌ها در یک کتابخانه.</p></div><div className="tile-art"><img src="/library-books.svg" alt="" /></div><span className="tile-link">ورود به مستندات <ArrowLeft size={15} aria-hidden="true" /></span></Link><Tile title="اشتراک تجربه" description="تجربه‌های روزمره‌ات را به دانش ماندگار تبدیل کن." to="/extract" tone="tile-experience" icon={Sparkles} /><Tile title="از کد بپرس" description="منطق کد و سرویس‌ها را ساده‌تر درک کن." to="/code" tone="tile-code" icon={CodeXml} /><Tile title="تعامل درون سازمانی" description="از تیم‌های دیگر بپرس و پاسخ را به دانش تبدیل کن." to="/team-qa" tone="tile-bridge" icon={Users} /></div></section>
    <div className="home-bottom"><section className="card pad"><div className="card-head"><div><h2 className="row"><BookOpen size={19} aria-hidden="true" /> تازه‌های مستندات</h2><p className="mini">آخرین نسخه‌های منتشرشده</p></div><Link className="btn ghost sm" to="/docs">همه اسناد</Link></div>{data.recent.length ? data.recent.map((doc) => <DocumentPreview key={doc.id} doc={doc} />) : <p className="home-empty-note">هنوز سند منتشرشده‌ای وجود ندارد.</p>}</section>
    <section className="card pad"><div className="card-head"><div><h2 className="row"><Users size={19} aria-hidden="true" /> در تعامل درون سازمانی چه می‌گذرد؟</h2><p className="mini">وضعیت پرسش‌های تیم {team}</p></div></div><div className="home-bridge-preview"><div className="bridge-line"><MessageCircle size={19} aria-hidden="true" /> پرسش‌های دریافتیِ باز <strong>{formatNumber(data.received)}</strong></div><div className="bridge-line"><Clock3 size={19} aria-hidden="true" /> منتظر پاسخ تیم دیگر <strong>{formatNumber(data.sent)}</strong></div><p className="home-empty-note">{data.received || data.sent ? "پرسش‌های باز را پیگیری کن تا پاسخ‌ها از بین نروند." : "فعلاً پرسش بازی وجود ندارد؛ می‌توانی یک سؤال تازه از تیم دیگر بپرسی."}</p><Link className="btn secondary" to="/team-qa">رفتن به تعامل درون سازمانی <ArrowLeft size={16} aria-hidden="true" /></Link></div></section></div>
    <Link className="home-report-link" to="/reports"><span><ChartNoAxesCombined size={21} aria-hidden="true" /><strong>گزارش کیفیت پاسخ‌ها</strong><span>گزارش پاسخ‌ها و بازخوردها</span></span><ArrowLeft size={18} aria-hidden="true" /></Link>
  </div>;
}
