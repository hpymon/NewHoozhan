import type { ReactNode } from "react";
import { Toaster } from "sonner";
import { AppErrorBoundary } from "./error-boundary";
import { QueryProvider } from "./query-provider";
export function AppProviders({ children }: { children: ReactNode }) {
  return <AppErrorBoundary><QueryProvider>{children}<Toaster dir="rtl" position="bottom-left" richColors closeButton /></QueryProvider></AppErrorBoundary>;
}
