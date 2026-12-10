import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "@/features/session/model/auth-store";
import { getQuiz, isQuizReady, pollingDelay } from "../api/quiz-api";
import { activeQuizKey, quizStatusKey, type ActiveQuiz } from "./assessment";

export function useAssessmentScope() {
  const organizationId = useAuthStore(state => state.organizationId) ?? 0;
  const userId = useAuthStore(state => state.session?.user.id) ?? 0;
  return { organizationId, userId };
}
export function useActiveQuiz(organizationId: number, userId: number) {
  return useQuery<ActiveQuiz | null>({
    queryKey: activeQuizKey(organizationId, userId), queryFn: async () => null,
    enabled: false, staleTime: Infinity, gcTime: Infinity,
  });
}
export function useQuizStatus(organizationId: number, userId: number, id: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: quizStatusKey(organizationId, userId, id),
    queryFn: ({ signal }) => {
      if (!id) throw new Error("شناسه آزمون موجود نیست.");
      return getQuiz(userId, id, signal);
    },
    enabled: enabled && !!id && organizationId > 0 && userId > 0,
    staleTime: query => isQuizReady(query.state.data) ? Infinity : 0, retry: false, gcTime: Infinity,
    refetchOnWindowFocus: false, refetchOnReconnect: false,
    refetchIntervalInBackground: true,
    refetchInterval: query => enabled ? pollingDelay(query.state.data, query.state.error) : false,
  });
}
