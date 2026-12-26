"use client";

import { useEffect } from "react";
import { errorDigest } from "@/lib/error-digest";

/** Last resort, when the root layout itself fails: no app styles or fonts are available here. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = errorDigest(error);
  useEffect(() => console.error(error), [error]);
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#FAF9F6", color: "#1C1B19", fontFamily: "system-ui, sans-serif" }}>
        <title>Something went wrong · Formline</title>
        <main style={{ maxWidth: 420, padding: 24, lineHeight: 1.5 }}>
          <h1 style={{ fontFamily: "Georgia, serif", fontWeight: 400, fontSize: 32, margin: 0 }}>Something went wrong</h1>
          <p>Formline couldn&apos;t load. Try again in a moment.</p>
          {digest ? <p style={{ fontFamily: "monospace", fontSize: 12 }}>Error code: {digest}</p> : null}
          <button type="button" onClick={() => retry()} style={{ font: "inherit", padding: "8px 14px", border: 0, borderRadius: 6, background: "#1C1B19", color: "#FFFFFF", cursor: "pointer" }}>
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
