"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Theme } from "@formline/form-core";
import { Segmented } from "@/components/ui/segmented";
import { parseHex, washFloor, washedContrast, worstCaseSamples, type Rgb, type Sample, type WashDirection } from "@/lib/photo-contrast";
import { useEditor } from "./context";
import { UploadButton } from "./upload-button";

const IMAGE_TYPES = "image/png,image/jpeg,image/webp,image/avif";
/** The desktop frame's shape, used to crop the photo the way the form will. */
const SAMPLE_WIDTH = 96;
const SAMPLE_HEIGHT = 60;

type Loaded = { status: "loading" } | { status: "ready"; samples: Sample[] } | { status: "unreadable" };
type Result = { key: string } & ({ status: "ready"; samples: Sample[] } | { status: "unreadable" });

/**
 * Reads the photo's pixels, cropped like `background-size: cover` around the focal point.
 * Photos from other sites without CORS can't be read; the caller then assumes the worst.
 */
function useSamples(url: string, focal: [number, number]): Loaded {
  const [result, setResult] = useState<Result | null>(null);
  const [fx, fy] = focal;
  const key = `${url}|${fx}|${fy}`;
  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (cancelled) return;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = SAMPLE_WIDTH;
        canvas.height = SAMPLE_HEIGHT;
        const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
        const iw = img.naturalWidth || SAMPLE_WIDTH;
        const ih = img.naturalHeight || SAMPLE_HEIGHT;
        const scale = Math.max(SAMPLE_WIDTH / iw, SAMPLE_HEIGHT / ih);
        const w = iw * scale;
        const h = ih * scale;
        ctx.drawImage(img, (SAMPLE_WIDTH - w) * fx, (SAMPLE_HEIGHT - h) * fy, w, h);
        const data = ctx.getImageData(0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT).data;
        const samples: Sample[] = [];
        for (let y = 0; y < SAMPLE_HEIGHT; y++) {
          for (let x = 0; x < SAMPLE_WIDTH; x++) {
            const i = (y * SAMPLE_WIDTH + x) * 4;
            samples.push({ rgb: [data[i]!, data[i + 1]!, data[i + 2]!], x: (x + 0.5) / SAMPLE_WIDTH });
          }
        }
        setResult({ key, status: "ready", samples });
      } catch {
        setResult({ key, status: "unreadable" });
      }
    };
    img.onerror = () => !cancelled && setResult({ key, status: "unreadable" });
    img.src = url;
    return () => {
      cancelled = true;
    };
  }, [url, fx, fy, key]);
  // Until this photo and focal point are read, report loading (not the previous result).
  return result && result.key === key ? result : { status: "loading" };
}

