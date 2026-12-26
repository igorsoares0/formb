import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { createAndPublish, openForm, signIn } from "./helpers";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function audit(page: Page, name: string) {
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const summary = results.violations.map((v) => ({
    page: name,
    id: v.id,
    impact: v.impact,
    help: v.help,
    nodes: v.nodes.slice(0, 3).map((n) => n.target.join(" ")),
  }));
  if (summary.length > 0) console.log(JSON.stringify(summary, null, 2));
  return summary;
}

test("WCAG 2.2 AA: app screens and public forms", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const found: unknown[] = [];

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Forms people actually enjoy filling in." })).toBeVisible();
  found.push(...(await audit(page, "landing")));
  for (const path of ["/terms", "/privacy", "/refunds", "/acceptable-use", "/dpa"]) {
    await page.goto(path);
    found.push(...(await audit(page, path)));
  }
  await page.goto("/login");
  found.push(...(await audit(page, "login")));
  await page.goto("/signup");
  found.push(...(await audit(page, "signup")));
  await page.goto("/forgot-password");
  found.push(...(await audit(page, "forgot password")));

  await signIn(page);
  found.push(...(await audit(page, "dashboard")));

  await page.goto("/forms/new");
  found.push(...(await audit(page, "new form")));

  const { publicUrl, editUrl } = await createAndPublish(page, /Pottery weekend sign-up/);
  found.push(...(await audit(page, "editor (conversational)")));
  await page.getByRole("radio", { name: "Classic" }).click();
  found.push(...(await audit(page, "editor (classic)")));
  await page.getByRole("radio", { name: "Conversational" }).click();
  await page.getByRole("tab", { name: "logic" }).click();
  found.push(...(await audit(page, "editor logic panel")));

  await page.goto(editUrl.replace("/edit", "/responses"));
  found.push(...(await audit(page, "responses")));
  await page.goto("/settings");
  found.push(...(await audit(page, "settings")));

  // Reduced motion: measure final colours, not mid-transition opacity.
  const visitor = await (await browser.newContext({ reducedMotion: "reduce" })).newPage();
  await openForm(visitor, publicUrl);
  found.push(...(await audit(visitor, "public welcome")));
  await visitor.keyboard.press("Enter");
  await visitor.keyboard.press("Enter"); // required: shows an error
  found.push(...(await audit(visitor, "public question with error")));

  const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" })).newPage();
  const { publicUrl: classicUrl } = await createAndPublish(page, /Customer feedback/);
  await openForm(phone, classicUrl);
  found.push(...(await audit(phone, "public classic (phone)")));

  await phone.goto("/f/does-not-exist");
  found.push(...(await audit(phone, "public not found")));

  expect(found).toEqual([]);
});
