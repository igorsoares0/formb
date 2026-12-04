"use client";

import {
  OPERATOR_LABELS,
  blockMeta,
  isInputBlock,
  operatorsFor,
  parseRef,
  type Block,
  type Condition,
  type FormDocument,
  type LogicRule,
  type Operator,
} from "@formline/form-core";
import { useEditor } from "./context";
import { PlusIcon, TrashIcon, WarningIcon } from "./icons";
import { Section } from "./panel-ui";

const tokenClass =
  "max-w-[180px] truncate border-0 border-b border-dashed border-[#8A847A] bg-transparent px-px font-medium text-ink hover:bg-sunken focus:bg-sunken";

function refKind(doc: FormDocument, ref: string): Block["type"] | "variable" | "hidden" {
  const parsed = parseRef(ref);
  if (parsed.kind === "var") return "variable";
  if (parsed.kind === "hidden") return "hidden";
  return doc.blocks.find((b) => b.id === parsed.id)?.type ?? "short_text";
}

function ValueInput({ doc, condition, onChange }: { doc: FormDocument; condition: Condition; onChange: (value: Condition["value"]) => void }) {
  if (condition.op === "is_empty" || condition.op === "is_filled") return null;
  const parsed = parseRef(condition.ref);
  const block = parsed.kind === "field" ? doc.blocks.find((b) => b.id === parsed.id) : undefined;
  if (block && (block.type === "multiple_choice" || block.type === "dropdown")) {
    return (
      <select aria-label="Value" className={tokenClass} value={String(condition.value ?? "")} onChange={(e) => onChange(e.target.value)}>
        {block.options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label || o.id}
          </option>
        ))}
      </select>
    );
  }
  if (block?.type === "yes_no") {
    return (
      <select aria-label="Value" className={tokenClass} value={String(condition.value === true || condition.value === "true")} onChange={(e) => onChange(e.target.value === "true")}>
        <option value="true">Yes</option>
        <option value="false">No</option>
      </select>
    );
  }
  const kind = refKind(doc, condition.ref);
  const numeric = kind === "number" || kind === "rating" || kind === "scale" || kind === "variable";
  return (
    <input
      aria-label="Value"
      type={numeric ? "number" : kind === "date" ? "date" : "text"}
      className={`${tokenClass} w-24`}
      value={condition.value === undefined ? "" : String(condition.value)}
      onChange={(e) => onChange(numeric ? (e.target.value === "" ? 0 : Number(e.target.value)) : e.target.value)}
    />
  );
}

