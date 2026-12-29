import "server-only";

export interface RateLimiter {
  /** Records a hit for `key`; returns false when the key is over its limit. */
  hit(key: string): boolean;
  /** Forgets the hits of `key`. */
  reset(key: string): void;
}

/**
 * Fixed-window counter kept in process memory. Enough for the single-VPS deployment
 * in the spec; swap for a Postgres- or Redis-backed limiter if the app is scaled out.
 */
export class MemoryRateLimiter implements RateLimiter {
  private readonly windows = new Map<string, { start: number; count: number }>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  hit(key: string): boolean {
    const now = Date.now();
    const current = this.windows.get(key);
    if (!current || now - current.start >= this.windowMs) {
      this.windows.set(key, { start: now, count: 1 });
      if (this.windows.size > 50_000) this.sweep(now);
      return true;
    }
    current.count += 1;
    return current.count <= this.limit;
  }

  reset(key: string): void {
    this.windows.delete(key);
  }

  private sweep(now: number) {
    for (const [key, value] of this.windows) {
      if (now - value.start >= this.windowMs) this.windows.delete(key);
    }
  }
}

const globalLimiters = globalThis as unknown as { formlineLimiters?: Record<string, RateLimiter> };
const limiters = (globalLimiters.formlineLimiters ??= {});

function limiter(name: string, limit: number, windowMs: number): RateLimiter {
  return (limiters[name] ??= new MemoryRateLimiter(limit, windowMs));
}

/** Fair use: 60 submissions per minute per form (spec), plus a per-IP cap. */
export const limits = {
  submitPerForm: () => limiter("submit-form", 60, 60_000),
  writesPerIp: () => limiter("writes-ip", 120, 60_000),
  startsPerIp: () => limiter("starts-ip", 30, 60_000),
  /** Password attempts on one account, whatever the address; cleared by a successful sign-in. */
  signInPerEmail: () => limiter("signin-email", 20, 15 * 60_000),
  invitesPerAddress: () => limiter("invites-address", 2, 10 * 60_000),
  invitesPerWorkspace: () => limiter("invites-workspace", 20, 24 * 60 * 60_000),
  testWebhooksPerWorkspace: () => limiter("test-webhooks", 10, 60_000),
  reportsPerIp: () => limiter("reports-ip", 5, 60 * 60_000),
};
