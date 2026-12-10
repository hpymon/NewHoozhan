// Code uploads intentionally have their own allowed formats; /docs is unchanged.
export const CODE_ATTACHMENT_ACCEPT = ".pdf,.docx,.xls,.xlsx,.zip";
export const CODE_MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const allowed = new Set(CODE_ATTACHMENT_ACCEPT.split(","));

export function validateCodeAttachment(file: File): string | undefined {
  const name = file.name;
  const extension = name.slice(name.lastIndexOf(".")).toLowerCase();
  if (!name || name.length > 255 || name.includes("/") || name.includes("\\") || !allowed.has(extension)) {
    return "فقط فایل‌های PDF، Word (DOCX)، Excel (XLS/XLSX) و ZIP مجاز هستند.";
  }
  if (!Number.isFinite(file.size) || file.size <= 0 || file.size > CODE_MAX_ATTACHMENT_BYTES) {
    return "فایل باید غیرخالی و حداکثر ۱۰ مگابایت باشد.";
  }
  return undefined;
}
