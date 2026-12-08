/**
 * Only same-site paths are allowed as a destination after sign-in. The value is resolved as a
 * URL (browsers drop tabs and newlines and read "\\" as "/", so prefix checks are not enough).
 */
export function safeNext(value: string | string[] | undefined): string {
  const next = Array.isArray(value) ? value[0] : value;
  if (!next || !next.startsWith("/") || /[\u0000-\u001f\u007f\\]/.test(next)) return "/";
  const base = "https://same-origin.invalid";
  const url = new URL(next, base);
  return url.origin === base ? `${url.pathname}${url.search}${url.hash}` : "/";
}

/** Keeps the post-sign-in destination when moving between the auth pages. */
export function withNext(path: string, next: string): string {
  return next === "/" ? path : `${path}?next=${encodeURIComponent(next)}`;
}
