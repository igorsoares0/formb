"use client";

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  id?: string;
}

export function Switch({ checked, onChange, label, id }: SwitchProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-[18px] w-[30px] shrink-0 rounded-full p-0 transition-colors ${checked ? "bg-green" : "bg-control-line"}`}
    >
      <span
        className={`absolute top-[2px] left-0 size-[14px] rounded-full bg-white transition-transform ${checked ? "translate-x-[14px]" : "translate-x-[2px]"}`}
      />
    </button>
  );
}
