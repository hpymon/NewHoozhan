import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useParams, useLocation, useOutletContext } from "react-router";
import { AppLayout } from "@/app/layout/app-layout";
import { canAccess, homeFor, isPageId, pagePath, type WorkspaceRole } from "@/features/session/model/permissions";
import { useAuthStore } from "@/features/session/model/auth-store";
import { workspaceRoleFor } from "@/features/session/model/workspace-role";
import { PendingPage } from "@/pages/pending-page";
import { LoadingState } from "@/shared/ui/state";

const LoginPage = lazy(() => import("@/features/session/ui/login-page").then((module) => ({ default: module.LoginPage })));
const DashboardPage = lazy(() => import("@/features/dashboard/ui/dashboard-page").then((module) => ({ default: module.DashboardPage })));
const ChatDraftPage = lazy(() => import("@/features/chat/ui/chat-draft-page").then((module) => ({ default: module.ChatDraftPage })));

const KnowledgePage = lazy(() => import("@/features/knowledge/ui/knowledge-page").then((module) => ({ default: module.KnowledgePage })));

const BridgePage = lazy(() => import("@/features/bridge/ui/bridge-page").then((module) => ({ default: module.BridgePage })));

const CapturePage = lazy(() => import("@/features/capture/ui/capture-page").then((module) => ({ default: module.CapturePage })));

const CodePage = lazy(() => import("@/features/code/ui/code-page").then((module) => ({ default: module.CodePage })));

const LifecyclePage = lazy(() => import("@/features/lifecycle/ui/lifecycle-page").then((module) => ({ default: module.LifecyclePage })));

const ReportsPage = lazy(() => import("@/features/reports/ui/reports-page").then((module) => ({ default: module.ReportsPage })));

const OnboardingPage = lazy(() => import("@/features/onboarding/ui/onboarding-page").then((module) => ({ default: module.OnboardingPage })));
const AssessmentPage = lazy(() => import("@/features/assessment/ui/assessment-page").then((module) => ({ default: module.AssessmentPage })));



const ManagerDashboardPage = lazy(() => import("@/features/manager/ui/manager-dashboard-page").then((module) => ({ default: module.ManagerDashboardPage })));

const PathsPage = lazy(() => import("@/features/paths/ui/paths-page").then((module) => ({ default: module.PathsPage })));

const ApprovalsPage = lazy(() => import("@/features/approvals/ui/approvals-page").then((module) => ({ default: module.ApprovalsPage })));

const ManagerProgressPage = lazy(() => import("@/features/progress-reports/ui/manager-progress-page").then((module) => ({ default: module.ManagerProgressPage })));

const RosterPage = lazy(() => import("@/features/manager/ui/roster-page").then((module) => ({ default: module.RosterPage })));

function HomeRedirect() {
  const role = useOutletContext<WorkspaceRole>();
  return <Navigate to={pagePath(homeFor(role))} replace />;
}

function RolePage() {
  const role = useOutletContext<WorkspaceRole>();
  const { page } = useParams();
  if (!isPageId(page) || !canAccess(role, page)) return <HomeRedirect />;
  if (page === "dashboard") return <Suspense fallback={<LoadingState />}><DashboardPage /></Suspense>;
  if (page === "team-qa") return <Suspense fallback={<LoadingState />}><BridgePage /></Suspense>;
  if (page === "docs") return <Suspense fallback={<LoadingState />}><KnowledgePage /></Suspense>;
  if (page === "extract") return <Suspense fallback={<LoadingState />}><CapturePage /></Suspense>;
  if (page === "code") return <Suspense fallback={<LoadingState />}><CodePage /></Suspense>;
  if (page === "lifecycle") return <Suspense fallback={<LoadingState />}><LifecyclePage /></Suspense>;
  if (page === "reports") return <Suspense fallback={<LoadingState />}><ReportsPage /></Suspense>;
  if (page === "onboard") return <Suspense fallback={<LoadingState />}><OnboardingPage /></Suspense>;
  if (page === "assessment") return <Suspense fallback={<LoadingState />}><AssessmentPage /></Suspense>;
  if (page === "manager") return <Suspense fallback={<LoadingState />}><ManagerDashboardPage /></Suspense>;
  if (page === "paths") return <Suspense fallback={<LoadingState />}><PathsPage /></Suspense>;
  if (page === "approvals") return <Suspense fallback={<LoadingState />}><ApprovalsPage /></Suspense>;
  if (page === "manager-reports") return <Suspense fallback={<LoadingState />}><ManagerProgressPage /></Suspense>;
  if (page === "roster") return <Suspense fallback={<LoadingState />}><RosterPage /></Suspense>;
  return <PendingPage page={page} role={role} />;
}

// Keep /chat and /chat/:conversationId on a single route so changing the URL
// does not unmount ChatDraftPage and abort the in-flight SSE request.
function ChatConversationPage() {
  const role = useOutletContext<WorkspaceRole>();
  if (!canAccess(role, "chat")) return <HomeRedirect />;
  return <Suspense fallback={<LoadingState />}><ChatDraftPage sourceType="document" /></Suspense>;
}

// A valid backend session and an authorized organization are required before mounting any workspace.
function RequireWorkspace() {
  const role = useAuthStore((state) => workspaceRoleFor(state.session, state.organizationId));
  const session = useAuthStore((state) => state.session);
  const organizationId = useAuthStore((state) => state.organizationId);
  const { pathname, search, hash } = useLocation();
  if (!role) return <Navigate to="/login" replace state={{ from: pathname + search + hash }} />;
  return <AppLayout key={`${session?.user.id}:${organizationId}:${role}`} role={role} />;
}

export function AppRouter() {
  return <Routes>
    <Route path="/login" element={<Suspense fallback={<LoadingState />}><LoginPage /></Suspense>} />
    <Route element={<RequireWorkspace />}>
      <Route index element={<HomeRedirect />} />
      <Route path="chat/:conversationId?" element={<ChatConversationPage />} />
      <Route path=":page" element={<RolePage />} />
      <Route path="*" element={<HomeRedirect />} />
    </Route>
  </Routes>;
}
