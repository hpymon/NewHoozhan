import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

// Run after a fresh production build, from the project root.
const dist = "dist";
const manifest = JSON.parse(readFileSync(join(dist, ".vite", "manifest.json"), "utf8"));
const routes = [
  "src/features/dashboard/ui/dashboard-page.tsx",
  "src/features/chat/ui/chat-draft-page.tsx",
  "src/features/knowledge/ui/knowledge-page.tsx",
  "src/features/bridge/ui/bridge-page.tsx",
  "src/features/capture/ui/capture-page.tsx",
  "src/features/code/ui/code-page.tsx",
  "src/features/lifecycle/ui/lifecycle-page.tsx",
  "src/features/reports/ui/reports-page.tsx",
  "src/features/onboarding/ui/onboarding-page.tsx",
  "src/features/mentor/ui/mentor-page.tsx",
  "src/features/progress-reports/ui/mentor-progress-page.tsx",
  "src/features/manager/ui/manager-dashboard-page.tsx",
  "src/features/paths/ui/paths-page.tsx",
  "src/features/approvals/ui/approvals-page.tsx",
  "src/features/progress-reports/ui/manager-progress-page.tsx",
];
const entry = "index.html";
assert(manifest[entry]?.isEntry, "Missing HTML entry in Vite manifest");

function staticClosure(key, seen = new Set()) {
  if (seen.has(key)) return seen;
  const chunk = manifest[key];
  assert(chunk, `Missing manifest entry: ${key}`);
  seen.add(key);
  for (const dependency of chunk.imports ?? []) staticClosure(dependency, seen);
  return seen;
}

const initial = staticClosure(entry);
for (const route of routes) {
  assert(manifest[route]?.isDynamicEntry, `Route is not a dynamic entry: ${route}`);
  assert(!initial.has(route), `Route is eagerly included: ${route}`);
  assert(
    [...initial].some((key) => manifest[key].dynamicImports?.includes(route)),
    `Route is not reachable as a lazy import from the app entry: ${route}`,
  );
}

function measure(keys) {
  const files = new Set([...keys].map((key) => manifest[key].file).filter((file) => file.endsWith(".js")));
  let raw = 0;
  let gzip = 0;
  for (const file of files) {
    const bytes = readFileSync(join(dist, file));
    raw += bytes.length;
    gzip += gzipSync(bytes).length;
  }
  return `${(raw / 1000).toFixed(2)} kB (gzip ${(gzip / 1000).toFixed(2)} kB)`;
}

console.log(`Initial app shell JS: ${measure(initial)}`);
console.log(`Dashboard JS including shell: ${measure(staticClosure(routes[0], new Set(initial)))}`);
console.log(`Chat JS including shell: ${measure(staticClosure(routes[1], new Set(initial)))}`);
console.log(`Knowledge JS including shell: ${measure(staticClosure(routes[2], new Set(initial)))}`);
console.log(`Bridge JS including shell: ${measure(staticClosure(routes[3], new Set(initial)))}`);
console.log(`Capture JS including shell: ${measure(staticClosure(routes[4], new Set(initial)))}`);
console.log(`Code JS including shell: ${measure(staticClosure(routes[5], new Set(initial)))}`);
console.log(`Lifecycle JS including shell: ${measure(staticClosure(routes[6], new Set(initial)))}`);
console.log(`Reports JS including shell: ${measure(staticClosure(routes[7], new Set(initial)))}`);
console.log(`Onboarding JS including shell: ${measure(staticClosure(routes[8], new Set(initial)))}`);
console.log(`Mentor JS including shell: ${measure(staticClosure(routes[9], new Set(initial)))}`);
console.log(`Mentor progress JS including shell: ${measure(staticClosure(routes[10], new Set(initial)))}`);
console.log(`Manager dashboard JS including shell: ${measure(staticClosure(routes[11], new Set(initial)))}`);
console.log(`Learning paths JS including shell: ${measure(staticClosure(routes[12], new Set(initial)))}`);
console.log(`Knowledge approvals JS including shell: ${measure(staticClosure(routes[13], new Set(initial)))}`);
console.log(`Manager progress JS including shell: ${measure(staticClosure(routes[14], new Set(initial)))}`);
const js = readdirSync(join(dist, "assets")).filter((file) => file.endsWith(".js"));
assert(js.length > 0, "No JavaScript assets found");
const sizes = js.map((file) => ({ file, bytes: readFileSync(join(dist, "assets", file)).length }));
sizes.sort((a, b) => b.bytes - a.bytes);
for (const { file, bytes } of sizes) console.log(`${file}: ${(bytes / 1000).toFixed(2)} kB`);
assert(sizes.every(({ bytes }) => bytes <= 500_000), "A JavaScript chunk exceeds the 500 kB budget");
console.log("PASS: lazy route boundaries and JavaScript chunk budget.");
