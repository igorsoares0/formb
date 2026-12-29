import type { FormDocument } from "./schema";
import { findSensitiveBlocks } from "./moderation";
import { getThemePreset } from "./themes";
import type { FormIssue } from "./validate-form";

export type PlanId = "FREE" | "PRO";

export interface PlanLimits {
  proThemes: boolean;
  customTheme: boolean;
  removeBadge: boolean;
  uploadMbPerFile: number;
  storageGb: number;
  members: number;
  aiGenerationsPerMonth: number;
  partialResponses: boolean;
  /** Response emails per workspace and UTC day, so a flooded form does not flood an inbox. */
  notificationEmailsPerDay: number;
  /** Copies of answers per workspace and UTC day. They go to addresses nobody has confirmed. */
  confirmationEmailsPerDay: number;
}

/** Numbers from the MVP spec ("Planos, limites e cobrança"). */
export const PLAN_LIMITS: Record<PlanId, PlanLimits> = {
  FREE: { proThemes: false, customTheme: false, removeBadge: false, uploadMbPerFile: 10, storageGb: 1, members: 1, aiGenerationsPerMonth: 5, partialResponses: false, notificationEmailsPerDay: 200, confirmationEmailsPerDay: 0 },
  PRO: { proThemes: true, customTheme: true, removeBadge: true, uploadMbPerFile: 1024, storageGb: 50, members: 3, aiGenerationsPerMonth: 50, partialResponses: true, notificationEmailsPerDay: 1000, confirmationEmailsPerDay: 500 },
};

/** True when the form's theme differs from the curated preset it is based on. */
export function isThemeCustomized(form: FormDocument): boolean {
  const preset = getThemePreset(form.theme.id);
  if (!preset) return true;
  const { default: _d, proposed: _p, note: _n, ...base } = preset;
  const { logo: _logo, ...theme } = form.theme;
  return JSON.stringify(sortKeys(theme)) !== JSON.stringify(sortKeys(base)) || Boolean(form.theme.logo);
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, v]) => v !== undefined)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [k, sortKeys(v)]),
    );
  }
  return value;
}

/** Features the form uses that the plan does not include. */
export function checkPlanFeatures(form: FormDocument, plan: PlanId): FormIssue[] {
  const limits = PLAN_LIMITS[plan];
  const issues: FormIssue[] = [];
  const preset = getThemePreset(form.theme.id);
  if (!limits.proThemes && (preset?.tier ?? form.theme.tier) === "pro") {
    issues.push({ path: "theme.id", message: `The ${form.theme.id} theme is part of Pro.` });
  }
  if (!limits.customTheme && isThemeCustomized(form)) {
    issues.push({ path: "theme", message: "Custom colours, fonts and logos are part of Pro." });
  }
  // Anti-abuse (spec): Free forms may not ask for passwords or card details.
  if (plan === "FREE") {
    for (const block of findSensitiveBlocks(form)) {
      const index = form.blocks.indexOf(block);
      issues.push({ path: `blocks.${index}.title`, message: `Question ${index + 1} asks for a password or card details, which Free forms can't collect.` });
    }
  }
  return issues;
}
