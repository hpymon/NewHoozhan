import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const codePage = readFileSync(new URL("../../src/features/code/ui/code-page.tsx", import.meta.url), "utf8");

test("the upload tab reuses the complete /docs KnowledgePage", () => {
  assert.match(codePage, /import\s*\{\s*KnowledgePage\s*\}\s*from\s*"@\/features\/knowledge\/ui\/knowledge-page"/);
  assert.match(codePage, /<KnowledgePage\s*\/>/);
});

test("the old experience capture upload form is absent", () => {
  assert.doesNotMatch(codePage, /<FileMode\b|captureRepository|blankCapture|CaptureDraft/);
});

test("the documents tab keeps the same role gate as the /docs route", () => {
  assert.match(codePage, /canAccess\(role, "docs"\)/);
});
