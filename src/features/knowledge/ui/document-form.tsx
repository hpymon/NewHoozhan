import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Send, Upload } from "lucide-react";
import { useId, useRef, useState, type ChangeEvent } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import type { KnowledgeDocument } from "../../../entities/knowledge/model/document";
import { Button } from "@/shared/ui/button";
import { knowledgeRepository } from "../api/repository";
import { KNOWLEDGE_QUERY_KEY, type KnowledgeRepository } from "../api/knowledge-contract";
import { ATTACHMENT_ACCEPT, KnowledgeValidationError, MAX_CONTENT_LENGTH, nextVersion, validateAttachment, validateDocument, validateRevision, type CatalogLookups, type DocumentInput, type VersionInput } from "../model/knowledge";

// One form for the shared payload and the two different submission workflows.
const formSchema = z.object({ title: z.string(), product: z.string(), tags: z.string(), version: z.string(), note: z.string(), content: z.string(), filename: z.string() });
type FormValues = z.infer<typeof formSchema>;
const documentFields = (values: FormValues): DocumentInput => ({ title: values.title, product: values.product, tags: values.tags, content: values.content, filename: values.filename });
const versionFields = (values: FormValues): VersionInput => ({ version: values.version, note: values.note, content: values.content, filename: values.filename });
function createSchema(lookups: CatalogLookups, doc?: KnowledgeDocument) {
  return formSchema.superRefine((values, ctx) => {
    try { if (doc) validateRevision(doc, versionFields(values)); else validateDocument(documentFields(values), lookups); }
    catch (error) {
      if (!(error instanceof KnowledgeValidationError)) throw error;
      ctx.addIssue({ code: "custom", path: [error.field], message: error.message });
    }
  });
}
export function DocumentForm({ doc, lookups, onDone, onCancel, repository = knowledgeRepository }: { repository?: KnowledgeRepository; doc?: KnowledgeDocument; lookups: CatalogLookups; onDone: () => void; onCancel: () => void }) {
  const queryClient = useQueryClient();
  const [reading, setReading] = useState(false);
  const [fileError, setFileError] = useState("");
  const sequence = useRef(0);
  const attachment = useRef<File | undefined>(undefined);
  const fileInput = useRef<HTMLInputElement>(null);
  const fileLabelId = useId();
  const autoText = useRef<string | null>(null);
  const { register, handleSubmit, setValue, getValues, watch, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(createSchema(lookups, doc)), defaultValues: { title: "", product: lookups.products[0] ?? "", tags: "", version: doc ? nextVersion(doc) : "1.0", note: "", content: "", filename: "" },
  });
  const filename = watch("filename");
  const mutation = useMutation({
    mutationFn: ({ values, file }: { values: FormValues; file: File | undefined }) => doc ? repository.revise(doc.id, versionFields(values), file) : repository.add(documentFields(values), file),
    onSuccess: async () => {
      await Promise.all([queryClient.invalidateQueries({ queryKey: [KNOWLEDGE_QUERY_KEY[0]] }), queryClient.invalidateQueries({ queryKey: ["dashboard"] })]);
      toast.success(doc ? "نسخه جدید با موفقیت ثبت شد." : "سند با موفقیت ثبت شد.");
      onDone();
    },
  });
  async function pickFile(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.currentTarget.files?.[0];
    const ticket = ++sequence.current;
    attachment.current = undefined;
    clearAutoText();
    setFileError(""); setReading(false); setValue("filename", "", { shouldValidate: false });
    if (!selected) return;
    const problem = validateAttachment(selected.name, selected.size);
    if (problem) { setFileError(problem); event.currentTarget.value = ""; return; }
    const textFile = /\.(txt|md)$/i.test(selected.name);
    if (textFile && !getValues("content").trim()) {
      setReading(true);
      try {
        const text = await selected.text();
        if (sequence.current !== ticket) return;
        if (text.length > MAX_CONTENT_LENGTH) { setFileError("متن فایل بیش از ۶۰ هزار کاراکتر است؛ متن کلیدی را دستی وارد کن یا فایل کوچک‌تری انتخاب کن."); return; }
        // Never overwrite text typed while the file was being read.
        if (!getValues("content").trim()) { autoText.current = text; setValue("content", text, { shouldDirty: true }); }
      } catch { if (sequence.current === ticket) setFileError("خواندن متن فایل ناموفق بود. دوباره فایل را انتخاب کن."); return; }
      finally { if (sequence.current === ticket) setReading(false); }
    }
    if (sequence.current === ticket) { attachment.current = selected; setValue("filename", selected.name, { shouldDirty: true, shouldValidate: true }); }
  }
  function clearAutoText() {
    if (autoText.current !== null && getValues("content") === autoText.current) setValue("content", "", { shouldDirty: true });
    autoText.current = null;
  }
  function clearFile() {
    clearAutoText();
    sequence.current++; attachment.current = undefined;
    if (fileInput.current) fileInput.current.value = "";
    setValue("filename", "", { shouldValidate: false }); setReading(false); setFileError("");
  }
  const submit = handleSubmit((values) => { if (repository.mode === "http" && !attachment.current) { setFileError("انتخاب فایل الزامی است."); return; } if (!reading && !fileError && !mutation.isPending) mutation.mutate({ values, file: attachment.current }); });
  return <form className="knowledge-form" noValidate onSubmit={submit}>
    <fieldset disabled={mutation.isPending} className="knowledge-form-grid">
      {doc ? <>
        <label className="knowledge-field">شماره نسخه *<input {...register("version")} aria-invalid={Boolean(errors.version)} dir="ltr" maxLength={27} />{errors.version && <span className="knowledge-error" role="alert">{errors.version.message}</span>}</label>
        <label className="knowledge-field knowledge-full">شرح تغییرات *<textarea {...register("note")} rows={2} maxLength={500} aria-invalid={Boolean(errors.note)} />{errors.note && <span className="knowledge-error" role="alert">{errors.note.message}</span>}</label>
      </> : <>
        <label className="knowledge-field knowledge-full">عنوان سند *<input {...register("title")} maxLength={160} aria-invalid={Boolean(errors.title)} placeholder="مثلاً راهنمای سرویس ثبت خسارت" />{errors.title && <span className="knowledge-error" role="alert">{errors.title.message}</span>}</label>
        <label className="knowledge-field knowledge-full">محصول *<select {...register("product")} aria-invalid={Boolean(errors.product)}>{lookups.folders ? <>{!lookups.folders.length && <option value="">محصولی تعریف نشده است</option>}{lookups.folders.map(folder => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</> : lookups.products.map((item) => <option key={item}>{item}</option>)}</select>{errors.product && <span className="knowledge-error" role="alert">{errors.product.message}</span>}</label>
      </>}
      <div className="knowledge-field knowledge-full">
        <span id={fileLabelId}>انتخاب فایل {repository.mode === "http" ? "*" : "(اختیاری)"}</span>
        <input ref={fileInput} type="file" hidden accept={ATTACHMENT_ACCEPT} onChange={(event) => { void pickFile(event); }} aria-labelledby={fileLabelId} aria-invalid={Boolean(fileError || errors.filename)} />
        <div className="knowledge-file-picker" dir="rtl" data-invalid={Boolean(fileError || errors.filename)}>
          <Button type="button" className="knowledge-file-picker-button" onClick={() => fileInput.current?.click()} aria-describedby={`${fileLabelId}-name`}><Upload size={17} aria-hidden="true" />{filename ? "تغییر فایل" : "انتخاب فایل"}</Button>
          <span id={`${fileLabelId}-name`} className="knowledge-file-picker-name" aria-live="polite">{filename ? <bdi title={filename}>{filename}</bdi> : "هنوز فایلی انتخاب نشده است"}</span>
          {filename && <Button size="sm" variant="ghost" onClick={clearFile}>حذف فایل</Button>}
        </div>
        <small>{repository.mode === "demo" ? "حداکثر ۱۰ مگابایت. فقط نام فایل و متن واردشده محلی ذخیره می‌شود؛ PDF و Word پردازش نمی‌شوند." : "حداکثر ۱۰ مگابایت. فایل برای پردازش به سرور ارسال می‌شود."}</small>
      </div>
      {(fileError || errors.filename) && <div className="knowledge-full knowledge-error" role="alert">{fileError || errors.filename?.message}<Button size="sm" onClick={clearFile}>ادامه بدون فایل</Button></div>}
      {reading && <p className="knowledge-full mini" role="status">در حال خواندن متن فایل…</p>}
      <label className="knowledge-field knowledge-full">{repository.mode === "http" ? "توضیحات سند" : "متن قابل جست‌وجوی سند"}<textarea {...register("content")} rows={4} maxLength={MAX_CONTENT_LENGTH} aria-invalid={Boolean(errors.content)} placeholder="متن کامل یا بخش‌های کلیدی سند را وارد کن." />{errors.content && <span className="knowledge-error" role="alert">{errors.content.message}</span>}</label>
    </fieldset>
    {mutation.isError && <p className="knowledge-error" role="alert">{mutation.error instanceof Error ? mutation.error.message : "ثبت سند ناموفق بود."}</p>}
    <footer className="knowledge-form-actions"><Button variant="primary" type="submit" disabled={reading || Boolean(fileError) || mutation.isPending || (!doc && Boolean(lookups.folders && !lookups.folders.length))}><Send size={16} aria-hidden="true" /> {mutation.isPending ? "در حال ثبت…" : doc ? "ثبت نسخه جدید" : "ثبت سند"}</Button><Button onClick={onCancel} disabled={mutation.isPending}>انصراف</Button></footer>
  </form>;
}
