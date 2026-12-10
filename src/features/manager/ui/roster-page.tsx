import { Users } from "lucide-react";
import { initials } from "@/features/session/model/roles";
import { formatNumber } from "@/shared/lib/utils";
import "./roster.css";

// Roster-only names supplied by the project owner. Do not change the shared demo
// identities used by onboarding, permissions, reports or document workflows.
const rosterNames = ["آوید کتانی", "سعید رنجبر", "بهراد فراهانی", "مهشاد ایزد پرست", "پریسا عباچی", "ناصر بیاتی", "ریحانه جلال نژاد"] as const;
export function RosterPage() {
  return <section className="stack roster-page" aria-labelledby="roster-title">
    <header className="row wrap"><div className="grow"><h1 id="roster-title">فهرست تیم</h1></div><span className="pill teal"><Users size={17} aria-hidden="true" /> {formatNumber(rosterNames.length)} نفر</span></header>
    <div className="notice">اسامی اعضای تیم به‌صورت دستی ثبت شده‌اند؛ اطلاعات نقش، تیم و لیدر هنوز تعیین نشده است.</div>
    <div className="card roster-table-wrap"><table className="roster-table"><caption className="sr-only">فهرست اعضای تیم</caption><thead><tr><th scope="col">نام و نام خانوادگی</th><th scope="col">نقش دسترسی</th><th scope="col">نقش شغلی</th><th scope="col">تیم</th><th scope="col">لیدر</th></tr></thead><tbody>{rosterNames.map((name) => <tr key={name}><td><div className="row"><span className="avatar" aria-hidden="true">{initials(name)}</span><strong>{name}</strong></div></td><td><span className="pill purple">—</span></td><td><bdi>—</bdi></td><td><bdi>—</bdi></td><td>—</td></tr>)}</tbody></table></div>
  </section>;
}
