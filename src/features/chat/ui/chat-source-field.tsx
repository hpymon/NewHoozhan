import { useQuery } from "@tanstack/react-query";
import { BookOpen, FileText } from "lucide-react";
import { knowledgeRepository } from "@/features/knowledge/api/repository";
import { SourcePicker, type SelectedSource } from "@/features/knowledge/ui/source-picker";
import { formatNumber } from "@/shared/lib/utils";
import "./chat.css";

export function ChatSourceField({ label, value, onChange }: { label: string; value: SelectedSource[]; onChange: (value: SelectedSource[]) => void }) {
  const query = useQuery({ queryKey: ["knowledge", "sources"], queryFn: ({ signal }) => knowledgeRepository.sources(signal), enabled: value.length > 0, staleTime: 0 });
  const refs = query.data ?? [];
  return <section className="chat-scope" aria-label={label}><div className="chat-scope-head"><div><strong className="row"><BookOpen size={16} aria-hidden="true" /> {label}</strong><p className="mini">انتخاب از اسناد منتشرشده مستندات سازمانی</p></div><SourcePicker value={value} onChange={onChange} /></div><div className="chat-source-list">{value.length ? <><span className="mini">{formatNumber(value.length)} منبع انتخاب‌شده</span>{value.map((source) => {
    const ref = refs.find((item) => item.id === source.id && item.version === source.version);
    return <span className="chat-source-chip" key={JSON.stringify([source.id, source.version])}><FileText size={14} aria-hidden="true" /><span>{ref?.title ?? (query.isPending ? "در حال دریافت منبع…" : "منبع ناموجود")}</span><small><bdi>v{source.version}</bdi></small></span>;
  })}</> : <span className="mini">منبعی انتخاب نشده است.</span>}</div></section>;
}
