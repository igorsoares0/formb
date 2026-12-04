import { describe, expect, it } from "vitest";
import {
  computePath,
  createBlankForm,
  evaluateCondition,
  evaluateExit,
  formSchema,
  interpolate,
  pickHiddenValues,
  themeFromPreset,
  themeToCssVars,
  validateAnswer,
  validateFile,
  validateForm,
  validateResponse,
  GALLERY_THEMES,
  THEME_PRESETS,
  type Block,
  type FormDocument,
  type FormDocumentInput,
} from "./index";
import { SAMPLE_FORMS, getSampleForm } from "./samples";

function makeForm(overrides: Partial<FormDocumentInput>): FormDocument {
  return formSchema.parse({
    schemaVersion: 1,
    title: "Test",
    theme: themeFromPreset("paper"),
    blocks: [],
    endings: [{ id: "end", title: "Bye" }],
    ...overrides,
  });
}

const block = <T extends Block["type"]>(type: T, extra: Record<string, unknown> = {}): Block =>
  formSchema.shape.blocks.element.parse({ id: "b", title: "Q", type, ...extra });

describe("schema and samples", () => {
  it("parses every sample and they cover all 14 block types", () => {
    const types = new Set<string>();
    for (const sample of SAMPLE_FORMS) {
      const result = validateForm(sample.form);
      expect(result, sample.key).toMatchObject({ ok: true });
      sample.form.blocks.forEach((b) => types.add(b.type));
    }
    expect(types.size).toBe(14);
  });

  it("creates a blank form with one ready question", () => {
    const form = createBlankForm();
    expect(form.blocks).toHaveLength(1);
    expect(validateForm(form).ok).toBe(true);
  });

  it("loads the 9 theme presets and hides proposed ones from the gallery", () => {
    expect(THEME_PRESETS).toHaveLength(9);
    expect(GALLERY_THEMES.map((t) => t.id)).not.toContain("hinterland");
    expect(THEME_PRESETS.filter((t) => t.tier === "free")).toHaveLength(4);
  });

  it("maps a theme to CSS variables with self-hosted font stacks", () => {
    const vars = themeToCssVars(themeFromPreset("kiln"));
    expect(vars["--fl-accent"]).toBe("#A8461F");
    expect(vars["--fl-font-display"]).toBe("var(--font-fraunces), Georgia, serif");
    expect(vars["--fl-radius"]).toBe("6px");
  });

  it("rejects unknown block types", () => {
    const result = validateForm({ ...createBlankForm(), blocks: [{ id: "x", type: "matrix", title: "" }] });
    expect(result.ok).toBe(false);
  });
});

describe("validateForm semantics", () => {
  it("rejects duplicate ids across blocks and endings", () => {
    const form = makeForm({
      blocks: [{ id: "end", type: "short_text", title: "A" }],
    });
    const result = validateForm(form);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues[0]!.message).toContain("Duplicate id");
  });

  it("rejects backward jumps (loops)", () => {
    const form = makeForm({
      blocks: [
        { id: "a", type: "yes_no", title: "A" },
        { id: "b", type: "yes_no", title: "B" },
      ],
      logic: [{ id: "r", from: "b", conditions: [], jumpTo: "a" }],
    });
    const result = validateForm(form);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues[0]!.path).toBe("logic.0.jumpTo");
  });

  it("rejects self jumps and unknown targets", () => {
    const form = makeForm({
      blocks: [{ id: "a", type: "yes_no", title: "A" }],
      logic: [
        { id: "r1", from: "a", jumpTo: "a" },
        { id: "r2", from: "a", jumpTo: "nowhere" },
      ],
    });
    const result = validateForm(form);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues).toHaveLength(2);
  });

  it("rejects references to missing blocks, variables, hidden fields and recall targets", () => {
    const form = makeForm({
      blocks: [{ id: "a", type: "short_text", title: "Hi {{field:ghost}} and {{hidden:utm}}" }],
      logic: [
        {
          id: "r",
          from: "a",
          conditions: [{ ref: "var:nope", op: "gt", value: 1 }],
          actions: [{ type: "add", variable: "missing", value: 1 }],
        },
      ],
    });
    const result = validateForm(form);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const paths = result.issues.map((i) => i.path);
      expect(paths).toEqual(
        expect.arrayContaining(["logic.0.conditions.0.ref", "logic.0.actions.0.variable", "blocks.0.title"]),
      );
    }
  });

  it("requires a value for comparison operators", () => {
    const form = makeForm({
      blocks: [{ id: "a", type: "number", title: "A" }],
      logic: [{ id: "r", from: "a", conditions: [{ ref: "a", op: "gt" }], jumpTo: "end" }],
    });
    expect(validateForm(form).ok).toBe(false);
  });
});

