"use client";

import { useEffect, useState, useTransition } from "react";
import QRCode from "qrcode";
import type { FormIssue } from "@formline/form-core";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Segmented } from "@/components/ui/segmented";
import { useToast } from "@/components/ui/toast";
import { changeSlugAction } from "@/app/(app)/forms/actions";
import { ClosingSettings } from "./settings-panel";
import { CloseIcon, WarningIcon } from "./icons";

interface PublishDialogProps {
  open: boolean;
  onClose: () => void;
  formId: string;
  title: string;
  live: boolean;
  version: number | null;
  issues: FormIssue[];
  publicBase: string;
  slug: string;
  onSlugChange: (slug: string) => void;
  onUnpublish: () => void;
  closesAt: string | null;
  responseLimit: number | null;
  layout: "conversational" | "classic";
}

type Tab = "embed" | "qr" | "closing";

function download(name: string, href: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  a.click();
}

export function PublishDialog(props: PublishDialogProps) {
  const { open, onClose, formId, live, version, issues, publicBase, slug } = props;
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("embed");
  const [slugInput, setSlugInput] = useState(slug);
  const [slugError, setSlugError] = useState<string | null>(null);
  const [qr, setQr] = useState<{ png: string; svg: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const url = `${publicBase.replace(/\/$/, "")}/${slug}`;

  useEffect(() => {
    if (!open || tab !== "qr") return;
    let cancelled = false;
    void Promise.all([QRCode.toDataURL(url, { margin: 1, width: 512 }), QRCode.toString(url, { type: "svg", margin: 1 })]).then(([png, svg]) => {
      if (!cancelled) setQr({ png, svg });
    });
    return () => {
      cancelled = true;
    };
  }, [open, tab, url]);

  const [embedMode, setEmbedMode] = useState<"inline" | "popup">("inline");
  const scriptTag = `<script src="${new URL(publicBase).origin}/embed.js" data-base="${publicBase.replace(/\/$/, "")}" async></script>`;
  const safeTitle = props.title.replace(/[<>"&]/g, "");
  const embedCode =
    embedMode === "inline"
      ? `<div data-formline="${slug}" data-formline-height="${props.layout === "classic" ? "auto" : "560"}" data-formline-title="${safeTitle}"></div>\n${scriptTag}`
      : `<button type="button" data-formline-popup="${slug}">${safeTitle || "Open form"}</button>\n${scriptTag}`;

  return (
    <Dialog open={open} onClose={onClose} labelledBy="publish-title">
      <div className="flex items-start justify-between gap-4 border-b border-rule px-6 pt-5 pb-4">
        <div>
          <p className="flex items-center gap-2 text-caption text-ink-2">
            <span aria-hidden="true" className={`size-2 rounded-full ${live ? "bg-green" : "border border-ink-3"}`} />
            {live ? `Live · version ${version}` : "Not published"}
          </p>
          <h2 id="publish-title" className="mt-1 font-serif text-[30px] leading-tight">
            {issues.length > 0 ? "Almost there" : live ? "Your form is live" : "Publish your form"}
          </h2>
        </div>
        <button type="button" aria-label="Close" className="grid size-8 place-items-center rounded-control text-ink-2 hover:bg-quiet-hover" onClick={onClose}>
          <CloseIcon />
        </button>
      </div>

      {issues.length > 0 ? (
        <div className="border-b border-error-line bg-error-tint px-6 py-4 text-ui text-error" role="alert">
          <p className="flex items-center gap-2 font-medium">
            <WarningIcon /> Fix these before publishing
          </p>
          <ul className="mt-2 list-disc pl-5">
            {issues.slice(0, 20).map((issue, i) => (
              <li key={i}>{issue.message}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="px-6 py-5">
        <label htmlFor="public-slug" className="text-[12px] font-medium text-body">
          Public link
        </label>
        <form
          className="mt-1.5 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            startTransition(async () => {
              const result = await changeSlugAction(formId, slugInput);
              if (!result.ok) return setSlugError(result.error);
              setSlugError(null);
              props.onSlugChange(result.data.slug);
              toast("Link updated");
            });
          }}
        >
          <div className="flex h-11 flex-1 items-center overflow-hidden rounded-control border border-field-line bg-surface text-[15px] focus-within:border-green">
            <span className="pl-3 font-mono text-ink-3">{publicBase.replace(/^https?:\/\//, "").replace(/\/$/, "")}/</span>
            <input
              id="public-slug"
              className="h-full min-w-0 flex-1 bg-transparent pr-3 font-mono outline-none"
              value={slugInput}
              onChange={(e) => setSlugInput(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
              aria-invalid={slugError ? true : undefined}
              aria-describedby={slugError ? "slug-error" : undefined}
            />
          </div>
          {slugInput !== slug ? (
            <Button type="submit" disabled={pending} className="h-11">
              Save link
            </Button>
          ) : (
            <Button
              variant="primary"
              className="h-11"
              onClick={() => {
                void navigator.clipboard?.writeText(url);
                toast("Link copied");
              }}
            >
              Copy link
            </Button>
          )}
        </form>
        {slugError ? (
          <p id="slug-error" className="mt-1.5 text-[12px] text-error" role="alert">
            {slugError}
          </p>
        ) : null}
        {live ? (
          <a href={url} target="_blank" rel="noopener" className="mt-2 inline-block text-caption text-green underline-offset-2 hover:underline" data-testid="public-link">
            {url}
          </a>
        ) : null}
      </div>

      <div className="border-t border-rule px-6 pt-4">
        <Segmented
          label="Share options"
          value={tab}
          onChange={setTab}
          options={[
            { value: "embed", label: "Embed" },
            { value: "qr", label: "QR code" },
            { value: "closing", label: "Closing & limits" },
          ]}
        />
      </div>
      <div className="min-h-[200px] px-6 pt-4 pb-6">
        {tab === "embed" ? (
          <div className="flex flex-col gap-2">
            <Segmented
              label="Embed type"
              value={embedMode}
              onChange={setEmbedMode}
              options={[
                { value: "inline", label: "Inline" },
                { value: "popup", label: "Popup button" },
              ]}
            />
            <p className="text-caption text-ink-2">
              {embedMode === "inline"
                ? props.layout === "classic"
                  ? "Paste where the form should appear. Its height follows the content."
                  : "Paste where the form should appear. Conversational forms keep a fixed height; change data-formline-height to adjust."
                : "Paste anywhere: the button opens the form over your page. Style the button like any other."}
            </p>
            <pre className="overflow-auto rounded-menu bg-ink p-4 font-mono text-[12px] leading-relaxed text-paper">
              <code>{embedCode}</code>
            </pre>
            <Button
              size="sm"
              className="self-start"
              onClick={() => {
                void navigator.clipboard?.writeText(embedCode);
                toast("Embed code copied");
              }}
            >
              Copy code
            </Button>
          </div>
        ) : null}
        {tab === "qr" ? (
          <div className="flex items-center gap-6">
            {qr ? (
              // eslint-disable-next-line @next/next/no-img-element -- generated data URL
              <img src={qr.png} alt={`QR code for ${url}`} width={160} height={160} className="rounded-control border border-rule" />
            ) : (
              <div className="size-40 animate-pulse rounded-control bg-sunken" />
            )}
            <div className="flex flex-col gap-2">
              <Button size="sm" disabled={!qr} onClick={() => qr && download(`${slug}-qr.png`, qr.png)}>
                Download PNG
              </Button>
              <Button size="sm" disabled={!qr} onClick={() => qr && download(`${slug}-qr.svg`, `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qr.svg)}`)}>
                Download SVG
              </Button>
            </div>
          </div>
        ) : null}
        {tab === "closing" ? <ClosingSettings formId={formId} closesAt={props.closesAt} responseLimit={props.responseLimit} /> : null}
      </div>
      {live ? (
        <div className="flex justify-end border-t border-rule px-6 py-3">
          <Button variant="destructive" size="sm" onClick={props.onUnpublish}>
            Unpublish
          </Button>
        </div>
      ) : null}
    </Dialog>
  );
}
