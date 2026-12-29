import type { AiDraft } from "@formline/form-core/ai-draft";

export type GenerateMode = "describe" | "paste";

export interface GenerateInput {
  mode: GenerateMode;
  /** The member's own description or pasted questions. */
  text: string;
  /** Problems found in a previous attempt, to be fixed in this one. */
  repairIssues?: string[];
}

export interface FormGenerator {
  readonly name: "claude" | "fake";
  generate(input: GenerateInput): Promise<AiDraft>;
}

/** The model declined or could not produce a usable draft; safe to show to the member. */
export class GenerationError extends Error {
  constructor(
    message: string,
    readonly status = 422,
    /** The provider never answered (busy, down, rejected): the request costs nothing and is given back. */
    readonly unanswered = false,
  ) {
    super(message);
    this.name = "GenerationError";
  }
}