describe("conditions", () => {
  const state = (answers: Record<string, unknown>) => ({
    answers: answers as never,
    variables: { score: 10 },
    hidden: { utm_source: "Newsletter" },
  });

  it("compares text case-insensitively", () => {
    expect(evaluateCondition({ ref: "a", op: "equals", value: "yes" }, state({ a: " YES " }))).toBe(true);
    expect(evaluateCondition({ ref: "a", op: "contains", value: "ell" }, state({ a: "Hello" }))).toBe(true);
    expect(evaluateCondition({ ref: "a", op: "not_contains", value: "x" }, state({ a: "Hello" }))).toBe(true);
  });

  it("treats choice arrays as membership", () => {
    expect(evaluateCondition({ ref: "a", op: "equals", value: "o1" }, state({ a: ["o1", "o2"] }))).toBe(true);
    expect(evaluateCondition({ ref: "a", op: "not_contains", value: "o3" }, state({ a: ["o1"] }))).toBe(true);
  });

  it("compares numbers, dates and booleans", () => {
    expect(evaluateCondition({ ref: "a", op: "lt", value: 1000 }, state({ a: 999 }))).toBe(true);
    expect(evaluateCondition({ ref: "a", op: "gte", value: "5" }, state({ a: 5 }))).toBe(true);
    expect(evaluateCondition({ ref: "a", op: "gt", value: "2026-01-01" }, state({ a: "2026-03-01" }))).toBe(true);
    expect(evaluateCondition({ ref: "a", op: "equals", value: false }, state({ a: false }))).toBe(true);
    expect(evaluateCondition({ ref: "a", op: "equals", value: "no" }, state({ a: false }))).toBe(true);
  });

  it("handles empty answers", () => {
    expect(evaluateCondition({ ref: "a", op: "is_empty" }, state({}))).toBe(true);
    expect(evaluateCondition({ ref: "a", op: "is_filled" }, state({ a: [] }))).toBe(false);
    expect(evaluateCondition({ ref: "a", op: "gt", value: 1 }, state({}))).toBe(false);
    expect(evaluateCondition({ ref: "a", op: "not_equals", value: "x" }, state({}))).toBe(true);
  });

  it("reads variables and hidden fields", () => {
    expect(evaluateCondition({ ref: "var:score", op: "gte", value: 10 }, state({}))).toBe(true);
    expect(evaluateCondition({ ref: "hidden:utm_source", op: "equals", value: "newsletter" }, state({}))).toBe(true);
  });
});

