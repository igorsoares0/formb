import { z } from "zod";

// In browsers, validate without generated code, which a content security policy blocks. Before any schema is made.
if ("window" in globalThis) z.config({ jitless: true });

/**
 * The form document. One schema serves the editor, the renderer, the API and the AI.
 * Bump SCHEMA_VERSION and add a migration in `migrate.ts` whenever the shape changes
 * in a way old documents cannot satisfy.
 */
export const SCHEMA_VERSION = 1 as const;

export const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const id = z.string().regex(ID_PATTERN, "Ids may only contain letters, numbers, '-' and '_'");

/* ------------------------------------------------------------------ */
/* Theme                                                               */
/* ------------------------------------------------------------------ */

export const FIELD_STYLES = ["underline", "outline", "filled"] as const;
export const CHOICE_STYLES = ["ruled", "boxed", "tinted"] as const;
export const MEDIA_POSITIONS = ["above", "left", "right", "none"] as const;

const color = z.string().min(1).max(64);

export const THEME_CHROMES = ["standard", "ledger", "zine", "poster"] as const;
export type ThemeChrome = (typeof THEME_CHROMES)[number];

export const themeSchema = z.object({
  /** Id of the curated theme this one is based on. */
  id: z.string().min(1).max(64),
  tier: z.enum(["free", "pro"]).default("free"),
  fonts: z.object({
    display: z.string().min(1).max(64),
    body: z.string().min(1).max(64),
  }),
  monoFont: z.string().min(1).max(64).optional(),
  colors: z.object({
    background: color,
    text: color,
    secondary: color,
    accent: color,
    accentText: color,
    surface: color,
  }),
  radius: z.number().int().min(0).max(32),
  fieldStyle: z.enum(FIELD_STYLES),
  choiceStyle: z.enum(CHOICE_STYLES).default("boxed"),
  background: z.object({
    type: z.enum(["color", "gradient", "image"]),
    image: z.string().max(2048).optional(),
    gradient: z
      .object({ from: color, to: color, angle: z.number().min(0).max(360).default(180) })
      .optional(),
    texture: z.enum(["dots"]).optional(),
    overlay: z
      .object({
        color,
        opacity: z.number().min(0).max(1),
        direction: z.enum(["even", "text-side", "bottom", "top"]).default("even"),
        mobileDirection: z.enum(["even", "bottom", "top"]).optional(),
        minContrast: z.number().min(1).max(21).optional(),
      })
      .optional(),
    focalPoint: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]).optional(),
  }),
  mediaPosition: z.enum(MEDIA_POSITIONS),
  decor: z
    .object({
      overprint: color.optional(),
      offsetShadow: z.string().max(64).optional(),
    })
    .optional(),
  logo: z.string().max(2048).optional(),
  /**
   * Page furniture around the questions (header, progress, counter, button and ending style):
   * standard (the default respondent design), ledger (Paper), zine (Riso), poster (Hinterland).
   */
  chrome: z.enum(THEME_CHROMES).default("standard"),
  /** Title and welcome-heading lettering. */
  typography: z
    .object({
      titleCase: z.enum(["normal", "uppercase"]).default("normal"),
      /** Letter spacing in em; unset keeps the theme's own. */
      titleTracking: z.number().min(-0.05).max(0.3).optional(),
      titleWeight: z.number().int().min(100).max(900).optional(),
    })
    .optional(),
  /** The main button (OK, Submit, Start). */
  button: z
    .object({
      case: z.enum(["normal", "uppercase"]).default("normal"),
      align: z.enum(["start", "center", "stretch"]).default("start"),
      size: z.enum(["sm", "md", "lg"]).default("md"),
    })
    .optional(),
  /** Field borders: width in px and whether they use the full text colour. */
  fields: z
    .object({
      borderWidth: z.number().min(0.5).max(4).default(1.5),
      borderColor: z.enum(["soft", "text"]).default("soft"),
    })
    .optional(),
});
export type Theme = z.infer<typeof themeSchema>;

/* ------------------------------------------------------------------ */
/* Blocks                                                              */
/* ------------------------------------------------------------------ */

export const mediaSchema = z.object({
  type: z.enum(["image", "video"]),
  url: z.string().min(1).max(2048),
  alt: z.string().max(500).optional(),
});
export type Media = z.infer<typeof mediaSchema>;

const blockBase = {
  id,
  /** Supports recall: {{field:id}}, {{var:id}}, {{hidden:name}}. */
  title: z.string().max(1000),
  description: z.string().max(5000).optional(),
  required: z.boolean().default(false),
  media: mediaSchema.optional(),
  /** Overrides the theme's media position for this block. */
  mediaPosition: z.enum(["above", "left", "right"]).optional(),
};

