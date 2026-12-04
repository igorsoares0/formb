"use client";

import { newId, type Block } from "@formline/form-core";
import { Segmented } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { useEditor } from "./context";
import { FieldRow, NumberInput, Section, ToggleRow, inputClass } from "./panel-ui";
import { UploadButton } from "./upload-button";

function BulkOptions({ block }: { block: Extract<Block, { type: "multiple_choice" | "dropdown" }> }) {
  const updateBlock = useEditor((s) => s.updateBlock);
  return (
    <FieldRow label="Options, one per line">
      {(id) => (
        <textarea
          id={id}
          rows={Math.min(10, block.options.length + 1)}
          className="w-full rounded-control border border-field-line bg-surface px-2.5 py-1.5 text-ui input-focus"
          value={block.options.map((o) => o.label).join("\n")}
          onChange={(e) =>
            updateBlock(
              block.id,
              (b) => {
                if (b.type !== "multiple_choice" && b.type !== "dropdown") return;
                const labels = e.target.value.split("\n").slice(0, 1000);
                // Keep option ids by position so logic that points at them survives edits.
                b.options = labels.map((label, i) => ({ id: b.options[i]?.id ?? newId(), label, image: b.options[i]?.image }));
                if (b.options.length === 0) b.options = [{ id: newId(), label: "" }];
              },
              `bulk:${block.id}`,
            )
          }
        />
      )}
    </FieldRow>
  );
}

