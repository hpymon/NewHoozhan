import { AxiosError, AxiosHeaders } from "axios";
import { describe, expect, it } from "vitest";
import { toApiError } from "../../src/shared/api/api-error";

function serverError(status: number) {
  return new AxiosError("private server detail", undefined, undefined, undefined, {
    status,
    statusText: "Error",
    data: { detail: "private response" },
    headers: {},
    config: { headers: new AxiosHeaders() },
  });
}

describe("API error normalization", () => {
  for (const status of [401, 403, 429, 400]) {
    it(`does not retry HTTP ${status}`, () => {
      const error = toApiError(serverError(status));
      expect(error.status).toBe(status);
      expect(error.retryable).toBe(false);
      expect(error.message).not.toContain("private");
    });
  }
  it("retries network and server failures", () => {
    expect(toApiError(new AxiosError("network detail")).retryable).toBe(true);
    expect(toApiError(serverError(503)).retryable).toBe(true);
  });
  it("does not leak an unknown error", () => {
    expect(toApiError(new Error("secret"))).toEqual({ status: null, message: "خطایی رخ داد.", retryable: false });
  });
});
