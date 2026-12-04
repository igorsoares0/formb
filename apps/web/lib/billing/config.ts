import "server-only";

export interface BillingConfig {
  environment: "sandbox" | "production";
  apiKey?: string;
  webhookSecret?: string;
  prices: { monthly?: string; yearly?: string; founder?: string };
  founderSlots: number;
}

export function billingConfig(): BillingConfig {
  const env = process.env;
  const opt = (v: string | undefined) => (v && v.length > 0 ? v : undefined);
  return {
    environment: env.PADDLE_ENVIRONMENT === "production" ? "production" : "sandbox",
    apiKey: opt(env.PADDLE_API_KEY),
    webhookSecret: opt(env.PADDLE_WEBHOOK_SECRET),
    prices: { monthly: opt(env.PADDLE_PRICE_MONTHLY), yearly: opt(env.PADDLE_PRICE_YEARLY), founder: opt(env.PADDLE_PRICE_FOUNDER) },
    founderSlots: Number.parseInt(env.FOUNDER_SLOTS ?? "200", 10) || 0,
  };
}

/** Checkout can open when the client token and both regular prices are configured. */
export function checkoutConfigured(config = billingConfig()): boolean {
  return Boolean(process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN && config.prices.monthly && config.prices.yearly);
}
