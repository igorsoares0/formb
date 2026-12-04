import { formSchema, isInputBlock, type FormDocument } from "./schema";
import { parseRef } from "./refs";
import { extractRecallRefs } from "./recall";

export interface FormIssue {
  /** Dotted path into the document, e.g. "logic.2.jumpTo". */
  path: string;
  message: string;
}

export type FormValidation = { ok: true; form: FormDocument } | { ok: false; issues: FormIssue[] };

/**
 * Validates a form document: structure (Zod) and meaning (unique ids, existing
 * references, forward-only jumps). Runs on save, on publish and on AI output.
 */
export function validateForm(input: unknown): FormValidation {
  const parsed = formSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      issues: parsed.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
    };
  }
  const issues = checkSemantics(parsed.data);
  return issues.length === 0 ? { ok: true, form: parsed.data } : { ok: false, issues };
}

function checkSemantics(form: FormDocument): FormIssue[] {
  const issues: FormIssue[] = [];
  const add = (path: string, message: string) => issues.push({ path, message });

  // Blocks and endings share one id space because both can be jump targets.
  const targetIds = new Map<string, string>();
  form.blocks.forEach((block, i) => {
    if (targetIds.has(block.id)) add(`blocks.${i}.id`, `Duplicate id "${block.id}"`);
    targetIds.set(block.id, `blocks.${i}`);
  });
  form.endings.forEach((ending, i) => {
    if (targetIds.has(ending.id)) add(`endings.${i}.id`, `Duplicate id "${ending.id}"`);
    targetIds.set(ending.id, `endings.${i}`);
  });

  const blockIndex = new Map(form.blocks.map((b, i) => [b.id, i]));
  const endingIds = new Set(form.endings.map((e) => e.id));
  const variableIds = new Set<string>();
  form.variables.forEach((v, i) => {
    if (variableIds.has(v.id)) add(`variables.${i}.id`, `Duplicate variable "${v.id}"`);
    variableIds.add(v.id);
  });
  const hiddenNames = new Set<string>();
  form.hiddenFields.forEach((name, i) => {
    if (hiddenNames.has(name)) add(`hiddenFields.${i}`, `Duplicate hidden field "${name}"`);
    hiddenNames.add(name);
  });

  const refExists = (ref: string): string | null => {
    const parsed = parseRef(ref);
    if (parsed.kind === "var") return variableIds.has(parsed.id) ? null : `Unknown variable "${parsed.id}"`;
    if (parsed.kind === "hidden") return hiddenNames.has(parsed.name) ? null : `Unknown hidden field "${parsed.name}"`;
    const index = blockIndex.get(parsed.id);
    if (index === undefined) return `Unknown block "${parsed.id}"`;
    if (!isInputBlock(form.blocks[index]!)) return `Block "${parsed.id}" has no answer`;
    return null;
  };

  // Per-block option checks.
  form.blocks.forEach((block, i) => {
    if (block.type === "multiple_choice" || block.type === "dropdown") {
      const seen = new Set<string>();
      block.options.forEach((option, j) => {
        if (seen.has(option.id)) add(`blocks.${i}.options.${j}.id`, `Duplicate option id "${option.id}"`);
        seen.add(option.id);
      });
    }
    if (block.type === "multiple_choice") {
      const { minSelections: min, maxSelections: max } = block;
      if (min && max && min > max) add(`blocks.${i}.minSelections`, "Minimum selections is above the maximum");
      if (max && max > block.options.length) add(`blocks.${i}.maxSelections`, "Maximum selections exceeds the number of options");
    }
    if (block.type === "number" && block.min !== undefined && block.max !== undefined && block.min > block.max) {
      add(`blocks.${i}.min`, "Minimum is above the maximum");
    }
    if (block.type === "short_text" && block.minLength && block.maxLength && block.minLength > block.maxLength) {
      add(`blocks.${i}.minLength`, "Minimum length is above the maximum");
    }
  });

  // Logic rules.
  const ruleIds = new Set<string>();
  form.logic.forEach((rule, i) => {
    if (ruleIds.has(rule.id)) add(`logic.${i}.id`, `Duplicate rule id "${rule.id}"`);
    ruleIds.add(rule.id);
    const fromIndex = blockIndex.get(rule.from);
    if (fromIndex === undefined) {
      add(`logic.${i}.from`, `Unknown block "${rule.from}"`);
      return;
    }
    rule.conditions.forEach((condition, j) => {
      const problem = refExists(condition.ref);
      if (problem) add(`logic.${i}.conditions.${j}.ref`, problem);
      const needsValue = condition.op !== "is_empty" && condition.op !== "is_filled";
      if (needsValue && condition.value === undefined) add(`logic.${i}.conditions.${j}.value`, "This condition needs a value");
    });
    rule.actions.forEach((action, j) => {
      if (!variableIds.has(action.variable)) add(`logic.${i}.actions.${j}.variable`, `Unknown variable "${action.variable}"`);
      if (typeof action.value === "object") {
        const problem = refExists(action.value.ref);
        if (problem) add(`logic.${i}.actions.${j}.value`, problem);
      }
    });
    if (rule.jumpTo !== undefined) {
      const targetIndex = blockIndex.get(rule.jumpTo);
      if (targetIndex === undefined && !endingIds.has(rule.jumpTo)) {
        add(`logic.${i}.jumpTo`, `Unknown jump target "${rule.jumpTo}"`);
      } else if (targetIndex !== undefined && targetIndex <= fromIndex) {
        add(`logic.${i}.jumpTo`, "Jumps only go forward; this one would create a loop");
      }
    }
  });

  // Recall tokens must point at something that exists.
  const checkRecall = (path: string, text: string | undefined) => {
    for (const ref of extractRecallRefs(text)) {
      const problem = refExists(ref.kind === "field" ? ref.id : `${ref.kind}:${ref.id}`);
      if (problem) add(path, `Recall: ${problem}`);
    }
  };
  if (form.welcome) {
    checkRecall("welcome.title", form.welcome.title);
    checkRecall("welcome.description", form.welcome.description);
  }
  form.blocks.forEach((block, i) => {
    checkRecall(`blocks.${i}.title`, block.title);
    checkRecall(`blocks.${i}.description`, block.description);
  });
  form.endings.forEach((ending, i) => {
    checkRecall(`endings.${i}.title`, ending.title);
    checkRecall(`endings.${i}.description`, ending.description);
  });

  return issues;
}
