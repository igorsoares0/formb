import { formSchema, SCHEMA_VERSION, type FormDocument, type FormDocumentInput } from "./schema";
import { SAMPLE_FORMS } from "./samples";
import { themeFromPreset } from "./themes";

export interface Template {
  key: string;
  label: string;
  category: "Events" | "Feedback" | "Business" | "Work" | "Quiz";
  description: string;
  form: FormDocument;
}

/** Templates beyond the samples. The ~20 launch templates are a design task (spec, open questions). */
const extra: { key: string; label: string; category: Template["category"]; description: string; form: FormDocumentInput }[] = [
  {
    key: "contact",
    label: "Contact form",
    category: "Business",
    description: "Name, email and a message, with a topic picker.",
    form: {
      schemaVersion: SCHEMA_VERSION,
      title: "Contact us",
      theme: themeFromPreset("studio"),
      welcome: null,
      blocks: [
        { id: "name", type: "short_text", title: "What's your name?", required: true },
        { id: "email", type: "email", title: "Your email", required: true },
        {
          id: "topic",
          type: "multiple_choice",
          title: "What is it about?",
          options: [
            { id: "sales", label: "Sales" },
            { id: "support", label: "Support" },
            { id: "press", label: "Press" },
            { id: "other", label: "Something else" },
          ],
        },
        { id: "message", type: "long_text", title: "How can we help, {{field:name}}?", required: true, maxLength: 2000 },
      ],
      endings: [{ id: "sent", title: "Thanks, we'll reply within a day." }],
    },
  },
  {
    key: "rsvp",
    label: "Event RSVP",
    category: "Events",
    description: "Attendance, plus-ones and dietary needs.",
    form: {
      schemaVersion: SCHEMA_VERSION,
      title: "Summer party RSVP",
      theme: themeFromPreset("paper"),
      welcome: { title: "You're invited", description: "Saturday, July 18 · from 6 pm.", buttonLabel: "RSVP" },
      blocks: [
        { id: "name", type: "short_text", title: "Your name", required: true },
        { id: "coming", type: "yes_no", title: "Will you be there?", required: true },
        { id: "guests", type: "number", title: "How many guests are you bringing?", min: 0, max: 5 },
        { id: "diet", type: "long_text", title: "Any dietary needs?" },
      ],
      logic: [{ id: "not_coming", from: "coming", conditions: [{ ref: "coming", op: "equals", value: false }], jumpTo: "sorry" }],
      endings: [
        { id: "see_you", title: "See you there, {{field:name}}!" },
        { id: "sorry", title: "We'll miss you, {{field:name}}." },
      ],
    },
  },
  {
    key: "nps",
    label: "NPS survey",
    category: "Feedback",
    description: "Net Promoter Score with a follow-up that adapts to the score.",
    form: {
      schemaVersion: SCHEMA_VERSION,
      title: "How are we doing?",
      theme: themeFromPreset("studio"),
      welcome: null,
      blocks: [
        { id: "score", type: "scale", title: "How likely are you to recommend us to a friend?", required: true, start: 0, end: 10, labels: { start: "Not likely", end: "Very likely" } },
        { id: "low", type: "long_text", title: "What should we do better?" },
        { id: "high", type: "long_text", title: "What do you love the most?" },
      ],
      logic: [
        { id: "promoter", from: "score", conditions: [{ ref: "score", op: "gte", value: 9 }], jumpTo: "high" },
        { id: "detractor_done", from: "low", jumpTo: "thanks" },
      ],
      endings: [{ id: "thanks", title: "Thank you for the feedback!" }],
    },
  },
  {
    key: "job",
    label: "Job application",
    category: "Work",
    description: "Contact details, portfolio, CV upload and availability.",
    form: {
      schemaVersion: SCHEMA_VERSION,
      title: "Join the team",
      theme: themeFromPreset("studio"),
      welcome: { title: "Designer, part-time", description: "Remote, 20 hours a week. Tell us about you.", buttonLabel: "Apply" },
      blocks: [
        { id: "name", type: "short_text", title: "Full name", required: true },
        { id: "email", type: "email", title: "Email", required: true },
        { id: "portfolio", type: "url", title: "Link to your portfolio", required: true },
        { id: "cv", type: "file_upload", title: "Upload your CV", accept: [".pdf"], maxSizeMb: 10 },
        { id: "start", type: "date", title: "When could you start?" },
        { id: "why", type: "long_text", title: "Why this role?", maxLength: 1500 },
      ],
      endings: [{ id: "received", title: "Application received", description: "We reply to everyone within two weeks." }],
    },
  },
  {
    key: "quiz",
    label: "Personality quiz",
    category: "Quiz",
    description: "Scores answers with a variable and shows one of two results.",
    form: {
      schemaVersion: SCHEMA_VERSION,
      title: "What kind of potter are you?",
      theme: themeFromPreset("kiln"),
      welcome: { title: "What kind of potter are you?", description: "Three questions, one honest answer.", buttonLabel: "Find out" },
      blocks: [
        { id: "q1", type: "yes_no", title: "Do you plan a piece before you start?", required: true },
        { id: "q2", type: "yes_no", title: "Do you keep the pieces that crack?", required: true },
        { id: "q3", type: "rating", title: "How much do you enjoy glazing?", required: true, steps: 5 },
      ],
      variables: [{ id: "score", name: "Score", initial: 0 }],
      logic: [
        { id: "s1", from: "q1", conditions: [{ ref: "q1", op: "equals", value: true }], actions: [{ type: "add", variable: "score", value: 2 }] },
        { id: "s2", from: "q2", conditions: [{ ref: "q2", op: "equals", value: false }], actions: [{ type: "add", variable: "score", value: 2 }] },
        { id: "s3", from: "q3", actions: [{ type: "add", variable: "score", value: { ref: "q3" } }] },
        { id: "result", from: "q3", conditions: [{ ref: "var:score", op: "gte", value: 6 }], jumpTo: "planner" },
      ],
      endings: [
        { id: "explorer", title: "The explorer", description: "You follow the clay. Score: {{var:score}}." },
        { id: "planner", title: "The planner", description: "Every piece has a plan. Score: {{var:score}}." },
      ],
    },
  },
];

export const TEMPLATES: readonly Template[] = [
  ...SAMPLE_FORMS.map((s) => ({
    key: s.key,
    label: s.form.title,
    category: (s.key === "feedback" ? "Feedback" : s.key === "quote" ? "Business" : "Events") as Template["category"],
    description: s.label,
    form: s.form,
  })),
  ...extra.map((t) => ({ ...t, form: formSchema.parse(t.form) })),
];

export function getTemplate(key: string): FormDocument | undefined {
  const template = TEMPLATES.find((t) => t.key === key);
  return template ? structuredClone(template.form) : undefined;
}
