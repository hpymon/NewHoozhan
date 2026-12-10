import axios from "axios";
import { useAuthStore } from "@/features/session/model/auth-store";
import { env } from "@/shared/config/env";
import { authenticatedApiHeaders } from "./auth-headers";
export { toApiError, type ApiError } from "./api-error";
export const apiClient = axios.create({
  baseURL: env.VITE_API_BASE_URL,
  timeout: 15_000,
  withCredentials: false,
  headers: { Accept: "application/json", "X-Organization-ID": "1" },
});
apiClient.interceptors.request.use((config) => {
  config.headers.set("X-Organization-ID", "1");
  const token = useAuthStore.getState().session?.token;
  // Login has no token yet; logout passes its captured token explicitly because
  // the local session is cleared before the logout request is sent.
  if (config.url === "/v1/auth/login" || config.url === "/v1/auth/logout") return config;
  if (token) {
    const headers = authenticatedApiHeaders();
    config.headers.set("Authorization", headers.Authorization);
    config.headers.set("X-Organization-ID", headers["X-Organization-ID"]);
  } else config.headers.delete("Authorization");
  return config;
});
apiClient.interceptors.response.use((response) => response, (error: unknown) => {
  if (axios.isAxiosError(error) && error.response?.status === 401 && error.config?.url !== "/v1/auth/logout") {
    const session = useAuthStore.getState().session;
    if (session && error.config?.headers.get("Authorization") === `Bearer ${session.token}`) useAuthStore.getState().clearSession();
  }
  return Promise.reject(error);
});
