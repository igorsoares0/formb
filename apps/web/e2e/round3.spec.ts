import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test, type Page } from "@playwright/test";
import { verifyWebhook } from "@formline/jobs";
import { createAndPublish, signIn, openForm } from "./helpers";

async function outbox(page: Page, to: string, subject: string) {
  let found: { subject: string; text: string; replyTo: string | null } | null = null;
  await expect
    .poll(
      async () => {
        const res = await page.request.get(`/api/dev/last-email?to=${encodeURIComponent(to)}&subject=${encodeURIComponent(subject)}`);
        if (!res.ok()) return false;
        found = await res.json();
        return true;
      },
      { timeout: 20_000 },
    )
    .toBe(true);
  return found!;
}

async function goPro(page: Page) {
  const res = await page.request.post("/api/dev/plan", { data: { plan: "PRO" } });
  expect(res.ok()).toBeTruthy();
}

test("respondent uploads a file; the owner downloads it and gets an email", async ({ page, browser }) => {
  const owner = await signIn(page);
  const { publicUrl, editUrl } = await createAndPublish(page, /Customer feedback/);

  const respondent = await browser.newPage();
  await openForm(respondent, publicUrl);
  await respondent.getByRole("radio", { name: "8" }).click();
  await respondent.getByRole("checkbox", { name: /Speed/ }).click();
  await respondent.getByLabel(/Attach a screenshot/).setInputFiles({ name: "bug.png", mimeType: "image/png", buffer: Buffer.from("fake png bytes") });
  await expect(respondent.getByText("bug.png")).toBeVisible();
  await respondent.getByLabel(/Your email/).fill("ana@example.com");
  await respondent.getByRole("button", { name: "Submit" }).click();
  await expect(respondent.getByRole("heading", { name: "Thank you!" })).toBeVisible();

  const mail = await outbox(page, owner, "New response");
  expect(mail.subject).toBe("New response: Customer feedback");
  expect(mail.text).toContain("ana@example.com");
  expect(mail.text).toContain("bug.png");

  await page.goto(editUrl.replace("/edit", "/responses"));
  await page.getByTestId("response-row").first().click();
  const fileLink = page.getByRole("link", { name: "bug.png" });
  await expect(fileLink).toBeVisible();
  const href = await fileLink.getAttribute("href");
  const download = await page.request.get(href!);
  expect(download.ok()).toBeTruthy();
  expect(await download.text()).toBe("fake png bytes");
});

