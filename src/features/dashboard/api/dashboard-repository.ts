import { countCaptures } from "../../capture/model/capture";
import { chatRepository } from "../../chat/api/chat-repository";
import { buildDashboard, type DashboardData } from "../model/dashboard";
import { demoKnowledgeRepository } from "../../knowledge/api/knowledge-repository";
import { demoSeed } from "../model/demo-data";

// Future implementation will call the agreed API and validate its response.
export interface DashboardRepository {
  get(team: string): Promise<DashboardData>;
}
export const dashboardRepository: DashboardRepository = {
  async get(team) {
    const [documents, chat] = await Promise.all([demoKnowledgeRepository.list(), chatRepository.read()]);
    const dashboard = buildDashboard({ ...demoSeed, documents, captureCount: demoSeed.captureCount + countCaptures(documents), chatCount: chat.entries.length, teamQuestions: [...demoSeed.teamQuestions, ...chat.teamQuestions] }, team);
    return { ...dashboard, feedbackCount: dashboard.feedbackCount + chat.feedback.length };
  },
};
