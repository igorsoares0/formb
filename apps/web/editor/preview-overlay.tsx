"use client";

import { useState } from "react";
import type { FormDocument } from "@formline/form-core";
import { FormRenderer } from "@formline/renderer";
import { Segmented } from "@/components/ui/segmented";
import { CloseIcon } from "./icons";

/** Full-screen "test as respondent": real renderer, nothing is recorded. */
export function PreviewOverlay({ doc, onClose, brandName }: { doc: FormDocument; onClose: () => void; brandName?: string | null }) {
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [run, setRun] = useState(0);
  return (
    <div role="dialog" aria-modal="true" aria-label="Preview" className="fixed inset-0 z-50 flex flex-col bg-sunken" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div className="flex h-[52px] shrink-0 items-center justify-between border-b border-rule bg-panel px-4">
        <span className="text-ui font-medium">Preview · test mode</span>
        <div className="flex items-center gap-2">
          <Segmented
            label="Preview device"
            value={device}
            onChange={setDevice}
            options={[
              { value: "desktop", label: "Desktop" },
              { value: "mobile", label: "Mobile" },
            ]}
          />
          <button type="button" aria-label="Close preview" className="grid size-8 place-items-center rounded-control hover:bg-quiet-hover" onClick={onClose} autoFocus>
            <CloseIcon />
          </button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 justify-center overflow-auto p-6">
        <div className="overflow-auto rounded-card shadow-float" style={{ width: device === "mobile" ? 390 : "100%", maxWidth: 1280, height: device === "mobile" ? 780 : "100%" }}>
          <FormRenderer key={`${run}:${device}`} form={doc} mode="test" brand={brandName ? { name: brandName } : undefined} callbacks={{
              onRestart: () => setRun((r) => r + 1),
              // Test mode never stores files: pretend the upload worked.
              onUpload: async (_block, file) => ({ id: `test-${file.name}`, name: file.name }),
            }} style={{ minHeight: "100%" }} />
        </div>
      </div>
    </div>
  );
}
