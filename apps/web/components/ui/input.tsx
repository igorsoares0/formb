import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";

const BASE =
  "w-full rounded-control border border-field-line bg-surface text-ui text-ink placeholder:text-ink-3 input-focus " +
  "aria-[invalid=true]:border-error";

export function Input({ className = "", ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${BASE} h-9 px-2.5 ${className}`} {...rest} />;
}

export function Textarea({ className = "", ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`${BASE} px-2.5 py-2 ${className}`} {...rest} />;
}

export function Label({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-caption font-medium text-ink">
      {children}
    </label>
  );
}
