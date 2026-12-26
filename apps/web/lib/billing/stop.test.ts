import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stopSubscription, type SubscriptionsApi } from "./stop";

const fail = () => Promise.reject(new Error("Paddle error"));
const api = (over: Partial<SubscriptionsApi>): SubscriptionsApi => ({ cancel: fail, get: fail, ...over });

describe("stopSubscription", () => {
  beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
  afterEach(() => vi.restoreAllMocks());

  it("cancels immediately", async () => {
    const cancel = vi.fn(async () => ({}));
    expect(await stopSubscription(api({ cancel }), "sub_1")).toBe(true);
    expect(cancel).toHaveBeenCalledWith("sub_1", { effectiveFrom: "immediately" });
  });

  it("accepts a subscription that is already canceled or about to be", async () => {
    expect(await stopSubscription(api({ get: async () => ({ status: "canceled", scheduledChange: null }) }), "sub_1")).toBe(true);
    expect(await stopSubscription(api({ get: async () => ({ status: "active", scheduledChange: { action: "cancel" } }) }), "sub_1")).toBe(true);
  });

  it("fails while the customer could still be charged, or when Paddle cannot be reached", async () => {
    expect(await stopSubscription(api({ get: async () => ({ status: "active", scheduledChange: null }) }), "sub_1")).toBe(false);
    expect(await stopSubscription(api({ get: async () => ({ status: "active", scheduledChange: { action: "pause" } }) }), "sub_1")).toBe(false);
    expect(await stopSubscription(api({}), "sub_1")).toBe(false);
  });
});
