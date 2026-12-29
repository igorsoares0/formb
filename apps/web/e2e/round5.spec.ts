import { createHmac } from "node:crypto";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { confirmEmail, createAndPublish, publish, signIn, openForm, signInHere, signUpHere, waitForEmail } from "./helpers";

const SECRET = "pdl_ntfset_e2e_secret";
let sequence = 0;

async function whoami(page: Page) {
  const res = await page.request.get("/api/dev/whoami");
  expect(res.ok()).toBeTruthy();
  return (await res.json()) as { workspaceId: string; userId: string; workspaceRef: { workspaceId: string; workspaceSignature: string } };
}

/** `workspaceRef` is what the checkout sends to Paddle and Paddle sends back. */
function subscriptionEvent(type: string, workspaceRef: { workspaceId: string; workspaceSignature: string }, over: Record<string, unknown> = {}, occurredAt = new Date()) {
  sequence += 1;
  const { workspaceId } = workspaceRef;
  return {
    event_id: `evt_e2e_${Date.now()}_${sequence}`,
    event_type: type,
    occurred_at: occurredAt.toISOString(),
    data: {
      id: `sub_e2e_${workspaceId}`,
      status: "active",
      customer_id: `ctm_e2e_${workspaceId}`,
      created_at: "2026-12-04T00:00:00.000Z",
      custom_data: workspaceRef,
      items: [{ price: { id: "pri_e2e_monthly", billing_cycle: { interval: "month", frequency: 1 } } }],
      current_billing_period: { starts_at: new Date().toISOString(), ends_at: "2027-01-04T00:00:00.000Z" },
      next_billed_at: "2027-01-04T00:00:00.000Z",
      scheduled_change: null,
      ...over,
    },
  };
}

async function sendWebhook(request: APIRequestContext, event: object, secret = SECRET) {
  const body = JSON.stringify(event);
  const ts = Math.floor(Date.now() / 1000);
  const h1 = createHmac("sha256", secret).update(`${ts}:${body}`).digest("hex");
  return request.post("/api/webhooks/paddle", { data: body, headers: { "content-type": "application/json", "paddle-signature": `ts=${ts};h1=${h1}` } });
}