describe("logic engine", () => {
  const quiz = makeForm({
    blocks: [
      { id: "q1", type: "yes_no", title: "Q1" },
      { id: "q2", type: "number", title: "Q2" },
      { id: "q3", type: "short_text", title: "Q3" },
    ],
    variables: [{ id: "score", name: "Score", initial: 0 }],
    logic: [
      { id: "r1", from: "q1", conditions: [{ ref: "q1", op: "equals", value: true }], actions: [{ type: "add", variable: "score", value: 5 }] },
      { id: "r2", from: "q1", conditions: [{ ref: "var:score", op: "gte", value: 5 }], actions: [{ type: "add", variable: "score", value: 1 }] },
      { id: "r3", from: "q2", actions: [{ type: "add", variable: "score", value: { ref: "q2" } }] },
      { id: "r4", from: "q2", match: "any", conditions: [{ ref: "var:score", op: "gt", value: 100 }, { ref: "q2", op: "lt", value: 0 }], jumpTo: "high" },
      { id: "r5", from: "q2", conditions: [], jumpTo: "q3" },
    ],
    endings: [
      { id: "normal", title: "Normal" },
      { id: "high", title: "High" },
    ],
  });

  it("applies actions in order and lets later rules see updated variables", () => {
    const result = evaluateExit(quiz, { answers: { q1: true }, variables: { score: 0 }, hidden: {} }, "q1");
    expect(result.variables.score).toBe(6);
    expect(result.next).toEqual({ type: "block", id: "q2" });
  });

  it("takes the first matching jump", () => {
    const result = evaluateExit(quiz, { answers: { q2: 200 }, variables: { score: 0 }, hidden: {} }, "q2");
    expect(result.variables.score).toBe(200);
    expect(result.next).toEqual({ type: "ending", id: "high" });
  });

  it("falls through to the next block, then to the first ending", () => {
    expect(evaluateExit(quiz, { answers: { q2: 1 }, variables: { score: 0 }, hidden: {} }, "q2").next).toEqual({ type: "block", id: "q3" });
    expect(evaluateExit(quiz, { answers: {}, variables: {}, hidden: {} }, "q3").next).toEqual({ type: "ending", id: "normal" });
  });

  it("replays a whole path", () => {
    const path = computePath(quiz, { answers: { q1: true, q2: 3 }, hidden: {} });
    expect(path.visited).toEqual(["q1", "q2", "q3"]);
    expect(path.variables.score).toBe(9);
    expect(path.endingId).toBe("normal");
  });

  it("routes the sample quote form to the right ending", () => {
    const form = getSampleForm("quote")!;
    const cheap = computePath(form, { answers: { pages: 3, budget: 500 }, hidden: {} });
    expect(cheap.endingId).toBe("too_low");
    const rich = computePath(form, { answers: { pages: 10, features: ["shop"], budget: 5000 }, hidden: {} });
    expect(rich.endingId).toBe("fits");
    expect(rich.variables.price).toBe(3000);
  });

  it("skips the friend question in the workshop sample when answering no", () => {
    const form = getSampleForm("workshop")!;
    const path = computePath(form, { answers: { friend: false }, hidden: {} });
    expect(path.visited).not.toContain("friend_name");
  });
});

describe("answer validation", () => {
  it("enforces required", () => {
    expect(validateAnswer(block("short_text", { required: true }), "", "en")).toBe("Please fill this in");
    expect(validateAnswer(block("short_text"), undefined, "en")).toBeNull();
    expect(validateAnswer(block("short_text", { required: true }), "", "pt")).toBe("Preencha este campo");
  });

  it("validates text lengths", () => {
    expect(validateAnswer(block("short_text", { minLength: 3 }), "ab", "en")).toMatch(/at least 3/);
    expect(validateAnswer(block("long_text", { maxLength: 5 }), "abcdef", "en")).toMatch(/at most 5/);
  });

  it("validates email, phone and url", () => {
    expect(validateAnswer(block("email"), "a@b.co", "en")).toBeNull();
    expect(validateAnswer(block("email"), "a@b", "en")).not.toBeNull();
    expect(validateAnswer(block("phone"), "+55 11 91234-5678", "en")).toBeNull();
    expect(validateAnswer(block("phone"), "91234-5678", "en")).not.toBeNull();
    expect(validateAnswer(block("url"), "https://formline.app", "en")).toBeNull();
    expect(validateAnswer(block("url"), "javascript:alert(1)", "en")).not.toBeNull();
    expect(validateAnswer(block("url"), "ftp://x.com", "en")).not.toBeNull();
  });

  it("validates numbers and ranges", () => {
    expect(validateAnswer(block("number", { min: 1, max: 10 }), 0, "en")).toMatch(/at least 1/);
    expect(validateAnswer(block("number", { min: 1, max: 10 }), 11, "en")).toMatch(/no greater than 10/);
    expect(validateAnswer(block("number"), Number.NaN, "en")).not.toBeNull();
  });

  it("validates choices", () => {
    const options = [{ id: "a", label: "A" }, { id: "b", label: "B" }, { id: "c", label: "C" }];
    expect(validateAnswer(block("multiple_choice", { options }), ["a"], "en")).toBeNull();
    expect(validateAnswer(block("multiple_choice", { options }), ["a", "b"], "en")).not.toBeNull();
    expect(validateAnswer(block("multiple_choice", { options }), ["z"], "en")).not.toBeNull();
    const many = block("multiple_choice", { options, multiple: true, minSelections: 2, maxSelections: 2 });
    expect(validateAnswer(many, ["a"], "en")).toMatch(/at least 2/);
    expect(validateAnswer(many, ["a", "b", "c"], "en")).toMatch(/at most 2/);
    expect(validateAnswer(block("dropdown", { options }), "b", "en")).toBeNull();
    expect(validateAnswer(block("dropdown", { options }), "x", "en")).not.toBeNull();
  });

  it("validates yes/no, rating, scale and dates", () => {
    expect(validateAnswer(block("yes_no"), true, "en")).toBeNull();
    expect(validateAnswer(block("yes_no"), "yes", "en")).not.toBeNull();
    expect(validateAnswer(block("rating", { steps: 5 }), 5, "en")).toBeNull();
    expect(validateAnswer(block("rating", { steps: 5 }), 6, "en")).not.toBeNull();
    expect(validateAnswer(block("scale", { start: 1, end: 5 }), 0, "en")).not.toBeNull();
    expect(validateAnswer(block("scale", { start: 0, end: 10 }), 0, "en")).toBeNull();
    expect(validateAnswer(block("date"), "2026-02-29", "en")).not.toBeNull();
    expect(validateAnswer(block("date"), "2028-02-29", "en")).toBeNull();
  });

  it("validates files before upload", () => {
    const upload = block("file_upload", { accept: ["image/*", ".pdf"], maxSizeMb: 5 });
    expect(validateFile(upload, { name: "a.png", size: 1000, mime: "image/png" }, 10, "en")).toBeNull();
    expect(validateFile(upload, { name: "a.PDF", size: 1000, mime: "application/pdf" }, 10, "en")).toBeNull();
    expect(validateFile(upload, { name: "a.exe", size: 1000, mime: "application/x-msdownload" }, 10, "en")).not.toBeNull();
    expect(validateFile(upload, { name: "a.png", size: 6 * 1024 * 1024, mime: "image/png" }, 10, "en")).toMatch(/5 MB/);
    // The plan limit wins over a larger block limit.
    const big = block("file_upload", { maxSizeMb: 500 });
    expect(validateFile(big, { name: "a.zip", size: 20 * 1024 * 1024, mime: "application/zip" }, 10, "en")).toMatch(/10 MB/);
    expect(validateAnswer(block("file_upload", { maxFiles: 1 }), ["f1", "f2"], "en")).not.toBeNull();
  });
});

