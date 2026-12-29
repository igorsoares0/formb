"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  deleteWebhookAction,
  getWebhookAction,
  rotateWebhookSecretAction,
  saveWebhookAction,
  sendTestWebhookAction,
  updateBadgeAction,
  updateNotificationsAction,
  type WebhookView,
} from "@/app/(app)/forms/integration-actions";
import { FieldRow, ProBadge, Section, ToggleRow, inputClass } from "./panel-ui";

const STATUS_STYLE = { SUCCEEDED: "text-green", FAILED: "text-error", PENDING: "text-warning" } as const;
const timeFormat = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

export function NotificationsSection({ formId, initial, isPro, hasEmailBlock }: { formId: string; initial: { notifyOwner: boolean; confirmRespondent: boolean }; isPro: boolean; hasEmailBlock: boolean }) {
  const toast = useToast();
  const [settings, setSettings] = useState(initial);
  const save = async (next: typeof settings) => {
    const previous = settings;
    setSettings(next);
    const result = await updateNotificationsAction(formId, next);
    if (!result.ok) {
      setSettings(previous);
      toast(result.error);
    }
  };
  return (
    <Section title="Notifications">
      <ToggleRow label="Email me each response" checked={settings.notifyOwner} onChange={(v) => void save({ ...settings, notifyOwner: v })} />
      <div className="flex items-center justify-between gap-2">
        <div className="flex-1">
          <ToggleRow
            label="Send respondents a copy"
            hint={hasEmailBlock ? "Goes to the first email answer, once a day per address." : "Add an Email block to use this."}
            checked={settings.confirmRespondent}
            onChange={(v) => (isPro ? void save({ ...settings, confirmRespondent: v }) : toast("Respondent confirmations are part of Pro."))}
          />
        </div>
        {!isPro ? <ProBadge /> : null}
      </div>
    </Section>
  );
}

