"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const round2 = (v: number) => Math.round(clamp01(v) * 100) / 100;

/**
 * A photo with a draggable focal-point ring (what stays in frame when the photo is cropped).
 * The ring is a button: arrow keys move it, Shift moves it further.
 */
export function FocalThumbnail({ src, alt, focal, onChange }: { src: string; alt: string; focal: [number, number]; onChange: (focal: [number, number]) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const fromPointer = (event: PointerEvent) => {
    const rect = box.current?.getBoundingClientRect();
    if (rect) onChange([round2((event.clientX - rect.left) / rect.width), round2((event.clientY - rect.top) / rect.height)]);
  };
  const onKey = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 0.1 : 0.02;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    onChange([round2(focal[0] + move[0]), round2(focal[1] + move[1])]);
  };
  return (
    <div
      ref={box}
      className="relative h-[140px] cursor-crosshair touch-none overflow-hidden rounded-[6px] bg-sunken"
      onPointerDown={(e) => {
        dragging.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        fromPointer(e);
      }}
      onPointerMove={(e) => dragging.current && fromPointer(e)}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- author-provided photo */}
      <img src={src} alt={alt} className="pointer-events-none size-full object-cover" style={{ objectPosition: `${focal[0] * 100}% ${focal[1] * 100}%` }} />
      <button
        type="button"
        aria-label={`Focal point, ${Math.round(focal[0] * 100)}% across and ${Math.round(focal[1] * 100)}% down. Move it with the arrow keys.`}
        className="absolute size-[26px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,.35)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        style={{ left: `${focal[0] * 100}%`, top: `${focal[1] * 100}%` }}
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={onKey}
      />
    </div>
  );
}
