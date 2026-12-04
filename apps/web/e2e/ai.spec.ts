import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

test("describe a form: the AI draft opens in the editor and uses the quota", async ({ page }) => {
  await signIn(page);
  await page.goto("/forms/new");
  await page.getByRole("radio", { name: /Describe it/ }).click();
  await expect(page.getByTestId("ai-quota")).toHaveText("5 of 5 left this month");
  await expect(page.getByText(/Development mode/)).toBeVisible();

  await page.getByLabel("Describe the form you need").fill("Sign-up for a pottery workshop weekend, bringing a friend is allowed.");
  await page.getByRole("button", { name: "Draft with AI" }).click();
  await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();

  const rows = page.getByRole("navigation", { name: "Blocks" }).locator("ol li");
  await expect(rows.first()).toContainText("What's your name?");
  await expect(page.getByRole("navigation", { name: "Blocks" })).toContainText("Are you bringing someone?");
  // The friend question carries the branching rule the draft asked for.
  await expect(page.getByRole("navigation", { name: "Blocks" }).locator("li", { hasText: "Are you bringing someone?" })).toContainText("1");

  await page.goto("/forms/new");
  await page.getByRole("radio", { name: /Describe it/ }).click();
  await expect(page.getByTestId("ai-quota")).toHaveText("4 of 5 left this month");
});

test("tidy pasted questions with AI", async ({ page }) => {
  await signIn(page);
  await page.goto("/forms/new");
  await page.getByRole("radio", { name: /Paste questions/ }).click();
  await page.getByLabel("Paste your questions, one per line").fill("Name\nEmail address\nWhich plan? Free, Pro");
  await page.getByRole("button", { name: "Tidy up with AI" }).click();
  await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Blocks" }).locator("ol li")).toHaveCount(3);
});

test("the Free quota stops at 5 generations a month", async ({ page }) => {
  await signIn(page);
  for (let i = 0; i < 5; i++) {
    const res = await page.request.post("/api/ai/generate", { data: { mode: "describe", text: `Contact form number ${i} for a small studio` } });
    expect(res.status()).toBe(201);
  }
  const blocked = await page.request.post("/api/ai/generate", { data: { mode: "describe", text: "One more contact form please" } });
  expect(blocked.status()).toBe(429);
  expect((await blocked.json()).message).toMatch(/5 AI generations/);

  await page.goto("/forms/new");
  await page.getByRole("radio", { name: /Describe it/ }).click();
  await expect(page.getByTestId("ai-quota")).toHaveText("0 of 5 left this month");
  await page.getByLabel("Describe the form you need").fill("Another form that should not be drafted");
  await expect(page.getByRole("button", { name: "Draft with AI" })).toBeDisabled();
});
