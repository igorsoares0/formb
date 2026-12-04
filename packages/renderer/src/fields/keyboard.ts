import { useEffect, useRef } from "react";

/** True when the key event comes from a place where typing letters should not trigger shortcuts. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT") {
    const type = (target as HTMLInputElement).type;
    return !["checkbox", "radio", "button", "submit"].includes(type);
  }
  return target.isContentEditable;
}

/** Listens for single-key shortcuts while `active`, ignoring keys typed into inputs. */
export function useShortcut(active: boolean, handler: (key: string, event: KeyboardEvent) => boolean | void) {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;
  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
      if (isTypingTarget(event.target)) return;
      if (handlerRef.current(event.key, event) === true) event.preventDefault();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [active]);
}

export const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
