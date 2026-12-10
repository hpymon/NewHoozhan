import { test } from "node:test";
import { managerProgressCases } from "./manager-progress-cases.ts";
for (const [name, run] of managerProgressCases) test(name, run);
