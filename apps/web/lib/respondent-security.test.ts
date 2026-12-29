import { afterEach, describe, expect, it, vi } from "vitest";
import { clientIp, verifyTurnstile } from "./respondent-security";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const ip = (headers: Record<string, string>) => clientIp(new Headers(headers));

describe("clientIp", () => {
  it("in production trusts only the address Cloudflare reports", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(ip({ "cf-connecting-ip": "203.0.113.7", "x-forwarded-for": "198.51.100.1" })).toBe("203.0.113.7");
    for (const header of ["x-forwarded-for", "x-real-ip"]) expect(ip({ [header]: "198.51.100.1" }), header).toBe("unknown");
    expect(ip({ "cf-connecting-ip": "203.0.113.7, 198.51.100.1" })).toBe("unknown");
    expect(ip({ "cf-connecting-ip": "anything" })).toBe("unknown");
  });

  it("falls back to the proxy header in development", () => {
    expect(ip({ "x-forwarded-for": "198.51.100.1, 10.0.0.1" })).toBe("198.51.100.1");
  });

  it("treats every address of an IPv6 /64 as one visitor", () => {
    const network = ip({ "cf-connecting-ip": "2001:db8:1:2::1" });
    expect(network).toBe("2001:db8:1:2::/64");
    expect(ip({ "cf-connecting-ip": "2001:0DB8:0001:0002:ffff:eeee:dddd:cccc" })).toBe(network);
    expect(ip({ "cf-connecting-ip": "2001:db8:1:3::1" })).not.toBe(network);
    expect(ip({ "cf-connecting-ip": "::ffff:203.0.113.7" })).toBe("203.0.113.7");
  });
});

it("tells Turnstile the visitor's address only when it is a complete one", async () => {
  vi.stubEnv("TURNSTILE_SECRET_KEY", "unit-secret");
  const fetch = vi.fn(async (_url: string, _init: { body: URLSearchParams }) => Response.json({ success: true }));
  vi.stubGlobal("fetch", fetch);
  for (const address of ["203.0.113.7", "2001:db8:1:2::1", ""]) expect(await verifyTurnstile("token", ip({ "cf-connecting-ip": address }))).toBe(true);
  expect(fetch.mock.calls.map(([, init]) => init.body.get("remoteip"))).toEqual(["203.0.113.7", null, null]);
});
