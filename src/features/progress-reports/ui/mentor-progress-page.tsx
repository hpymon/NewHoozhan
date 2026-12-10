import { useQuery } from "@tanstack/react-query";
import { menteesFor } from "@/features/mentor/model/mentor";
import { JOURNEY_QUERY_KEY, journeyRepository } from "@/features/onboarding/model/onboarding";
import { demoPeople } from "@/features/session/model/demo-people";
import { ErrorState, LoadingState } from "@/shared/ui/state";
import { ProgressReportWorkspace } from "./progress-report-workspace";

export function MentorProgressPage() {
  const query = useQuery({ queryKey: JOURNEY_QUERY_KEY, queryFn: () => journeyRepository.read() });
  if (query.isPending) return <LoadingState />;
  if (query.isError || !query.data) return <ErrorState onRetry={() => { void query.refetch(); }} />;
  const mentor = demoPeople.find(person => person.appRole === "mentor");
  return <ProgressReportWorkspace title="گزارش پیشرفت نیروهای من" people={mentor ? menteesFor(demoPeople, mentor) : []} state={query.data} mentorLink />;
}
