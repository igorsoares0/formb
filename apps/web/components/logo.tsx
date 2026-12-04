export function Logo() {
  return (
    <span className="flex items-center gap-2">
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
        <path d="M3 5h14M3 10h7M3 15h14" stroke="currentColor" strokeWidth="1.6" fill="none" />
        <circle cx="14.5" cy="10" r="2" fill="#1E5B47" />
      </svg>
      <span className="font-serif text-[21px] font-medium leading-none">Formline</span>
    </span>
  );
}
