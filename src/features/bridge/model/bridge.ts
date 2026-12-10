import type { Person } from "../../session/model/roles.ts";
import type { TeamQuestion } from "../../chat/model/chat.ts";
export const bridgeFilters = [{ id: "all", label: "همه" }, { id: "received", label: "دریافتی" }, { id: "sent", label: "ارسالی" }, { id: "open", label: "در انتظار پاسخ" }] as const;
export type BridgeFilter = (typeof bridgeFilters)[number]["id"];
export const questionLabels: Record<TeamQuestion["status"], string> = { open: "در انتظار پاسخ", answered: "پاسخ داده شده", closed: "بسته شده" };
export function bridgeView(questions: readonly TeamQuestion[], team: string, filter: BridgeFilter) {
  // The organization feed is complete; only the explicit sent/received filters use team context.
  const all = questions;
  return {
    shown: all.filter((item) => filter === "all" || (filter === "received" && item.to === team) || (filter === "sent" && item.from === team) || (filter === "open" && item.status === "open")),
    counts: { open: all.filter((item) => item.status === "open").length, answered: all.filter((item) => item.status === "answered").length, closed: all.filter((item) => item.status === "closed").length },
  };
}

export function isQuestionSender(item: TeamQuestion, person: Person): boolean {
  return person.appRole === "team" && item.from === person.team && (item.fromPersonId === undefined || item.fromPersonId === person.id);
}
export function canAnswerQuestion(item: TeamQuestion, person: Person): boolean {
  return person.appRole === "team" && item.to === person.team && item.status === "open";
}
