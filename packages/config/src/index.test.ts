import { describe, expect, it } from "vitest";
import { checkEnv } from "./index";

const complete = {
  NODE_ENV: "production",
  DATABASE_URL: "postgresql://u:p@db/formline",
  APP_URL: "https://app.example.com",
  PUBLIC_FORMS_HOST: "forms.example.com",
  PUBLIC_FORMS_URL: "https://forms.example.com",
  BETTER_AUTH_SECRET: "a".repeat(44),
  RESPONSE_SECRET: "b".repeat(44),
  RESEND_API_KEY: "re_x",
  EMAIL_FROM: "Formline <hi@example.com>",
  STORAGE_ENDPOINT: "https://s3.example.com",
  STORAGE_ACCESS_KEY_ID: "id",
  STORAGE_SECRET_ACCESS_KEY: "secret",
  STORAGE_PRIVATE_BUCKET: "private",
  STORAGE_PUBLIC_BUCKET: "public",
  STORAGE_BACKUP_BUCKET: "backups",
  STORAGE_BACKUP_ACCESS_KEY_ID: "backup-key",
  STORAGE_BACKUP_SECRET_ACCESS_KEY: "backup-secret",
  STORAGE_PUBLIC_URL: "https://media.example.com",
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: "site",
  TURNSTILE_SECRET_KEY: "secret",
  ANTHROPIC_API_KEY: "sk",
  ADMIN_EMAILS: "me@example.com",
  PADDLE_ENVIRONMENT: "production",
  NEXT_PUBLIC_PADDLE_ENVIRONMENT: "production",
  NEXT_PUBLIC_PADDLE_CLIENT_TOKEN: "live_x",
  PADDLE_PRICE_MONTHLY: "pri_m",
  PADDLE_PRICE_YEARLY: "pri_y",
  PADDLE_API_KEY: "key",
  PADDLE_WEBHOOK_SECRET: "secret",
};
const errors = (over: Record<string, string | undefined>, service: "web" | "worker" = "web") => checkEnv({ ...complete, ...over }, service).errors;

describe("checkEnv", () => {
  it("accepts a complete configuration", () => {
    expect(checkEnv(complete, "web")).toEqual({ enforced: true, errors: [], warnings: [] });
    expect(checkEnv(complete, "worker").errors).toEqual([]);
  });

  it.each(["DATABASE_URL", "RESEND_API_KEY", "TURNSTILE_SECRET_KEY", "ANTHROPIC_API_KEY", "RESPONSE_SECRET", "STORAGE_ENDPOINT", "PUBLIC_FORMS_HOST", "PADDLE_WEBHOOK_SECRET"])("reports a missing or empty %s", (name) => {
    expect(errors({ [name]: undefined }).join()).toContain(name);
    expect(errors({ [name]: "" }).join()).toContain(name);
  });

  it("stays out of the way on localhost and in development", () => {
    expect(checkEnv({ NODE_ENV: "production", APP_URL: "http://localhost:3100" }, "web")).toMatchObject({ enforced: false, errors: [] });
    expect(checkEnv({ NODE_ENV: "development", APP_URL: "https://tunnel.example.com" }, "web")).toMatchObject({ enforced: false, errors: [] });
    expect(checkEnv({}, "worker")).toMatchObject({ enforced: false, errors: [] });
  });

  it("applies when APP_URL is missing in production, or public without NODE_ENV", () => {
    expect(errors({ APP_URL: undefined }).join()).toContain("APP_URL is missing");
    expect(checkEnv({ APP_URL: "https://app.example.com" }, "worker").enforced).toBe(true);
  });

  it("refuses development switches and unsafe values", () => {
    expect(errors({ FORMLINE_DEV_TOOLS: "1" })).toHaveLength(1);
    expect(errors({ WEBHOOK_ALLOW_PRIVATE: "1" }, "worker")).toHaveLength(1);
    expect(errors({ AI_PROVIDER: "fake" })).toHaveLength(1);
    expect(errors({ APP_URL: "http://app.example.com" })).toHaveLength(1);
    expect(errors({ RESPONSE_SECRET: complete.BETTER_AUTH_SECRET })).toHaveLength(1);
    expect(errors({ BETTER_AUTH_SECRET: "short" })).toHaveLength(1);
    expect(errors({ PUBLIC_FORMS_HOST: "other.example.com" })).toHaveLength(1);
  });

  it("allows launching without Paddle, but not half-configured", () => {
    const none = Object.fromEntries(Object.keys(complete).filter((k) => k.includes("PADDLE")).map((k) => [k, undefined]));
    expect(checkEnv({ ...complete, ...none }, "web")).toMatchObject({ errors: [], warnings: [expect.stringContaining("Paddle")] });
    expect(errors({ NEXT_PUBLIC_PADDLE_ENVIRONMENT: "sandbox" })).toHaveLength(1);
  });

  it("explains that public values belong to the build", () => {
    expect(errors({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: "" }).join()).toContain("before `pnpm build`");
    expect(errors({ TURNSTILE_SECRET_KEY: "" }).join()).not.toContain("pnpm build");
  });

  it("keeps backups in their own bucket, behind their own key", () => {
    expect(errors({ STORAGE_BACKUP_ACCESS_KEY_ID: complete.STORAGE_ACCESS_KEY_ID, STORAGE_BACKUP_BUCKET: complete.STORAGE_PUBLIC_BUCKET }, "worker")).toHaveLength(2);
    expect(errors({ STORAGE_BACKUP_BUCKET: "", STORAGE_BACKUP_ACCESS_KEY_ID: "", STORAGE_BACKUP_SECRET_ACCESS_KEY: "" }, "web")).toEqual([]);
  });

  it("never prints values, and asks the worker only for what it uses", () => {
    expect(errors({ BETTER_AUTH_SECRET: "hunter2" }).join()).not.toContain("hunter2");
    expect(errors({ TURNSTILE_SECRET_KEY: "", BETTER_AUTH_SECRET: "", ANTHROPIC_API_KEY: "" }, "worker")).toEqual([]);
  });
});
