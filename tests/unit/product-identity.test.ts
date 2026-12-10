import { describe, it } from "vitest";
import { productIdentityCases } from "./product-identity-cases";
describe("Product-only catalog and named bridge accounts", () => {
  for (const [name, run] of productIdentityCases) it(name, run);
});
