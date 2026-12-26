import { expect, test, type Page } from "@playwright/test";
import { publish, signIn } from "./helpers";

async function pastedForm(page: Page, questions: string) {
  await page.goto("/forms/new");
  await page.getByRole("radio", { name: /Paste questions/ }).click();
  await page.getByLabel("Paste your questions, one per line").fill(questions);
  await page.getByRole("button", { name: "Create form" }).click();
  await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();
  return page.url();
}

test("Free forms can't ask for passwords or card details", async ({ page }) => {
  await signIn(page);
  await pastedForm(page, "Your name\nYour password");
  await expect(page.getByTestId("save-status")).toHaveText("Saved");
  await page.getByRole("button", { name: /^Publish/ }).click();
  await expect(page.getByText("Question 2 asks for a password or card details, which Free forms can't collect.")).toBeVisible();
});

test("suspicious forms are flagged, reviewed and blocked", async ({ page, browser }) => {
  await signIn(page);
  await page.request.post("/api/dev/plan", { data: { plan: "PRO" } });
  const editUrl = await pastedForm(page, "PayPal email\nPayPal password");
  const publicUrl = await publish(page);

  // A reviewer signs in to the queue; the worker has flagged the form on publish.
  const context = await browser.newContext();
  const admin = await context.newPage();
  await signIn(admin, "reviewer@e2e.example");
  const item = admin.getByTestId("review-item").filter({ hasText: new URL(publicUrl).pathname });
  await expect
    .poll(
      async () => {
        await admin.goto("/admin");
        return item.count();
      },
      { timeout: 20_000 },
    )
    .toBe(1);
  await expect(item).toContainText("FLAGGED");
  await expect(item).toContainText("Asks for passwords or card details and mentions paypal");

  await item.getByRole("button", { name: "Block form" }).click();
  await expect(item).toContainText("BLOCKED");

  const visitor = await browser.newPage();
  await visitor.goto(publicUrl);
  await expect(visitor.getByRole("heading", { name: "Form not found" })).toBeVisible();

  await page.goto(editUrl);
  await expect(page.getByText(/taken down after an abuse review/).first()).toBeVisible();
  await context.close();
});

test("three reports put a form in the queue; the queue is staff-only", async ({ page, browser }) => {
  await signIn(page);
  await page.goto("/forms/new");
  await page.getByRole("button", { name: /Use template: Contact form/ }).click();
  const publicUrl = await publish(page);
  const slug = new URL(publicUrl).pathname.slice(1);
  for (let i = 0; i < 3; i++) {
    const res = await page.request.post(`/api/public/${slug}/report`, { data: { reason: "spam", details: `report ${i}` } });
    expect(res.status()).toBe(201);
  }
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Review queue" })).toHaveCount(0);

  const context = await browser.newContext();
  const admin = await context.newPage();
  await signIn(admin, "reviewer@e2e.example");
  await admin.goto("/admin");
  const item = admin.getByTestId("review-item").filter({ hasText: `/${slug}` });
  await expect(item).toContainText("Reported 3 times");
  await item.getByRole("button", { name: "Looks fine" }).click();
  await expect(item).toHaveCount(0);
  await context.close();
});
