import { describe, expect, it } from "vitest";
import { getSampleForm } from "@formline/form-core/samples";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { BlockedDestinationError, assertDeliverableUrl, buildWebhookPayload, isPublicAddress, postToWebhook, sampleAnswers, signWebhook, verifyWebhook } from "./webhooks";

describe("webhook signatures", () => {
  it("round-trips and rejects tampering, wrong secrets and old timestamps", () => {
    const body = JSON.stringify({ hello: "world" });
    const header = signWebhook("whsec_test", body);
    expect(header).toMatch(/^t=\d+,v1=[0-9a-f]{64}$/);
    expect(verifyWebhook("whsec_test", body, header)).toBe(true);
    expect(verifyWebhook("whsec_test", body + " ", header)).toBe(false);
    expect(verifyWebhook("whsec_other", body, header)).toBe(false);
    const old = signWebhook("whsec_test", body, Math.floor(Date.now() / 1000) - 3600);
    expect(verifyWebhook("whsec_test", body, old)).toBe(false);
    expect(verifyWebhook("whsec_test", body, "garbage")).toBe(false);
  });
});

describe("webhook destinations", () => {
  it("requires https and public addresses in production mode", async () => {
    await expect(assertDeliverableUrl("http://example.com/hook")).rejects.toBeInstanceOf(BlockedDestinationError);
    for (const url of ["https://127.0.0.1/x", "https://10.1.2.3/x", "https://192.168.0.5/x", "https://169.254.169.254/latest", "https://[::1]/x", "https://user:pw@8.8.8.8/x"]) {
      await expect(assertDeliverableUrl(url), url).rejects.toBeInstanceOf(BlockedDestinationError);
    }
    await expect(assertDeliverableUrl("https://8.8.8.8/hook")).resolves.toBeInstanceOf(URL);
  });

  it("classifies addresses numerically, including alternative notations", () => {
    for (const ip of ["127.0.0.1", "10.0.0.1", "172.16.5.4", "192.168.1.1", "100.64.0.1", "169.254.169.254", "0.0.0.0", "224.0.0.1", "::1", "::", "fe80::1", "fc00::1", "::ffff:10.0.0.1", "::ffff:127.0.0.1", "64:ff9b::a00:1", "2002:a00:1::", "2001::1", "0x7f.1"]) {
      expect(isPublicAddress(ip), ip).toBe(false);
    }
    for (const ip of ["8.8.8.8", "1.1.1.1", "2606:4700:4700::1111", "::ffff:8.8.8.8"]) {
      expect(isPublicAddress(ip), ip).toBe(true);
    }
  });

  it("refuses to post to private addresses and posts to allowed ones", async () => {
    let hits = 0;
    const server = createServer((_req, res) => {
      hits += 1;
      res.writeHead(204).end();
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/hook`;
    try {
      const init = { headers: { "content-type": "application/json" }, body: "{}", timeoutMs: 2000 };
      await expect(postToWebhook(url, init)).rejects.toBeInstanceOf(BlockedDestinationError);
      expect(hits).toBe(0);
      await expect(postToWebhook(url, init, true)).resolves.toEqual({ status: 204 });
      expect(hits).toBe(1);
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
    }
  });

  it("allows local http only when explicitly enabled", async () => {
    await expect(assertDeliverableUrl("http://localhost:4000/hook", true)).resolves.toBeInstanceOf(URL);
    await expect(assertDeliverableUrl("ftp://localhost/x", true)).rejects.toBeInstanceOf(BlockedDestinationError);
  });
});

describe("webhook payload", () => {
  it("lists every question with raw and readable values", () => {
    const form = getSampleForm("feedback")!;
    const payload = buildWebhookPayload({ form, formId: "f1", responseId: "r1", submittedAt: new Date(0), endingId: "done", answers: sampleAnswers(form), variables: {}, hidden: {} });
    expect(payload.answers).toHaveLength(9);
    expect(payload.answers.find((a) => a.id === "plan")).toMatchObject({ value: "free", text: "Free" });
  });
});
