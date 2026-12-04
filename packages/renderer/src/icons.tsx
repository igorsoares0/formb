/* Inline icons from the design (16px grid, stroked, no icon library). */

interface IconProps {
  size?: number;
}

export function ArrowRightIcon({ size = 14 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 8h9M9 4.5L12.5 8 9 11.5" stroke="currentColor" strokeWidth="1.5" fill="none" />
    </svg>
  );
}

export function CheckIcon({ size = 15 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 8.5l3 3 7-7.5" stroke="currentColor" strokeWidth="1.8" fill="none" />
    </svg>
  );
}

export function AlertIcon({ size = 15 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.5" fill="none" />
      <path d="M8 4.5v4.2M8 11v.2" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function ChevronIcon({ direction, size = 16 }: IconProps & { direction: "up" | "down" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      <path
        d={direction === "up" ? "M4 10l4-4 4 4" : "M4 6l4 4 4-4"}
        stroke="currentColor"
        strokeWidth="1.6"
        fill="none"
      />
    </svg>
  );
}

export function LogoMark({ size = 14 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
      <path d="M3 5h14M3 10h7M3 15h14" stroke="currentColor" strokeWidth="1.6" fill="none" />
      <circle cx="14.5" cy="10" r="2" fill="currentColor" />
    </svg>
  );
}

export function UploadIcon({ size = 16 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 11V3M4.5 6.5L8 3l3.5 3.5M3 13h10" stroke="currentColor" strokeWidth="1.5" fill="none" />
    </svg>
  );
}

const RATING_PATHS = {
  star: "M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2 .7-4.3-3.1-3 4.3-.6z",
  heart: "M8 13.5S2 9.8 2 5.8C2 4 3.4 2.6 5.1 2.6c1.2 0 2.3.7 2.9 1.7.6-1 1.7-1.7 2.9-1.7 1.7 0 3.1 1.4 3.1 3.2 0 4-6 7.7-6 7.7z",
  thumb: "M5 7v6.5H2.5V7zM5 7l2.6-4.6c.9 0 1.6.8 1.4 1.7L8.6 6.5h4c.8 0 1.4.8 1.2 1.6l-1.1 4.4c-.2.6-.7 1-1.3 1H5",
} as const;

export function RatingIcon({ icon, filled, size = 30 }: IconProps & { icon: keyof typeof RATING_PATHS; filled: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      <path
        d={RATING_PATHS[icon]}
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinejoin="round"
        fill={filled ? "currentColor" : "none"}
      />
    </svg>
  );
}
