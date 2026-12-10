import { BookOpen, FileText } from "lucide-react";
import { useState } from "react";
import type { ChatDocument } from "../api/chat-documents";
import type { SelectedSource } from "@/features/knowledge/ui/source-picker";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/shared/ui/dialog";
import "./chat.css";

interface Props {
  documents: readonly ChatDocument[];
  isLoading: boolean;
  isError: boolean;
  hasSelectedFolder: boolean;
  onRetry: () => void;
  value: SelectedSource[];
  onChange: (value: SelectedSource[]) => void;
}

export function ChatDocumentSourceField({ documents, isLoading, isError, hasSelectedFolder, onRetry, value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState<SelectedSource[]>([]);
  const filtered = documents.filter((doc) => `${doc.title} ${doc.description}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const isSelected = (doc: ChatDocument) => draft.some((item) => item.id === doc.id);
  function toggle(doc: ChatDocument) {
    setDraft((current) => current.some((item) => item.id === doc.id)
      ? current.filter((item) => item.id !== doc.id)
      : [...current, { id: doc.id, version: doc.version }]);
  }
  return <section className="chat-scope" aria-label="انتخاب منابع دانش">
    <div className="chat-scope-head"><div><strong className="row"><BookOpen size={16} aria-hidden="true" /> انتخاب منابع دانش (اختیاری)</strong><p className="mini">اسناد مربوط به محدوده محصول انتخاب‌شده</p></div>
      <Dialog open={open} onOpenChange={(next) => {
        setOpen(next);
        if (next) { setDraft(value.filter((item) => documents.some((doc) => doc.id === item.id))); setSearch(""); }
      }}>
        <DialogTrigger asChild><Button disabled={!hasSelectedFolder}>انتخاب منابع{value.length ? ` (${value.length.toLocaleString("fa-IR")})` : ""}</Button></DialogTrigger>
        <DialogContent title="انتخاب منابع دانش" description="اسناد محدوده محصول را برای این پرسش انتخاب کنید.">
          <div className="stack chat-document-dialog">
            {isLoading ? <p role="status">در حال دریافت اسناد...</p> : isError ? <div className="knowledge-error" role="alert">دریافت اسناد ناموفق بود. <Button onClick={onRetry}>تلاش مجدد</Button></div> : <>
              <label className="knowledge-field">جست‌وجوی سند<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="عنوان یا توضیح سند" /></label>
              <div className="knowledge-picker-list">{filtered.map((doc) => <label className="knowledge-picker-row" key={doc.id}>
                <input type="checkbox" checked={isSelected(doc)} onChange={() => toggle(doc)} />
                <span className="knowledge-file"><FileText size={18} aria-hidden="true" /></span>
                <span className="knowledge-picker-copy"><strong>{doc.title}</strong><small>{doc.description || "توضیحی ثبت نشده است."}</small></span>
              </label>)}{filtered.length === 0 && <p className="mini">سندی پیدا نشد.</p>}</div>
              <div className="knowledge-form-actions"><Button variant="primary" onClick={() => { onChange(draft); setOpen(false); }}>تأیید انتخاب ({draft.length.toLocaleString("fa-IR")})</Button><Button onClick={() => setOpen(false)}>انصراف</Button></div>
            </>}
          </div>
        </DialogContent>
      </Dialog>
    </div>
    <div className="chat-source-list">{!hasSelectedFolder ? <span className="mini">ابتدا محدوده محصول را انتخاب کنید.</span> : isLoading ? <span className="mini" role="status">در حال دریافت اسناد...</span> : isError ? <span className="knowledge-error" role="alert">دریافت اسناد ناموفق بود. <button type="button" onClick={onRetry}>تلاش مجدد</button></span> : value.length ? value.map((source) => {
      const doc = documents.find((item) => item.id === source.id);
      return doc ? <span className="chat-source-chip" key={source.id}><FileText size={14} aria-hidden="true" /><span>{doc.title}</span></span> : null;
    }) : <span className="mini">{documents.length ? `${documents.length.toLocaleString("fa-IR")} سند آماده انتخاب است.` : "سندی برای این محدوده وجود ندارد."}</span>}</div>
  </section>;
}