function RuleCard({ doc, rule, blockIndex }: { doc: FormDocument; rule: LogicRule; blockIndex: number }) {
  const updateRule = useEditor((s) => s.updateRule);
  const removeRule = useEditor((s) => s.removeRule);
  const refs = [
    ...doc.blocks.slice(0, blockIndex + 1).filter(isInputBlock).map((b) => ({ value: b.id, label: b.title || blockMeta(b.type).label })),
    ...doc.variables.map((v) => ({ value: `var:${v.id}`, label: `${v.name || v.id} (variable)` })),
    ...doc.hiddenFields.map((h) => ({ value: `hidden:${h}`, label: `${h} (hidden)` })),
  ];
  const targets = [
    ...doc.blocks.slice(blockIndex + 1).map((b, i) => ({ value: b.id, label: `${String(blockIndex + i + 2).padStart(2, "0")} ${b.title || blockMeta(b.type).label}` })),
    ...doc.endings.map((e) => ({ value: e.id, label: `Ending: ${e.title || e.id}` })),
  ];

  const defaultCondition = (): Condition => {
    const first = refs[0];
    return { ref: first?.value ?? "", op: first ? operatorsFor(refKind(doc, first.value))[0]! : "is_filled", value: "" };
  };

  return (
    <div className="rounded-card border border-rule bg-surface p-3 text-ui leading-[2]">
      {rule.conditions.length === 0 ? (
        <span>Always</span>
      ) : (
        rule.conditions.map((condition, i) => {
          const operators = operatorsFor(refKind(doc, condition.ref));
          return (
            <div key={i} className="flex flex-wrap items-center gap-x-1.5">
              {i === 0 ? (
                <span>If</span>
              ) : (
                <select
                  aria-label="Match all or any"
                  className={tokenClass}
                  value={rule.match}
                  onChange={(e) => updateRule(rule.id, (r) => void (r.match = e.target.value as "all" | "any"))}
                >
                  <option value="all">and</option>
                  <option value="any">or</option>
                </select>
              )}
              <select
                aria-label="Answer to check"
                className={tokenClass}
                value={condition.ref}
                onChange={(e) =>
                  updateRule(rule.id, (r) => {
                    const ops = operatorsFor(refKind(doc, e.target.value));
                    r.conditions[i] = { ref: e.target.value, op: ops.includes(condition.op) ? condition.op : ops[0]!, value: undefined };
                  })
                }
              >
                {refs.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label.slice(0, 50)}
                  </option>
                ))}
              </select>
              <select aria-label="Comparison" className={tokenClass} value={condition.op} onChange={(e) => updateRule(rule.id, (r) => void (r.conditions[i]!.op = e.target.value as Operator))}>
                {operators.map((op) => (
                  <option key={op} value={op}>
                    {OPERATOR_LABELS[op]}
                  </option>
                ))}
              </select>
              <ValueInput doc={doc} condition={condition} onChange={(value) => updateRule(rule.id, (r) => void (r.conditions[i]!.value = value))} />
              {rule.conditions.length > 1 ? (
                <button type="button" aria-label="Remove condition" className="text-ink-3 hover:text-error" onClick={() => updateRule(rule.id, (r) => void r.conditions.splice(i, 1))}>
                  ×
                </button>
              ) : null}
            </div>
          );
        })
      )}
      {refs.length > 0 ? (
        <button type="button" className="text-caption text-ink-2 hover:text-ink" onClick={() => updateRule(rule.id, (r) => void r.conditions.push(defaultCondition()))}>
          + condition
        </button>
      ) : null}

      {rule.actions.map((action, i) => (
        <div key={i} className="flex flex-wrap items-center gap-x-1.5">
          <span>then</span>
          <select aria-label="Action" className={tokenClass} value={action.type} onChange={(e) => updateRule(rule.id, (r) => void (r.actions[i]!.type = e.target.value as "add"))}>
            <option value="add">add</option>
            <option value="subtract">subtract</option>
            <option value="set">set to</option>
          </select>
          <input
            aria-label="Amount"
            type="number"
            className={`${tokenClass} w-20`}
            value={typeof action.value === "number" ? action.value : 0}
            onChange={(e) => updateRule(rule.id, (r) => void (r.actions[i]!.value = Number(e.target.value) || 0))}
          />
          <span>{action.type === "set" ? "for" : action.type === "add" ? "to" : "from"}</span>
          <select aria-label="Variable" className={tokenClass} value={action.variable} onChange={(e) => updateRule(rule.id, (r) => void (r.actions[i]!.variable = e.target.value))}>
            {doc.variables.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name || v.id}
              </option>
            ))}
          </select>
          <button type="button" aria-label="Remove action" className="text-ink-3 hover:text-error" onClick={() => updateRule(rule.id, (r) => void r.actions.splice(i, 1))}>
            ×
          </button>
        </div>
      ))}
      {doc.variables.length > 0 ? (
        <button
          type="button"
          className="mr-3 text-caption text-ink-2 hover:text-ink"
          onClick={() => updateRule(rule.id, (r) => void r.actions.push({ type: "add", variable: doc.variables[0]!.id, value: 1 }))}
        >
          + calculation
        </button>
      ) : null}

      <div className="flex flex-wrap items-center gap-x-1.5">
        <span>{rule.conditions.length === 0 ? "jump to" : ", jump to"}</span>
        <select
          aria-label="Jump to"
          className={tokenClass}
          value={rule.jumpTo ?? ""}
          onChange={(e) => updateRule(rule.id, (r) => void (e.target.value ? (r.jumpTo = e.target.value) : delete r.jumpTo))}
        >
          <option value="">the next block</option>
          {targets.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label.slice(0, 50)}
            </option>
          ))}
        </select>
        <button type="button" aria-label="Delete rule" className="ml-auto text-ink-3 hover:text-error" onClick={() => removeRule(rule.id)}>
          <TrashIcon size={14} />
        </button>
      </div>
    </div>
  );
}

export function LogicPanel({ blockId }: { blockId: string }) {
  const doc = useEditor((s) => s.doc);
  const addRule = useEditor((s) => s.addRule);
  const blockIndex = doc.blocks.findIndex((b) => b.id === blockId);
  const rules = doc.logic.filter((r) => r.from === blockId);
  const next = doc.blocks[blockIndex + 1];
  if (blockIndex === -1) return null;
  return (
    <>
      <Section title="Rules" action={<span className="text-[11.5px] text-ink-3">Run when leaving this block</span>}>
        {rules.length === 0 ? <p className="text-caption text-ink-2">No rules. Respondents go to the next block.</p> : null}
        {rules.map((rule) => (
          <RuleCard key={rule.id} doc={doc} rule={rule} blockIndex={blockIndex} />
        ))}
        <button type="button" className="flex items-center gap-1.5 self-start rounded-control px-2 py-1 text-ui hover:bg-quiet-hover" onClick={() => addRule(blockId)}>
          <PlusIcon size={14} /> Add rule
        </button>
        <p className="text-caption text-ink-2">
          Otherwise continue to{" "}
          <strong className="font-medium text-ink">{next ? `${String(blockIndex + 2).padStart(2, "0")} ${next.title || blockMeta(next.type).label}` : `the ending “${doc.endings[0]?.title}”`}</strong>
        </p>
      </Section>
      <Section>
        <p className="flex items-start gap-2 text-[11.5px] text-ink-3">
          <WarningIcon /> Jumps only go forward, so a form can never loop. Matching rules run in order; the first jump wins.
        </p>
      </Section>
    </>
  );
}
