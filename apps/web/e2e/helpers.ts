import { expect, type Page } from "@playwright/test";

/** Signs in with a fresh address by following the magic link from the dev outbox. */
export async function signIn(page: Page, email = `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByText("Check your email")).toBeVisible();
  const res = await page.request.get(`/api/dev/last-email?to=${encodeURIComponent(email)}`);
  expect(res.ok()).toBeTruthy();
  const { link } = (await res.json()) as { link: string };
  await page.goto(link);
  await expect(page.getByRole("heading", { name: "Forms" })).toBeVisible();
  return email;
}

/** Creates a form from a template and opens it in the editor. */
export async function createFromTemplate(page: Page, templateLabel: RegExp) {
  await page.goto("/forms/new");
  await page.getByRole("button", { name: new RegExp(`Use template: ${templateLabel.source}`) }).click();
  await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();
}

/** Publishes the form open in the editor and returns its public URL. */
export async function publish(page: Page) {
  await expect(page.getByTestId("save-status")).toHaveText("Saved");
  await page.getByRole("button", { name: /^Publish/ }).click();
  const link = page.getByTestId("public-link");
  await expect(link).toBeVisible();
  const url = (await link.textContent())!.trim();
  await page.getByRole("button", { name: "Close" }).click();
  return url;
}

export async function createAndPublish(page: Page, templateLabel: RegExp) {
  await createFromTemplate(page, templateLabel);
  const editUrl = page.url();
  const publicUrl = await publish(page);
  return { publicUrl, editUrl };
}

/** Opens a public form and waits until it is interactive (the page hydrates after load). */
export async function openForm(page: Page, url: string) {
  await page.goto(url);
  await page.waitForSelector("html[data-hydrated]");
}
