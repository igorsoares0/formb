import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { createFromTemplate, openForm, publish, signIn } from "./helpers";

test("Hinterland: photo panel keeps text at AA, and the form shows the photo", async ({ page, browser }) => {
  await signIn(page);
  await page.request.post("/api/dev/plan", { data: { plan: "PRO" } });
  await createFromTemplate(page, /Contact form/);

  await page.getByRole("button", { name: /^(paper|studio|kiln|nocturne|riso|fern|glacier|signal)$/i }).click();
  await page.getByRole("button", { name: /hinterland/i }).first().click();
  const panel = page.getByTestId("photo-panel");
  await expect(panel).toBeVisible();
  await expect(page.getByTestId("wash-contrast")).toContainText("the dashed stretch is locked");

  // The wash can't go below what keeps text at 4.5:1.
  const wash = panel.getByRole("slider");
  await wash.focus();
  for (let i = 0; i < 100; i++) await page.keyboard.press("ArrowLeft");
  const floor = Number(await wash.inputValue());
  expect(floor).toBeGreaterThan(20);
  expect(floor).toBeLessThan(72);
  await expect(page.getByTestId("wash-contrast")).toContainText(/Text contrast 4\.[5-9]:1/);

  // Focal point moves with the keyboard.
  const ring = panel.getByRole("button", { name: /Focal point, 68% across and 58% down/ });
  await ring.focus();
  await page.keyboard.press("ArrowRight");
  await expect(panel.getByRole("button", { name: /Focal point, 70% across/ })).toBeVisible();

  await panel.getByRole("radio", { name: "Even" }).click();
  const a11y = await new AxeBuilder({ page }).include("[data-testid=photo-panel]").withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(a11y.violations.map((v) => v.id)).toEqual([]);

  const publicUrl = await publish(page);
  const visitor = await (await browser.newContext()).newPage();
  await openForm(visitor, publicUrl);
  await expect(visitor.locator(".fl-root")).toHaveAttribute("data-chrome", "poster");
  await expect(visitor.locator(".fl-root")).toHaveAttribute("data-wash", "even");
  const backdrop = await visitor.locator(".fl-backdrop").evaluate((el) => getComputedStyle(el).backgroundImage);
  expect(backdrop).toContain("/_formline/themes/hinterland.svg");
  expect((await visitor.request.get("/_formline/themes/hinterland.svg")).ok()).toBeTruthy();
});
