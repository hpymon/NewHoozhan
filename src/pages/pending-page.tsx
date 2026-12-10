import { Construction } from "lucide-react";
import { Link } from "react-router";
import { homeFor, pagePath, pages, type PageId, type WorkspaceRole } from "@/features/session/model/permissions";
export function PendingPage({ page, role }: { page: PageId; role: WorkspaceRole }) {
  const home = homeFor(role);
  return <section className="card pad-lg pending-page"><div className="icon-bg purple"><Construction aria-hidden="true" /></div><div className="overline">برنامه توسعه مرحله‌ای</div><h1>{pages[page].label}</h1><p className="muted">این ماژول هنوز پیاده‌سازی نشده است. منو و کنترل دسترسی نمایشی آن آماده است؛ عملیات واقعی پس از تحویل مرحله مربوط اضافه می‌شود.</p>{page !== home && <Link className="btn secondary" to={pagePath(home)}>بازگشت به فضای اصلی</Link>}</section>;
}
