import { Users } from "lucide-react";
import { demoPeople } from "@/features/session/model/demo-people";
import { initials, roleLabels } from "@/features/session/model/roles";
import { formatNumber } from "@/shared/lib/utils";
import "./roster.css";

// Read-only demo roster; the live organization/team endpoint is not connected yet.
export function RosterPage() {
  const people = demoPeople.filter((person) => person.appRole === "new" || person.appRole === "team" || person.appRole === "manager");
  return <section className="stack roster-page" aria-labelledby="roster-title">
    <header className="row wrap"><div className="grow"><span className="overline">هوژان / مدیر تیم</span><h1 id="roster-title">فهرست تیم</h1><p className="muted">اعضای تیم، نقش و مسئولیت‌های سازمانی</p></div><span className="pill teal"><Users size={17} aria-hidden="true" /> {formatNumber(people.length)} نفر</span></header>
    <div className="notice">این فهرست از داده‌های نمونه نسخه پیشین تهیه شده است و فهرست واقعی اعضای سازمان نیست.</div>
    <div className="card roster-table-wrap"><table className="roster-table"><caption className="sr-only">فهرست نمونه اعضای تیم</caption><thead><tr><th scope="col">نام و نام خانوادگی</th><th scope="col">نقش دسترسی</th><th scope="col">نقش شغلی</th><th scope="col">تیم</th><th scope="col">لیدر</th></tr></thead><tbody>{people.map((person) => <tr key={person.id}><td><div className="row"><span className="avatar" aria-hidden="true">{initials(person.name)}</span><strong>{person.name}</strong></div></td><td><span className="pill purple">{roleLabels[person.appRole]}</span></td><td><bdi>{person.job}</bdi></td><td><bdi>{person.team}</bdi></td><td>{person.leader}</td></tr>)}</tbody></table></div>
  </section>;
}
