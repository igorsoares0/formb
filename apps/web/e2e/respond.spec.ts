import { expect, test } from "@playwright/test";
import { createAndPublish, signIn, openForm } from "./helpers";

test("sign in, publish a sample and answer it conversationally on desktop", async ({ page, browser }) => {
  await signIn(page);
  const { publicUrl, editUrl } = await createAndPublish(page, /Pottery weekend sign-up/);
  expect(publicUrl).toContain("forms.localhost");

  const respondent = await browser.newPage();
  await openForm(respondent, `${publicUrl}?utm_source=e2e`);
  await expect(respondent.getByRole("heading", { name: "A weekend at the wheel" })).toBeVisible();
  await respondent.keyboard.press("Enter");

  await respondent.getByRole("textbox").fill("Ana");
  await respondent.keyboard.press("Enter");
  await expect(respondent.getByRole("heading", { name: /send the details, Ana/ })).toBeVisible();
  await respondent.getByRole("textbox").fill("not-an-email");
  await respondent.keyboard.press("Enter");
  await expect(respondent.locator(".fl-err")).toContainText("valid email");
  await respondent.getByRole("textbox").fill("ana@example.com");
  await respondent.keyboard.press("Enter");

  await expect(respondent.getByRole("heading", { name: /worked with clay/ })).toBeVisible();
  await respondent.keyboard.press("b");
  await expect(respondent.getByRole("heading", { name: /Bringing a friend/ })).toBeVisible();
  await respondent.keyboard.press("y");
  await expect(respondent.getByRole("heading", { name: /friend's name/ })).toBeVisible();
  await respondent.getByRole("textbox").fill("Bia");
  await respondent.keyboard.press("Enter");
  await expect(respondent.getByRole("heading", { name: /How excited/ })).toBeVisible();
  await respondent.keyboard.press("4");
  await expect(respondent.getByRole("heading", { name: /Anything we should know/ })).toBeVisible();
  await respondent.getByRole("button", { name: "Submit" }).click();
  await expect(respondent.getByRole("heading", { name: "See you there, Ana!" })).toBeVisible();
  await respondent.close();

  await page.goto(editUrl.replace("/edit", "/responses"));
  await expect(page.getByTestId("response-range")).toHaveText("1–1 of 1 completed");
  await expect(page.getByRole("cell", { name: "A class or two" })).toBeVisible();
  await page.getByTestId("response-row").click();
  const detail = page.getByRole("complementary", { name: "Response detail" });
  await expect(detail).toContainText("See you there, Ana!");
  await expect(detail).toContainText("utm_source");
  await expect(detail).toContainText("e2e");
});

test("logic, variables and endings on a 390px phone", async ({ page, browser }) => {
  await signIn(page);
  const { publicUrl, editUrl } = await createAndPublish(page, /Website quote/);

  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await openForm(phone, publicUrl);
  await phone.getByRole("button", { name: "Start" }).click();
  await phone.getByRole("textbox").fill("12");
  await phone.getByRole("button", { name: /^(OK|Continue|Next →)$/ }).click();
  await phone.getByRole("checkbox", { name: /Online shop/ }).click();
  await phone.getByRole("button", { name: /^(OK|Continue|Next →)$/ }).click();
  await phone.getByRole("button", { name: /^(OK|Continue|Next →)$/ }).click(); // date is optional
  await expect(phone.getByText("Your estimate so far is $3000.")).toBeVisible();
  await phone.getByRole("button", { name: "Continue" }).click();
  await phone.getByRole("textbox").fill("400");
  await phone.getByRole("button", { name: "Submit" }).click();
  await expect(phone.getByRole("heading", { name: "Thanks for your interest" })).toBeVisible();
  await phone.close();

  await page.goto(editUrl.replace("/edit", "/responses"));
  await page.getByTestId("response-row").click();
  const detail = page.getByRole("complementary", { name: "Response detail" });
  await expect(detail).toContainText("Thanks for your interest");
  await expect(detail).toContainText("Price");
  await expect(detail).toContainText("3000");
});

test("classic layout hides blocks with logic and validates before submit", async ({ page, browser }) => {
  await signIn(page);
  const { publicUrl } = await createAndPublish(page, /Customer feedback/);

  const respondent = await browser.newPage();
  await openForm(respondent, publicUrl);
  await respondent.getByRole("button", { name: "Submit" }).click();
  await expect(respondent.getByText("2 questions need an answer.")).toBeVisible();
  await respondent.getByRole("radio", { name: "9" }).click();
  await respondent.getByRole("checkbox", { name: /Design/ }).click();
  await respondent.getByLabel(/Your email/).fill("ana@example.com");
  await respondent.getByRole("button", { name: "Submit" }).click();
  await expect(respondent.getByRole("heading", { name: "Thank you!" })).toBeVisible();
});

test("a closed form shows the closed message", async ({ page, browser }) => {
  await signIn(page);
  const { publicUrl } = await createAndPublish(page, /Pottery weekend sign-up/);
  await page.getByRole("button", { name: "Form settings" }).click();
  await page.getByLabel("Response limit").fill("1");
  await page.getByRole("button", { name: "Save closing & limits" }).click();
  await expect(page.getByText("Closing and limits saved")).toBeVisible();

  // One response reaches the limit.
  const first = await browser.newPage();
  const slug = new URL(publicUrl).pathname.slice(1);
  const start = await first.request.post(`/api/public/${slug}/start`, { data: {} });
  const { responseId, token } = (await start.json()) as { responseId: string; token: string };
  const submit = await first.request.post(`/api/public/${slug}/responses/${responseId}/submit`, {
    headers: { "x-response-token": token },
    data: { answers: { name: "A", email: "a@example.com", experience: ["never"], friend: false } },
  });
  expect(submit.ok()).toBeTruthy();

  await first.goto(publicUrl);
  await expect(first.getByRole("heading", { name: "This form is closed" })).toBeVisible();
});

test("unknown forms and other hosts' paths", async ({ page }) => {
  await page.goto("http://forms.localhost:3100/does-not-exist");
  await expect(page.getByRole("heading", { name: "Form not found" })).toBeVisible();
  // Visitors see the landing page at the root; app pages still ask them to sign in.
  const landing = await page.request.get("/");
  expect(landing.url()).not.toContain("/login");
  expect(await landing.text()).toContain("Forms people actually enjoy filling in.");
  const res = await page.request.get("/settings");
  expect(res.url()).toContain("/login");
});
