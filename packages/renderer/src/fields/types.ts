import type { AnswerValue, Block, BlockOf, BlockType, RespondentMessages } from "@formline/form-core/runtime";
import type { UploadedFile } from "../types";

export interface FieldProps<T extends BlockType = BlockType> {
  block: BlockOf<T>;
  value: AnswerValue | undefined;
  onChange: (value: AnswerValue | undefined) => void;
  /** Asks to move to the next step. `auto` marks an automatic advance after a pick. */
  onAdvance?: (options?: { auto?: boolean }) => void;
  error?: string | null;
  messages: RespondentMessages;
  layout: "conversational" | "classic";
  /** The step is on screen and owns keyboard shortcuts (conversational only). */
  active: boolean;
  ids: { input: string; label: string; error: string };
  onUpload?: (block: Block, file: File) => Promise<UploadedFile>;
}
