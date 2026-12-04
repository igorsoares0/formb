"use client";

import { useState, useTransition } from "react";
import { LOCALES } from "@formline/form-core";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { updateFormSettingsAction } from "@/app/(app)/forms/actions";
import { useEditor } from "./context";
import { BrandingSection, NotificationsSection, WebhookSection } from "./integrations-panel";
import { FieldRow, Section, ToggleRow, inputClass } from "./panel-ui";

const LOCALE_LABELS: Record<(typeof LOCALES)[number], string> = { en: "English", pt: "Português", es: "Español" };

interface SettingsPanelProps {
  formId: string;
  closesAt: string | null;
  responseLimit: number | null;
  notifications: { notifyOwner: boolean; confirmRespondent: boolean };
  showBadge: boolean;
  isPro: boolean;
}

export function SettingsPanel({ formId, closesAt, responseLimit, notifications, showBadge, isPro }: SettingsPanelProps) {
  const settings = useEditor((s) => s.doc.settings);
  const hasEmailBlock = useEditor((s) => s.doc.blocks.some((b) => b.type === "email"));
  const apply = useEditor((s) => s.apply);
  return (
    <>
      <Section title="Respondent experience">
        <ToggleRow label="Progress bar" checked={settings.showProgress} onChange={(v) => apply((d) => void (d.settings.showProgress = v))} />
        <ToggleRow label="Back button" checked={settings.allowBack} onChange={(v) => apply((d) => void (d.settings.allowBack = v))} />
        <FieldRow label="Form language (buttons, errors, keys)">
          {(id) => (
            <Select id={id} value={settings.locale} onChange={(e) => apply((d) => void (d.settings.locale = e.target.value as typeof settings.locale))}>
              {LOCALES.map((l) => (
                <option key={l} value={l}>
                  {LOCALE_LABELS[l]}
                </option>
              ))}
            </Select>
          )}
        </FieldRow>
        <FieldRow label="Message when the form is closed">
          {(id) => (
            <textarea
              id={id}
              rows={2}
              className="w-full rounded-control border border-field-line bg-surface px-2.5 py-1.5 text-ui input-focus"
              placeholder="It's no longer accepting responses."
              value={settings.closedMessage ?? ""}
              onChange={(e) => apply((d) => void (d.settings.closedMessage = e.target.value || undefined), "closed-message")}
            />
          )}
        </FieldRow>
      </Section>
      <ClosingSettings formId={formId} closesAt={closesAt} responseLimit={responseLimit} />
      <NotificationsSection formId={formId} initial={notifications} isPro={isPro} hasEmailBlock={hasEmailBlock} />
      <BrandingSection formId={formId} initialShowBadge={showBadge} isPro={isPro} />
      <WebhookSection formId={formId} />
    </>
  );
}

/** Closing date and response limit live on the form record, not in the document. */
export function ClosingSettings({ formId, closesAt, responseLimit }: { formId: string; closesAt: string | null; responseLimit: number | null }) {
  const toast = useToast();
  const [closing, setClosing] = useState(closesAt ? toLocalInput(closesAt) : "");
  const [limit, setLimit] = useState(responseLimit ? String(responseLimit) : "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <Section title="Closing & limits">
      <form
        className="flex flex-col gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          startTransition(async () => {
            const result = await updateFormSettingsAction(formId, {
              closesAt: closing ? new Date(closing).toISOString() : null,
              responseLimit: limit ? Number(limit) : null,
            });
            setError(result.ok ? null : result.error);
            if (result.ok) toast("Closing and limits saved");
          });
        }}
      >
        <FieldRow label="Close on">{(id) => <input id={id} type="datetime-local" className={inputClass} value={closing} onChange={(e) => setClosing(e.target.value)} />}</FieldRow>
        <FieldRow label="Response limit">
          {(id) => <input id={id} inputMode="numeric" className={inputClass} value={limit} placeholder="No limit" onChange={(e) => setLimit(e.target.value.replace(/\D/g, ""))} />}
        </FieldRow>
        {error ? (
          <p className="text-[12px] text-error" role="alert">
            {error}
          </p>
        ) : null}
        <Button type="submit" size="sm" disabled={pending} className="self-start">
          Save closing & limits
        </Button>
      </form>
    </Section>
  );
}

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
