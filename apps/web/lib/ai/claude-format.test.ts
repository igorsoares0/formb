import { describe, expect, it } from "vitest";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { aiDraftSchema } from "@formline/form-core/ai-draft";

/** Offline check that the draft schema converts to a structured-output format the API accepts. */
describe("AI output format", () => {
  it("produces a closed JSON schema with every field required", () => {
    const format = betaZodOutputFormat(aiDraftSchema) as unknown as { type: string; schema: Record<string, unknown> };
    expect(format.type).toBe("json_schema");
    const schema = format.schema as { type: string; additionalProperties: boolean; required: string[]; properties: Record<string, unknown> };
    expect(schema.type).toBe("object");
    expect(schema.additionalProperties).toBe(false);
    expect(schema.required.sort()).toEqual(["endings", "layout", "locale", "logic", "questions", "themeId", "title", "welcome"]);
    const text = JSON.stringify(schema);
    // Structured outputs reject numeric and length constraints; none should be sent.
    expect(text).not.toMatch(/"(minimum|maximum|minLength|maxLength|minItems|maxItems)"/);
  });
});
