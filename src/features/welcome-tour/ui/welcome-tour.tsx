import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { type KeyboardEvent, type ReactNode, type TouchEvent, useRef, useState } from "react";
import type { LoginSession } from "../../session/api/auth";
import { useAuthStore } from "../../session/model/auth-store";
import type { WorkspaceRole } from "../../session/model/permissions";
import { slidesFor } from "../model/welcome-tour-slides";
import { hasSeenWelcomeTour, markWelcomeTourSeen } from "../model/welcome-tour-persistence";
import "./welcome-tour.css";

// In-memory fallback for browsers where persistent storage is blocked.
const completed = new WeakMap<LoginSession, Set<string>>();
const number = new Intl.NumberFormat("fa-IR");

export function WelcomeTour({ role, children }: { role: WorkspaceRole; children: ReactNode }) {
  const session = useAuthStore((state) => state.session);
  const organizationId = useAuthStore((state) => state.organizationId);
  if (!session || organizationId === null) return null;
  return <WelcomeTourDialog key={`${organizationId}:${role}`} session={session} organizationId={organizationId} role={role}>{children}</WelcomeTourDialog>;
}

function WelcomeTourDialog({ session, organizationId, role, children }: { session: LoginSession; organizationId: number; role: WorkspaceRole; children: ReactNode }) {
  const membership = `${organizationId}:${role}`;
  const [dismissed, setDismissed] = useState(() => hasSeenWelcomeTour(session.user.id, organizationId) || (completed.get(session)?.has(membership) ?? false));
  const [index, setIndex] = useState(0);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const slides = slidesFor(role);
  const slide = slides[index];
  if (!slide) return <>{children}</>;
  const last = index === slides.length - 1;

  function dismiss() {
    const seen = completed.get(session) ?? new Set<string>();
    seen.add(membership);
    completed.set(session, seen);
    markWelcomeTourSeen(session.user.id, organizationId);
    setDismissed(true);
  }
  function advance() { setIndex((current) => Math.min(current + 1, slides.length - 1)); }
  function previous() { setIndex((current) => Math.max(current - 1, 0)); }
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === "ArrowLeft") { event.preventDefault(); advance(); }
    if (event.key === "ArrowRight") { event.preventDefault(); previous(); }
  }
  function onTouchStart(event: TouchEvent<HTMLDivElement>) {
    const touch = event.touches.length === 1 ? event.touches[0] : undefined;
    touchStart.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
  }
  function onTouchEnd(event: TouchEvent<HTMLDivElement>) {
    const start = touchStart.current;
    touchStart.current = null;
    const touch = event.changedTouches[0];
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dx > 0) advance(); else previous();
  }

  // Mount the destination only when the intro is closed. A direct link may open
  // its own modal (e.g. a version review), so do not stack competing focus traps.
  return <>{dismissed && children}<Dialog.Root open={!dismissed} onOpenChange={(open) => { if (!open) dismiss(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="hoozhan-welcome-overlay" />
      <Dialog.Content
        dir="rtl"
        className="hoozhan-welcome-tour"
        data-testid="welcome-tour"
        onKeyDown={onKeyDown}
        onInteractOutside={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (!document.querySelector('[role="dialog"][data-state="open"]')) {
            document.getElementById("mainContent")?.focus({ preventScroll: true });
          }
        }}
      >
        <Dialog.Title className="hoozhan-welcome-sr">آشنایی با ماژول‌های هوژان</Dialog.Title>
        <Dialog.Description className="hoozhan-welcome-sr">معرفی بخش‌های قابل استفاده متناسب با نقش شما؛ برای ادامه از دکمه‌های بعدی و قبلی استفاده کنید.</Dialog.Description>
        <header className="hoozhan-welcome-header">
          <div className="hoozhan-welcome-brand">
            <img src="/hoozhan-logo.png" alt="" width={56} height={64} />
            <div><strong>هوژان</strong><small>فضای هوشمند دانش سازمانی</small></div>
          </div>
        </header>
        <div className="hoozhan-welcome-body" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onTouchCancel={() => { touchStart.current = null; }}>
          <div className="hoozhan-welcome-copy" aria-live="polite" aria-atomic="true">
            <div key={slide.id} className="hoozhan-welcome-enter" data-testid="welcome-tour-slide" data-slide-id={slide.id}>
              <h2>{slide.title}</h2>
              <span className="hoozhan-welcome-accent" aria-hidden="true" />
              <p>{slide.description}</p>
            </div>
          </div>
          <div className="hoozhan-welcome-art" aria-hidden="true">
            <img key={slide.id} className="hoozhan-welcome-enter" src={slide.image} alt="" width={900} height={760} draggable={false} />
          </div>
        </div>
        <footer className="hoozhan-welcome-footer">
          <div className="hoozhan-welcome-meta">
            <span className="hoozhan-welcome-count" aria-label={`اسلاید ${number.format(index + 1)} از ${number.format(slides.length)}`}>{number.format(index + 1)} از {number.format(slides.length)}</span>
            <button className="hoozhan-welcome-skip" type="button" onClick={dismiss}>رد کردن</button>
          </div>
          <div className="hoozhan-welcome-dots" role="group" aria-label="انتخاب اسلاید">
            {slides.map((item, position) => <button key={item.id} type="button" className="hoozhan-welcome-dot" aria-label={`نمایش اسلاید ${number.format(position + 1)}: ${item.title}`} aria-current={position === index ? "step" : undefined} onClick={() => setIndex(position)}><span /></button>)}
          </div>
          <div className="hoozhan-welcome-actions">
            <button className="hoozhan-welcome-prev" type="button" disabled={index === 0} onClick={previous}><ChevronRight size={19} aria-hidden="true" />قبلی</button>
            <button className="hoozhan-welcome-next" type="button" onClick={last ? dismiss : advance}>{last ? "شروع استفاده از هوژان" : "بعدی"}<ChevronLeft size={19} aria-hidden="true" /></button>
          </div>
        </footer>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root></>;
}
