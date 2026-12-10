import { ShieldCheck, UserRound } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Dialog, DialogContent, DialogTrigger } from "@/shared/ui/dialog";
import { useAuthStore } from "../model/auth-store";
import { access, pagePath, pages, type WorkspaceRole } from "../model/permissions";
import { initials, roleLabels } from "../model/roles";
export function ProfileDialog({ role }: { role: WorkspaceRole }) {
  const session = useAuthStore((state) => state.session);
  const organizationId = useAuthStore((state) => state.organizationId);
  const [open, setOpen] = useState(false);
  const organization = session?.organizations.find((item) => item.id === organizationId);
  const name = session?.user.name ?? roleLabels[role];
  const fields = [["نام و نام خانوادگی", name], ["نقش دسترسی", roleLabels[role]], ["سازمان", organization?.name]];
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild><button type="button" className="profile-trigger" aria-label="مشاهده پروفایل من" title={`پروفایل ${name}`}>
      <span className="avatar" aria-hidden="true">{initials(name)}</span><span className="profile-trigger-text"><strong>{name}</strong><small>پروفایل من</small></span>
    </button></DialogTrigger>
    <DialogContent title="پروفایل من" description="اطلاعات حساب سازمانی">
      <div className="stack"><div className="profile-head"><span className="profile-large-avatar" aria-hidden="true">{initials(name)}</span><div><h2>{name}</h2><div className="row wrap"><span className="pill teal">{roleLabels[role]}</span><span className="pill purple">{organization?.name ?? "—"}</span></div></div></div>
      <section><h3 className="row"><UserRound size={19} aria-hidden="true" /> اطلاعات فردی و سازمانی</h3><dl className="profile-grid">{fields.map(([label, value]) => <div className="profile-field" key={label}><dt>{label}</dt><dd>{value ?? "ثبت نشده"}</dd></div>)}</dl></section>
      <section><h3>بخش‌های قابل دسترسی</h3><div className="profile-access">{access[role].map((id) => <Link key={id} to={pagePath(id)} className="btn secondary sm" onClick={() => setOpen(false)}>{pages[id].label}</Link>)}</div></section>
      <div className="notice"><ShieldCheck size={18} aria-hidden="true" /><span>برای تغییر اطلاعات سازمانی یا نقش خود به ادمین مراجعه کن. کنترل واقعی مجوزها در Backend انجام خواهد شد.</span></div></div>
    </DialogContent>
  </Dialog>;
}
