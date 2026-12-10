import { test } from 'node:test';
import { approvalCases } from './approvals-cases.ts';
for (const [name, run] of approvalCases) test(name,run);
