import { Component, type ReactNode } from "react";
import { ErrorState } from "@/shared/ui/state";
export class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <main className="content"><ErrorState onRetry={() => globalThis.location.reload()} /></main>;
    return this.props.children;
  }
}
