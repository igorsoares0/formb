import { computePath, type Answers, type FormDocument } from "@formline/form-core";

export interface FunnelInput {
  status: "COMPLETED" | "PARTIAL";
  answers: Answers;
  hidden: Record<string, string>;
  lastBlockId: string | null;
  startedAt: Date;
  completedAt: Date | null;
}

export interface FunnelStep {
  key: string;
  label: string;
  number?: string;
  people: number;
  /** People who reached the previous step but not this one. */
  left: number;
  /** Shown only to some respondents because of logic. */
  conditional: boolean;
}

export interface Funnel {
  visits: number;
  started: number;
  completed: number;
  medianSeconds: number | null;
  steps: FunnelStep[];
}

/** Blocks a response reached: the logic path, cut at the last block for partial responses. */
export function reachedBlocks(form: FormDocument, response: FunnelInput): string[] {
  const path = computePath(form, { answers: response.answers, hidden: response.hidden }).visited;
  if (response.status === "COMPLETED") return path;
  const stop = response.lastBlockId ? path.indexOf(response.lastBlockId) : -1;
  if (stop >= 0) return path.slice(0, stop + 1);
  return path.filter((id) => response.answers[id] !== undefined);
}

export function computeFunnel(form: FormDocument, visits: number, responses: FunnelInput[]): Funnel {
  const reached = new Map<string, number>();
  const durations: number[] = [];
  let completed = 0;
  for (const response of responses) {
    for (const id of reachedBlocks(form, response)) reached.set(id, (reached.get(id) ?? 0) + 1);
    if (response.status === "COMPLETED") {
      completed += 1;
      if (response.completedAt) durations.push((response.completedAt.getTime() - response.startedAt.getTime()) / 1000);
    }
  }
  durations.sort((a, b) => a - b);
  const median = durations.length ? durations[Math.floor((durations.length - 1) / 2)]! : null;
  const started = responses.length;
  const opened = Math.max(visits, started);
  // A block that some completed respondents never saw was skipped by logic for them.
  const completedPaths = responses.filter((r) => r.status === "COMPLETED").map((r) => new Set(reachedBlocks(form, r)));

  const raw: Omit<FunnelStep, "left">[] = [
    { key: "opened", label: "Opened the form", people: opened, conditional: false },
    { key: "started", label: form.welcome ? `Pressed “${form.welcome.buttonLabel}”` : "Started answering", people: started, conditional: false },
    ...form.blocks.map((block, i) => ({
      key: block.id,
      number: String(i + 1).padStart(2, "0"),
      label: block.title || block.id,
      people: reached.get(block.id) ?? 0,
      conditional: completedPaths.some((p) => !p.has(block.id)),
    })),
    { key: "submitted", label: "Submitted", people: completed, conditional: false },
  ];
  let previous = raw[0]!.people;
  const steps = raw.map((step, i) => {
    const left = i === 0 || step.conditional ? 0 : Math.max(0, previous - step.people);
    if (!step.conditional) previous = step.people;
    return { ...step, left };
  });
  return { visits: opened, started, completed, medianSeconds: median, steps };
}
