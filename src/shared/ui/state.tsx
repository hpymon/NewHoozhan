import { AlertCircle, LoaderCircle } from "lucide-react";
import { Button } from "./button";
export function LoadingState() {
  return <div className="card pad state-panel" role="status"><LoaderCircle className="motion-safe:animate-spin" /> در حال دریافت اطلاعات...</div>;
}
export function ErrorState({ onRetry }: { onRetry?: () => void }) {
  return <div className="card pad state-panel" role="alert"><AlertCircle /><div>دریافت اطلاعات ناموفق بود.</div>{onRetry && <Button onClick={onRetry}>تلاش مجدد</Button>}</div>;
}
