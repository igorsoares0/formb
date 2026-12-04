import type { AnswerValue, Answers, HiddenValues, Variables } from "./schema";

/** Everything logic and recall can read while a response is being filled in. */
export interface ResponseState {
  answers: Answers;
  variables: Variables;
  hidden: HiddenValues;
}

export type ParsedRef =
  | { kind: "field"; id: string }
  | { kind: "var"; id: string }
  | { kind: "hidden"; name: string };

/** Parses "blockId", "field:blockId", "var:id" or "hidden:name". */
export function parseRef(ref: string): ParsedRef {
  const colon = ref.indexOf(":");
  if (colon === -1) return { kind: "field", id: ref };
  const prefix = ref.slice(0, colon);
  const rest = ref.slice(colon + 1);
  if (prefix === "var") return { kind: "var", id: rest };
  if (prefix === "hidden") return { kind: "hidden", name: rest };
  return { kind: "field", id: rest };
}

export function resolveRef(ref: string, state: ResponseState): AnswerValue | undefined {
  const parsed = parseRef(ref);
  switch (parsed.kind) {
    case "field":
      return state.answers[parsed.id];
    case "var":
      return state.variables[parsed.id];
    case "hidden":
      return state.hidden[parsed.name];
  }
}

export function isEmptyValue(value: AnswerValue | undefined | null): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "number") return Number.isNaN(value);
  return false;
}

/** Numeric view of a value; NaN when it has none. */
export function toNumber(value: AnswerValue | undefined): number {
  if (typeof value === "number") return value;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (typeof value === "string" && value.trim() !== "") return Number(value);
  return Number.NaN;
}
