import { describe, expect, it } from "vitest";
import { checkPlanFeatures, contentFlags, createBlock, findBrandMentions, findSensitiveBlocks, formSchema } from "./index";
import { createBlankForm, getSampleForm } from "./samples";
import { TEMPLATES, getTemplate } from "./templates";

function formWith(titles: string[], title = "Form") {
  const form = createBlankForm(title);
  form.blocks = titles.map((t) => createBlock("short_text", t));
  return formSchema.parse(form);
}

describe("moderation", () => {
  it("finds questions asking for passwords or card data in en, pt and es", () => {
    const form = formWith(["Your name", "Password", "Qual sua senha?", "Número de la tarjeta", "CVV", "Favourite colour"]);
    expect(findSensitiveBlocks(form).map((b) => b.title)).toEqual(["Password", "Qual sua senha?", "Número de la tarjeta", "CVV"]);
  });

  it("does not flag ordinary questions", () => {
    for (const key of ["workshop", "quote", "feedback"]) expect(contentFlags(getSampleForm(key)!), key).toEqual([]);
    expect(findSensitiveBlocks(formWith(["How did you pass the exam?", "Card game you like"]))).toEqual([]);
  });

  it("flags brand impersonation combined with sensitive questions", () => {
    const form = formWith(["PayPal email", "PayPal password"], "Verify your PayPal account");
    expect(findBrandMentions(form)).toEqual(["paypal"]);
    expect(contentFlags(form)[0]).toMatch(/passwords or card details and mentions paypal/);
  });

  it("queues any mention of a brand that phishing forms imitate, but not our templates", () => {
    expect(contentFlags(formWith(["Your email"], "PayPal account review"))).toEqual(["Mentions paypal"]);
    for (const { key } of TEMPLATES) expect(contentFlags(getTemplate(key)!), key).toEqual([]);
  });

  it("blocks sensitive questions on Free only", () => {
    const form = formWith(["Password"]);
    expect(checkPlanFeatures(form, "FREE").map((i) => i.message)).toEqual(["Question 1 asks for a password or card details, which Free forms can't collect."]);
    expect(checkPlanFeatures(form, "PRO")).toEqual([]);
  });
});
