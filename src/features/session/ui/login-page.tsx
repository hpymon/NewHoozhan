import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Building2, Eye, EyeOff, LockKeyhole, LogIn, LogOut, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { toApiError } from "@/shared/api/api-error";
import { Button } from "@/shared/ui/button";
import { login, logout } from "../api/auth";
import { useAuthStore } from "../model/auth-store";
import { workspaceRoleFor } from "../model/workspace-role";
import { destinationFor, homeFor, pagePath } from "../model/permissions";
import "./login.css";

export function LoginPage() {
  const { session, organizationId, setSession, selectOrganization, clearSession } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const emailInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);
  const selected = session?.organizations.find((org) => org.id === organizationId);
  const role = workspaceRoleFor(session, organizationId);
  const needsOrganization = Boolean(session?.organizations.length && !selected);
  const title = !session ? "ورود به حساب" : needsOrganization ? "انتخاب سازمان" : "حساب سازمانی";

  useEffect(() => () => request.current?.abort(), []);
  // biome-ignore lint/correctness/useExhaustiveDependencies(title): Focus the heading when the form changes step.
  useEffect(() => { heading.current?.focus(); }, [title]);

  function openDashboard() {
    const current = useAuthStore.getState();
    const authorizedRole = workspaceRoleFor(current.session, current.organizationId);
    if (authorizedRole) navigate(destinationFor(authorizedRole, (location.state as { from?: unknown } | null)?.from), { replace: true });
    else setError("نقش دسترسی معتبر برای این سازمان تعیین نشده است. با مدیر سامانه تماس بگیرید.");
  }

  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (request.current) return;
    const form = new FormData(event.currentTarget);
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    try {
      const result = await login(String(form.get("email")).trim(), String(form.get("password")), controller.signal);
      if (controller.signal.aborted) return;
      queryClient.clear();
      setSession(result);
      setVisible(false);
      if (result.organizations.length === 1) openDashboard();
    } catch (cause) {
      if (controller.signal.aborted) return;
      const { status } = toApiError(cause);
      if (status === 401 || status === 422) setError("ایمیل یا رمز عبور درست نیست.");
      else if (status === 403) setError("ورود با این حساب مجاز نیست.");
      else if (status === 429) setError("دفعات تلاش زیاد است. کمی بعد دوباره امتحان کنید.");
      else setError("ورود انجام نشد. اتصال به سرور را بررسی کنید و دوباره تلاش کنید.");
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  function fillTestAccount(email: string) {
    if (!emailInput.current || !passwordInput.current) return;
    emailInput.current.value = email;
    passwordInput.current.value = "hoozhan123";
  }

  function submitOrganization(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = Number(new FormData(event.currentTarget).get("organization"));
    if (!selectOrganization(id)) return;
    queryClient.clear();
    openDashboard();
  }

  async function signOut() {
    if (!session || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    // Remove local access immediately, even when the backend is unreachable.
    clearSession();
    queryClient.clear();
    try {
      await logout(session.token, controller.signal);
    } catch (cause) {
      if (controller.signal.aborted) return;
      if (toApiError(cause).status !== 401) setError("نشست این مرورگر بسته شد، اما لغو توکن در سرور تأیید نشد.");
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <main className="login-page" dir="rtl" aria-labelledby="login-title">
      <div className="login-shell card">
        <div className="login-content">
          <div className="login-brand">
            <img src="/hoozhan-logo.png" alt="" width={51} height={51} />
            <span><strong>هوژان</strong><small>فضای هوشمند دانش سازمانی</small></span>
          </div>
          <header className="login-heading">
            <span className="icon-bg"><ShieldCheck size={22} aria-hidden="true" /></span>
            <h1 id="login-title" ref={heading} tabIndex={-1}>{title}</h1>
            <p className="muted">{!session ? "با حساب سازمانی خود وارد هوژان شوید." : needsOrganization ? "برای ادامه، سازمان موردنظر خود را انتخاب کنید." : session.user.name}</p>
          </header>
          {error && <p className="login-error" role="alert">{error}</p>}
          {!session ? (
            <form className="login-form" onSubmit={submitLogin}>
              <div className="login-field">
                <label htmlFor="login-email">ایمیل سازمانی</label>
                <div className="login-input"><Mail size={18} aria-hidden="true" /><input ref={emailInput} id="login-email" name="email" type="email" dir="ltr" autoComplete="username" placeholder="name@company.com" required disabled={busy} /></div>
              </div>
              <div className="login-field">
                <label htmlFor="login-password">رمز عبور</label>
                <div className="login-input"><LockKeyhole size={18} aria-hidden="true" /><input ref={passwordInput} id="login-password" name="password" type={visible ? "text" : "password"} dir="ltr" autoComplete="current-password" required disabled={busy} />
                  <button type="button" className="login-eye" onClick={() => setVisible(!visible)} aria-label={visible ? "پنهان کردن رمز عبور" : "نمایش رمز عبور"} disabled={busy}>{visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}</button>
                </div>
              </div>
              <Button type="submit" variant="primary" className="login-submit" disabled={busy}><LogIn size={17} aria-hidden="true" />{busy ? "در حال ورود…" : "ورود به هوژان"}</Button>
            </form>
          ) : (
            <div className="login-form">
              {needsOrganization ? (
                <form className="login-form" onSubmit={submitOrganization}>
                  <div className="login-field">
                    <label htmlFor="login-org">سازمان</label>
                    <select className="login-select" id="login-org" name="organization" defaultValue="" required disabled={busy}>
                      <option value="" disabled>انتخاب کنید</option>
                      {session.organizations.map((org) => <option key={org.id} value={org.id}>{org.name}</option>)}
                    </select>
                  </div>
                  <Button type="submit" variant="primary" disabled={busy}>ادامه به داشبورد<ArrowLeft size={17} aria-hidden="true" /></Button>
                </form>
              ) : selected ? (
                <div className="notice"><Building2 size={17} aria-hidden="true" /><span>{selected.name}</span></div>
              ) : (
                <p className="notice">برای این حساب عضویت فعال در هیچ سازمانی پیدا نشد.</p>
              )}
              {selected && session.organizations.length > 1 && <form className="login-form" onSubmit={submitOrganization}>
                <div className="login-field"><label htmlFor="change-org">تغییر سازمان</label><select className="login-select" id="change-org" name="organization" defaultValue={organizationId ?? ""} disabled={busy}>{session.organizations.map((org) => <option key={org.id} value={org.id}>{org.name}</option>)}</select></div>
                <Button type="submit" disabled={busy}>انتخاب سازمان</Button>
              </form>}
              <Button onClick={signOut} disabled={busy}><LogOut size={17} aria-hidden="true" />{busy ? "در حال خروج…" : "خروج از حساب"}</Button>
            </div>
          )}
          {session && selected && !role && !error && <p className="login-error" role="alert">نقش دسترسی معتبر برای این سازمان تعیین نشده است. با مدیر سامانه تماس بگیرید.</p>}
          {role && <footer className="login-footer"><Link to={pagePath(homeFor(role))}>بازگشت به داشبورد <ArrowLeft size={15} aria-hidden="true" /></Link></footer>}
        </div>
        <aside className="login-hero" aria-label="درباره هوژان">
          <div className="login-hero-label"><Sparkles size={17} aria-hidden="true" /> دستیار دانش هوژان</div>
          <h2>از یک سؤال شروع کن؛<span>به دانش یک سازمان برس.</span></h2>
          <p>مستندات، تجربه‌های همکاران و پاسخ‌های سازمانی را در یک فضای کاری پیدا کن.</p>
          <img src="/knowledge-orbit.svg" alt="" width={350} height={225} />
        </aside>
      </div>
      {!session && <aside className="login-test-banner" aria-label="ورود آزمایشی">
        <button type="button" onClick={() => fillTestAccount("s.parchini@hoozhan-ekm.ir")} disabled={busy}>مدیر تیم</button>
        <button type="button" onClick={() => fillTestAccount("a.katani@hoozhan-ekm.ir")} disabled={busy}>عضو تیم</button>
        <button type="button" onClick={() => fillTestAccount("f.movaghari@hoozhan-ekm.ir")} disabled={busy}>نیروی جدید</button>
      </aside>}
    </main>
  );
}
