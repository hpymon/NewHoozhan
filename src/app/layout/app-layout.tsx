import { useQuery } from "@tanstack/react-query";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Bell, CircleHelp, Menu, Sparkles, UserRound, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { homeFor, pagePath, pages, sidebarFor, type WorkspaceRole } from "@/features/session/model/permissions";
import { roleLabels } from "@/features/session/model/roles";
import { useSessionStore } from "@/features/session/model/session-store";
import { ProfileDialog } from "@/features/session/ui/profile-dialog";
import { WorkspaceRoleBadge } from "@/features/session/ui/role-switcher";
import { Dialog, DialogContent, DialogTrigger } from "@/shared/ui/dialog";
import { formatNumber } from "@/shared/lib/utils";
import { pageIcons } from "./icons";

function SidebarContents({ role, onNavigate }: { role: WorkspaceRole; onNavigate?: () => void }) {
  return <>
    <Link className="brand" to={pagePath(homeFor(role))} aria-label="صفحه اصلی هوژان" title="داشبورد" onClick={onNavigate}>
      <img src="/hoozhan-logo.png" alt="نشان هوژان" width={55} height={55} />
      <span className="brand-copy"><strong className="brand-name">هوژان</strong><small className="brand-sub">فضای هوشمند دانش سازمانی</small></span>
    </Link>
    <div className="nav-group-label">فضای کاری {roleLabels[role]}</div>
    <nav className="nav" aria-label="منوی اصلی">{sidebarFor(role).map((id) => {
      const page = pages[id]; const Icon = pageIcons[page.icon];
      return <NavLink key={id} to={pagePath(id)} end title={page.label} aria-label={page.label} className={({ isActive }) => `nav-item${isActive ? " active" : ""}`} onClick={onNavigate}>
        <Icon size={22} aria-hidden="true" /><span className="nav-label">{page.label}</span>
      </NavLink>;
    })}</nav>
    <div className="sidebar-foot"><strong><Sparkles size={16} aria-hidden="true" /> دانش، سرمایه مشترک ماست</strong>با هر تجربه، مسیر یادگیری همکاران هموارتر می‌شود.</div>
  </>;
}
function InfoDialog({ kind, role }: { kind: "help" | "notifications"; role: WorkspaceRole }) {
  const team = useSessionStore((state) => state.teamContext);
  const personId = useSessionStore((state) => state.teamPersonId);
  const [open, setOpen] = useState(false);
  const isHelp = kind === "help";
  const isTeamNotice = !isHelp && (role === "team" || role === "new");
  const query = useQuery({ queryKey: ["chat", "local"], queryFn: async () => (await import("@/features/chat/api/chat-repository")).chatRepository.read(), enabled: open && isTeamNotice });
  const received = query.data?.teamQuestions.filter((item) => item.to === team && item.status === "open").length ?? 0;
  const answered = query.data?.teamQuestions.filter((item) => item.from === team && (item.fromPersonId === undefined || item.fromPersonId === personId) && item.status === "answered").length ?? 0;
  const Icon = isHelp ? CircleHelp : Bell;
  const title = isHelp ? "راهنمای هوژان" : isTeamNotice ? "اعلان‌های تیم" : "اعلان‌ها";
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><button type="button" className={`circle-btn ${isHelp ? "help-trigger" : ""}`} aria-label={isHelp ? "راهنمای هوژان" : "اعلان‌ها"} title={title}><Icon size={20} aria-hidden="true" /></button></DialogTrigger>
    <DialogContent title={title} description={isHelp ? "نسخه مستقل توسعه — مرحله اول" : "وضعیت اعلان‌های نسخه آزمایشی"}>
      {isTeamNotice ? <div className="stack"><div className="notice">{query.isPending ? "در حال دریافت پرسش‌ها…" : query.isError ? "دریافت پرسش‌ها ناموفق بود." : `${formatNumber(received)} پرسش دریافتی در انتظار پاسخ`}</div>{query.isSuccess && <div className="notice">{formatNumber(answered)} پرسش ارسالی پاسخ داده شده</div>}<div className="row wrap"><Link to="/team-qa" className="btn primary" onClick={() => setOpen(false)}>صندوق پرسش‌های پل دانش</Link><button type="button" className="btn secondary" onClick={() => setOpen(false)}>بستن</button></div></div> : <div className="notice">{isHelp ? "داشبورد و پوسته اصلی فعال هستند. ماژول‌های دیگر مرحله‌به‌مرحله تکمیل می‌شوند. ورود به حساب از سرور انجام می‌شود؛ محتوای ماژول‌ها آزمایشی و محلی است. اطلاعات محرمانه وارد نکن." : "در این مرحله سرویس اعلان‌ها متصل نیست. اعلان جدیدی برای نمایش وجود ندارد."}</div>}
    </DialogContent>
  </Dialog>;
}
export function AppLayout({ role }: { role: WorkspaceRole }) {
  const accountLabel = "حساب سازمانی";
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies(pathname): Reset scroll when the route pathname changes, even though its value is not read.
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 721px)");
    const closeOnDesktop = (event: MediaQueryListEvent) => { if (event.matches) setMobileOpen(false); };
    query.addEventListener("change", closeOnDesktop);
    return () => query.removeEventListener("change", closeOnDesktop);
  }, []);
  return <><a className="skip-link" href="#mainContent">پرش به محتوای اصلی</a><div className="app">
    <aside className="sidebar desktop-sidebar" aria-label="نوار کناری"><SidebarContents role={role} /></aside>
    <div className="main"><header className="topbar"><div className="top-right">
      <DialogPrimitive.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogPrimitive.Trigger asChild><button type="button" className="circle-btn mobile-menu" aria-label="باز کردن منو"><Menu size={21} aria-hidden="true" /></button></DialogPrimitive.Trigger>
        <DialogPrimitive.Portal><DialogPrimitive.Overlay className="dialog-overlay" /><DialogPrimitive.Content className="mobile-sidebar" dir="rtl">
          <DialogPrimitive.Title className="sr-only">منوی اصلی</DialogPrimitive.Title><DialogPrimitive.Description className="sr-only">انتخاب بخش فضای کاری</DialogPrimitive.Description>
          <DialogPrimitive.Close className="close mobile-drawer-close" aria-label="بستن منو"><X aria-hidden="true" size={19} /></DialogPrimitive.Close>
          <SidebarContents role={role} onNavigate={() => setMobileOpen(false)} />
        </DialogPrimitive.Content></DialogPrimitive.Portal>
      </DialogPrimitive.Root>
      <div><div className="top-brand">هوژان</div><div className="top-sub">پایگاه دانش و همکاری سازمانی</div></div></div>
      <div className="top-left">
        <Link to="/login" className="circle-btn" aria-label={accountLabel} title={accountLabel}><UserRound size={20} aria-hidden="true" /></Link>
        <InfoDialog kind="help" role={role} /><InfoDialog kind="notifications" role={role} /><div className="top-divider" /><WorkspaceRoleBadge role={role} /><ProfileDialog role={role} />
      </div>
    </header><main id="mainContent" className="content" tabIndex={-1}><Outlet context={role} /></main></div>
  </div></>;
}