function TypeSettings({ block }: { block: Block }) {
  const updateBlock = useEditor((s) => s.updateBlock);
  const set = (recipe: (b: Block) => void, key?: string) => updateBlock(block.id, recipe as never, key);

  switch (block.type) {
    case "short_text":
    case "long_text":
    case "email":
    case "phone":
    case "url":
    case "number":
    case "dropdown":
      return (
        <Section title="Answer">
          <FieldRow label="Placeholder">
            {(id) => (
              <input id={id} className={inputClass} value={block.placeholder ?? ""} onChange={(e) => set((b) => void ((b as { placeholder?: string }).placeholder = e.target.value || undefined), `ph:${block.id}`)} />
            )}
          </FieldRow>
          {block.type === "short_text" ? (
            <div className="grid grid-cols-2 gap-2">
              <FieldRow label="Min characters">{(id) => <NumberInput id={id} min={0} value={block.minLength} onChange={(v) => set((b) => void ((b as typeof block).minLength = v))} />}</FieldRow>
              <FieldRow label="Max characters">{(id) => <NumberInput id={id} min={1} value={block.maxLength} onChange={(v) => set((b) => void ((b as typeof block).maxLength = v))} />}</FieldRow>
            </div>
          ) : null}
          {block.type === "long_text" ? (
            <FieldRow label="Max characters">{(id) => <NumberInput id={id} min={1} value={block.maxLength} onChange={(v) => set((b) => void ((b as typeof block).maxLength = v))} />}</FieldRow>
          ) : null}
          {block.type === "number" ? (
            <div className="grid grid-cols-2 gap-2">
              <FieldRow label="Minimum">{(id) => <NumberInput id={id} value={block.min} onChange={(v) => set((b) => void ((b as typeof block).min = v))} />}</FieldRow>
              <FieldRow label="Maximum">{(id) => <NumberInput id={id} value={block.max} onChange={(v) => set((b) => void ((b as typeof block).max = v))} />}</FieldRow>
            </div>
          ) : null}
          {block.type === "dropdown" ? <BulkOptions block={block} /> : null}
        </Section>
      );
    case "multiple_choice":
      return (
        <Section title="Answers">
          <Segmented
            label="How many answers"
            value={block.multiple ? "several" : "one"}
            onChange={(v) => set((b) => void ((b as typeof block).multiple = v === "several"))}
            options={[
              { value: "one", label: "One" },
              { value: "several", label: "Several" },
            ]}
          />
          {block.multiple ? (
            <div className="grid grid-cols-2 gap-2">
              <FieldRow label="At least">{(id) => <NumberInput id={id} min={1} value={block.minSelections} onChange={(v) => set((b) => void ((b as typeof block).minSelections = v))} />}</FieldRow>
              <FieldRow label="At most">{(id) => <NumberInput id={id} min={1} value={block.maxSelections} onChange={(v) => set((b) => void ((b as typeof block).maxSelections = v))} />}</FieldRow>
            </div>
          ) : null}
          <ToggleRow label="Randomise order" checked={block.randomize} onChange={(v) => set((b) => void ((b as typeof block).randomize = v))} />
          <BulkOptions block={block} />
        </Section>
      );
    case "rating":
      return (
        <Section title="Rating">
          <FieldRow label="Steps">
            {(id) => (
              <Select id={id} value={block.steps} onChange={(e) => set((b) => void ((b as typeof block).steps = Number(e.target.value)))}>
                {[3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </Select>
            )}
          </FieldRow>
          <Segmented
            label="Icon"
            value={block.icon}
            onChange={(v) => set((b) => void ((b as typeof block).icon = v))}
            options={[
              { value: "star", label: "Star" },
              { value: "heart", label: "Heart" },
              { value: "thumb", label: "Thumb" },
            ]}
          />
        </Section>
      );
    case "scale":
      return (
        <Section title="Scale">
          <div className="grid grid-cols-2 gap-2">
            <FieldRow label="Starts at">
              {(id) => (
                <Select id={id} value={block.start} onChange={(e) => set((b) => void ((b as typeof block).start = Number(e.target.value) as 0 | 1))}>
                  <option value={0}>0</option>
                  <option value={1}>1</option>
                </Select>
              )}
            </FieldRow>
            <FieldRow label="Ends at">
              {(id) => (
                <Select id={id} value={block.end} onChange={(e) => set((b) => void ((b as typeof block).end = Number(e.target.value)))}>
                  {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </Select>
              )}
            </FieldRow>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <FieldRow label="Left label">
              {(id) => <input id={id} className={inputClass} value={block.labels?.start ?? ""} onChange={(e) => set((b) => void ((b as typeof block).labels = { ...(b as typeof block).labels, start: e.target.value || undefined }), `ls:${block.id}`)} />}
            </FieldRow>
            <FieldRow label="Right label">
              {(id) => <input id={id} className={inputClass} value={block.labels?.end ?? ""} onChange={(e) => set((b) => void ((b as typeof block).labels = { ...(b as typeof block).labels, end: e.target.value || undefined }), `le:${block.id}`)} />}
            </FieldRow>
          </div>
        </Section>
      );
    case "file_upload":
      return (
        <Section title="Files">
          <FieldRow label="Accepted types (e.g. image/*, .pdf)">
            {(id) => (
              <input
                id={id}
                className={inputClass}
                value={block.accept.join(", ")}
                placeholder="Any file"
                onChange={(e) => set((b) => void ((b as typeof block).accept = e.target.value.split(",").map((s) => s.trim()).filter(Boolean)), `accept:${block.id}`)}
              />
            )}
          </FieldRow>
          <div className="grid grid-cols-2 gap-2">
            <FieldRow label="Max size (MB)">{(id) => <NumberInput id={id} min={1} max={1024} value={block.maxSizeMb} placeholder="Plan limit" onChange={(v) => set((b) => void ((b as typeof block).maxSizeMb = v))} />}</FieldRow>
            <FieldRow label="Max files">{(id) => <NumberInput id={id} min={1} max={10} value={block.maxFiles} onChange={(v) => set((b) => void ((b as typeof block).maxFiles = v ?? 1))} />}</FieldRow>
          </div>
          <p className="text-[11.5px] text-ink-3">Free plan: 10 MB per file. Pro: 1 GB.</p>
        </Section>
      );
    default:
      return null;
  }
}

function MediaSettings({ block }: { block: Block }) {
  const updateBlock = useEditor((s) => s.updateBlock);
  const media = block.media;
  return (
    <Section title="Media">
      <FieldRow label="Image or video">
        {(id) => (
          <div className="flex items-start gap-2">
          <input
            id={id}
            className={inputClass}
            placeholder="https://…"
            value={media?.url ?? ""}
            onChange={(e) =>
              updateBlock(
                block.id,
                (b) => {
                  const url = e.target.value.trim();
                  if (!url) delete b.media;
                  else b.media = { type: /youtu|vimeo|\.(mp4|webm|mov)(\?|$)/i.test(url) ? "video" : "image", url, alt: b.media?.alt };
                },
                `media:${block.id}`,
              )
            }
          />
          <UploadButton
            label="Upload"
            onUploaded={(m) => updateBlock(block.id, (b) => void (b.media = { type: m.type, url: m.url, alt: b.media?.alt }))}
          />
          </div>
        )}
      </FieldRow>
      {media ? (
        <>
          <FieldRow label="Alt text (describe the image)">
            {(id) => <input id={id} className={inputClass} value={media.alt ?? ""} onChange={(e) => updateBlock(block.id, (b) => void (b.media && (b.media.alt = e.target.value || undefined)), `alt:${block.id}`)} />}
          </FieldRow>
          <Segmented
            label="Media position"
            value={block.mediaPosition ?? "theme"}
            onChange={(v) => updateBlock(block.id, (b) => void (v === "theme" ? delete b.mediaPosition : (b.mediaPosition = v as "above" | "left" | "right")))}
            options={[
              { value: "theme", label: "Theme" },
              { value: "above", label: "Above" },
              { value: "left", label: "Left" },
              { value: "right", label: "Right" },
            ]}
          />
        </>
      ) : null}
    </Section>
  );
}

export function BlockInspector({ blockId }: { blockId: string }) {
  const block = useEditor((s) => s.doc.blocks.find((b) => b.id === blockId));
  const updateBlock = useEditor((s) => s.updateBlock);
  if (!block) return null;
  return (
    <>
      <Section title="Block">
        <FieldRow label="Block id (used in logic, recall and exports)">
          {(id) => <input id={id} className={`${inputClass} font-mono text-[12px]`} value={block.id} readOnly />}
        </FieldRow>
        {block.type !== "statement" ? (
          <ToggleRow label="Required" checked={block.required} onChange={(v) => updateBlock(block.id, (b) => void (b.required = v))} />
        ) : null}
      </Section>
      <TypeSettings block={block} />
      <MediaSettings block={block} />
    </>
  );
}

export function EndingInspector({ endingId }: { endingId: string }) {
  const ending = useEditor((s) => s.doc.endings.find((e) => e.id === endingId));
  const count = useEditor((s) => s.doc.endings.length);
  const updateEnding = useEditor((s) => s.updateEnding);
  const removeEnding = useEditor((s) => s.removeEnding);
  if (!ending) return null;
  return (
    <>
      <Section title="Ending">
        <FieldRow label="Redirect to a URL instead (optional)">
          {(id) => <input id={id} className={inputClass} placeholder="https://…" value={ending.redirectUrl ?? ""} onChange={(e) => updateEnding(endingId, (x) => void (x.redirectUrl = e.target.value.trim() || undefined), `redir:${endingId}`)} />}
        </FieldRow>
        <div className="grid grid-cols-2 gap-2">
          <FieldRow label="Button label">
            {(id) => (
              <input
                id={id}
                className={inputClass}
                value={ending.button?.label ?? ""}
                onChange={(e) => updateEnding(endingId, (x) => void (x.button = e.target.value ? { label: e.target.value, url: x.button?.url ?? "" } : undefined), `bl:${endingId}`)}
              />
            )}
          </FieldRow>
          <FieldRow label="Button link">
            {(id) => (
              <input
                id={id}
                className={inputClass}
                placeholder="https://…"
                value={ending.button?.url ?? ""}
                onChange={(e) => updateEnding(endingId, (x) => void (x.button = { label: x.button?.label || "Continue", url: e.target.value }), `bu:${endingId}`)}
              />
            )}
          </FieldRow>
        </div>
      </Section>
      {count > 1 ? (
        <Section>
          <button type="button" className="self-start text-ui text-error hover:underline" onClick={() => removeEnding(endingId)}>
            Delete this ending
          </button>
        </Section>
      ) : null}
    </>
  );
}

export function WelcomeInspector() {
  const apply = useEditor((s) => s.apply);
  const select = useEditor((s) => s.select);
  const firstBlock = useEditor((s) => s.doc.blocks[0]?.id);
  return (
    <Section title="Welcome screen">
      <p className="text-caption text-ink-2">Shown before the first question. Edit the text on the canvas.</p>
      <button
        type="button"
        className="self-start text-ui text-error hover:underline"
        onClick={() => {
          apply((d) => void (d.welcome = null));
          select(firstBlock ? { kind: "block", id: firstBlock } : null);
        }}
      >
        Remove welcome screen
      </button>
    </Section>
  );
}