function fileName(url: string): string {
  try {
    const name = new URL(url, "https://x.invalid").pathname.split("/").pop() ?? "";
    return decodeURIComponent(name) || "Photo";
  } catch {
    return "Photo";
  }
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Background photo settings (handoff: Hinterland sheet, "Customising the image"): the photo
 * with a draggable focal point, the wash strength with a locked stretch below what keeps text
 * at AA, and where the wash comes from.
 */
export function PhotoPanel({ theme }: { theme: Theme }) {
  const updateTheme = useEditor((s) => s.updateTheme);
  const image = theme.background.image ?? "";
  const overlay = theme.background.overlay ?? { color: theme.colors.background, opacity: 0.6, direction: "even" as const };
  const direction: WashDirection = overlay.direction === "text-side" ? "text-side" : "even";
  const focal = theme.background.focalPoint ?? [0.5, 0.5];
  const strength = Math.round(overlay.opacity * 100);
  const minRatio = overlay.minContrast ?? 4.5;
  const loaded = useSamples(image, focal);

  const { samples, text, wash } = useMemo(() => {
    const textRgb: Rgb = parseHex(theme.colors.text) ?? [255, 255, 255];
    const washRgb: Rgb = parseHex(overlay.color) ?? [0, 0, 0];
    return { text: textRgb, wash: washRgb, samples: loaded.status === "ready" ? loaded.samples : worstCaseSamples(textRgb) };
  }, [theme.colors.text, overlay.color, loaded]);
  const floor = useMemo(() => washFloor(samples, { text, wash, direction, minRatio }), [samples, text, wash, direction, minRatio]);
  const contrast = washedContrast(samples, { text, wash, strength: strength / 100, direction });

  const setOverlay = (patch: Partial<typeof overlay>, coalesce?: string) =>
    updateTheme((t) => {
      t.background = { ...t.background, overlay: { ...overlay, ...t.background.overlay, ...patch } };
    }, coalesce);

  // A new photo, focal point or direction can raise the floor: lift the wash to meet it.
  useEffect(() => {
    if (loaded.status !== "loading" && strength < floor) setOverlay({ opacity: floor / 100 }, "wash");
  }, [floor, loaded.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const thumb = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const moveFocal = (x: number, y: number) =>
    updateTheme((t) => {
      t.background = { ...t.background, focalPoint: [Math.round(clamp01(x) * 100) / 100, Math.round(clamp01(y) * 100) / 100] };
    }, "focal");
  const focalFromPointer = (event: PointerEvent) => {
    const box = thumb.current?.getBoundingClientRect();
    if (box) moveFocal((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
  };
  const onRingKey = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 0.1 : 0.02;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    moveFocal(focal[0] + move[0], focal[1] + move[1]);
  };

  return (
    <div className="flex flex-col gap-4 rounded-card border border-rule bg-sunken p-3" data-testid="photo-panel">
      <div>
        <div
          ref={thumb}
          className="relative h-[140px] cursor-crosshair touch-none overflow-hidden rounded-[6px]"
          onPointerDown={(e) => {
            dragging.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            focalFromPointer(e);
          }}
          onPointerMove={(e) => dragging.current && focalFromPointer(e)}
          onPointerUp={() => (dragging.current = false)}
          onPointerCancel={() => (dragging.current = false)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- author-provided photo */}
          <img src={image} alt="Background photo" className="pointer-events-none size-full object-cover" style={{ objectPosition: `${focal[0] * 100}% ${focal[1] * 100}%` }} />
          <button
            type="button"
            aria-label={`Focal point, ${Math.round(focal[0] * 100)}% across and ${Math.round(focal[1] * 100)}% down. Move it with the arrow keys.`}
            className="absolute size-[26px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,.35)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            style={{ left: `${focal[0] * 100}%`, top: `${focal[1] * 100}%` }}
            onPointerDown={(e) => e.stopPropagation()}
            onKeyDown={onRingKey}
          />
        </div>
        <div className="mt-2 flex items-start justify-between gap-2 text-caption text-ink-2">
          <span className="min-w-0 truncate pt-1.5" title={image}>
            {fileName(image)}
          </span>
          <span className="flex shrink-0 gap-1">
            <UploadButton accept={IMAGE_TYPES} label="Replace" onUploaded={(m) => updateTheme((t) => void (t.background = { ...t.background, image: m.url }))} />
            <button type="button" className="h-8 rounded-control px-2 text-ui text-ink-2 hover:bg-quiet-hover hover:text-ink" onClick={() => updateTheme((t) => void (t.background = { type: "color" }))}>
              Remove
            </button>
          </span>
        </div>
      </div>

      <label className="flex flex-col gap-2">
        <span className="flex justify-between text-caption font-medium text-ink">
          Wash strength
          <span className="font-mono font-normal text-ink-2 tabular">{strength}%</span>
        </span>
        <span className="relative block h-4 rounded-[3px] has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-green">
          <span className="absolute inset-x-0 top-[7px] h-0.5 bg-rule-strong" />
          <span className="absolute left-0 top-[7px] h-0.5 bg-ink" style={{ width: `${strength}%` }} />
          {floor > 0 ? (
            <span
              className="absolute left-0 top-[5px] h-1.5"
              style={{ width: `${floor}%`, background: "repeating-linear-gradient(90deg, var(--color-warning) 0 3px, transparent 3px 6px)" }}
              title={`Below ${floor}% text fails AA`}
            />
          ) : null}
          <span className="pointer-events-none absolute top-0 size-4 -translate-x-1/2 rounded-full border-[1.5px] border-ink bg-surface" style={{ left: `${strength}%` }} />
          <input
            type="range"
            min={0}
            max={100}
            value={strength}
            aria-valuetext={`${strength}%, text contrast ${contrast.toFixed(1)} to 1`}
            onChange={(e) => setOverlay({ opacity: Math.max(floor, Number(e.target.value)) / 100 }, "wash")}
            className="absolute inset-0 m-0 size-full cursor-pointer opacity-0"
          />
        </span>
        <span className="text-[11.5px] text-ink-3" data-testid="wash-contrast">
          {loaded.status === "loading"
            ? "Checking the photo…"
            : `Text contrast ${contrast.toFixed(1)}:1${floor > 0 ? " · the dashed stretch is locked" : ""}${loaded.status === "unreadable" ? " (this photo can't be read, so the brightest case is assumed)" : ""}`}
        </span>
      </label>

      <Segmented
        label="Wash comes from"
        value={direction}
        onChange={(v) => setOverlay({ direction: v })}
        options={[
          { value: "text-side", label: "Text side" },
          { value: "even", label: "Even" },
        ]}
      />
      <p className="text-caption text-ink-2">Focal point: drag the ring on the photo, or focus it and use the arrow keys.</p>
    </div>
  );
}
