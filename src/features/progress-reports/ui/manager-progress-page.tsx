import { useQuery } from "@tanstack/react-query";
import { JOURNEY_QUERY_KEY, journeyRepository } from "@/features/onboarding/model/onboarding";
import { demoPeople } from "@/features/session/model/demo-people";
import { selectPerson } from "@/features/session/model/roles";
import { ErrorState, LoadingState } from "@/shared/ui/state";
import { managedReportPeople } from "../model/progress-report";
import { ProgressReportWorkspace } from "./progress-report-workspace";

export function ManagerProgressPage() {
  const query = useQuery({ queryKey: JOURNEY_QUERY_KEY, queryFn: () => journeyRepository.read() });
  if (query.isError) return <ErrorState onRetry={() => { void query.refetch(); }} />;
  if (query.isPending || !query.data) return <LoadingState />;
  const manager = selectPerson(demoPeople, "manager");
  return <ProgressReportWorkspace title="گزارش پیشرفت نیروها" people={managedReportPeople(demoPeople, manager)} state={query.data} />;
}