test.describe("webhooks", () => {
  let server: Server;
  const received: { headers: IncomingMessage["headers"]; body: string }[] = [];
  let url = "";

  test.beforeAll(async () => {
    server = createServer((req, res) => {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        received.push({ headers: req.headers, body });
        res.writeHead(received.length === 1 ? 200 : 200).end("ok");
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/hook`;
  });
  test.afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

  test("signed test and real deliveries reach the endpoint", async ({ page, browser }) => {
    await signIn(page);
    const { publicUrl } = await createAndPublish(page, /Contact form/);
    await page.getByRole("button", { name: "Form settings" }).click();
    await page.getByLabel("Endpoint URL").fill(url);
    await page.getByRole("button", { name: "Add webhook" }).click();
    await expect(page.getByText("Webhook saved")).toBeVisible();

    await page.getByRole("button", { name: "Reveal" }).click();
    const secret = await page.getByLabel("Signing secret").inputValue();
    expect(secret).toMatch(/^whsec_/);

    await page.getByRole("button", { name: "Send test" }).click();
    await expect.poll(() => received.length, { timeout: 20_000 }).toBe(1);
    const test1 = received[0]!;
    expect(verifyWebhook(secret, test1.body, String(test1.headers["formline-signature"]))).toBe(true);
    expect(JSON.parse(test1.body)).toMatchObject({ event: "response.completed", test: true });
    await expect(page.getByTestId("webhook-deliveries")).toContainText("Delivered");

    const respondent = await browser.newPage();
    await openForm(respondent, publicUrl);
    await respondent.getByRole("textbox").fill("Ana");
    await respondent.keyboard.press("Enter");
    await respondent.getByRole("textbox").fill("ana@example.com");
    await respondent.keyboard.press("Enter");
    await respondent.keyboard.press("b");
    await respondent.getByRole("textbox").fill("Hello!");
    await respondent.getByRole("button", { name: "Submit" }).click();
    await expect(respondent.getByRole("heading", { name: /we'll reply/ })).toBeVisible();

    await expect.poll(() => received.length, { timeout: 20_000 }).toBe(2);
    const real = JSON.parse(received[1]!.body);
    expect(real.test).toBe(false);
    expect(real.answers.find((a: { id: string }) => a.id === "topic").text).toBe("Support");
    expect(verifyWebhook(secret, received[1]!.body, String(received[1]!.headers["formline-signature"]))).toBe(true);
  });
});

test("responses: search, detail, CSV export and delete", async ({ page, browser }) => {
  await signIn(page);
  const { publicUrl, editUrl } = await createAndPublish(page, /Website quote/);
  const answer = async (pages: string, budget: string) => {
    const p = await browser.newPage();
    await openForm(p, publicUrl);
    await p.getByRole("button", { name: "Start" }).click();
    await p.getByRole("textbox").fill(pages);
    await p.keyboard.press("Enter");
    await p.keyboard.press("Enter");
    await p.keyboard.press("Enter");
    await p.keyboard.press("Enter");
    await p.getByRole("textbox").fill(budget);
    await p.keyboard.press("Enter");
    await expect(p.getByRole("heading", { name: /Great, let's talk|Thanks for your interest/ })).toBeVisible();
    await p.close();
  };
  await answer("3", "4321");
  await answer("7", "9876");

  const responses = editUrl.replace("/edit", "/responses");
  await page.goto(responses);
  await expect(page.getByTestId("response-range")).toHaveText("1–2 of 2 completed");

  await page.getByLabel("Search answers").fill("9876");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("response-range")).toHaveText("1–1 of 1 completed");
  await page.getByTestId("response-row").click();
  await expect(page.getByRole("complementary", { name: "Response detail" })).toContainText("9876");

  const csv = await page.request.get(await page.getByTestId("export-csv").getAttribute("href").then((h) => h!));
  const text = await csv.text();
  expect(text.split("\r\n").filter(Boolean)).toHaveLength(2);
  expect(text).toContain("9876");
  expect(text).not.toContain("4321");

  page.on("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Response deleted")).toBeVisible();
  await page.goto(responses);
  await expect(page.getByTestId("response-range")).toHaveText("1–1 of 1 completed");
});

test("Pro: partial responses, funnel and respondent confirmation", async ({ page, browser }) => {
  const owner = await signIn(page);
  await goPro(page);
  const { publicUrl, editUrl } = await createAndPublish(page, /Contact form/);
  await page.getByRole("button", { name: "Form settings" }).click();
  await page.getByRole("switch", { name: "Send respondents a copy" }).click();
  await expect(page.getByRole("switch", { name: "Send respondents a copy" })).toHaveAttribute("aria-checked", "true");

  // One completed response…
  const respondentEmail = `bia-${Date.now()}@example.com`;
  const done = await browser.newPage();
  await openForm(done, publicUrl);
  await done.getByRole("textbox").fill("Bia");
  await done.keyboard.press("Enter");
  await done.getByRole("textbox").fill(respondentEmail);
  await done.keyboard.press("Enter");
  await done.keyboard.press("a");
  await done.getByRole("textbox").fill("Quote please");
  await done.getByRole("button", { name: "Submit" }).click();
  await expect(done.getByRole("heading", { name: /we'll reply/ })).toBeVisible();

  // …and one that stops after the first question.
  const partial = await browser.newPage();
  await openForm(partial, publicUrl);
  await partial.getByRole("textbox").fill("Caio");
  await partial.keyboard.press("Enter");
  await expect(partial.getByRole("heading", { name: "Your email" })).toBeVisible();
  await partial.waitForTimeout(500);

  const copy = await outbox(page, respondentEmail, "Copy of your answers");
  expect(copy.text).toContain("Quote please");
  expect(copy.replyTo).toBe(owner);

  await page.goto(editUrl.replace("/edit", "/responses?status=partial"));
  await expect(page.getByTestId("response-range")).toHaveText("1–1 of 1 partial");

  await page.goto(editUrl.replace("/edit", "/funnel"));
  await expect(page.getByTestId("funnel-started")).toHaveText("2");
  await expect(page.getByTestId("funnel-completed")).toHaveText("1");
  // The partial respondent saw the email question and left there; the drop shows on the next step.
  await expect(page.getByTestId("funnel-step-email")).toHaveText(/Your email\s*2/);
  await expect(page.getByTestId("funnel-step-topic")).toHaveText(/What is it about\?\s*1\s*−1/);
});
