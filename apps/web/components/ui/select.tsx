import type { SelectHTMLAttributes } from "react";

/** Native select styled as a 32px field (editor density). */
export function Select({ className = "", ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`h-8 w-full rounded-control border border-field-line bg-surface px-2 text-ui text-ink input-focus ${className}`}
      {...rest}
    />
  );
}
