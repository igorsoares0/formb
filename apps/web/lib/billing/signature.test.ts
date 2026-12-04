import { describe, expect, it } from "vitest";
import { signPaddleBody, verifyPaddleSignature } from "./signature";

describe("Paddle signatures", () => {
  const secret = "pdl_ntfset_test_secret";
  const body = JSON.stringify({ event_id: "evt_1", event_type: "subscription.created" });

  it("accepts a valid signature and rejects tampering, wrong secrets and stale timestamps", () => {
    const header = signPaddleBody(secret, body);
    expect(header).toMatch(/^ts=\d+;h1=[0-9a-f]{64}$/);
    expect(verifyPaddleSignature(secret, body, header)).toBe(true);
    expect(verifyPaddleSignature(secret, body + " ", header)).toBe(false);
    expect(verifyPaddleSignature("other", body, header)).toBe(false);
    expect(verifyPaddleSignature(secret, body, signPaddleBody(secret, body, Math.floor(Date.now() / 1000) - 3600))).toBe(false);
    expect(verifyPaddleSignature(secret, body, null)).toBe(false);
    expect(verifyPaddleSignature(secret, body, "garbage")).toBe(false);
  });

  it("accepts any of several h1 values (secret rotation)", () => {
    const valid = signPaddleBody(secret, body);
    const ts = valid.split(";")[0];
    const other = signPaddleBody("old-secret", body).split(";")[1];
    expect(verifyPaddleSignature(secret, body, `${ts};${other};${valid.split(";")[1]}`)).toBe(true);
  });
});
