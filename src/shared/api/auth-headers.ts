import { useAuthStore } from "@/features/session/model/auth-store";

// One source of truth for both Axios JSON requests and fetch-based SSE requests.
// Authenticated tenant requests must use the login token and organization 1.
export function authenticatedApiHeaders(): Record<string, string> {
  const token = useAuthStore.getState().session?.token?.trim();
  if (!token) throw new Error("نشست کاربر منقضی شده است. دوباره وارد شوید.");
  return { Authorization: `Bearer ${token}`, "X-Organization-ID": "1" };
}
