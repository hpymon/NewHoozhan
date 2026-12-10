import { useQuery } from "@tanstack/react-query";
import { FileText, Search } from "lucide-react";
import { useState } from "react";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/shared/ui/dialog";
import { ErrorState, LoadingState } from "@/shared/ui/state";
import { knowledgeRepository } from "../api/repository";
import { normalizeSearch, type SourceReference } from "../model/knowledge";
import "./knowledge.css";

// Consumers persist stable references (id + version), never filenames or extracted text.
export interface SelectedSource { id: string; version: string }
const sourceKey = (source: SelectedSource) => JSON.stringify([source.id, source.version]);
function PickerBody({ value, onConfirm, onCancel, extraSources }: { value: readonly SelectedSource[]; onConfirm: (value: SelectedSource[]) => void; onCancel: () => void; extraSources: readonly SourceReference[] }) {
  const [selected, setSelected] = useState<SelectedSource[]>(() => value.map((source) => ({ ...source })));
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const query = useQuery({ queryKey: ["knowledge", "sources"], queryFn: ({ signal }) => knowledgeRepository.sources(signal), staleTime: 0 });
  const refs = [...(query.data ?? []), ...extraSources];
  const validKeys = new Set(refs.map(sourceKey));
  const validSelection = selected.filter((item) => validKeys.has(sourceKey(item)));
  const selectedKeys = new Set(validSelection.map(sourceKey));
  const terms = normalizeSearch(search).split(" ").filter(Boolean);
  const matching = refs.filter((source) => terms.every((term) => normalizeSearch(`${source.title} ${source.product} ${source.kind}`).includes(term)));
  const pageSize = 5;
  const current = Math.min(page, Math.max(0, Math.ceil(matching.length / pageSize) - 1));
  function toggle(source: SourceReference) {
    const key = sourceKey(source);
    setSelected((previous) => previous.some((item) => sourceKey(item) === key) ? previous.filter((item) => sourceKey(item) !== key) : [...previous, { id: source.id, version: source.version }]);
  }
  if (query.isPending) return <LoadingState />;
  if (query.isError) return <ErrorState onRetry={() => { void query.refetch(); }} />;
  return <div className="knowledge-picker">
    <label className="knowledge-search"><Search size={18} aria-hidden="true" /><input aria-label="جست‌وجو در منابع منتشرشده" placeholder="عنوان یا محصول منبع…" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} /></label>
    <p className="mini">فقط نسخه منتشرشده و دارای مجوز قابل انتخاب است. در حالت نمونه مجوزها نمایشی‌اند.{extraSources.length > 0 && " مراجع Git نیز نمونه محلی هستند."}</p>
    <div className="knowledge-picker-list">{matching.slice(current * pageSize, (current + 1) * pageSize).map((source) => <label className="knowledge-picker-row" key={sourceKey(source)}><input type="checkbox" checked={selectedKeys.has(sourceKey(source))} onChange={() => toggle(source)} /><span className="knowledge-file"><FileText size={18} aria-hidden="true" /></span><span className="knowledge-picker-copy"><strong>{source.title}</strong><small>{source.product} · <bdi>{source.kind === "Git" ? "Commit " : "v"}{source.version}</bdi> · {source.searchable ? "متن قابل بازیابی" : "فقط مشخصات"}</small></span></label>)}{matching.length === 0 && <p className="mini">منبع منتشرشده‌ای پیدا نشد.</p>}</div>
    <div className="knowledge-pagination"><span className="mini">{matching.length.toLocaleString("fa-IR")} نتیجه</span><div className="row"><Button size="sm" disabled={current === 0} onClick={() => setPage(current - 1)}>قبلی</Button><Button size="sm" disabled={(current + 1) * pageSize >= matching.length} onClick={() => setPage(current + 1)}>بعدی</Button></div></div>
    {validSelection.length !== selected.length && <p className="knowledge-error" role="status">برخی نسخه‌های انتخابی دیگر قابل استفاده نیستند و حذف می‌شوند.</p>}
    <footer className="knowledge-form-actions"><Button variant="primary" disabled={query.isFetching} onClick={() => onConfirm(validSelection)}>تأیید انتخاب ({validSelection.length.toLocaleString("fa-IR")})</Button><Button onClick={onCancel}>انصراف</Button></footer>
  </div>;
}
export function SourcePicker({ value, onChange, extraSources = [] }: { value: readonly SelectedSource[]; onChange: (value: SelectedSource[]) => void; extraSources?: readonly SourceReference[] }) {
  const [open, setOpen] = useState(false);
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button>انتخاب منابع{value.length ? ` (${value.length.toLocaleString("fa-IR")})` : ""}</Button></DialogTrigger><DialogContent title="انتخاب منابع دانش" description={extraSources.length ? "اسناد منتشرشده و مراجع نمونه Git را انتخاب کنید." : "نسخه‌های منتشرشده را برای استفاده در این عملیات انتخاب کنید."}><PickerBody extraSources={extraSources} value={value} onConfirm={(next) => { onChange(next); setOpen(false); }} onCancel={() => setOpen(false)} /></DialogContent></Dialog>;
}
