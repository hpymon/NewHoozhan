import { describe, expect, it } from "vitest";
import { env } from "../../src/shared/config/env";

describe("API base URL", () => {
  it("defaults to the fixed API host when the frontend domain changes", () => {
    expect(env.VITE_API_BASE_URL).toBe("https://api.hoozhan-ekm.ir/api");
  });
});