describe("validateResponse (server)", () => {
  const form = getSampleForm("workshop")!;

  it("accepts a complete response and recomputes the ending", () => {
    const result = validateResponse(
      form,
      { name: "Ana", email: "ana@example.com", experience: ["some"], friend: false, excitement: 5, friend_name: "ignored" },
      {},
    );
    expect(result.ok).toBe(true);
    expect(result.endingId).toBe("thanks");
    // friend_name was skipped by logic, so its answer is dropped.
    expect(result.answers.friend_name).toBeUndefined();
  });

  it("reports missing required answers on visited blocks only", () => {
    const result = validateResponse(form, { name: "Ana", experience: ["some"], friend: true }, {});
    expect(result.ok).toBe(false);
    expect(Object.keys(result.errors).sort()).toEqual(["email", "friend_name"]);
  });

  it("drops unknown keys and keeps only declared hidden fields", () => {
    const result = validateResponse(form, { hacker: "x", name: "Ana" }, {});
    expect(result.answers).not.toHaveProperty("hacker");
    expect(pickHiddenValues(form, { utm_source: "ads", other: "x" })).toEqual({ utm_source: "ads" });
  });
});

describe("recall", () => {
  it("interpolates fields, variables and hidden values as text", () => {
    const form = getSampleForm("quote")!;
    const text = interpolate("{{field:features}} · ${{var:price}} · {{hidden:utm}} · {{field:missing}}", form, {
      answers: { features: ["blog", "shop"] },
      variables: { price: 2000.555 },
      hidden: { utm: "x" },
    });
    expect(text).toBe("Blog, Online shop · $2000.56 · x · ");
  });

  it("formats booleans in the form language", () => {
    const form = makeForm({ settings: { locale: "pt", showProgress: true, allowBack: true }, blocks: [{ id: "a", type: "yes_no", title: "A" }] });
    expect(interpolate("{{field:a}}", form, { answers: { a: true }, variables: {}, hidden: {} })).toBe("Sim");
  });

  it("never produces HTML from answers", () => {
    const form = makeForm({ blocks: [{ id: "a", type: "short_text", title: "A" }] });
    const text = interpolate("Hi {{field:a}}", form, { answers: { a: "<img src=x onerror=alert(1)>" }, variables: {}, hidden: {} });
    // Interpolation is plain text; renderers output it via text nodes.
    expect(text).toBe("Hi <img src=x onerror=alert(1)>");
  });
});
