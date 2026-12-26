"use client";

import { useEffect } from "react";
import { StatusPage } from "@/components/status-page";
import { Button, buttonClass } from "@/components/ui/button";
import { errorDigest } from "@/lib/error-digest";
import { LEGAL } from "@/lib/legal";

/** Shown when a page fails to render; the root layout and its styles are still there. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = errorDigest(error);
  useEffect(() => console.error(error), [error]);
  return (
    <StatusPage
      title="Something went wrong"
      actions={
        <>
          <Button variant="primary" onClick={() => retry()}>
            Try again
          </Button>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full page load, in case the app itself is in a bad state */}
          <a href="/" className={buttonClass("secondary")}>
            Go to Formline
          </a>
        </>
      }
    >
      <p>
        This page couldn&apos;t load. Try again in a moment. If it keeps happening, write to{" "}
        <a href={`mailto:${LEGAL.supportEmail}`} className="text-ink underline underline-offset-2">
          {LEGAL.supportEmail}
        </a>
        .
      </p>
      {digest ? <p className="mt-3 font-mono text-[12px]">Error code: {digest}</p> : null}
    </StatusPage>
  );
}