export function WebhookSection({ formId }: { formId: string }) {
  const toast = useToast();
  const [webhook, setWebhook] = useState<WebhookView | null | undefined>(undefined);
  const [url, setUrl] = useState("");
  const [active, setActive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showSecret, setShowSecret] = useState(false);
  const [pending, startTransition] = useTransition();

  const apply = useCallback((view: WebhookView | null) => {
    setWebhook(view);
    if (view) {
      setUrl(view.url);
      setActive(view.active);
    }
  }, []);
  const load = useCallback(() => getWebhookAction(formId).then(apply), [formId, apply]);

  useEffect(() => {
    let cancelled = false;
    void getWebhookAction(formId).then((view) => {
      if (!cancelled) apply(view);
    });
    return () => {
      cancelled = true;
    };
  }, [formId, apply]);

  // Refresh the delivery history while anything is pending.
  useEffect(() => {
    if (!webhook?.deliveries.some((d) => d.status === "PENDING")) return;
    const timer = setInterval(() => void load(), 2000);
    return () => clearInterval(timer);
  }, [webhook, load]);

  const run = (action: () => Promise<{ ok: boolean; error?: string }>, message?: string) =>
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        setError(result.error ?? "Something went wrong");
        return;
      }
      setError(null);
      if (message) toast(message);
      await load();
    });

  if (webhook === undefined) return <Section title="Webhook"><p className="text-caption text-ink-3">Loading…</p></Section>;

  return (
    <Section title="Webhook">
      <p className="text-caption text-ink-2">We POST each completed response as JSON, signed with HMAC-SHA256 in the Formline-Signature header.</p>
      <form
        className="flex flex-col gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveWebhookAction(formId, { url, active }), "Webhook saved");
        }}
      >
        <FieldRow label="Endpoint URL">
          {(id) => <input id={id} className={inputClass} placeholder="https://example.com/hooks/formline" value={url} onChange={(e) => setUrl(e.target.value)} aria-invalid={error ? true : undefined} />}
        </FieldRow>
        {webhook ? <ToggleRow label="Active" checked={active} onChange={setActive} /> : null}
        {error ? (
          <p role="alert" className="text-[12px] text-error">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="sm" variant="primary" disabled={pending || !url}>
            {webhook ? "Save" : "Add webhook"}
          </Button>
          {webhook ? (
            <>
              <Button size="sm" disabled={pending} onClick={() => run(() => sendTestWebhookAction(formId), "Test sent")}>
                Send test
              </Button>
              <Button size="sm" variant="destructive" disabled={pending} onClick={() => run(() => deleteWebhookAction(formId), "Webhook removed")}>
                Remove
              </Button>
            </>
          ) : null}
        </div>
      </form>

      {webhook ? (
        <>
          <FieldRow label="Signing secret">
            {(id) => (
              <div className="flex gap-2">
                <input id={id} readOnly className={`${inputClass} font-mono text-[12px]`} value={showSecret ? webhook.secret : "whsec_••••••••••••••••"} />
                <Button size="sm" onClick={() => setShowSecret((v) => !v)}>
                  {showSecret ? "Hide" : "Reveal"}
                </Button>
              </div>
            )}
          </FieldRow>
          <button type="button" className="self-start text-caption text-ink-2 underline-offset-2 hover:underline" onClick={() => run(() => rotateWebhookSecretAction(formId), "New secret generated")}>
            Rotate secret
          </button>
          <div>
            <h4 className="mb-1.5 text-[12px] font-medium text-body">Recent deliveries</h4>
            {webhook.deliveries.length === 0 ? (
              <p className="text-caption text-ink-3">None yet.</p>
            ) : (
              <ul className="flex flex-col gap-1" data-testid="webhook-deliveries">
                {webhook.deliveries.map((d) => (
                  <li key={d.id} className="grid grid-cols-[1fr_auto] gap-x-2 rounded-control bg-surface px-2.5 py-1.5 text-[12px]">
                    <span className={`font-medium ${STATUS_STYLE[d.status]}`}>
                      {d.status === "SUCCEEDED" ? "Delivered" : d.status === "FAILED" ? "Failed" : d.attempts > 0 ? "Retrying" : "Pending"}
                      {d.test ? <span className="ml-1 font-normal text-ink-3">· test</span> : null}
                    </span>
                    <span className="text-ink-3">{timeFormat.format(new Date(d.createdAt))}</span>
                    <span className="col-span-2 font-mono text-[11px] text-ink-3">
                      {d.lastStatusCode ? `HTTP ${d.lastStatusCode}` : (d.error ?? "—")}
                      {d.durationMs !== null ? ` · ${d.durationMs} ms` : ""} · attempt {Math.max(d.attempts, 1)}/5
                      {d.nextAttemptAt ? ` · next ${timeFormat.format(new Date(d.nextAttemptAt))}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      ) : null}
    </Section>
  );
}

export function BrandingSection({ formId, initialShowBadge, isPro }: { formId: string; initialShowBadge: boolean; isPro: boolean }) {
  const toast = useToast();
  const [showBadge, setShowBadge] = useState(initialShowBadge || !isPro);
  return (
    <Section title="Branding" action={isPro ? undefined : <ProBadge />}>
      <ToggleRow
        label="Show “Made with Formline”"
        hint={isPro ? "The badge in the footer of the public page." : "Remove the badge with Pro."}
        checked={showBadge}
        onChange={async (v) => {
          if (!isPro) {
            toast("Removing the badge is part of Pro.");
            return;
          }
          setShowBadge(v);
          const result = await updateBadgeAction(formId, v);
          if (!result.ok) {
            setShowBadge(!v);
            toast(result.error);
          }
        }}
      />
      {!isPro ? <UpgradeLink /> : null}
    </Section>
  );
}

export function UpgradeLink({ label = "Upgrade to Pro" }: { label?: string }) {
  return (
    <a href="/settings#billing" className="self-start text-caption font-medium text-green underline-offset-2 hover:underline">
      {label} →
    </a>
  );
}
