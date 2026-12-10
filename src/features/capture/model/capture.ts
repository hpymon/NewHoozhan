import { MAX_ATTACHMENT_BYTES, validAttachmentName, validateAttachment } from "../../knowledge/model/knowledge.ts";
export const captureQuestions = [
  { title: "چه مشکلی پیش آمد؟", hint: "خیلی کوتاه بگو چه چیزی درست کار نمی‌کرد.", label: "مشکل" },
  { title: "در چه سناریویی بود؟", hint: "نام سرویس، مرحله یا موقعیت را بگو.", label: "سناریو" },
  { title: "چطور حلش کردی؟", hint: "راه‌حل یا اقدام کلیدی را به زبان خودت بگو.", label: "راه‌حل" },
  { title: "مستند یا فایلی درباره‌اش داری؟", hint: "عنوان سند یا فایل مرتبط را بنویس؛ می‌توانی رد کنی.", label: "مستند" },
  { title: "مربوط به کدام تسک بود؟", hint: "مثلاً RITS-5401؛ اگر ندارد رد کن.", label: "تسک" },
] as const;
export type CaptureMode = "chat" | "file" | "task";
export type CaptureValues = [string, string, string, string, string];
export interface CaptureDraft {
  mode: CaptureMode; index: number; values: CaptureValues; attachment: string; product: string; sources: { id: string; version: string }[];
}
export const taskSample = "مشکل: هنگام ثبت حادثه پیام حادثه تکراری دریافت شد.\nسناریو: سرویس createHadesehGhatei در محصول CLC.\nراه‌حل: قبل از ثبت درخواست، وجود حادثه مشابه با شناسه مرتبط کنترل شود.\nتسک: RITS-5401";
export function blankCapture(): CaptureDraft { return { mode: "chat", index: 0, values: ["", "", "", "", ""], attachment: "", product: "CLC", sources: [] }; }
export function setCaptureValue(values: CaptureValues, index: number, value: string): CaptureValues {
  const next: CaptureValues = [...values]; if (index >= 0 && index < 5) next[index] = value.slice(0, 2000); return next;
}
export function advanceCapture(draft: CaptureDraft, answer: string): CaptureDraft {
  if (!answer.trim() || draft.index >= 5) return draft;
  return { ...draft, values: setCaptureValue(draft.values, draft.index, answer.trim()), index: draft.index + 1 };
}
export function skipCapture(draft: CaptureDraft): CaptureDraft {
  return draft.index >= 3 && draft.index < 5 ? { ...draft, index: draft.index + 1, values: setCaptureValue(draft.values, draft.index, "") } : draft;
}
export function parseTask(raw: string, issue: string): CaptureValues {
  const text = raw.trim();
  const pick = (label: string) => text.match(new RegExp(`(?:^|\\n)${label}\\s*[:：]\\s*([^\\n]+)`, "i"))?.[1]?.trim() ?? "";
  return [pick("مشکل") || text.slice(0, 100), pick("سناریو") || "بر اساس متن تسک", pick("راه.?حل"), "", issue.trim() || pick("تسک") || text.match(/[A-Z]{2,}-\d+/)?.[0] || ""].map((value) => value.slice(0, 2000)) as CaptureValues;
}
export function applyFile(values: CaptureValues, filename: string, note: string): CaptureValues {
  if (!filename && !note.trim()) throw new Error("فایل یا یک توضیح کوتاه وارد کن.");
  const result = setCaptureValue(values, 0, note.trim() || `تجربه مستندشده در فایل ${filename}`);
  return filename ? setCaptureValue(result, 3, filename) : result;
}
export function validateCaptureFile(filename: string, size: number, mime: string): string | undefined {
  if (!validAttachmentName(filename)) return "نام فایل معتبر نیست.";
  if (!Number.isFinite(size) || size <= 0 || size > MAX_ATTACHMENT_BYTES) return "فایل باید غیرخالی و حداکثر ۱۰ مگابایت باشد.";
  if (mime.startsWith("audio/") || mime.startsWith("image/") || /\.(mp3|wav|m4a|ogg|aac|flac|webm|gif|webp|bmp|svg|tiff?|heic)$/i.test(filename)) return undefined;
  return validateAttachment(filename, size);
}
export function countCaptures(docs: readonly { versions: readonly { note: string }[] }[]): number {
  return docs.filter((doc) => doc.versions[0]?.note.startsWith("تجربه ثبت‌شده از ")).length;
}
