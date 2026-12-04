import { describe, expect, it } from "vitest";
import {
  changeBlockType,
  checkPlanFeatures,
  createBlock,
  duplicateBlock,
  isThemeCustomized,
  parseQuestions,
  themeFromPreset,
  validateForm,
  BLOCK_TYPES,
} from "./index";
import { createBlankForm } from "./samples";
import { TEMPLATES } from "./templates";

describe("templates", () => {
  it("all validate", () => {
    for (const t of TEMPLATES) expect(validateForm(t.form), t.key).toMatchObject({ ok: true });
    expect(new Set(TEMPLATES.map((t) => t.key)).size).toBe(TEMPLATES.length);
  });
});

describe("block helpers", () => {
  it("creates a valid block of every type", () => {
    for (const type of BLOCK_TYPES) {
      const form = createBlankForm();
      form.blocks = [createBlock(type, "Q")];
      expect(validateForm(form).ok, type).toBe(true);
    }
  });

  it("duplicates with fresh ids", () => {
    const block = createBlock("multiple_choice");
    const copy = duplicateBlock(block);
    expect(copy.id).not.toBe(block.id);
    if (copy.type === "multiple_choice" && block.type === "multiple_choice") {
      expect(copy.options[0]!.id).not.toBe(block.options[0]!.id);
      expect(copy.options[0]!.label).toBe(block.options[0]!.label);
    }
  });

  it("changes type keeping shared fields and options", () => {
    const block = { ...createBlock("multiple_choice", "Pick"), required: true, description: "d" };
    const dropdown = changeBlockType(block, "dropdown");
    expect(dropdown).toMatchObject({ id: block.id, title: "Pick", required: true, description: "d", type: "dropdown" });
    if (dropdown.type === "dropdown" && block.type === "multiple_choice") expect(dropdown.options).toEqual(block.options);
    expect(changeBlockType(block, "statement").required).toBe(false);
  });
});

describe("paste parser", () => {
  it("parses the design's example", () => {
    const blocks = parseQuestions(`Name
Email address
Have you used a pottery wheel before? (never / a few times / I have my own practice)
Which weekend? March 7–8, March 21–22, April 4–5
Are you bringing a friend? yes/no
Anything we should know (allergies, access needs)?`);
    expect(blocks.map((b) => b.type)).toEqual(["short_text", "email", "multiple_choice", "multiple_choice", "yes_no", "long_text"]);
    expect(blocks[2]!.title).toBe("Have you used a pottery wheel before?");
    expect(blocks[3]!.title).toBe("Which weekend?");
    expect(blocks[4]!.title).toBe("Are you bringing a friend?");
    expect(blocks[5]!).toMatchObject({ title: "Anything we should know?", description: "Allergies, access needs" });
    const choice = blocks[3]!;
    if (choice.type === "multiple_choice") expect(choice.options.map((o) => o.label)).toEqual(["March 7–8", "March 21–22", "April 4–5"]);
  });

  it("collects bulleted options under a question and strips numbering", () => {
    const blocks = parseQuestions(`1. Which plan are you on?
  - Free
  - Pro
2. How likely are you to recommend us (0-10)?
3) Your website`);
    expect(blocks.map((b) => [b.type, b.title])).toEqual([
      ["multiple_choice", "Which plan are you on?"],
      ["scale", "How likely are you to recommend us?"],
      ["url", "Your website"],
    ]);
  });

  it("ignores blank input", () => {
    expect(parseQuestions("\n\n  \n")).toEqual([]);
  });
});

describe("plan features", () => {
  it("flags pro themes and customisation on Free only", () => {
    const form = createBlankForm();
    expect(checkPlanFeatures(form, "FREE")).toEqual([]);
    form.theme = themeFromPreset("riso");
    expect(checkPlanFeatures(form, "FREE")).toHaveLength(1);
    expect(checkPlanFeatures(form, "PRO")).toEqual([]);
    const custom = createBlankForm();
    expect(isThemeCustomized(custom)).toBe(false);
    custom.theme.colors.accent = "#ff0000";
    expect(isThemeCustomized(custom)).toBe(true);
    expect(checkPlanFeatures(custom, "FREE")[0]!.message).toMatch(/Pro/);
  });
});
