import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { createAndPublish, openForm, signIn } from "./helpers";

test("split page: cover photo, compact floating labels, custom submit label", async ({ page, browser }) => {
  await signIn(page);
  await page.request.post("/api/dev/plan", { data: { plan: "PRO" } });
  const { publicUrl } = await createAndPublish(page, /Join the list/);

  const visitor = await (await browser.newContext({ reducedMotion: "reduce" })).newPage();
  await openForm(visitor, publicUrl);
  await expect(visitor.locator(".fl-split .fl-cover img")).toHaveAttribute("alt", "Two coral shoes on green felt");
  await expect(visitor.getByRole("heading", { name: /Let's get creative/i })).toBeVisible();

  // The question is the field's accessible name and stays visible once typed into.
  const name = visitor.getByLabel(/First name/);
  const label = visitor.locator(".fl-float-label").first();
  const before = await label.boundingBox();
  await name.fill("Ana");
  await expect.poll(async () => (await label.boundingBox())!.y).toBeLessThan(before!.y);
  await expect(label).toBeVisible();

  const a11y = await new AxeBuilder({ page: visitor }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(a11y.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);

  await visitor.getByRole("button", { name: "Join the list" }).click();
  // The empty required email is flagged before anything is sent.
  await expect(visitor.getByText(/fill this in/i)).toBeVisible();
  await visitor.getByLabel(/Email address/).fill("ana@example.com");
  await visitor.getByRole("button", { name: "Join the list" }).click();
  await expect(visitor.getByRole("heading", { name: /You're on the list/i })).toBeVisible();

  // Phones: the photo moves above the form.
  const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await openForm(phone, publicUrl);
  const cover = await phone.locator(".fl-cover").boundingBox();
  const heading = await phone.getByRole("heading", { name: /Let's get creative/i }).boundingBox();
  expect(cover!.y + cover!.height).toBeLessThanOrEqual(heading!.y);
});
