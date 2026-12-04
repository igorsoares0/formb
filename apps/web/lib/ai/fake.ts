import { parseQuestions, type Block } from "@formline/form-core";
import type { AiDraft } from "@formline/form-core/ai-draft";
import type { FormGenerator, GenerateInput } from "./types";

type Question = AiDraft["questions"][number];

const question = (over: Partial<Question> & Pick<Question, "key" | "type" | "title">): Question => ({
  description: null,
  required: false,
  options: [],
  allowMultiple: false,
  placeholder: null,
  min: null,
  max: null,
  buttonLabel: null,
  ...over,
});

function detectLocale(text: string): "en" | "pt" | "es" {
  if (/\b(você|inscrição|formulário|não|obrigad|perguntas|cadastro)\b/i.test(text)) return "pt";
  if (/\b(usted|inscripción|formulario|gracias|preguntas|registro)\b/i.test(text)) return "es";
  return "en";
}

function fromBlock(block: Block, index: number): Question {
  return question({
    key: block.id || `q${index + 1}`,
    type: block.type,
    title: block.title,
    description: block.description ?? null,
    options: block.type === "multiple_choice" || block.type === "dropdown" ? block.options.map((o) => o.label) : [],
    max: block.type === "scale" ? block.end : block.type === "rating" ? block.steps : null,
    min: block.type === "scale" ? block.start : null,
  });
}

/**
 * Deterministic stand-in used without an Anthropic key (development and tests).
 * It does not understand language; it produces a plausible, valid draft from keywords.
 */
export class FakeGenerator implements FormGenerator {
  readonly name = "fake" as const;

  async generate(input: GenerateInput): Promise<AiDraft> {
    const text = input.text.trim();
    const locale = detectLocale(text);
    const firstLine = text.split(/[.\n]/)[0]!.trim();
    const title = (firstLine.length > 3 ? firstLine : "New form").slice(0, 60);

    if (input.mode === "paste") {
      return {
        title: "Pasted questions",
        layout: "conversational",
        themeId: "paper",
        locale,
        welcome: null,
        questions: parseQuestions(text).map(fromBlock),
        logic: [],
        endings: [{ key: "thanks", title: "Thanks for your response", description: null }],
      };
    }

    const questions: Question[] = [
      question({ key: "name", type: "short_text", title: "What's your name?", required: true }),
      question({ key: "email", type: "email", title: "What's your email?", required: true }),
    ];
    if (/\b(date|when|day|weekend|data|quando|fecha|cuándo)\b/i.test(text)) questions.push(question({ key: "date", type: "date", title: "Which date works for you?" }));
    if (/\b(feedback|rate|rating|satisf|avalia|opini)\w*/i.test(text)) questions.push(question({ key: "rating", type: "rating", title: "How would you rate it?", max: 5 }));
    if (/\b(friend|guest|plus one|acompanhante|amigo|invitado)\b/i.test(text)) {
      questions.push(question({ key: "guest", type: "yes_no", title: "Are you bringing someone?" }));
      questions.push(question({ key: "guest_name", type: "short_text", title: "What's their name?" }));
    }
    questions.push(question({ key: "notes", type: "long_text", title: "Anything else we should know?" }));

    const logic: AiDraft["logic"] = questions.some((q) => q.key === "guest")
      ? [{ fromKey: "guest", operator: "equals", value: "no", jumpToKey: "notes" }]
      : [];

    return {
      title,
      layout: "conversational",
      themeId: /\b(workshop|pottery|cerâmica|food|comida|craft)\b/i.test(text) ? "kiln" : "paper",
      locale,
      welcome: { title, description: null, buttonLabel: "Start" },
      questions,
      logic,
      endings: [{ key: "thanks", title: "Thanks! We'll be in touch.", description: null }],
    };
  }
}
