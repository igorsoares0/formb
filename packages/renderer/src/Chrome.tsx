import type { RespondentMessages, Theme } from "@formline/form-core/runtime";
import { LogoMark } from "./icons";
import type { Brand } from "./types";

export function TopBar({ theme, brand, counter }: { theme: Theme; brand?: Brand; counter?: string }) {
  const logo = theme.logo ?? brand?.logo;
  return (
    <div className="fl-top">
      <span className="fl-brand">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- author-provided logo
          <img src={logo} alt={brand?.name ?? ""} />
        ) : null}
        {!logo && brand?.name ? <span>{brand.name}</span> : null}
      </span>
      {counter ? <span className="fl-counter">{counter}</span> : null}
    </div>
  );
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
