import { useMutation } from "@tanstack/react-query";
import { Send, Upload } from "lucide-react";
import { useId, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/shared/ui/button";
import type { CatalogLookups } from "@/features/knowledge/model/knowledge";
import { CODE_ATTACHMENT_ACCEPT, validateCodeAttachment } from "../api/code-upload-validation";
import { codesRepository } from "../api/codes-repository";

// Keep the existing Knowledge form untouched: code uploads allow ZIP and Excel.
export function CodeUploadForm({ lookups, onDone, onCancel }: { lookups: CatalogLookups; onDone: () => void; onCancel: () => void }) {
  const [title, setTitle] = useState("");
  const [product, setProduct] = useState(lookups.folders?.[0]?.id ?? lookups.products[0] ?? "");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const [formError, setFormError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const fileLabelId = useId();
  const mutation = useMutation({
    mutationFn: () => {
      if (!file) throw new Error("انتخاب فایل الزامی است.");
      return codesRepository.add({ title: title.trim(), product, tags: "", content: description, filename: file.name }, file);
    },
    onSuccess: () => { toast.success("فایل سورس‌کد با موفقیت ثبت شد."); onDone(); },
  });
  function pickFile(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.currentTarget.files?.[0];
    setFile(null);
    setFileError("");
    if (!selected) return;
    const error = validateCodeAttachment(selected);
    if (error) { setFileError(error); event.currentTarget.value = ""; return; }
    setFile(selected);
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending) return;
    if (!title.trim() || title.length > 160) { setFormError("عنوان الزامی است و نباید بیشتر از ۱۶۰ کاراکتر باشد."); return; }
    if (lookups.folders?.length && !lookups.folders.some(folder => folder.id === product)) { setFormError("محصول معتبر انتخاب کنید."); return; }
    if (!file) { setFileError("انتخاب فایل الزامی است."); return; }
    const error = validateCodeAttachment(file);
    if (error) { setFileError(error); return; }
    setFormError("");
    mutation.mutate();
  }
  return <form className="knowledge-form" noValidate onSubmit={submit}>
    <fieldset className="knowledge-form-grid" disabled={mutation.isPending}>
      <label className="knowledge-field knowledge-full">عنوان سند *
        <input value={title} maxLength={160} onChange={e => { setTitle(e.target.value); setFormError(""); }} placeholder="عنوان فایل سورس‌کد" />
      </label>
      <label className="knowledge-field knowledge-full">محصول *
        <select value={product} onChange={e => setProduct(e.target.value)}>
          {lookups.folders ? <>{!lookups.folders.length && <option value="">محصولی تعریف نشده است</option>}{lookups.folders.map(folder => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</> : lookups.products.map(name => <option key={name} value={name}>{name}</option>)}
        </select>
      </label>
      <div className="knowledge-field knowledge-full">
        <span id={fileLabelId}>انتخاب فایل *</span>
        <input ref={fileInput} type="file" hidden accept={CODE_ATTACHMENT_ACCEPT} aria-labelledby={fileLabelId} aria-invalid={Boolean(fileError)} onChange={pickFile} />
        <div className="knowledge-file-picker" dir="rtl" data-invalid={Boolean(fileError)}>
          <Button type="button" className="knowledge-file-picker-button" onClick={() => fileInput.current?.click()}><Upload size={17} aria-hidden="true" />{file ? "تغییر فایل" : "انتخاب فایل"}</Button>
          <span className="knowledge-file-picker-name" aria-live="polite">{file ? <bdi title={file.name}>{file.name}</bdi> : "هنوز فایلی انتخاب نشده است"}</span>
          {file && <Button size="sm" variant="ghost" onClick={() => { setFile(null); if (fileInput.current) fileInput.current.value = ""; }}>حذف فایل</Button>}
        </div>
        <small>فرمت‌های مجاز: PDF، DOCX، XLS، XLSX و ZIP · حداکثر ۱۰ مگابایت.</small>
      </div>
      {fileError && <p className="knowledge-full knowledge-error" role="alert">{fileError}</p>}
      <label className="knowledge-field knowledge-full">توضیحات سند
        <textarea value={description} maxLength={60_000} rows={4} onChange={e => setDescription(e.target.value)} placeholder="توضیحات یا نکات فایل را وارد کنید." />
      </label>
    </fieldset>
    {formError && <p className="knowledge-error" role="alert">{formError}</p>}
    {mutation.isError && <p className="knowledge-error" role="alert">{mutation.error instanceof Error ? mutation.error.message : "آپلود ناموفق بود."}</p>}
    <footer className="knowledge-form-actions"><Button variant="primary" type="submit" disabled={mutation.isPending || Boolean(lookups.folders && !lookups.folders.length)}><Send size={16} aria-hidden="true" /> {mutation.isPending ? "در حال ثبت…" : "ثبت سند"}</Button><Button onClick={onCancel} disabled={mutation.isPending}>انصراف</Button></footer>
  </form>;
}
