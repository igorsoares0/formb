import type { FormDocument } from "./schema";
import { isInputBlock } from "./block-kinds";

export function countInputBlocks(form: FormDocument): number {
  return form.blocks.filter(isInputBlock).length;
}

/** Rough completion time shown on the welcome screen (about 12 seconds per question). */
export function estimateMinutes(form: FormDocument): number {
  return Math.max(1, Math.round((countInputBlocks(form) * 12) / 60));
}
