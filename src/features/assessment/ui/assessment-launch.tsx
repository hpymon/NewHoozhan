import { useMutation, useIsMutating, useQueryClient } from "@tanstack/react-query";
import { Award } from "lucide-react";
import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useAuthStore } from "@/features/session/model/auth-store";
import { Button } from "@/shared/ui/button";
import { apiClient, toApiError } from "@/shared/api/client";
import { Dialog, DialogContent, DialogTrigger } from "@/shared/ui/dialog";
import { createQuiz, isQuizReady } from "../api/quiz-api";
import { activeQuizKey, matchesQuiz, quizStatusKey, resolveAssessmentVersionIds } from "../model/assessment";
import { useActiveQuiz, useAssessmentScope, useQuizStatus } from "../model/use-assessment";
import { AssessmentProgress } from "./assessment-progress";

export function AssessmentLaunch({ disabled, pathId, documentIds }: { disabled: boolean; pathId: string; documentIds: readonly string[] }) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const { organizationId, userId } = useAssessmentScope();
  const [open, setOpen] = useState(false);
  const locked = useRef(false);
  const active = useActiveQuiz(organizationId, userId);
  const quiz = matchesQuiz(active.data, pathId, documentIds) ? active.data : undefined;
  const mutationKey = [...activeQuizKey(organizationId, userId), "create"];
  const creating = useIsMutating({ mutationKey }) > 0;
  const status = useQuizStatus(organizationId, userId, quiz?.id, open && !disabled);
  const creation = useMutation({
    mutationKey, retry: false,
    mutationFn: async () => {
      const before = useAuthStore.getState();
      const requireCurrentScope = () => {
        const current = useAuthStore.getState();
        if (!before.session || current.session !== before.session || current.session.user.id !== userId || current.organizationId !== organizationId || organizationId <= 0) throw new Error("کاربر یا سازمان فعال تغییر کرده است.");
      };
      requireCurrentScope();
      const versionIds = await resolveAssessmentVersionIds(documentIds, async page => {
        requireCurrentScope();
        // This read uses the existing authenticated Documents API, not the AI proxy.
        let data: unknown;
        try {
          const response = await apiClient.get<unknown>("/v1/documents", {
            headers: { "X-Organization-ID": String(organizationId) },
            params: { page, per_page: 100 },
          });
          data = response.data;
        } catch (error) {
          const mapped = toApiError(error);
          throw new Error(`دریافت نسخه مستندات برای ارزیابی ناموفق بود. ${mapped.message}`);
        }
        requireCurrentScope();
        return data;
      });
      requireCurrentScope();
      const id = await createQuiz(userId, versionIds);
      const after = useAuthStore.getState();
      if (after.session === before.session && after.organizationId === organizationId) {
        client.setQueryData(activeQuizKey(organizationId, userId), { id, pathId, documentIds: [...documentIds] });
      }
      return id;
    },
    onSettled: () => { locked.current = false; },
  });
  function create() {
    if (disabled || creating || locked.current) return;
    locked.current = true;
    creation.mutate();
  }
  function changeOpen(next: boolean) {
    setOpen(next);
    if (next && !quiz) create();
    if (!next && quiz && !isQuizReady(status.data)) void client.cancelQueries({ queryKey: quizStatusKey(organizationId, userId, quiz.id), exact: true });
  }
  return <Dialog open={open} onOpenChange={changeOpen}>
    <DialogTrigger asChild><Button variant="primary" disabled={disabled || creating}>ارزیابی <Award size={17} aria-hidden="true" /></Button></DialogTrigger>
    <DialogContent title="ایجاد آزمون" description="">
      <AssessmentProgress progress={quiz ? status.data : undefined} error={quiz ? status.error : creation.error} busy={creating || status.isFetching}
        retry={() => { if (quiz) void status.refetch(); else create(); }} onStart={() => { setOpen(false); navigate("/assessment"); }} />
    </DialogContent>
  </Dialog>;
}
