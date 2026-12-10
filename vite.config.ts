import { fileURLToPath, URL } from "node:url";
import type { IncomingMessage, ServerResponse } from "node:http";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type Plugin } from "vite";
import { assessmentProxyPattern, isAssessmentProxyRequest } from "./src/features/assessment/api/assessment-proxy-paths";

export default defineConfig(() => {
  // Private, non-VITE_ variable. Only the local dev/preview server sees it.
  const assessmentKey = loadEnv("assessment", process.cwd(), "HOOZHAN_ASSESSMENT_").HOOZHAN_ASSESSMENT_API_KEY ?? "";
  function assessmentGuard(request: IncomingMessage, response: ServerResponse, next: () => void) {
    const url = request.url ?? "";
    if (!url.startsWith("/assessment-api/")) { next(); return; }
    const path = url.split("?", 1)[0];
    const allowed = isAssessmentProxyRequest(request.method, path ?? "");
    const user = request.headers["x-user-id"];
    const remote = request.socket.remoteAddress;
    const local = remote === "127.0.0.1" || remote === "::1" || remote === "::ffff:127.0.0.1";
    const status = !local ? 403 : !allowed ? 404 : typeof user !== "string" || !/^[1-9]\d*$/.test(user) ? 400 : !assessmentKey ? 503 : null;
    if (status === null) { next(); return; }
    response.statusCode = status;
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.end(JSON.stringify({ message: status === 503 ? "Assessment API key is not configured" : "Invalid assessment request" }));
  }
  const assessmentOnly: Plugin = {
    name: "hoozhan-assessment-local-proxy",
    configureServer(server) { server.middlewares.use(assessmentGuard); },
    configurePreviewServer(server) { server.middlewares.use(assessmentGuard); },
  };
  return {
    plugins: [react(), tailwindcss(), assessmentOnly],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    build: { manifest: true },
    server: {
      host: "127.0.0.1",
      port: 5173,
      strictPort: true,
      proxy: {
        [assessmentProxyPattern]: {
          target: "https://ai.hoozhan-ekm.ir",
          changeOrigin: true,
          secure: true,
          rewrite: path => path.replace(/^\/assessment-api/, ""),
          headers: { "X-API-Key": assessmentKey },
          configure: proxy => {
            proxy.on("proxyReq", request => {
              // Never forward the Laravel session, organization header, or cookies.
              request.removeHeader("authorization");
              request.removeHeader("cookie");
              request.removeHeader("x-organization-id");
              request.setHeader("X-API-Key", assessmentKey);
            });
          },
        },
        "/api": {
          target: "https://api.hoozhan-ekm.ir",
          changeOrigin: true,
          secure: true,
        },
      },
    },
  };
});
