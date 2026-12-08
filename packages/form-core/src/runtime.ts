/**
 * Browser-safe subset of form-core: logic, answer validation, recall, messages and theme CSS.
 * It never imports Zod, so the public form bundle stays small. Validating whole documents
 * (validateForm, schemas, presets) stays on the main entry, which runs on the server and in the editor.
 */
export type * from "./schema";
export * from "./refs";
export * from "./logic";
export * from "./recall";
export * from "./answers";
export * from "./locales";
export * from "./theme-css";
export { isInputBlock } from "./block-kinds";
export { estimateMinutes, countInputBlocks } from "./stats";
