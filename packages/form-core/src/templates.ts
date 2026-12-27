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
    key: "join-list",
    label: "Join the list",
    category: "Business",
    description: "A two-field sign-up on a page split with a cover photo (Atelier theme).",
    form: {
      schemaVersion: SCHEMA_VERSION,
      title: "Join the list",
      layout: "classic",
      page: {
        style: "compact",
        submitLabel: "Join the list",
        cover: { media: { type: "image", url: "/_formline/templates/atelier-cover.svg", alt: "Two coral shoes on green felt" }, side: "left", focalPoint: [0.5, 0.5] },
      },
      theme: themeFromPreset("atelier"),
      welcome: {
        title: "Let's get creative",
        description: "Dreaming of taking your work to the next level? Sign up below for weekly tips on making images people stop for.",
        buttonLabel: "Start",
      },
      blocks: [
        { id: "first_name", type: "short_text", title: "First name", required: true, maxLength: 80 },
        { id: "email", type: "email", title: "Email address", required: true },
      ],
      endings: [{ id: "joined", title: "You're on the list", description: "The first tips arrive this week. Check your inbox, {{field:first_name}}." }],
    },
  },
  // Plain one-page forms: neutral theme, compact fields, nothing to configure.
  {
    key: "simple-contact",
    label: "Simple contact",
    category: "Business",
    description: "Name, email, phone and a message on one page.",
    form: {
      schemaVersion: SCHEMA_VERSION,
      title: "Contact us",
      layout: "classic",
      page: { style: "compact", submitLabel: "Send message" },
      theme: themeFromPreset("studio"),
      welcome: { title: "Contact us", description: "Send us a message and we'll get back to you by email." },
      blocks: [
        { id: "name", type: "short_text", title: "Name", required: true, maxLength: 80 },
        { id: "email", type: "email", title: "Email", required: true },
        { id: "phone", type: "phone", title: "Phone" },
        { id: "message", type: "long_text", title: "Message", required: true, maxLength: 2000 },
      ],
      endings: [{ id: "sent", title: "Message sent", description: "Thanks, {{field:name}}. We'll reply to {{field:email}}." }],
    },
  },
  {
    key: "simple-registration",
    label: "Simple registration",
    category: "Events",
    description: "Contact details and a session picker on one page.",
    form: {
      schemaVersion: SCHEMA_VERSION,
      title: "Registration",
      layout: "classic",
      page: { style: "compact", submitLabel: "Register" },
      theme: themeFromPreset("studio"),
      welcome: { title: "Registration", description: "Fill in your details to save your place." },
      blocks: [
        { id: "name", type: "short_text", title: "Full name", required: true, maxLength: 80 },
        { id: "email", type: "email", title: "Email", required: true },
        { id: "phone", type: "phone", title: "Phone" },
        {
          id: "session",
          type: "dropdown",
          title: "Session",
          required: true,
          options: [
            { id: "morning", label: "Morning" },
            { id: "afternoon", label: "Afternoon" },
            { id: "evening", label: "Evening" },
          ],
        },
        { id: "notes", type: "long_text", title: "Notes", maxLength: 1000 },
      ],
      endings: [{ id: "registered", title: "You're registered", description: "Thanks, {{field:name}}. We'll send the details to {{field:email}}." }],
    },
  },
  {
    key: "simple-feedback",
    label: "Simple feedback",
    category: "Feedback",
    description: "A star rating, a comment and an optional email on one page.",
    form: {
      schemaVersion: SCHEMA_VERSION,
      title: "Your feedback",
      layout: "classic",
      page: { style: "compact", submitLabel: "Send feedback" },
      theme: themeFromPreset("studio"),
      welcome: { title: "Your feedback", description: "It takes less than a minute." },
      blocks: [
        { id: "rating", type: "rating", title: "How was your experience?", required: true, steps: 5 },
        { id: "comment", type: "long_text", title: "What could we do better?", maxLength: 2000 },
        { id: "email", type: "email", title: "Email (if you'd like a reply)" },
      ],
      endings: [{ id: "thanks", title: "Thank you for your feedback" }],
    },
  },
  // The three theme sheets of the design handoff, as ready-made forms.
  {
    key: "wholesale",
    label: "Wholesale enquiry",
    category: "Business",
    description: "Trade enquiries for a studio or shop (Paper theme).",
    form: {
      schemaVersion: SCHEMA_VERSION,
      title: "Wholesale enquiry",
      theme: themeFromPreset("paper"),
      welcome: { title: "Stock Studio Marlowe", description: "Trade only · replies in 2 working days.", buttonLabel: "Begin enquiry" },
      blocks: [
        { id: "name", type: "short_text", title: "What's your name?", required: true, maxLength: 80 },
        { id: "email", type: "email", title: "Where should we send the price list?", required: true },
        {
          id: "lines",
          type: "multiple_choice",
          title: "Which lines would you like to stock?",
          description: "Choose any. Minimums apply per line.",
          required: true,
          multiple: true,
          options: [
            { id: "tableware", label: "Speckled tableware" },
            { id: "bowls", label: "Ash-glaze bowls" },
            { id: "vases", label: "Bud vases" },
          ],
        },
        { id: "shop", type: "short_text", title: "What's the name of your shop?", description: "As it appears on invoices.", required: true, maxLength: 120 },
        { id: "website", type: "url", title: "Your shop's website", placeholder: "https://" },
        { id: "volume", type: "number", title: "Roughly how many pieces a season?", min: 0 },
        { id: "notes", type: "long_text", title: "Anything else we should know?", maxLength: 1000 },
      ],
      endings: [
        {
          id: "thanks",
          title: "Thank you, {{field:name}}.",
          description: "We've got your enquiry for {{field:shop}}. A price list and minimums will reach {{field:email}} within two working days.",
        },
      ],
    },
  },
  {
    key: "newsletter",
    label: "Newsletter sign-up",
    category: "Events",
    description: "Subscribers pick what the next issues cover (Riso theme).",
    form: {
      schemaVersion: SCHEMA_VERSION,
      title: "The Kiln Letter",
      theme: themeFromPreset("riso"),
      welcome: { title: "The Kiln Letter", description: "Monthly · free · no spam. News from the studio, once a month. Help us choose what goes in.", buttonLabel: "Let's go" },
      blocks: [
        { id: "name", type: "short_text", title: "What should we call you?", required: true, maxLength: 80 },
        {
          id: "topics",
          type: "multiple_choice",
          title: "What should we write about?",
          description: "Pick up to three. We'll plan the spring issues around the top picks.",
          required: true,
          multiple: true,
          maxSelections: 3,
          options: [
            { id: "glazes", label: "Glaze recipes" },
            { id: "visits", label: "Studio visits" },
            { id: "failures", label: "Firing failures" },
            { id: "tools", label: "Tool reviews" },
          ],
        },
        {
          id: "clay",
          type: "multiple_choice",
          title: "How often do you get your hands in clay?",
          options: [
            { id: "weekly", label: "Every week" },
            { id: "sometimes", label: "Now and then" },
            { id: "looking", label: "I just like looking" },
          ],
        },
        { id: "knowledge", type: "scale", title: "How much do you know about glazes already?", start: 1, end: 5, labels: { start: "Nothing yet", end: "Lots" } },
        { id: "open_days", type: "yes_no", title: "Want a heads-up about open studio days?" },
        { id: "email", type: "email", title: "Where do we post it?", required: true },
      ],
      endings: [{ id: "in", title: "You're in.", description: "The first issue lands on the 1st of next month, about whatever most of you picked." }],
    },
  },
  {
    key: "retreat",
    label: "Retreat application",
    category: "Events",
    description: "Applications for a retreat or residency, on a photo (Hinterland theme).",
    form: {
      schemaVersion: SCHEMA_VERSION,
      title: "Anagama retreat application",
      theme: themeFromPreset("hinterland"),
      welcome: { title: "Five days, one fire.", description: "Anagama retreat · May 12–16 · 10 places.", buttonLabel: "Apply" },
      blocks: [
        { id: "name", type: "short_text", title: "What's your name?", required: true, maxLength: 80 },
        { id: "email", type: "email", title: "Where can we reach you?", required: true },
        {
          id: "experience",
          type: "multiple_choice",
          title: "Have you fired a wood kiln before?",
          description: "Shifts run through the night. We pair first-timers with someone who has.",
          required: true,
          options: [
            { id: "never", label: "Never" },
            { id: "crew", label: "Once or twice, as crew" },
            { id: "led", label: "I've led a firing" },
          ],
        },
        { id: "why", type: "long_text", title: "Why this retreat, this year?", description: "A few sentences is plenty.", required: true, maxLength: 1500 },
        {
          id: "shift",
          type: "multiple_choice",
          title: "Which shift would you rather take?",
          options: [
            { id: "day", label: "Day" },
            { id: "night", label: "Night" },
            { id: "either", label: "Either" },
          ],
        },
        { id: "bunk", type: "yes_no", title: "Do you need a bed in the bunkhouse?" },
      ],
      endings: [{ id: "thanks", title: "Thank you, {{field:name}}.", description: "Applications close March 31. We'll write to you by April 2 either way." }],
    },
  },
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
