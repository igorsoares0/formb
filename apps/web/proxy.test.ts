import { NextRequest } from "next/server";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as formPage } from "@/app/f/[slug]/route";
import { fixtures, formWith } from "@/test/fixtures";
import nextConfig from "./next.config";
import { proxy } from "./proxy";

// A build output, which does not exist yet when CI runs the tests. Only the headers matter here.
vi.mock("@formline/renderer/public-server", () => ({ renderPublicPage: () => "", renderMessagePage: () => "" }));

const make = fixtures("proxy-test");
afterAll(make.cleanup);

beforeEach(() => {
  vi.stubEnv("PUBLIC_FORMS_HOST", "forms.example.com");
  vi.stubEnv("PUBLIC_FORMS_URL", "https://forms.example.com");
});
afterEach(() => void vi.unstubAllEnvs());

const visit = (host: string, path: string) => proxy(new NextRequest(`https://${host}${path}`, { headers: { host } }));

describe("form pages on the app host", () => {
  it("move to the forms host", () => {
    const res = visit("app.example.com", "/f/contact?name=Ana&embed=1");
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://forms.example.com/contact?name=Ana&embed=1");
  });

  it("never lead to another site", () => {
    for (const path of ["/f//evil.example", "/f/%2F%2Fevil.example", "/f/https:%2F%2Fevil.example", "/f/"]) {
      expect(new URL(visit("app.example.com", path).headers.get("location")!).origin, path).toBe("https://forms.example.com");
    }
  });

  it("are served in place on the forms host, and everywhere when there is no such host", () => {
    expect(visit("forms.example.com", "/contact").headers.get("x-middleware-rewrite")).toBe("https://forms.example.com/f/contact");
    vi.stubEnv("PUBLIC_FORMS_HOST", "");
    vi.stubEnv("PUBLIC_FORMS_URL", "");
    expect(visit("app.example.com", "/f/contact").headers.get("location")).toBeNull();
  });
});

describe("content security policy", () => {
  it("app pages refuse frames, plugins, foreign bases and foreign form targets", () => {
    const policy = visit("app.example.com", "/login").headers.get("content-security-policy")!;
    for (const rule of ["frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'"]) expect(policy).toContain(rule);
  });

  it("form pages run only our scripts and Turnstile's, and may be framed", async () => {
    const form = await make.publishedForm((await make.workspace()).id, formWith("short_text", "Your name"));
    for (const [slug, status] of [[form.slug, 200], ["proxy-test-missing", 404]] as const) {
      const res = await formPage(new NextRequest(`https://forms.example.com/f/${slug}`), { params: Promise.resolve({ slug }) });
      expect(res.status).toBe(status);
      const policy = res.headers.get("content-security-policy") ?? "";
      expect(policy).toContain("default-src 'none'");
      expect(policy).toMatch(/script-src 'self' https:\/\/challenges\.cloudflare\.com;/);
      expect(policy).not.toContain("frame-ancestors");
      // The browser sends files straight to storage.
      expect(policy).toContain(`connect-src 'self' ${new URL(process.env.STORAGE_ENDPOINT!).origin}`);
    }
  });
});

it("every response carries the basic security headers", async () => {
  expect(nextConfig.poweredByHeader).toBe(false);
  const [rule] = (await nextConfig.headers?.()) ?? [];
  expect(rule?.source).toBe("/:path*");
  const names = rule!.headers.map((h) => h.key.toLowerCase());
  expect(names).toEqual(expect.arrayContaining(["strict-transport-security", "x-content-type-options", "referrer-policy", "permissions-policy"]));
});