const placeholder = z.string().max(200).optional();

export const choiceOptionSchema = z.object({
  id,
  label: z.string().max(500),
  image: z.string().max(2048).optional(),
});
export type ChoiceOption = z.infer<typeof choiceOptionSchema>;

export const shortTextBlock = z.object({
  ...blockBase,
  type: z.literal("short_text"),
  placeholder,
  minLength: z.number().int().min(0).max(10000).optional(),
  maxLength: z.number().int().min(1).max(10000).optional(),
});

export const longTextBlock = z.object({
  ...blockBase,
  type: z.literal("long_text"),
  placeholder,
  maxLength: z.number().int().min(1).max(100000).optional(),
});

export const emailBlock = z.object({ ...blockBase, type: z.literal("email"), placeholder });
export const phoneBlock = z.object({ ...blockBase, type: z.literal("phone"), placeholder });
export const urlBlock = z.object({ ...blockBase, type: z.literal("url"), placeholder });

export const numberBlock = z.object({
  ...blockBase,
  type: z.literal("number"),
  placeholder,
  min: z.number().optional(),
  max: z.number().optional(),
});

export const multipleChoiceBlock = z.object({
  ...blockBase,
  type: z.literal("multiple_choice"),
  options: z.array(choiceOptionSchema).min(1).max(100),
  multiple: z.boolean().default(false),
  randomize: z.boolean().default(false),
  minSelections: z.number().int().min(1).optional(),
  maxSelections: z.number().int().min(1).optional(),
});

export const dropdownBlock = z.object({
  ...blockBase,
  type: z.literal("dropdown"),
  placeholder,
  options: z.array(choiceOptionSchema).min(1).max(1000),
});

export const yesNoBlock = z.object({ ...blockBase, type: z.literal("yes_no") });

export const ratingBlock = z.object({
  ...blockBase,
  type: z.literal("rating"),
  steps: z.number().int().min(3).max(10).default(5),
  icon: z.enum(["star", "heart", "thumb"]).default("star"),
});

export const scaleBlock = z.object({
  ...blockBase,
  type: z.literal("scale"),
  start: z.union([z.literal(0), z.literal(1)]).default(0),
  end: z.number().int().min(2).max(10).default(10),
  labels: z
    .object({ start: z.string().max(100).optional(), end: z.string().max(100).optional() })
    .optional(),
});

export const dateBlock = z.object({ ...blockBase, type: z.literal("date") });

export const fileUploadBlock = z.object({
  ...blockBase,
  type: z.literal("file_upload"),
  /** MIME types ("image/png", "image/*") or extensions (".pdf"). Empty means any. */
  accept: z.array(z.string().max(100)).max(50).default([]),
  /** Per-file limit chosen by the author; the plan limit still applies on the server. */
  maxSizeMb: z.number().positive().max(1024).optional(),
  maxFiles: z.number().int().min(1).max(10).default(1),
});

export const statementBlock = z.object({
  ...blockBase,
  type: z.literal("statement"),
  buttonLabel: z.string().max(100).optional(),
});

export const blockSchema = z.discriminatedUnion("type", [
  shortTextBlock,
  longTextBlock,
  emailBlock,
  phoneBlock,
  numberBlock,
  urlBlock,
  multipleChoiceBlock,
  dropdownBlock,
  yesNoBlock,
  ratingBlock,
  scaleBlock,
  dateBlock,
  fileUploadBlock,
  statementBlock,
]);
export type Block = z.infer<typeof blockSchema>;
export type BlockType = Block["type"];
export type BlockOf<T extends BlockType> = Extract<Block, { type: T }>;

export const BLOCK_TYPES = [
  "short_text",
  "long_text",
  "email",
  "phone",
  "number",
  "url",
  "multiple_choice",
  "dropdown",
  "yes_no",
  "rating",
  "scale",
  "date",
  "file_upload",
  "statement",
] as const satisfies readonly BlockType[];

export { isInputBlock } from "./block-kinds";

/* ------------------------------------------------------------------ */
/* Logic                                                               */
/* ------------------------------------------------------------------ */

export const OPERATORS = [
  "equals",
  "not_equals",
  "contains",
  "not_contains",
  "gt",
  "gte",
  "lt",
  "lte",
  "is_empty",
  "is_filled",
] as const;
export type Operator = (typeof OPERATORS)[number];

/**
 * A value reference: a block id ("budget"), a variable ("var:score")
 * or a hidden field ("hidden:utm_source").
 */
export const refSchema = z.string().min(1).max(130);

export const conditionSchema = z.object({
  ref: refSchema,
  op: z.enum(OPERATORS),
  value: z.union([z.string().max(1000), z.number(), z.boolean()]).optional(),
});
export type Condition = z.infer<typeof conditionSchema>;

