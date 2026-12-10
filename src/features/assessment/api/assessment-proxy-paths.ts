/** Local quiz proxy only. Keep the existing /api proxy separate. */
export const assessmentProxyPattern = "^/assessment-api/quizzes(?:/[A-Za-z0-9_-]+(?:/(?:submit|result))?)?(?:\\?.*)?$";
export function isAssessmentProxyRequest(method: string | undefined, path: string): boolean {
  return (method === "POST" && (path === "/assessment-api/quizzes" || /^\/assessment-api\/quizzes\/[A-Za-z0-9_-]+\/submit$/.test(path))) ||
    (method === "GET" && /^\/assessment-api\/quizzes\/[A-Za-z0-9_-]+(?:\/result)?$/.test(path));
}
