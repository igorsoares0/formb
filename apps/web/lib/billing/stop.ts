/** The part of Paddle's SDK used here, so tests can stand in for it. */
export interface SubscriptionsApi {
  cancel(id: string, body: { effectiveFrom: "immediately" }): Promise<unknown>;
  get(id: string): Promise<{ status: string; scheduledChange: { action: string } | null }>;
}

/**
 * Cancels a subscription now. Resolves to true only when it is certain that the customer will
 * not be charged again: when canceling fails (for example because it was already canceled and our
 * copy is behind), Paddle's current state decides.
 */
export async function stopSubscription(api: SubscriptionsApi, id: string): Promise<boolean> {
  try {
    await api.cancel(id, { effectiveFrom: "immediately" });
    return true;
  } catch (cancelError) {
    try {
      const current = await api.get(id);
      if (current.status === "canceled" || current.scheduledChange?.action === "cancel") return true;
    } catch (getError) {
      console.error(`[billing] could not read subscription ${id}`, getError);
    }
    console.error(`[billing] could not cancel subscription ${id}`, cancelError);
    return false;
  }
}
