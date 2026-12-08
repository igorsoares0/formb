import type { AnswerValue, Answers, Block, HiddenValues, Variables } from "@formline/form-core/runtime";

export type RendererMode = "live" | "preview" | "test";

export interface ProgressSnapshot {
  answers: Answers;
  variables: Variables;
  /** The block the respondent just reached. */
  lastBlockId: string;
}

export interface SubmitSnapshot {
  answers: Answers;
  variables: Variables;
  hidden: HiddenValues;
  endingId: string;
  /** Honeypot value; real people leave it empty. */
  trap: string;
}

export type SubmitResult =
  | { ok: true; endingId?: string }
  | { ok: false; message?: string; errors?: Record<string, string> };

export interface UploadedFile {
  id: string;
  name: string;
}

export interface RendererCallbacks {
  /** Called once, when the respondent starts (leaves the welcome screen or answers the first question). */
  onStart?: () => void | Promise<void>;
  /** Called after each step forward, for partial saves. */
  onProgress?: (snapshot: ProgressSnapshot) => void;
  /** Called when an ending is reached. The renderer shows the ending only after `ok: true`. */
  onSubmit?: (snapshot: SubmitSnapshot) => Promise<SubmitResult>;
  /** Uploads one file for a file_upload block. Without it, uploads are disabled. */
  onUpload?: (block: Block, file: File) => Promise<UploadedFile>;
  /** Opens the "report this form" flow. */
  onReport?: () => void;
  /** Test mode only: restart from the beginning. */
  onRestart?: () => void;
}

export interface Brand {
  name?: string;
  logo?: string;
}

export type { AnswerValue };