test("Paddle webhooks drive the plan: upgrade, cancel at period end, downgrade", async ({ page, browser }) => {
  await signIn(page);
  const { workspaceRef } = await whoami(page);

  await page.goto("/settings");
  await expect(page.getByTestId("plan-name")).toHaveText("Free");
  await expect(page.getByTestId("pro-price")).toHaveText("$25");
  await page.getByRole("radio", { name: "Yearly" }).click();
  await expect(page.getByTestId("pro-price")).toHaveText("$19");

  expect((await sendWebhook(page.request, subscriptionEvent("subscription.created", workspaceRef), "wrong-secret")).status()).toBe(401);
  const created = subscriptionEvent("subscription.created", workspaceRef);
  const res = await sendWebhook(page.request, created);
  expect(await res.json()).toMatchObject({ applied: true, plan: "PRO" });
  expect(await (await sendWebhook(page.request, created)).json()).toMatchObject({ applied: false, reason: "duplicate" });

  await page.reload();
  await expect(page.getByTestId("plan-name")).toContainText("Pro");
  await expect(page.getByTestId("plan-details")).toContainText("$25 a month");
  await expect(page.getByTestId("plan-details")).toContainText("Renews January 4, 2027");

  // A Pro form with a Pro theme and no badge.
  await page.goto("/forms/new");
  await page.getByRole("radio", { name: /Start blank/ }).click();
  await page.getByRole("button", { name: "Open a blank form" }).click();
  await page.getByLabel("Question").fill("Hello?");
  await page.getByRole("button", { name: "paper", exact: true }).click();
  await page.getByRole("button", { name: "riso theme" }).click();
  await page.getByRole("button", { name: "Form settings" }).click();
  await page.getByRole("switch", { name: /Show “Made with Formline”/ }).click();
  const publicUrl = await publish(page);

  const visitor = await browser.newPage();
  await openForm(visitor, publicUrl);
  await expect(visitor.getByRole("heading", { name: "Hello?" })).toBeVisible();
  await expect(visitor.getByText("Made with Formline")).toHaveCount(0);
  await expect(visitor.locator(".fl-root")).toHaveAttribute("style", /--fl-accent:\s*#2B3FD6/);

  // Customer cancels: still Pro until the period ends.
  await sendWebhook(page.request, subscriptionEvent("subscription.updated", workspaceRef, { scheduled_change: { action: "cancel", effective_at: "2027-01-04T00:00:00.000Z" } }));
  await page.goto("/settings");
  await expect(page.getByTestId("plan-details")).toContainText("Canceled: Pro stays until January 4, 2027");

  // An older event arriving late is ignored.
  const stale = await sendWebhook(page.request, subscriptionEvent("subscription.updated", workspaceRef, {}, new Date(Date.now() - 3600_000)));
  expect(await stale.json()).toMatchObject({ applied: false, reason: "stale" });

  // Period over: back to Free; the badge returns and the Pro theme falls back to Paper.
  await sendWebhook(page.request, subscriptionEvent("subscription.canceled", workspaceRef, { status: "canceled", scheduled_change: null }));
  await page.goto("/settings");
  await expect(page.getByTestId("plan-name")).toHaveText("Free");
  await visitor.reload();
  await expect(visitor.getByText("Made with Formline")).toBeVisible();
  await expect(visitor.locator(".fl-root")).toHaveAttribute("style", /--fl-accent:\s*#1E5B47/);
});

test("invites: a member joins, switches workspaces, and is removed", async ({ page, browser }) => {
  const owner = await signIn(page);
  await page.goto("/settings");
  await expect(page.getByText("Invite up to 2 teammates with Pro.")).toBeVisible();
  await page.request.post("/api/dev/plan", { data: { plan: "PRO" } });
  await createAndPublish(page, /Contact form/);

  await page.goto("/settings");
  await page.getByLabel("Name", { exact: true }).fill("Studio Marlowe");
  await page.getByLabel("Send response emails to").selectOption(owner);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Workspace saved")).toBeVisible();

  const memberEmail = `member-${Date.now()}@example.com`;
  await page.getByLabel("Email to invite").fill(memberEmail);
  await page.getByRole("button", { name: "Send invite" }).click();
  await expect(page.getByTestId("pending-invite")).toContainText(memberEmail);
  await expect(page.getByText("You can invite 1 more person on Pro")).toBeVisible();

  const invite = await (await page.request.get(`/api/dev/last-email?to=${encodeURIComponent(memberEmail)}&subject=Join`)).json();
  expect(invite.subject).toBe("Join Studio Marlowe on Formline");

  // The invitee signs in through the invite and accepts.
  const context = await browser.newContext();
  const member = await context.newPage();
  await member.goto(invite.link);
  await member.getByRole("link", { name: "Sign in to accept" }).click();
  // New to Formline: create the account from the sign-in page and come back to the invite.
  await member.getByRole("link", { name: "Create an account" }).click();
  const since = new Date().toISOString();
  await signUpHere(member, memberEmail);
  // Confirming the address signs them in and returns to the invite.
  await confirmEmail(member, (await waitForEmail(member, memberEmail, since, "Confirm your email")).link);
  await member.getByRole("button", { name: "Accept invite" }).click();
  await expect(member.getByRole("link", { name: "Contact us" })).toBeVisible();
  await expect(member.getByRole("button", { name: "Switch workspace" })).toContainText("Studio Marlowe");

  // Members see the team but not billing.
  await member.goto("/settings");
  await expect(member.getByRole("heading", { name: "Members" })).toBeVisible();
  await expect(member.getByRole("heading", { name: "Plan & billing" })).toHaveCount(0);
  await expect(member.getByRole("list", { name: "Members" })).toContainText(owner);

  // The owner removes them; their own workspace is all that's left.
  await page.reload();
  await page.getByRole("button", { name: `Actions for ${memberEmail}` }).click();
  await page.getByRole("menuitem", { name: "Remove from workspace" }).click();
  await expect(page.getByText("Member removed")).toBeVisible();
  await member.goto("/");
  await expect(member.getByRole("link", { name: "Contact us" })).toHaveCount(0);
  await context.close();
});

test("deleting the account takes forms offline and blocks sign-in", async ({ page }) => {
  const email = await signIn(page);
  const { publicUrl } = await createAndPublish(page, /Contact form/);
  await page.goto("/settings");
  await page.getByRole("button", { name: "Delete account…" }).click();
  await page.getByLabel(`Type ${email} to confirm`).fill(email);
  await page.getByRole("button", { name: "Delete account", exact: true }).click();
  await expect(page.getByText("Your account was deleted.")).toBeVisible();

  await page.goto(publicUrl);
  await expect(page.getByRole("heading", { name: "Form not found" })).toBeVisible();

  await page.goto("/login");
  await signInHere(page, email);
  await expect(page.locator("p[role=alert]")).toHaveText("This account was deleted.");
  await page.goto("/settings");
  await expect(page).toHaveURL(/\/login/);
});

test("an account with a running subscription is only deleted once billing has stopped", async ({ page }) => {
  const email = await signIn(page);
  const { workspaceId, workspaceRef } = await whoami(page);
  const { publicUrl } = await createAndPublish(page, /Contact form/);
  await sendWebhook(page.request, subscriptionEvent("subscription.created", workspaceRef));

  // The tests have no Paddle API key, so canceling fails: nothing may be deleted.
  await page.goto("/settings");
  await page.getByRole("button", { name: "Delete account…" }).click();
  await page.getByLabel(`Type ${email} to confirm`).fill(email);
  await page.getByRole("button", { name: "Delete account", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("nothing was deleted");
  expect((await whoami(page)).workspaceId).toBe(workspaceId);
  await page.goto(publicUrl);
  await expect(page.getByRole("heading", { name: "Form not found" })).toHaveCount(0);

  await sendWebhook(page.request, subscriptionEvent("subscription.canceled", workspaceRef, { status: "canceled" }));
  await page.goto("/settings");
  await page.getByRole("button", { name: "Delete account…" }).click();
  await page.getByLabel(`Type ${email} to confirm`).fill(email);
  await page.getByRole("button", { name: "Delete account", exact: true }).click();
  await expect(page.getByText("Your account was deleted.")).toBeVisible();
});
