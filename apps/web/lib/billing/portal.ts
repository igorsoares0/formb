import "server-only";
import { Environment, Paddle } from "@paddle/paddle-node-sdk";
import { billingConfig } from "./config";
import { stopSubscription } from "./stop";

let client: Paddle | null | undefined;

/** Server-side Paddle client, or null when no API key is configured. */
export function paddleClient(): Paddle | null {
  if (client === undefined) {
    const config = billingConfig();
    client = config.apiKey ? new Paddle(config.apiKey, { environment: config.environment === "production" ? Environment.production : Environment.sandbox }) : null;
  }
  return client;
}

/** A link to Paddle's customer portal (update card, invoices, cancel). */
export async function customerPortalUrl(customerId: string, subscriptionId: string): Promise<string | null> {
  const paddle = paddleClient();
  if (!paddle) return null;
  const session = await paddle.customerPortalSessions.create(customerId, [subscriptionId]);
  return session.urls.general.overview;
}

/** Stops billing right away (used when an account is deleted). False when it may still charge. */
export async function stopBilling(subscriptionId: string): Promise<boolean> {
  const paddle = paddleClient();
  if (!paddle) {
    console.error(`[billing] could not cancel subscription ${subscriptionId}: PADDLE_API_KEY is not set`);
    return false;
  }
  return stopSubscription(paddle.subscriptions, subscriptionId);
}
