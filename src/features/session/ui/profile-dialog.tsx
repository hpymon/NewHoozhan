import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, UserRound, X } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { toApiError } from "@/shared/api/api-error";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/shared/ui/dialog";
import { logout } from "../api/auth";
import { useAuthStore } from "../model/auth-store";
import type { WorkspaceRole } from "../model/permissions";
import { initials, roleLabels } from "../model/roles";
import "./profile-logout.css";
export function ProfileDialog({ role }: { role: WorkspaceRole }) {
  const session = useAuthStore((state) => state.session);
  const organizationId = useAuthStore((state) => state.organizationId);
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const organization = session?.organizations.find((item) => item.id === organizationId);
  const name = session?.user.name ?? roleLabels[role];
  const fields = [["نام و نام خانوادگی", name], ["نقش دسترسی", roleLabels[role]], ["سازمان", organization?.name]];

  async function signOut() {
    const { session: currentSession, clearSession } = useAuthStore.getState();
    if (!currentSession) return;
    const controller = new AbortController();
    // Remove local access immediately and let the token revocation finish after navigation.
    setOpen(false);
    clearSession();
    queryClient.clear();
    navigate("/login", { replace: true });
    try {
      await logout(currentSession.token, controller.signal);
    } catch (cause) {
      if (toApiError(cause).status !== 401) toast.warning("نشست این مرورگر بسته شد، اما لغو توکن در سرور تأیید نشد.");
    }
  }

  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild><button type="button" className="profile-trigger" aria-label="مشاهده پروفایل من" title={`پروفایل ${name}`}>
      <span className="avatar" aria-hidden="true">{initials(name)}</span><span className="profile-trigger-text"><strong>{name}</strong><small>پروفایل من</small></span>
    </button></DialogTrigger>
    <DialogContent title="پروفایل من" description="اطلاعات حساب سازمانی">
      <div className="stack"><div className="profile-head"><span className="profile-large-avatar" aria-hidden="true">{initials(name)}</span><div><h2>{name}</h2><div className="row wrap"><span className="pill teal">{roleLabels[role]}</span><span className="pill purple">{organization?.name ?? "—"}</span></div></div></div>
      <section><h3 className="row"><UserRound size={19} aria-hidden="true" /> اطلاعات فردی و سازمانی</h3><dl className="profile-grid">{fields.map(([label, value]) => <div className="profile-field" key={label}><dt>{label}</dt><dd>{value ?? "ثبت نشده"}</dd></div>)}</dl></section>
      <div className="row wrap">
        {session && session.organizations.length > 1 && <Link to="/login" className="btn secondary" onClick={() => setOpen(false)}>تغییر سازمان</Link>}
        <Dialog>
          <DialogTrigger asChild>
            <button type="button" className="profile-logout-trigger">
              <span className="profile-logout-trigger-icon" aria-hidden="true"><LogOut size={21} strokeWidth={1.9} /></span>
              <span>خروج از حساب کاربری</span>
            </button>
          </DialogTrigger>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="profile-logout-overlay" />
            <DialogPrimitive.Content className="profile-logout-confirmation" dir="rtl">
              <DialogClose className="profile-logout-close" aria-label="بستن پنجره"><X size={19} aria-hidden="true" /></DialogClose>
              <div className="profile-logout-confirmation-icon" aria-hidden="true">
                <span><LogOut size={32} strokeWidth={1.8} /></span>
              </div>
              <DialogPrimitive.Title className="profile-logout-title">از حساب کاربری خارج می‌شوید؟</DialogPrimitive.Title>
              <DialogPrimitive.Description className="profile-logout-description">برای دسترسی مجدد به هوژان، لازم است دوباره وارد حساب کاربری خود شوید.</DialogPrimitive.Description>
              <div className="profile-logout-actions">
                <button type="button" className="profile-logout-confirm" onClick={signOut}>خروج از حساب</button>
                <DialogClose asChild><button type="button" className="profile-logout-cancel">انصراف</button></DialogClose>
              </div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </Dialog>
      </div></div>
    </DialogContent>
  </Dialog>;
}
