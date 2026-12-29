import { expect, test } from "@playwright/test";
import { PASSWORD, confirmEmail, field, signIn, signInHere, signUpHere, waitForEmail } from "./helpers";

test("email and password: sign up, sign out, wrong password, sign in", async ({ page }) => {
  await page.goto("/signup");
  await field(page, "Email").fill(`short-${Date.now()}@example.com`);
  await field(page, "Password").fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Use at least 8 characters.")).toBeVisible();

  const email = await signIn(page);

  // Signing up again with the same address looks like a new sign-up (no account enumeration);
  // the owner gets an email instead.
  const other = await (await page.context().browser()!.newContext()).newPage();
  const since = new Date().toISOString();
  await other.goto("/signup");
  await signUpHere(other, email);
  await expect(other.getByText("Check your email")).toBeVisible();
  expect((await waitForEmail(other, email, since)).subject).toBe("You already have a Formline account");

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);
  await signInHere(page, email, "not the password");
  await expect(page.locator("p[role=alert]")).toHaveText("That email and password don't match.");

  await page.getByRole("button", { name: "Show password" }).click();
  await expect(field(page, "Password")).toHaveAttribute("type", "text");
  await signInHere(page, email);
  await expect(page.getByRole("heading", { name: "Forms" })).toBeVisible();
});

test("no session until the email is confirmed", async ({ page }) => {
  const email = `unconfirmed-${Date.now()}@example.com`;
  const since = new Date().toISOString();
  await page.goto("/signup");
  await signUpHere(page, email);
  await expect(page.getByText(`We sent a confirmation link to ${email}`)).toBeVisible();
  await page.goto("/settings");
  await expect(page).toHaveURL(/\/login/);

  // Signing in first sends a fresh link.
  const retry = new Date().toISOString();
  await signInHere(page, email);
  await expect(page.locator("p[role=alert]")).toHaveText("Confirm your email first. We just sent a new link to your inbox.");
  await waitForEmail(page, email, since, "Confirm your email");
  // A second confirmation email, sent after the sign-in attempt.
  const fresh = await waitForEmail(page, email, retry, "Confirm your email");

  // The link alone is not enough: it also takes the password chosen at sign-up.
  await confirmEmail(page, fresh.link, "not the password");
  await expect(page.locator("p[role=alert]")).toHaveText("That isn't the password chosen when this account was created.");
  await field(page, "Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Confirm email" }).click();
  await expect(page.getByRole("heading", { name: "Forms" })).toBeVisible();

  // The link works once.
  await page.goto(fresh.link);
  await expect(page.getByText("This confirmation link has expired or was already used.")).toBeVisible();
});

test("an account someone else created with your address becomes yours alone", async ({ page, browser }) => {
  const email = `claimed-${Date.now()}@example.com`;
  const since = new Date().toISOString();
  const stranger = await (await browser.newContext()).newPage();
  await stranger.goto("/signup");
  await signUpHere(stranger, email, "the stranger's password");

  await page.goto((await waitForEmail(page, email, since, "Confirm your email")).link);
  await page.getByRole("link", { name: "Choose a new password" }).click();
  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  await field(page, "Email").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await page.goto((await waitForEmail(page, email, since, "Reset")).link);
  await field(page, "New password").fill(PASSWORD);
  await page.getByRole("button", { name: "Save new password" }).click();
  await signInHere(page, email);
  await expect(page.getByRole("heading", { name: "Forms" })).toBeVisible();

  await stranger.goto("/login");
  await signInHere(stranger, email, "the stranger's password");
  await expect(stranger.locator("p[role=alert]")).toHaveText("That email and password don't match.");
});

test("forgot password: the emailed link sets a new password", async ({ page, browser }) => {
  const email = await signIn(page);

  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/login");
  await visitor.getByRole("link", { name: "Forgot password?" }).click();
  // The sign-in page also has an "Email" field, so wait until it is gone.
  await expect(visitor.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  await field(visitor, "Email").fill(email);
  await visitor.getByRole("button", { name: "Send reset link" }).click();
  await expect(visitor.getByText("Check your email")).toBeVisible();

  const { link, subject } = await (await visitor.request.get(`/api/dev/last-email?to=${encodeURIComponent(email)}&subject=Reset`)).json();
  expect(subject).toBe("Reset your Formline password");
  await visitor.goto(link);
  await expect(visitor.getByRole("heading", { name: "Choose a new password" })).toBeVisible();
  await field(visitor, "New password").fill("a brand new password");
  await visitor.getByRole("button", { name: "Save new password" }).click();
  await expect(visitor.getByText("Password changed. Sign in with your new password.")).toBeVisible();

  // The link works once.
  await visitor.goto(link);
  await expect(visitor.getByText("This reset link has expired or was already used.")).toBeVisible();

  // Other sessions were signed out; the old password no longer works.
  await page.goto("/settings");
  await expect(page).toHaveURL(/\/login/);
  await signInHere(page, email);
  await expect(page.locator("p[role=alert]")).toHaveText("That email and password don't match.");
  await signInHere(page, email, "a brand new password");
  await expect(page.getByRole("heading", { name: "Forms" })).toBeVisible();
});

test("settings: change password", async ({ page }) => {
  const email = await signIn(page);
  await page.goto("/settings");
  await field(page, "Current password").fill("wrong password");
  await field(page, "New password").fill("another good password");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("That's not your current password.");
  await field(page, "Current password").fill(PASSWORD);
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Password changed", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);
  await signInHere(page, email, "another good password");
  await expect(page.getByRole("heading", { name: "Forms" })).toBeVisible();
});

test("an unknown address shows the not-found page", async ({ page }) => {
  await signIn(page);
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await page.getByRole("link", { name: "Go to Formline" }).click();
  await expect(page.getByRole("heading", { name: "Forms", exact: true })).toBeVisible();
});

test("health checks answer without a session", async ({ request }) => {
  for (const path of ["/api/health", "/api/health/live"]) {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
  }
});

for (const [path, button] of [["/login", "Sign in"], ["/signup", "Create account"], ["/forgot-password", "Send reset link"]] as const) {
  test(`${path}: text typed before the scripts load still counts`, async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(/\/_next\/static\/.*\.js/, async (route) => {
      await held;
      await route.continue();
    });
    await page.goto(path, { waitUntil: "commit" });
    await field(page, "Email").fill("early@example.com");
    if (path !== "/forgot-password") await field(page, "Password").fill(PASSWORD);
    const submit = page.getByRole("button", { name: button, exact: true });
    await expect(submit).toBeDisabled();
    release();
    await expect(submit).toBeEnabled();
    await expect(field(page, "Email")).toHaveValue("early@example.com");
  });
}
