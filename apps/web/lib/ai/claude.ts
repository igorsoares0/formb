import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { aiDraftSchema, type AiDraft } from "@formline/form-core/ai-draft";
import { SYSTEM_PROMPT, userMessage } from "./prompt";
import { GenerationError, type FormGenerator, type GenerateInput } from "./types";

/** Models that accept the server-side refusal fallback (`fallbacks: "default"`). */
const FALLBACK_MODELS = new Set(["claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5", "claude-fable-5-2", "claude-fable-5-1"]);

export class ClaudeGenerator implements FormGenerator {
  readonly name = "claude" as const;
  private readonly client = new Anthropic();

  constructor(private readonly model: string) {}

  async generate(input: GenerateInput): Promise<AiDraft> {
    const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: userMessage(input.mode, input.text) }];
    if (input.repairIssues?.length) {
      messages.push({
        role: "user",
        content: `A previous draft for this request had these problems; avoid them:\n${input.repairIssues.map((i) => `- ${i}`).join("\n")}`,
      });
    }
    const useFallbacks = FALLBACK_MODELS.has(this.model);
    try {
      const response = await this.client.beta.messages.parse({
        model: this.model,
        max_tokens: 16000,
        system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
        messages,
        output_config: { effort: "medium", format: betaZodOutputFormat(aiDraftSchema) },
        // If the main model declines, the API retries the same request on a fallback model.
        ...(useFallbacks ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
      });
      if (response.stop_reason === "refusal") throw new GenerationError("We couldn't draft that form. Try describing it differently.");
      if (response.stop_reason === "max_tokens") throw new GenerationError("That form is too large to draft at once. Try a shorter description.");
      if (!response.parsed_output) throw new GenerationError("The AI returned an incomplete draft. Please try again.", 502);
      return response.parsed_output;
    } catch (error) {
      if (error instanceof GenerationError) throw error;
      if (error instanceof Anthropic.RateLimitError) throw new GenerationError("The AI is busy right now. Try again in a minute.", 429, true);
      if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
        console.error("[ai] Anthropic credentials were rejected", error.message);
        throw new GenerationError("AI generation is not available right now.", 503, true);
      }
      if (error instanceof Anthropic.APIConnectionTimeoutError) throw new GenerationError("The AI took too long. Please try again.", 504);
      if (error instanceof Anthropic.APIConnectionError) throw new GenerationError("The AI couldn't be reached. Please try again.", 502, true);
      if (error instanceof Anthropic.APIError) {
        console.error(`[ai] Anthropic API error ${error.status}`, error.message);
        throw new GenerationError("The AI couldn't respond. Please try again.", 502, true);
      }
      throw error;
    }
  }
}
