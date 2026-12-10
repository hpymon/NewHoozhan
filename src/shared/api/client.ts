import axios from "axios";
import { useAuthStore } from "@/features/session/model/auth-store";
import { env } from "@/shared/config/env";
export { toApiError, type ApiError } from "./api-error";
export const apiClient = axios.create({
  baseURL: env.VITE_API_BASE_URL,
  timeout: 15_000,
  withCredentials: false,
  headers: { Accept: "application/json" },
});
apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().session?.token;
  if (token && config.url !== "/v1/auth/login" && !config.headers.has("Authorization")) {
    config.headers.set("Authorization", `Bearer ${token}`);
  }
  return config;
});
apiClient.interceptors.response.use((response) => response, (error: unknown) => {
  if (axios.isAxiosError(error) && error.response?.status === 401 && error.config?.url !== "/v1/auth/logout") {
    const session = useAuthStore.getState().session;
    if (session && error.config?.headers.get("Authorization") === `Bearer ${session.token}`) useAuthStore.getState().clearSession();
  }
  return Promise.reject(error);
});
