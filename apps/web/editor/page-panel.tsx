"use client";

import { Segmented } from "@/components/ui/segmented";
import { useEditor } from "./context";
import { FocalThumbnail } from "./focal-thumbnail";
import { FieldRow, Section, inputClass } from "./panel-ui";
import { UploadButton } from "./upload-button";

const IMAGE_TYPES = "image/png,image/jpeg,image/webp,image/avif";

/** Classic page options: question style and a cover photo filling one half. */
export function PagePanel() {
  const doc = useEditor((s) => s.doc);
  const apply = useEditor((s) => s.apply);
  if (doc.layout !== "classic") return null;
  const page = doc.page ?? { style: "questions" as const };
  const cover = page.cover;
  return (
    <Section title="Page">
      <Segmented
        label="Questions"
        value={page.style}
        onChange={(v) => apply((d) => void (d.page = { ...d.page, style: v }))}
        options={[
          { value: "questions", label: "Numbered" },
          { value: "compact", label: "Compact" },
        ]}
      />
      {cover ? (
        <div className="flex flex-col gap-2" data-testid="cover-panel">
          <FocalThumbnail
            src={cover.media.url}
            alt="Cover photo"
            focal={cover.focalPoint ?? [0.5, 0.5]}
            onChange={(focal) => apply((d) => void (d.page.cover && (d.page.cover.focalPoint = focal)), "cover-focal")}
          />
          <span className="flex gap-1">
            <UploadButton accept={IMAGE_TYPES} label="Replace" onUploaded={(m) => apply((d) => void (d.page.cover && (d.page.cover.media = { type: "image", url: m.url })))} />
            <button type="button" className="h-8 rounded-control px-2 text-ui text-ink-2 hover:bg-quiet-hover hover:text-ink" onClick={() => apply((d) => void (d.page = { ...d.page, cover: undefined }))}>
              Remove
            </button>
          </span>
          <Segmented
            label="Photo side"
            value={cover.side}
            onChange={(v) => apply((d) => void (d.page.cover && (d.page.cover.side = v)))}
            options={[
              { value: "left", label: "Left" },
              { value: "right", label: "Right" },
            ]}
          />
          <FieldRow label="Describe the photo (for screen readers)">
            {(id) => <input id={id} className={inputClass} value={cover.media.alt ?? ""} onChange={(e) => apply((d) => void (d.page.cover && (d.page.cover.media.alt = e.target.value || undefined)), "cover-alt")} />}
          </FieldRow>
        </div>
      ) : (
        <FieldRow label="Cover photo">
          {() => (
            <UploadButton
              accept={IMAGE_TYPES}
              label="Add cover photo"
              onUploaded={(m) => apply((d) => void (d.page = { ...d.page, cover: { media: { type: "image", url: m.url }, side: "left" } }))}
            />
          )}
        </FieldRow>
      )}
    </Section>
  );
}
