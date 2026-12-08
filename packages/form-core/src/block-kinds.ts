import type { Block } from "./schema";

/** Blocks that only display content and never collect an answer. */
export function isInputBlock(block: Block): boolean {
  return block.type !== "statement";
}
