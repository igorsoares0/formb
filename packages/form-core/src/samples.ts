import { SCHEMA_VERSION, type FormDocument, type FormDocumentInput } from "./schema";
import { themeFromPreset, DEFAULT_THEME_PRESET } from "./themes";
import { formSchema } from "./schema";

import { newId } from "./ids";

export { newId };

/** A new form starts with one question ready to edit, as the spec asks. */
export function createBlankForm(title = "Untitled form"): FormDocument {
  return formSchema.parse({
    schemaVersion: SCHEMA_VERSION,
    title,
    theme: themeFromPreset(DEFAULT_THEME_PRESET.id),
    blocks: [{ id: newId(), type: "short_text", title: "", required: false }],
    endings: [{ id: newId(), title: "Thanks for your response" }],
  } satisfies FormDocumentInput);
}

/* ------------------------------------------------------------------ */
/* Sample forms: used by the seed, tests and "new form from sample".   */
/* Together they cover all 14 block types, logic, variables and recall. */
/* ------------------------------------------------------------------ */

const workshop: FormDocumentInput = {
  schemaVersion: SCHEMA_VERSION,
  title: "Pottery weekend sign-up",
  layout: "conversational",
  theme: themeFromPreset("kiln"),
  settings: { showProgress: true, allowBack: true, locale: "en" },
  welcome: {
    title: "A weekend at the wheel",
    description: "Two days of throwing, trimming and glazing in our studio. Save your spot in a couple of minutes.",
    buttonLabel: "Save my spot",
  },
  blocks: [
    { id: "name", type: "short_text", title: "What's your name?", required: true, placeholder: "Jane Doe", maxLength: 80 },
    { id: "email", type: "email", title: "Where should we send the details, {{field:name}}?", required: true, placeholder: "name@example.com" },
    {
      id: "experience",
      type: "multiple_choice",
      title: "Have you worked with clay before?",
      required: true,
      options: [
        { id: "never", label: "Never, total beginner" },
        { id: "some", label: "A class or two" },
        { id: "regular", label: "I throw regularly" },
      ],
    },
    { id: "friend", type: "yes_no", title: "Bringing a friend?", required: true },
    { id: "friend_name", type: "short_text", title: "What's your friend's name?", required: true },
    {
      id: "excitement",
      type: "rating",
      title: "How excited are you?",
      steps: 5,
      icon: "star",
    },
    { id: "notes", type: "long_text", title: "Anything we should know?", description: "Allergies, accessibility needs, questions.", maxLength: 1000 },
  ],
  logic: [
    { id: "r1", from: "friend", conditions: [{ ref: "friend", op: "equals", value: false }], jumpTo: "excitement" },
  ],
  hiddenFields: ["utm_source"],
  endings: [
    { id: "thanks", title: "See you there, {{field:name}}!", description: "We've sent the details to {{field:email}}." },
  ],
};

const quote: FormDocumentInput = {
  schemaVersion: SCHEMA_VERSION,
  title: "Website quote",
  layout: "conversational",
  theme: themeFromPreset("paper"),
  settings: { showProgress: true, allowBack: true, locale: "en" },
  welcome: { title: "Get a quick quote", description: "Answer four questions and we'll estimate your project.", buttonLabel: "Start" },
  blocks: [
    {
      id: "pages",
      type: "number",
      title: "How many pages do you need?",
      required: true,
      min: 1,
      max: 100,
    },
    {
      id: "features",
      type: "multiple_choice",
      title: "Which extras do you want?",
      multiple: true,
      options: [
        { id: "blog", label: "Blog" },
        { id: "shop", label: "Online shop" },
        { id: "booking", label: "Bookings" },
      ],
    },
    {
      id: "deadline",
      type: "date",
      title: "When do you need it live?",
    },
    { id: "intro", type: "statement", title: "Almost done", description: "Your estimate so far is ${{var:price}}.", buttonLabel: "Continue" },
    { id: "budget", type: "number", title: "What's your budget in dollars?", required: true, min: 0 },
  ],
  logic: [
    {
      id: "price_pages",
      from: "pages",
      conditions: [{ ref: "pages", op: "gt", value: 5 }],
      actions: [{ type: "add", variable: "price", value: 1000 }],
    },
    {
      id: "price_shop",
      from: "features",
      conditions: [{ ref: "features", op: "contains", value: "shop" }],
      actions: [{ type: "add", variable: "price", value: 1500 }],
    },
    {
      id: "low_budget",
      from: "budget",
      conditions: [{ ref: "budget", op: "lt", value: 1000 }],
      jumpTo: "too_low",
    },
  ],
  variables: [{ id: "price", name: "Price", initial: 500 }],
  endings: [
    { id: "fits", title: "Great, let's talk", description: "Your estimate is ${{var:price}}. We'll be in touch." },
    { id: "too_low", title: "Thanks for your interest", description: "Our projects start at $1,000. We'll send some lighter options." },
  ],
};

const feedback: FormDocumentInput = {
  schemaVersion: SCHEMA_VERSION,
  title: "Customer feedback",
  layout: "classic",
  theme: themeFromPreset("nocturne"),
  settings: { showProgress: false, allowBack: true, locale: "en" },
  welcome: { title: "Tell us how we did", description: "It takes about two minutes. Every answer is read by the team.", buttonLabel: "Start" },
  blocks: [
    {
      id: "nps",
      type: "scale",
      title: "How likely are you to recommend us to a friend?",
      required: true,
      start: 0,
      end: 10,
      labels: { start: "Not likely", end: "Very likely" },
    },
    {
      id: "liked",
      type: "multiple_choice",
      title: "What did you like?",
      multiple: true,
      minSelections: 1,
      maxSelections: 2,
      options: [
        { id: "speed", label: "Speed" },
        { id: "design", label: "Design" },
        { id: "support", label: "Support" },
        { id: "price", label: "Price" },
      ],
    },
    {
      id: "plan",
      type: "dropdown",
      title: "Which plan are you on?",
      options: [
        { id: "free", label: "Free" },
        { id: "pro", label: "Pro" },
        { id: "business", label: "Business" },
      ],
    },
    { id: "visited", type: "date", title: "When did you last contact support?" },
    { id: "site", type: "url", title: "Your website", placeholder: "https://" },
    { id: "phone", type: "phone", title: "Phone, if you'd like a call back", placeholder: "+1 555 010 0199" },
    {
      id: "screenshot",
      type: "file_upload",
      title: "Attach a screenshot (optional)",
      accept: ["image/*", ".pdf"],
      maxFiles: 3,
    },
    { id: "comments", type: "long_text", title: "Anything else?", maxLength: 1000 },
    { id: "contact_email", type: "email", title: "Your email", required: true },
  ],
  logic: [],
  endings: [{ id: "done", title: "Thank you!", description: "We read every response." }],
};

export interface SampleForm {
  key: string;
  label: string;
  form: FormDocument;
}

export const SAMPLE_FORMS: readonly SampleForm[] = [
  { key: "workshop", label: "Workshop sign-up (conversational, Kiln)", form: formSchema.parse(workshop) },
  { key: "quote", label: "Quote calculator (variables and endings, Paper)", form: formSchema.parse(quote) },
  { key: "feedback", label: "Customer feedback (classic, Nocturne)", form: formSchema.parse(feedback) },
];

export function getSampleForm(key: string): FormDocument | undefined {
  const sample = SAMPLE_FORMS.find((s) => s.key === key);
  return sample ? structuredClone(sample.form) : undefined;
}
