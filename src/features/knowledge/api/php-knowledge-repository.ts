import { apiClient } from "@/shared/api/client";
import { toApiError } from "@/shared/api/api-error";
import { createHttpKnowledgeRepository } from "./http-knowledge-repository";

function serviceError(error: unknown): Error {
  const mapped = toApiError(error);
  const messages: Record<number, string> = {
    409: "نسخه یا وضعیت سند تغییر کرده است. اطلاعات را تازه‌سازی کنید.",
    413: "حجم فایل از حد مجاز سرور بیشتر است.",
    419: "نشست یا توکن CSRF منقضی شده است.",
    422: "اطلاعات ثبت‌شده با اعتبارسنجی سرور سازگار نیست.",
  };
  return new Error((mapped.status === null ? undefined : messages[mapped.status]) ?? mapped.message, { cause: error });
}
// Use browser-managed multipart boundaries. No tokens or fake identity headers.
export function createPhpKnowledgeRepository() {
  return createHttpKnowledgeRepository({
    async get(path, params, signal) {
      try { return (await apiClient.get<unknown>(path, { params, ...(signal ? { signal } : {}) })).data; }
      catch (error) { throw serviceError(error); }
    },
    async post(path, body) {
      try { return (await apiClient.post<unknown>(path, body)).data; }
      catch (error) { throw serviceError(error); }
    },
  });
}
