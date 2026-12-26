import { expect, test } from "@playwright/test";
import { createAndPublish, signIn } from "./helpers";

test("embed script: inline auto-height, submit from the iframe, popup", async ({ page, browser }) => {
  await signIn(page);
  const { publicUrl } = await createAndPublish(page, /Customer feedback/);
  const slug = new URL(publicUrl).pathname.slice(1);
  const base = new URL(publicUrl).origin;

  const host = await browser.newPage();
  await host.setContent(`<!doctype html><html><body>
    <h1>Partner site</h1>
    <div id="inline" data-formline="${slug}" data-formline-height="auto" data-formline-title="Feedback"></div>
    <button data-formline-popup="${slug}">Give feedback</button>
    <script src="${base}/embed.js" data-base="${base}"></script>
    <script>window.submitted = 0; document.addEventListener("formline:submitted", () => window.submitted++);</script>
  </body></html>`);

  const iframe = host.locator("#inline iframe");
  await expect(iframe).toHaveAttribute("title", "Feedback");
  const form = host.frameLocator("#inline iframe");
  await expect(form.getByRole("button", { name: "Submit" })).toBeVisible();
  // Classic forms grow the frame to their content (well above the 560px default).
  await expect.poll(async () => (await iframe.boundingBox())?.height ?? 0, { timeout: 15_000 }).toBeGreaterThan(900);

  await form.getByRole("radio", { name: "9" }).click();
  await form.getByRole("checkbox", { name: /Design/ }).click();
  await form.getByLabel(/Your email/).fill("embed@example.com");
  await form.getByRole("button", { name: "Submit" }).click();
  await expect(form.getByRole("heading", { name: "Thank you!" })).toBeVisible();
  await expect.poll(() => host.evaluate(() => (window as unknown as { submitted: number }).submitted)).toBe(1);

  await host.getByRole("button", { name: "Give feedback" }).click();
  const dialog = host.getByRole("dialog", { name: "Form" });
  await expect(dialog).toBeVisible();
  await expect(host.frameLocator("[role=dialog] iframe").getByRole("button", { name: "Submit" })).toBeVisible();
  await host.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("embed script: auto-height works while the form page is still loading", async ({ page, browser }) => {
  await signIn(page);
  const { publicUrl } = await createAndPublish(page, /Customer feedback/);
  const slug = new URL(publicUrl).pathname.slice(1);
  const base = new URL(publicUrl).origin;

  const host = await browser.newPage();
  // An image that never finishes keeps the iframe's load event from firing.
  await host.route("**/never-loads.png", () => {});
  await host.route(`${base}/${slug}?*`, async (route) => {
    // Same page through the app host: Node does not resolve *.localhost.
    const response = await route.fetch({ url: `${new URL(page.url()).origin}/f/${slug}?embed=1` });
    await route.fulfill({ response, body: (await response.text()).replace("</body>", '<img src="/never-loads.png" alt=""></body>') });
  });
  await host.setContent(
    `<!doctype html><html><body><div id="inline" data-formline="${slug}" data-formline-height="auto"></div><script src="${base}/embed.js" data-base="${base}"></script></body></html>`,
    { waitUntil: "commit" },
  );
  const iframe = host.locator("#inline iframe");
  await expect.poll(async () => (await iframe.boundingBox())?.height ?? 0, { timeout: 10_000 }).toBeGreaterThan(900);
  await host.close();
});

test("the app refuses to be framed; public forms can be", async ({ request }) => {
  const login = await request.get("/login");
  expect(login.headers()["x-frame-options"]).toBe("DENY");
  expect(login.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  const script = await request.get("/embed.js");
  expect(script.ok()).toBeTruthy();
  expect(script.headers()["x-frame-options"]).toBeUndefined();
  expect((await script.text()).length).toBeLessThan(5 * 1024);
});
