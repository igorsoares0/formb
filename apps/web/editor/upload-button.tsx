"use client";

import { useRef, useState } from "react";

export interface UploadedMedia {
  url: string;
  type: "image" | "video";
}

/** Uploads an image or video for the form (public bucket) and returns its URL. */
export function UploadButton({ onUploaded, accept = "image/png,image/jpeg,image/webp,image/gif,image/avif,video/mp4,video/webm", label = "Upload" }: { onUploaded: (media: UploadedMedia) => void; accept?: string; label?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/uploads/media", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: file.name, size: file.size, mime: file.type }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string; url: string; type: "image" | "video"; upload: { url: string; method: string; headers: Record<string, string> } };
      if (!res.ok) throw new Error(data.message ?? "Upload failed");
      const put = await fetch(data.upload.url, { method: data.upload.method, headers: data.upload.headers, body: file });
      if (!put.ok) throw new Error("Upload failed");
      onUploaded({ url: data.url, type: data.type });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <span className="flex flex-col gap-1">
      <button type="button" disabled={busy} onClick={() => input.current?.click()} className="h-8 shrink-0 rounded-control border border-control-line bg-surface px-3 text-ui hover:bg-menu-hover disabled:opacity-50">
        {busy ? "Uploading…" : label}
      </button>
      <input ref={input} type="file" accept={accept} className="sr-only" tabIndex={-1} aria-label={label} onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0])} />
      {error ? (
        <span role="alert" className="text-[11.5px] text-error">
          {error}
        </span>
      ) : null}
    </span>
  );
}
