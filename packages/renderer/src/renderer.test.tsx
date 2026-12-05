import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getSampleForm } from "@formline/form-core/samples";
import { FormRenderer } from "./FormRenderer";
import type { SubmitSnapshot } from "./types";

afterEach(cleanup);

describe("conversational", () => {
  it("walks the workshop form with the keyboard, skips by logic and submits", async () => {
    const user = userEvent.setup();
    const form = getSampleForm("workshop")!;
    const onSubmit = vi.fn(async (_s: SubmitSnapshot) => ({ ok: true as const }));
    const onStart = vi.fn();
    render(<FormRenderer form={form} callbacks={{ onSubmit, onStart }} />);

    expect(screen.getByRole("heading", { name: "A weekend at the wheel" })).toBeTruthy();
    await user.keyboard("{Enter}");
    expect(onStart).toHaveBeenCalledOnce();

    await user.keyboard("{Enter}"); // required: shows an error instead of moving on
    expect(screen.getByRole("alert").textContent).toContain("Please fill this in");
    await user.type(screen.getByRole("textbox"), "Ana{Enter}");

    // Recall puts the name into the next title.
    expect(screen.getByRole("heading", { name: /Where should we send the details, Ana\?/ })).toBeTruthy();
    await user.type(screen.getByRole("textbox"), "ana@example.com{Enter}");

    await user.keyboard("b"); // "A class or two", then auto-advance
    await act(() => new Promise((r) => setTimeout(r, 450)));
    expect(screen.getByRole("heading", { name: /Bringing a friend/ })).toBeTruthy();

    await user.keyboard("n"); // No → logic skips the friend's name
    await act(() => new Promise((r) => setTimeout(r, 450)));
    expect(screen.getByRole("heading", { name: /How excited/ })).toBeTruthy();

    await user.keyboard("5");
    await act(() => new Promise((r) => setTimeout(r, 450)));
    await user.keyboard("{Enter}"); // optional long text, last question → submit

    expect(onSubmit).toHaveBeenCalledOnce();
    const snapshot = onSubmit.mock.calls[0]![0];
    expect(snapshot.answers).toEqual({ name: "Ana", email: "ana@example.com", experience: ["some"], friend: false, excitement: 5 });
    expect(snapshot.endingId).toBe("thanks");
    expect(await screen.findByRole("heading", { name: "See you there, Ana!" })).toBeTruthy();
  });

  it("goes back and restores the previous answer", async () => {
    const user = userEvent.setup();
    const form = getSampleForm("workshop")!;
    render(<FormRenderer form={form} />);
    await user.keyboard("{Enter}");
    await user.type(screen.getByRole("textbox"), "Ana{Enter}");
    await user.click(screen.getAllByRole("button", { name: "Previous question" })[0]!);
    expect((screen.getByRole("textbox") as HTMLInputElement).value).toBe("Ana");
  });

  it("shows server-side errors on the offending question", async () => {
    const user = userEvent.setup();
    const form = getSampleForm("quote")!;
    const onSubmit = vi.fn(async () => ({ ok: false as const, errors: { pages: "Server says no" } }));
    render(<FormRenderer form={form} callbacks={{ onSubmit }} />);
    await user.keyboard("{Enter}");
    await user.type(screen.getByRole("textbox"), "3{Enter}");
    await user.keyboard("{Enter}"); // features (optional)
    await user.keyboard("{Enter}"); // date (optional)
    await user.keyboard("{Enter}"); // statement
    await user.type(screen.getByRole("textbox"), "5000{Enter}");
    expect(onSubmit).toHaveBeenCalled();
    expect(await screen.findByText("Server says no")).toBeTruthy();
    expect(screen.getByRole("heading", { name: /How many pages/ })).toBeTruthy();
  });

  it("uses the form language for keys and messages", async () => {
    const form = getSampleForm("workshop")!;
    form.settings.locale = "pt";
    form.welcome = null;
    form.blocks = [form.blocks.find((b) => b.id === "friend")!];
    form.logic = [];
    render(<FormRenderer form={form} />);
    expect(screen.getByRole("radio", { name: /Sim/ })).toBeTruthy();
    expect(screen.getByText("S")).toBeTruthy();
  });
});

describe("classic", () => {
  it("shows and hides blocks with logic and summarises errors", async () => {
    const user = userEvent.setup();
    const form = getSampleForm("workshop")!;
    form.layout = "classic";
    const onSubmit = vi.fn(async () => ({ ok: true as const }));
    render(<FormRenderer form={form} callbacks={{ onSubmit }} />);

    expect(screen.getByRole("heading", { name: /friend's name/ })).toBeTruthy();
    await user.click(screen.getByRole("radio", { name: /No/ }));
    expect(screen.queryByRole("heading", { name: /friend's name/ })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(screen.getByText(/3 questions need an answer/)).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();

    const [name, email] = screen.getAllByRole("textbox");
    await user.type(name!, "Ana");
    await user.type(email!, "ana@example.com");
    fireEvent.click(screen.getByRole("radio", { name: /A class or two/ }));
    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(onSubmit).toHaveBeenCalledOnce();
    expect(await screen.findByRole("heading", { name: "See you there, Ana!" })).toBeTruthy();
  });
});

describe("media position", () => {
  const withMedia = (layout: "classic" | "conversational", position: "above" | "left" | "right") => {
    const form = getSampleForm("workshop")!;
    form.layout = layout;
    form.welcome = null;
    form.blocks = [{ ...form.blocks[0]!, media: { type: "image", url: "/photo.jpg", alt: "Studio" }, mediaPosition: position }];
    form.logic = [];
    return form;
  };

  it("classic: side media goes in its own column, never also above", () => {
    const { container } = render(<FormRenderer form={withMedia("classic", "right")} />);
    expect(container.querySelector(".fl-classic-q")?.getAttribute("data-media")).toBe("right");
    expect(container.querySelectorAll(".fl-classic-media img")).toHaveLength(1);
    expect(container.querySelector(".fl-media-above")).toBeNull();
  });

  it("classic: media above stays inline", () => {
    const { container } = render(<FormRenderer form={withMedia("classic", "above")} />);
    expect(container.querySelector(".fl-media-above img")).not.toBeNull();
    expect(container.querySelector(".fl-classic-media")).toBeNull();
  });

  it("conversational: side media shows in the side pane (and the mobile top slot), not above", () => {
    const { container } = render(<FormRenderer form={withMedia("conversational", "left")} />);
    expect(container.querySelector(".fl-body")?.getAttribute("data-media")).toBe("left");
    expect(container.querySelector(".fl-media img")).not.toBeNull();
    expect(container.querySelector(".fl-media-above")).toBeNull();
  });
});
