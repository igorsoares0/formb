import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getMessages } from "@formline/form-core/runtime";
import { FormRenderer } from "../FormRenderer";
import type { RendererCallbacks, SubmitResult } from "../types";
import type { PublicPageData } from "./data";
import { getTurnstileToken } from "./turnstile";

type Props = PublicPageData;

interface Session {
  responseId: string;
  token: string;
}

async function postJson(url: string, body: unknown, init: { method?: string; token?: string } = {}) {
  const res = await fetch(url, {
    method: init.method ?? "POST",
    headers: { "content-type": "application/json", ...(init.token ? { "x-response-token": init.token } : {}) },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: res.ok, status: res.status, data };
}

/** Connects the renderer to the public API: start, partial saves, submit and reports. */
/** Tells the embedding page (formline embed script) about size changes and submissions. */
function postToHost(message: { type: "resize" | "submitted"; height?: number }) {
  if (window.parent !== window) window.parent.postMessage({ source: "formline", ...message }, "*");
}

export function PublicForm({ slug, form, hidden, showBadge, brand, turnstileSiteKey, apiBase, embed }: Props) {
  const base = `${apiBase ?? ""}/api/public/${encodeURIComponent(slug)}`;
  const session = useRef<Promise<Session | null> | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const messages = getMessages(form.settings.locale);

  // Inside an embed iframe, report the content height so the host can size the frame.
  useEffect(() => {
    if (!embed) return;
    const report = () => postToHost({ type: "resize", height: document.documentElement.scrollHeight });
    const observer = new ResizeObserver(report);
    observer.observe(document.body);
    report();
    return () => observer.disconnect();
  }, [embed]);

  // Count the visit for the funnel once the page is actually shown.
  useEffect(() => {
    navigator.sendBeacon?.(`${base}/visit`);
  }, [base]);

  const start = useCallback(() => {
    session.current ??= postJson(`${base}/start`, { hidden }).then(({ ok, data }) =>
      ok ? { responseId: String(data.responseId), token: String(data.token) } : null,
    );
    return session.current;
  }, [base, hidden]);

  const callbacks = useMemo<RendererCallbacks>(
    () => ({
      onStart: () => void start(),
      onProgress: ({ answers, lastBlockId }) => {
        void start().then((s) => {
          if (s) void postJson(`${base}/responses/${s.responseId}`, { answers, lastBlockId }, { method: "PATCH", token: s.token });
        });
      },
      onSubmit: async ({ answers, trap }): Promise<SubmitResult> => {
        const s = await start();
        if (!s) return { ok: false, message: messages.submitFailed };
        const turnstileToken = turnstileSiteKey ? await getTurnstileToken(turnstileSiteKey).catch(() => undefined) : undefined;
        const submit = (to: Session) => postJson(`${base}/responses/${to.responseId}/submit`, { answers, trap, turnstileToken }, { token: to.token });
        let { ok, status, data } = await submit(s);
        if (status === 404) {
          // The page stayed open so long that the unfinished response was deleted: send the answers as a new one.
          session.current = null;
          const renewed = await start();
          if (renewed) ({ ok, status, data } = await submit(renewed));
        }
        if (ok) {
          if (embed) postToHost({ type: "submitted" });
          return { ok: true, endingId: typeof data.endingId === "string" ? data.endingId : undefined };
        }
        return {
          ok: false,
          message: typeof data.message === "string" ? data.message : messages.submitFailed,
          errors: (data.errors as Record<string, string> | undefined) ?? undefined,
        };
      },
      onUpload: async (block, file) => {
        const s = await start();
        if (!s) throw new Error(messages.submitFailed);
        const { ok, data } = await postJson(
          `${base}/uploads`,
          { responseId: s.responseId, blockId: block.id, name: file.name, size: file.size, mime: file.type || "application/octet-stream" },
          { token: s.token },
        );
        if (!ok) throw new Error(typeof data.message === "string" ? data.message : messages.submitFailed);
        const upload = data.upload as { url: string; method: string; headers: Record<string, string> };
        const put = await fetch(upload.url, { method: upload.method, headers: upload.headers, body: file });
        if (!put.ok) throw new Error(messages.submitFailed);
        return { id: String(data.fileId), name: String(data.name) };
      },
      onReport: () => setReportOpen(true),
    }),
    [base, messages.submitFailed, start, turnstileSiteKey],
  );

  return (
    <>
      <FormRenderer form={form} hidden={hidden} showBadge={showBadge} brand={brand} callbacks={callbacks} />
      {reportOpen ? <ReportDialog base={base} onClose={() => setReportOpen(false)} /> : null}
    </>
  );
}

const REASONS = [
  { value: "phishing", label: "Phishing or asks for passwords" },
  { value: "spam", label: "Spam or scam" },
  { value: "abuse", label: "Hateful or abusive content" },
  { value: "other", label: "Something else" },
] as const;

function ReportDialog({ base, onClose }: { base: string; onClose: () => void }) {
  const [reason, setReason] = useState<string>("phishing");
  const [details, setDetails] = useState("");
  const [sent, setSent] = useState(false);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-title"
      style={{ position: "fixed", inset: 0, background: "rgba(36,32,26,.42)", display: "grid", placeItems: "center", zIndex: 50, padding: 16 }}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div style={{ background: "#fff", color: "#1C1B19", borderRadius: 14, padding: 24, width: "min(440px, 100%)", fontFamily: "var(--font-geist), system-ui, sans-serif", fontSize: 14 }}>
        <h2 id="report-title" style={{ margin: 0, fontFamily: "var(--font-newsreader), Georgia, serif", fontSize: 26, fontWeight: 400 }}>
          Report this form
        </h2>
        {sent ? (
          <>
            <p role="status">Thanks. Our team will review it.</p>
            <button type="button" onClick={onClose} autoFocus>
              Close
            </button>
          </>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await postJson(`${base}/report`, { reason, details });
              setSent(true);
            }}
          >
            <fieldset style={{ border: 0, padding: 0, margin: "16px 0" }}>
              <legend>What&apos;s wrong with it?</legend>
              {REASONS.map((r) => (
                <label key={r.value} style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <input type="radio" name="reason" value={r.value} checked={reason === r.value} onChange={() => setReason(r.value)} />
                  {r.label}
                </label>
              ))}
            </fieldset>
            <label style={{ display: "block" }}>
              Details (optional)
              <textarea value={details} onChange={(e) => setDetails(e.target.value)} maxLength={2000} rows={3} style={{ display: "block", width: "100%", marginTop: 6 }} />
            </label>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 16 }}>
              <button type="button" onClick={onClose}>
                Cancel
              </button>
              <button type="submit">Send report</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
