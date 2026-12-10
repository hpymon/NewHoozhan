import { useSyncExternalStore } from "react";
import { reportPageSize } from "../model/reports";
function subscribeSize(listener: () => void) {
  const queries = [window.matchMedia("(min-height: 790px)"), window.matchMedia("(min-height: 960px)")];
  for (const query of queries) query.addEventListener("change", listener);
  return () => { for (const query of queries) query.removeEventListener("change", listener); };
}
function getSize() { return reportPageSize(window.innerHeight); }
function getServerSize() { return 3; }

export function useReportPageSize() { return useSyncExternalStore(subscribeSize, getSize, getServerSize); }
