"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckoutEventNames, initializePaddle, type Paddle } from "@paddle/paddle-js";
import { buttonClass } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";

export interface CheckoutOffer {
  workspaceId: string;
  email: string;
  monthlyPriceId: string;
  yearlyPriceId: string;
  /** Founder price replaces the monthly one while seats last. */
  founder: { priceId: string; slotsLeft: number; total: number } | null;
}

let paddlePromise: Promise<Paddle | undefined> | null = null;

function loadPaddle(onCompleted: () => void) {
  paddlePromise ??= initializePaddle({
    environment: process.env.NEXT_PUBLIC_PADDLE_ENVIRONMENT === "production" ? "production" : "sandbox",
    token: process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN!,
    eventCallback: (event) => {
      if (event.name === CheckoutEventNames.CHECKOUT_COMPLETED) onCompleted();
    },
  });
  return paddlePromise;
}

/** Upgrade card: picks monthly or yearly and opens Paddle's overlay checkout for the workspace. */
export function UpgradeCard({ offer }: { offer: CheckoutOffer }) {
  const router = useRouter();
  const [interval, setInterval] = useState<"month" | "year">("month");
  const [state, setState] = useState<"idle" | "opening" | "activating" | "error">("idle");
  const founder = offer.founder && offer.founder.slotsLeft > 0 ? offer.founder : null;
  const priceId = interval === "year" ? offer.yearlyPriceId : (founder?.priceId ?? offer.monthlyPriceId);

  // After payment, Paddle notifies the server by webhook; wait for it, then refresh the page.
  const waitForPro = async () => {
    setState("activating");
    for (let i = 0; i < 40; i++) {
      const res = await fetch("/api/billing/status", { cache: "no-store" }).catch(() => null);
      const data = (await res?.json().catch(() => null)) as { plan?: string } | null;
      if (data?.plan === "PRO") {
        router.refresh();
        return;
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
    router.refresh();
  };

  const open = async () => {
    setState("opening");
    try {
      const paddle = await loadPaddle(() => void waitForPro());
      if (!paddle) throw new Error("Paddle unavailable");
      paddle.Checkout.open({
        items: [{ priceId, quantity: 1 }],
        customer: { email: offer.email },
        customData: { workspaceId: offer.workspaceId },
        settings: { displayMode: "overlay", theme: "light", allowLogout: false },
      });
      setState("idle");
    } catch {
      setState("error");
    }
  };

  return (
    <div className="rounded-card border border-rule bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-serif text-[26px] leading-tight">Upgrade to Pro</p>
          <p className="mt-1 text-body text-ink-2">Pro themes and customisation, no badge, partial responses and the funnel, 3 members, 50 AI drafts a month, 1 GB uploads.</p>
        </div>
        <Segmented
          label="Billing interval"
          value={interval}
          onChange={setInterval}
          options={[
            { value: "month", label: "Monthly" },
            { value: "year", label: "Yearly" },
          ]}
        />
      </div>
      <p className="mt-4 flex items-baseline gap-2">
        <span className="font-serif text-[34px] leading-none" data-testid="pro-price">
          {interval === "year" ? "$19" : founder ? "$15" : "$25"}
        </span>
        <span className="text-body text-ink-2">a month{interval === "year" ? ", billed $228 yearly" : ""}</span>
        {interval === "month" && founder ? <span className="rounded-[3px] border border-green px-1 font-mono text-[10.5px] text-green">FOUNDER</span> : null}
      </p>
      {interval === "month" && founder ? (
        <p className="mt-1 text-caption text-ink-2">
          Founder price for the first {founder.total} subscribers, kept for as long as you stay subscribed. {founder.slotsLeft} left.
        </p>
      ) : null}
      <div className="mt-4 flex items-center gap-3">
        <button type="button" className={buttonClass("publish")} onClick={() => void open()} disabled={state === "opening" || state === "activating"}>
          {state === "activating" ? "Activating Pro…" : state === "opening" ? "Opening checkout…" : "Upgrade to Pro"}
        </button>
        <span className="text-caption text-ink-3">Secure checkout by Paddle, who handle tax and invoices.</span>
      </div>
      {state === "error" ? (
        <p role="alert" className="mt-2 text-[12px] text-error">
          The checkout couldn&apos;t open. Check your connection and try again.
        </p>
      ) : null}
    </div>
  );
}
