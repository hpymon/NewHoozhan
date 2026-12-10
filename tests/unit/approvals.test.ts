import { describe, it } from "vitest";
import { approvalCases } from "./approvals-cases";
describe("V24 knowledge review", () => {
  for (const [name, run] of approvalCases) it(name, run);
});
