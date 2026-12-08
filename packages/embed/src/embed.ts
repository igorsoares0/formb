/**
 * Formline embed script (< 5 KB). Add it once per page:
 *   <script src="https://<forms host>/embed.js" data-base="https://<forms host>" async></script>
 * Inline:  <div data-formline="SLUG" data-formline-height="560"></div>
 * Popup:   <button data-formline-popup="SLUG">Open form</button>
 * API:     window.Formline.open("SLUG"), window.Formline.close()
 * The form talks to this script only through postMessage (height and "submitted"), never answers.
 */

interface FormlineMessage {
  source: "formline";
  type: "resize" | "submitted";
  height?: number;
}

const VERSION = "1";
const script = document.currentScript as HTMLScriptElement | null;
const base = (script?.dataset.base || (script ? new URL(script.src).origin : location.origin)).replace(/\/$/, "");
const baseOrigin = new URL(base, location.href).origin;
const frameByWindow = new Map<Window, HTMLIFrameElement>();

function formUrl(slug: string): string {
  const url = new URL(`${base}/${encodeURIComponent(slug)}`, location.href);
  url.searchParams.set("embed", "1");
  // Hidden fields: pass the host page's query string through (e.g. utm_source).
  new URLSearchParams(location.search).forEach((value, key) => url.searchParams.has(key) || url.searchParams.set(key, value));
  return url.toString();
}

function createFrame(slug: string, title: string): HTMLIFrameElement {
  const frame = document.createElement("iframe");
  frame.src = formUrl(slug);
  frame.title = title;
  frame.loading = "lazy";
  frame.allow = "clipboard-write";
  frame.style.cssText = "display:block;width:100%;border:0;";
  return frame;
}

function mountInline(el: HTMLElement) {
  if (el.dataset.formlineMounted) return;
  el.dataset.formlineMounted = VERSION;
  const frame = createFrame(el.dataset.formline!, el.dataset.formlineTitle || "Form");
  frame.style.height = `${Number(el.dataset.formlineHeight) || 560}px`;
  frame.dataset.formlineAuto = el.dataset.formlineHeight === "auto" ? "1" : "";
  el.appendChild(frame);
  frame.addEventListener("load", () => frame.contentWindow && frameByWindow.set(frame.contentWindow, frame));
}

let overlay: HTMLDivElement | null = null;
let lastFocus: Element | null = null;

function close() {
  if (!overlay) return;
  overlay.remove();
  overlay = null;
  document.documentElement.style.overflow = "";
  (lastFocus as HTMLElement | null)?.focus?.();
}

function open(slug: string) {
  close();
  lastFocus = document.activeElement;
  overlay = document.createElement("div");
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "Form");
  overlay.style.cssText = "position:fixed;inset:0;z-index:2147483646;background:rgba(20,16,10,.55);display:flex;align-items:center;justify-content:center;padding:16px;";
  const box = document.createElement("div");
  box.style.cssText = "position:relative;width:min(760px,100%);height:min(720px,100%);border-radius:12px;overflow:hidden;box-shadow:0 30px 80px -30px rgba(0,0,0,.6);background:#fff;";
  const frame = createFrame(slug, "Form");
  frame.loading = "eager";
  frame.style.height = "100%";
  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("aria-label", "Close form");
  button.textContent = "×";
  button.style.cssText = "position:absolute;top:8px;right:8px;width:36px;height:36px;border:0;border-radius:18px;background:rgba(0,0,0,.55);color:#fff;font:24px/1 system-ui,sans-serif;cursor:pointer;";
  button.addEventListener("click", close);
  overlay.addEventListener("click", (e) => e.target === overlay && close());
  box.append(frame, button);
  overlay.appendChild(box);
  document.body.appendChild(overlay);
  document.documentElement.style.overflow = "hidden";
  frame.addEventListener("load", () => frame.contentWindow && frameByWindow.set(frame.contentWindow, frame));
  button.focus();
}

addEventListener("keydown", (e) => e.key === "Escape" && close());

addEventListener("message", (event: MessageEvent<FormlineMessage>) => {
  if (event.origin !== baseOrigin || event.data?.source !== "formline") return;
  const frame = frameByWindow.get(event.source as Window);
  if (!frame) return;
  if (event.data.type === "resize" && frame.dataset.formlineAuto && typeof event.data.height === "number") {
    frame.style.height = `${Math.max(200, Math.min(event.data.height, 20000))}px`;
  }
  if (event.data.type === "submitted") {
    frame.dispatchEvent(new CustomEvent("formline:submitted", { bubbles: true }));
  }
});

function scan() {
  document.querySelectorAll<HTMLElement>("[data-formline]").forEach(mountInline);
}

document.addEventListener("click", (e) => {
  const trigger = (e.target as Element | null)?.closest?.<HTMLElement>("[data-formline-popup]");
  if (trigger) {
    e.preventDefault();
    open(trigger.dataset.formlinePopup!);
  }
});

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", scan);
else scan();

(window as unknown as { Formline: unknown }).Formline = { open, close, scan, version: VERSION };
export {};
