import type { RespondentMessages, Theme, ThemeChrome } from "@formline/form-core/runtime";
import { LogoMark } from "./icons";
import type { Brand } from "./types";

/**
 * Header: brand on the left; on the right the counter, or (ledger) the form's name, or
 * (zine) the form's name on the left in place of the brand.
 */
export function TopBar({ theme, brand, counter, title }: { theme: Theme; brand?: Brand; counter?: string; title?: string }) {
  const logo = theme.logo ?? brand?.logo;
  const chrome: ThemeChrome = theme.chrome ?? "standard";
  return (
    <div className="fl-top">
      <span className="fl-brand">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- author-provided logo
          <img src={logo} alt={brand?.name ?? ""} />
        ) : null}
        {chrome === "zine" && title ? <span>{title}</span> : !logo && brand?.name ? <span>{brand.name}</span> : null}
      </span>
      {chrome === "ledger" && title ? <span className="fl-top-label">{title}</span> : null}
      {counter ? <span className="fl-counter">{counter}</span> : null}
    </div>
  );
}

/** Progress drawn by the theme: a line, or (zine) one segment per question. */
export function Progress({ chrome, value, steps }: { chrome: ThemeChrome; value: number; steps: number }) {
  if (chrome === "zine" && steps > 0 && steps <= 24) {
    const done = Math.round(value * steps);
    return (
      <div className="fl-segs" aria-hidden="true">
        {Array.from({ length: steps }, (_, i) => (
          <span key={i} data-on={i < done || undefined} />
        ))}
      </div>
    );
  }
  return (
    <div className="fl-progress" data-chrome={chrome} aria-hidden="true">
      <div style={{ width: `${Math.round(value * 100)}%` }} />
    </div>
  );
}

/** Image background and its wash (a separate layer so container queries can move it on phones). */
export function Backdrop({ theme }: { theme: Theme }) {
  return theme.background.type === "image" && theme.background.image ? <div className="fl-backdrop" aria-hidden="true" /> : null;
}

export function Badge({ messages }: { messages: RespondentMessages }) {
  return (
    <a className="fl-badge" href="https://formline.app/?ref=badge" target="_blank" rel="noopener">
      <LogoMark />
      {messages.madeWith}
    </a>
  );
}

export function TestBanner({ onRestart }: { onRestart?: () => void }) {
  return (
    <div className="fl-testbar" role="status">
      <span className="fl-testdot" aria-hidden="true" />
      Test mode. This response won&apos;t be counted.
      {onRestart ? (
        <button type="button" onClick={onRestart}>
          Restart
        </button>
      ) : null}
    </div>
  );
}

export function Honeypot({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div className="fl-honeypot" aria-hidden="true">
      <label>
        Leave this empty
        <input tabIndex={-1} autoComplete="off" name="website" value={value} onChange={(e) => onChange(e.target.value)} />
      </label>
    </div>
  );
}
