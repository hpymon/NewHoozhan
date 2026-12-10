import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { useAuthStore } from "@/features/session/model/auth-store";
import { toApiError } from "@/shared/api/api-error";
export function QueryProvider({ children }: { children: ReactNode }) {
  // Every active repository is local in the current demo. Do not pause local work
  // when the browser reports offline. Set networkMode: "online" for actual HTTP
  // queries/mutations when their adapters are connected.
  const [client] = useState(() => new QueryClient({ defaultOptions: {
    queries: { networkMode: "always", staleTime: 60_000, gcTime: 5 * 60_000, refetchOnWindowFocus: false, retry: (count, error) => count < 1 && toApiError(error).retryable },
    mutations: { networkMode: "always", retry: false },
  } }));
  useEffect(() => useAuthStore.subscribe((state, previous) => {
    if (state.session !== previous.session || state.organizationId !== previous.organizationId) client.clear();
  }), [client]);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
