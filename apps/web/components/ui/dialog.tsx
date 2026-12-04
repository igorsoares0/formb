"use client";

import { useEffect, useRef, type ReactNode } from "react";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  children: ReactNode;
  width?: string;
}

/** Modal dialog on the native <dialog> element (focus trapping and Escape for free). */
export function Dialog({ open, onClose, labelledBy, children, width = "min(760px, calc(100% - 32px))" }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-auto max-h-[calc(100dvh-32px)] rounded-modal border-0 bg-surface p-0 text-ink shadow-dialog backdrop:bg-scrim"
      style={{ width }}
    >
      {open ? children : null}
    </dialog>
  );
}
