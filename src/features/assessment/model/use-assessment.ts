import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/features/session/model/auth-store";
import { getQuiz, isQuizReady, pollingDelay, type QuizProgress } from "../api/quiz-api";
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
  const client = useQueryClient();
  const [requestError, setRequestError] = useState<unknown>(null);
  const query = useQuery<QuizProgress>({
    queryKey: quizStatusKey(organizationId, userId, id),
    // The effect below owns the serial /run loop. useQuery only observes its cache.
    queryFn: ({ signal }) => {
      if (!id) throw new Error("شناسه آزمون موجود نیست.");
      return getQuiz(userId, id, signal);
    },
    enabled: false, staleTime: Infinity, gcTime: Infinity,
  });

  useEffect(() => {
    if (!enabled || !id || organizationId <= 0 || userId <= 0) return;
    const controller = new AbortController();
    const key = quizStatusKey(organizationId, userId, id);
    let releaseSleep: (() => void) | undefined;
    setRequestError(null);

    async function loop() {
      while (!controller.signal.aborted) {
        let delay: number | false;
        try {
          // Awaiting the response enforces exactly one /run request at a time.
          const progress = await getQuiz(userId, id!, controller.signal);
          if (controller.signal.aborted) break;
          client.setQueryData(key, progress);
          setRequestError(null);
          delay = pollingDelay(progress, null);
        } catch (error) {
          if (controller.signal.aborted) break;
          setRequestError(error);
          delay = pollingDelay(undefined, error);
        }
        if (delay === false || controller.signal.aborted) break;
        // Success: delay is zero, so the next request starts immediately.
        // Errors: a backoff prevents hammering the service while still retrying.
        if (delay > 0) {
          await new Promise<void>(resolve => {
            const timer = setTimeout(() => { releaseSleep = undefined; resolve(); }, delay);
            releaseSleep = () => { clearTimeout(timer); resolve(); };
          });
        }
      }
    }
    void loop();
    return () => { controller.abort(); releaseSleep?.(); };
  }, [client, organizationId, userId, id, enabled]);

  return { ...query, error: requestError };
}
