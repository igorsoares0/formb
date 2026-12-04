import type { Action, AnswerValue, Condition, FormDocument, LogicRule, Variables } from "./schema";
import { isEmptyValue, resolveRef, toNumber, type ResponseState } from "./refs";

export type Destination = { type: "block"; id: string } | { type: "ending"; id: string };

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export function initialVariables(form: FormDocument): Variables {
  return Object.fromEntries(form.variables.map((v) => [v.id, v.initial]));
}

function normalizeText(value: unknown): string {
  return String(value).trim().toLowerCase();
}

function equalsValue(actual: AnswerValue, expected: Condition["value"]): boolean {
  if (expected === undefined) return false;
  if (Array.isArray(actual)) return actual.includes(String(expected));
  if (typeof actual === "boolean") {
    if (typeof expected === "boolean") return actual === expected;
    const text = normalizeText(expected);
    return actual ? text === "true" || text === "yes" : text === "false" || text === "no";
  }
  if (typeof actual === "number") return actual === toNumber(expected);
  return normalizeText(actual) === normalizeText(expected);
}

function containsValue(actual: AnswerValue, expected: Condition["value"]): boolean {
  if (expected === undefined) return false;
  if (Array.isArray(actual)) return actual.includes(String(expected));
  return normalizeText(actual).includes(normalizeText(expected));
}

/** Orders two values; NaN when they cannot be compared. */
function compareValues(actual: AnswerValue, expected: Condition["value"]): number {
  if (expected === undefined) return Number.NaN;
  if (typeof actual === "string" && typeof expected === "string" && DATE_ONLY.test(actual) && DATE_ONLY.test(expected)) {
    return actual < expected ? -1 : actual > expected ? 1 : 0;
  }
  const a = toNumber(actual);
  const b = toNumber(expected);
  if (Number.isNaN(a) || Number.isNaN(b)) return Number.NaN;
  return a - b;
}

export function evaluateCondition(condition: Condition, state: ResponseState): boolean {
  const actual = resolveRef(condition.ref, state);
  if (condition.op === "is_empty") return isEmptyValue(actual);
  if (condition.op === "is_filled") return !isEmptyValue(actual);
  if (actual === undefined || isEmptyValue(actual)) {
    // Negative operators hold for a missing answer; every other comparison fails.
    return condition.op === "not_equals" || condition.op === "not_contains";
  }
  switch (condition.op) {
    case "equals":
      return equalsValue(actual, condition.value);
    case "not_equals":
      return !equalsValue(actual, condition.value);
    case "contains":
      return containsValue(actual, condition.value);
    case "not_contains":
      return !containsValue(actual, condition.value);
    case "gt":
      return compareValues(actual, condition.value) > 0;
    case "gte":
      return compareValues(actual, condition.value) >= 0;
    case "lt":
      return compareValues(actual, condition.value) < 0;
    case "lte":
      return compareValues(actual, condition.value) <= 0;
  }
}

export function ruleMatches(rule: LogicRule, state: ResponseState): boolean {
  if (rule.conditions.length === 0) return true;
  return rule.match === "any"
    ? rule.conditions.some((c) => evaluateCondition(c, state))
    : rule.conditions.every((c) => evaluateCondition(c, state));
}

function applyAction(action: Action, variables: Variables, state: ResponseState): void {
  const operand = typeof action.value === "number" ? action.value : toNumber(resolveRef(action.value.ref, state));
  const amount = Number.isNaN(operand) ? 0 : operand;
  const current = variables[action.variable] ?? 0;
  if (action.type === "add") variables[action.variable] = current + amount;
  else if (action.type === "subtract") variables[action.variable] = current - amount;
  else variables[action.variable] = amount;
}

/** Where to go after `blockId` when no rule jumps. */
export function defaultNext(form: FormDocument, blockId: string): Destination {
  const index = form.blocks.findIndex((b) => b.id === blockId);
  const next = index === -1 ? undefined : form.blocks[index + 1];
  if (next) return { type: "block", id: next.id };
  return { type: "ending", id: form.endings[0]!.id };
}

export function resolveDestination(form: FormDocument, targetId: string): Destination | undefined {
  if (form.blocks.some((b) => b.id === targetId)) return { type: "block", id: targetId };
  if (form.endings.some((e) => e.id === targetId)) return { type: "ending", id: targetId };
  return undefined;
}

export interface ExitResult {
  variables: Variables;
  next: Destination;
}

/**
 * Runs the rules attached to `blockId` as the respondent leaves it.
 * Every matching rule applies its actions in order; the first matching jump wins.
 */
export function evaluateExit(form: FormDocument, state: ResponseState, blockId: string): ExitResult {
  const variables = { ...state.variables };
  let next: Destination | undefined;
  for (const rule of form.logic) {
    if (rule.from !== blockId) continue;
    // Conditions see the variables as updated by earlier rules on the same block.
    const current: ResponseState = { ...state, variables };
    if (!ruleMatches(rule, current)) continue;
    for (const action of rule.actions) applyAction(action, variables, current);
    if (!next && rule.jumpTo) next = resolveDestination(form, rule.jumpTo);
  }
  return { variables, next: next ?? defaultNext(form, blockId) };
}

export interface PathResult {
  /** Block ids the respondent passes through, in order. */
  visited: string[];
  variables: Variables;
  endingId: string;
}

/**
 * Replays the form from the first block using the given answers.
 * The server uses it to recompute variables and the ending (never trusting the client);
 * classic mode uses `visited` to decide which blocks are shown.
 */
export function computePath(
  form: FormDocument,
  state: Omit<ResponseState, "variables">,
): PathResult {
  let variables = initialVariables(form);
  const visited: string[] = [];
  const first = form.blocks[0];
  let current: Destination = first ? { type: "block", id: first.id } : { type: "ending", id: form.endings[0]!.id };
  // Jumps only go forward (enforced by validateForm), so the walk always terminates;
  // the guard protects against unvalidated documents.
  let guard = form.blocks.length + 1;
  while (current.type === "block" && guard-- > 0) {
    visited.push(current.id);
    const result = evaluateExit(form, { ...state, variables }, current.id);
    variables = result.variables;
    current = result.next;
  }
  const endingId = current.type === "ending" ? current.id : form.endings[0]!.id;
  return { visited, variables, endingId };
}
