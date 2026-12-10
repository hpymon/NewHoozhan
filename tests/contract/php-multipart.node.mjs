import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { createHttpKnowledgeRepository } from "../../src/features/knowledge/api/http-knowledge-repository.ts";

test("PHP receives actual multipart file bytes in $_FILES and fields in $_POST", async () => {
  const socket = createServer();
  await new Promise((resolve, reject) => { socket.once("error", reject); socket.listen(0, "127.0.0.1", resolve); });
  const port = socket.address().port;
  await new Promise((resolve, reject) => socket.close((error) => error ? reject(error) : resolve()));
  const fixture = fileURLToPath(new URL("./php-multipart-fixture.php", import.meta.url));
  const server = spawn("php", ["-S", `127.0.0.1:${port}`, fixture], { stdio: "ignore" });
  let spawnError;
  server.once("error", (error) => { spawnError = error; });
  const origin = `http://127.0.0.1:${port}`;
  try {
    let ready = false;
    for (let i = 0; i < 50; i++) {
      if (spawnError) throw spawnError;
      try { if ((await fetch(origin)).ok) { ready = true; break; } } catch { /* PHP not listening yet. */ }
      await sleep(100);
    }
    assert.ok(ready, "PHP fixture did not start");
    const repo = createHttpKnowledgeRepository({ get: async () => { throw Error("unused"); }, post: async (path, body) => {
      const response = await fetch(`${origin}${path}`, { method: "POST", body });
      assert.equal(response.status, 200); return response.json();
    } });
    const result = await repo.add({ title: "سند نمونه", product: "CLC", tags: "test", content: "متن", filename: "fixture.txt", uploader: "ignored", status: "published" }, new File(["sample-file-bytes"], "fixture.txt", { type: "text/plain" }));
    assert.equal(result.id, "php-test-id"); assert.equal(result.uploader, "fixture-server"); assert.equal(result.versions[0].status, "pending");
  } finally { server.kill(); }
});
