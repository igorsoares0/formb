import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { createBlankForm } from "@formline/form-core/samples";
import { PublicForm } from "./public-form";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("submits as a new response when the unfinished one was deleted in the meantime", async () => {
  const form = createBlankForm("Contact");
  form.welcome = null;
  form.blocks = [{ id: "name", type: "short_text", title: "Your name", required: true }];
  let started = 0;
  const submitted: unknown[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const reply = (status: number, data: object) => new Response(JSON.stringify(data), { status });
    if (url.endsWith("/start")) return reply(201, { responseId: `r${++started}`, token: "t" });
    if (!url.endsWith("/submit")) return reply(200, {});
    if (url.includes("/r1/")) return reply(404, { message: "Response not found." });
    submitted.push(JSON.parse(String(init.body)).answers);
    return reply(200, { ok: true });
  });

  const user = userEvent.setup();
  render(<PublicForm slug="contact" form={form} hidden={{}} showBadge={false} />);
  await user.type(screen.getByRole("textbox"), "Ana{Enter}");
  await vi.waitFor(() => expect(submitted).toEqual([{ name: "Ana" }]));
  expect(started).toBe(2);
  expect(screen.queryByText("Response not found.")).toBeNull();
});
