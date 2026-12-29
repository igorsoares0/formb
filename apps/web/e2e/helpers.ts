import { expect, type Page } from "@playwright/test";

export const PASSWORD = "correct horse battery";

/** The newest dev-outbox email to `to` sent after `since` (and matching `subject`), waiting for it. */
export async function waitForEmail(page: Page, to: string, since: string, subject = "") {
  let found: { subject: string; link: string; text: string } | null = null;
  await expect
    .poll(
      async () => {
        const res = await page.request.get(`/api/dev/last-email?to=${encodeURIComponent(to)}&since=${encodeURIComponent(since)}&subject=${encodeURIComponent(subject)}`);
        found = res.ok() ? await res.json() : null;
        return found !== null;
      },
      { timeout: 10_000 },
    )
    .toBe(true);
  return found!;
}

/**
 * Signs in with email and password. A fresh address gets a new account, confirmed through the
 * emailed link; a fixed one (e.g. the reviewer) that exists from an earlier run signs in instead.
 */
export async function signIn(page: Page, email = `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`) {
  const forms = page.getByRole("heading", { name: "Forms" });
  const since = new Date().toISOString();
  await page.goto("/signup");
  await signUpHere(page, email);
  await expect(page.getByText("Check your email")).toBeVisible();
  const first = await waitForEmail(page, email, since);
  if (first.subject.startsWith("Confirm your email")) {
    await confirmEmail(page, first.link);
  } else {
    // "You already have an account": sign in; an unconfirmed account gets a new link.
    const retry = new Date().toISOString();
    await page.goto("/login");
    await signInHere(page, email);
    const unconfirmed = page.locator("p[role=alert]").filter({ hasText: "Confirm your email first" });
    await expect(forms.or(unconfirmed)).toBeVisible();
    if (await unconfirmed.isVisible()) await confirmEmail(page, (await waitForEmail(page, email, retry, "Confirm your email")).link);
  }
  await expect(forms).toBeVisible();
  return email;
}

/** Opens the emailed confirmation link and enters the password it asks for. */
export async function confirmEmail(page: Page, link: string, password = PASSWORD) {
  await page.goto(link);
  await field(page, "Password").fill(password);
  await page.getByRole("button", { name: "Confirm email" }).click();
}

/**
 * A visible form field by label. Pages visited earlier stay mounted (hidden) after client
 * navigation, so the same label can exist twice in the DOM.
 */
export function field(page: Page, label: string) {
  return page.locator("input").and(page.getByLabel(label, { exact: true })).filter({ visible: true });
}

/** Fills the sign-up form on the current page. */
export async function signUpHere(page: Page, email: string, password = PASSWORD) {
  await field(page, "Name").fill("E2E");
  await field(page, "Email").fill(email);
  await field(page, "Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
}

/** Fills the sign-in form on the current page. */
export async function signInHere(page: Page, email: string, password = PASSWORD) {
  await field(page, "Email").fill(email);
  await field(page, "Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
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
