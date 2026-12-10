import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const router = readFileSync(new URL('../../src/app/router/app-router.tsx', import.meta.url), 'utf8');

test('new and existing chats share one React Router route to preserve active stream', () => {
  assert.match(router, /path="chat\/:conversationId\?"\s+element=\{<ChatConversationPage\s*\/>\}/);
  assert.doesNotMatch(router, /if \(page === "chat"\)/);
  assert.equal((router.match(/<ChatDraftPage\s*\/>/g) ?? []).length, 1);
});
