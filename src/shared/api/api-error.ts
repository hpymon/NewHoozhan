import axios from "axios";

export interface ApiError { message: string; status: number | null; retryable: boolean }

// Never show raw server errors, secrets, or stack traces to the user.
export function toApiError(error: unknown): ApiError {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? null;
    if (status === 401) return { status, message: "نشست معتبر نیست.", retryable: false };
    if (status === 403) return { status, message: "دسترسی مجاز نیست.", retryable: false };
    if (status === 429) return { status, message: "تعداد درخواست‌ها بیش از حد مجاز است.", retryable: false };
    return { status, message: status === null ? "اتصال برقرار نشد." : "دریافت اطلاعات ناموفق بود.", retryable: status === null || status >= 500 };
  }
  return { status: null, message: "خطایی رخ داد.", retryable: false };
}
