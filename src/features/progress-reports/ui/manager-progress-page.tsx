import { useQuery } from '@tanstack/react-query';
import { managerSnapshot, useOnboardingScope } from '@/features/onboarding/api/onboarding-api';
import { ErrorState, LoadingState } from '@/shared/ui/state';
import { ProgressReportWorkspace } from './progress-report-workspace';

export function ManagerProgressPage(){
  const {org,key}=useOnboardingScope();
  const query=useQuery({queryKey:[...key,'manager'],queryFn:()=>managerSnapshot(org)});
  if(query.isError)return <ErrorState onRetry={()=>{void query.refetch();}}/>;
  if(query.isPending||!query.data)return <LoadingState/>;
  return <ProgressReportWorkspace title="گزارش پیشرفت نیروها" people={query.data.people} state={query.data.state}/>;
}