export const actionSchema = z.object({
  type: z.enum(["add", "subtract", "set"]),
  variable: id,
  /** A number, or a reference whose numeric value is used (e.g. a number block). */
  value: z.union([z.number(), z.object({ ref: refSchema })]),
});
export type Action = z.infer<typeof actionSchema>;

export const logicRuleSchema = z.object({
  id,
  /** The block whose exit triggers this rule. */
  from: id,
  match: z.enum(["all", "any"]).default("all"),
  /** No conditions means the rule always applies. */
  conditions: z.array(conditionSchema).max(20).default([]),
  actions: z.array(actionSchema).max(20).default([]),
  /** A later block id or an ending id. */
  jumpTo: id.optional(),
});
export type LogicRule = z.infer<typeof logicRuleSchema>;

export const variableSchema = z.object({
  id,
  name: z.string().max(100),
  initial: z.number().default(0),
});
export type Variable = z.infer<typeof variableSchema>;

/* ------------------------------------------------------------------ */
/* Screens, settings, form                                             */
/* ------------------------------------------------------------------ */

export const welcomeSchema = z.object({
  title: z.string().max(1000),
  description: z.string().max(5000).optional(),
  buttonLabel: z.string().max(100).default("Start"),
  media: mediaSchema.optional(),
});
export type Welcome = z.infer<typeof welcomeSchema>;

export const endingSchema = z.object({
  id,
  title: z.string().max(1000),
  description: z.string().max(5000).optional(),
  button: z
    .object({ label: z.string().max(100), url: z.string().max(2048) })
    .optional(),
  /** When set, the respondent is redirected instead of seeing the ending screen. */
  redirectUrl: z.string().max(2048).optional(),
  media: mediaSchema.optional(),
});
export type Ending = z.infer<typeof endingSchema>;

/**
 * Classic page presentation: "questions" (numbered questions with rules) or "compact" (fields
 * in a stack, the question as a floating label), and an optional cover photo filling one half.
 */
export const coverSchema = z.object({
  media: mediaSchema,
  side: z.enum(["left", "right"]).default("left"),
  focalPoint: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]).optional(),
});
export type Cover = z.infer<typeof coverSchema>;

export const pageSchema = z.object({
  style: z.enum(["questions", "compact"]).default("questions"),
  cover: coverSchema.optional(),
  /** Label of the classic page's submit button (defaults to "Submit" in the form's language). */
  submitLabel: z.string().max(60).optional(),
});
export type PageSettings = z.infer<typeof pageSchema>;

export const LOCALES = ["en", "pt", "es"] as const;
export type Locale = (typeof LOCALES)[number];

export const settingsSchema = z.object({
  showProgress: z.boolean().default(true),
  allowBack: z.boolean().default(true),
  locale: z.enum(LOCALES).default("en"),
  closedMessage: z.string().max(1000).optional(),
});
export type Settings = z.infer<typeof settingsSchema>;

export const HIDDEN_FIELD_PATTERN = /^[A-Za-z0-9_]{1,64}$/;

export const formSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  title: z.string().max(200),
  layout: z.enum(["conversational", "classic"]).default("conversational"),
  /** Classic layout presentation (style and cover photo). */
  page: pageSchema.default({ style: "questions" }),
  theme: themeSchema,
  settings: settingsSchema.default({ showProgress: true, allowBack: true, locale: "en" }),
  welcome: welcomeSchema.nullable().default(null),
  blocks: z.array(blockSchema).max(500),
  logic: z.array(logicRuleSchema).max(2000).default([]),
  variables: z.array(variableSchema).max(100).default([]),
  hiddenFields: z
    .array(z.string().regex(HIDDEN_FIELD_PATTERN, "Hidden field names may only contain letters, numbers and '_'"))
    .max(50)
    .default([]),
  endings: z.array(endingSchema).min(1).max(50),
});
export type FormDocument = z.infer<typeof formSchema>;
/** The shape accepted before defaults are applied (e.g. AI output, templates). */
export type FormDocumentInput = z.input<typeof formSchema>;

/* ------------------------------------------------------------------ */
/* Answers                                                             */
/* ------------------------------------------------------------------ */

/**
 * Stored answer per block type:
 * text-like → string, number/rating/scale → number, multiple_choice → string[] (option ids),
 * dropdown → string (option id), yes_no → boolean, date → "YYYY-MM-DD",
 * file_upload → string[] (file ids).
 */
export type AnswerValue = string | number | boolean | string[];
export type Answers = Record<string, AnswerValue>;
export type Variables = Record<string, number>;
export type HiddenValues = Record<string, string>;
