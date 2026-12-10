import type { LucideIcon } from "lucide-react";
import { formatNumber } from "@/shared/lib/utils";

type Tone = "teal" | "blue" | "purple" | "gold" | "coral";
export function ReportMetric({ label, value, icon: Icon, tone, sub }: { label: string; value: string; icon: LucideIcon; tone: Tone; sub?: string }) {
  return <div className="card report-kpi"><span className={`report-kpi-icon ${tone}`}><Icon size={22} aria-hidden="true" /></span><div><span>{label}</span><strong>{value}</strong>{sub && <small>{sub}</small>}</div></div>;
}
export function ReportBar({ label, value, total, tone = "teal", suffix = "" }: { label: string; value: number; total: number; tone?: Tone | "red"; suffix?: string }) {
  return <div className="report-bar"><span title={label}>{label}</span><div className={`report-bar-track ${tone}`} aria-hidden="true"><i style={{ width: `${total ? Math.min(100, value / total * 100) : 0}%` }} /></div><b>{formatNumber(value)}{suffix}</b></div>;
}
export function ReportInsight({ label, value, sub, icon: Icon, tone }: { label: string; value: string; sub: string; icon: LucideIcon; tone: Tone }) {
  return <article className="card report-insight"><span className={`report-kpi-icon ${tone}`}><Icon size={20} aria-hidden="true" /></span><div><span>{label}</span><strong title={value}>{value}</strong><small>{sub}</small></div></article>;
}
