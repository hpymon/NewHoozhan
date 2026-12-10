import { describe, it } from "vitest";
import { managerProgressCases } from "./manager-progress-cases";
describe("Manager progress reports", () => {
  for (const [name, run] of managerProgressCases) it(name, run);
});
