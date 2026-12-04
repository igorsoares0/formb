import { blockSchema, type Block, type BlockType, type Operator } from "./schema";
import { newId } from "./ids";

export interface BlockMeta {
  type: BlockType;
  label: string;
  /** Mono glyph shown in block chips (from the design system). */
  glyph: string;
  group: "Text" | "Choice" | "Rating" | "Other";
  description: string;
}

export const BLOCK_META: readonly BlockMeta[] = [
  { type: "short_text", label: "Short text", glyph: "Aa", group: "Text", description: "A name, a title, one line" },
  { type: "long_text", label: "Long text", glyph: "¶", group: "Text", description: "Paragraphs and comments" },
  { type: "email", label: "Email", glyph: "@", group: "Text", description: "Checked for a valid address" },
  { type: "phone", label: "Phone", glyph: "+1", group: "Text", description: "International format" },
  { type: "number", label: "Number", glyph: "#", group: "Text", description: "With optional min and max" },
  { type: "url", label: "Website", glyph: "↗", group: "Text", description: "An http or https link" },
  { type: "date", label: "Date", glyph: "31", group: "Text", description: "Day, month and year" },
  { type: "multiple_choice", label: "Multiple choice", glyph: "◉", group: "Choice", description: "One or several options" },
  { type: "dropdown", label: "Dropdown", glyph: "▾", group: "Choice", description: "Long lists, with search" },
  { type: "yes_no", label: "Yes / No", glyph: "Y/N", group: "Choice", description: "A single yes or no" },
  { type: "rating", label: "Rating", glyph: "★", group: "Rating", description: "Stars, hearts or thumbs" },
  { type: "scale", label: "Scale / NPS", glyph: "0–10", group: "Rating", description: "A numbered scale" },
  { type: "file_upload", label: "File upload", glyph: "↑", group: "Other", description: "Documents and images" },
  { type: "statement", label: "Text block", glyph: "T", group: "Other", description: "Information, no answer" },
];

export function blockMeta(type: BlockType): BlockMeta {
  return BLOCK_META.find((m) => m.type === type)!;
}

/** A new block of `type` with sensible defaults and fresh ids. */
export function createBlock(type: BlockType, title = ""): Block {
  const base = { id: newId(), title, required: false };
  switch (type) {
    case "multiple_choice":
    case "dropdown":
      return blockSchema.parse({
        ...base,
        type,
        options: [
          { id: newId(), label: "Option 1" },
          { id: newId(), label: "Option 2" },
        ],
      });
    case "statement":
      return blockSchema.parse({ ...base, type, buttonLabel: "Continue" });
    default:
      return blockSchema.parse({ ...base, type });
  }
}

/** Copies a block with new ids for the block and its options. */
export function duplicateBlock(block: Block): Block {
  const copy = structuredClone(block);
  copy.id = newId();
  if (copy.type === "multiple_choice" || copy.type === "dropdown") {
    copy.options = copy.options.map((o) => ({ ...o, id: newId() }));
  }
  return copy;
}

/**
 * Changes a block's type, keeping what both types share (title, description,
 * required, media) and options when moving between choice types.
 */
export function changeBlockType(block: Block, type: BlockType): Block {
  if (block.type === type) return block;
  const next = createBlock(type, block.title);
  const shared = { id: block.id, description: block.description, required: block.required, media: block.media, mediaPosition: block.mediaPosition };
  const options =
    (block.type === "multiple_choice" || block.type === "dropdown") && (type === "multiple_choice" || type === "dropdown")
      ? { options: block.options }
      : {};
  return blockSchema.parse({ ...next, ...shared, ...options, ...(type === "statement" ? { required: false } : {}) });
}

export const OPERATOR_LABELS: Record<Operator, string> = {
  equals: "is",
  not_equals: "is not",
  contains: "contains",
  not_contains: "does not contain",
  gt: "is greater than",
  gte: "is at least",
  lt: "is less than",
  lte: "is at most",
  is_empty: "is empty",
  is_filled: "is answered",
};

/** Operators that make sense for a block type (or a variable, when `type` is "variable"). */
export function operatorsFor(type: BlockType | "variable" | "hidden"): Operator[] {
  switch (type) {
    case "number":
    case "rating":
    case "scale":
    case "variable":
      return ["equals", "not_equals", "gt", "gte", "lt", "lte", "is_empty", "is_filled"];
    case "date":
      return ["equals", "not_equals", "gt", "lt", "is_empty", "is_filled"];
    case "multiple_choice":
      return ["contains", "not_contains", "is_empty", "is_filled"];
    case "dropdown":
    case "yes_no":
      return ["equals", "not_equals", "is_empty", "is_filled"];
    case "file_upload":
      return ["is_empty", "is_filled"];
    default:
      return ["equals", "not_equals", "contains", "not_contains", "is_empty", "is_filled"];
  }
}
