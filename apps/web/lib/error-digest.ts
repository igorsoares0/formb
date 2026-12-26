/** Next's id for a server error: the same id is in the server logs, so support can find it. */
export function errorDigest(error: unknown): string | null {
  const digest = error && typeof error === "object" && "digest" in error ? error.digest : null;
  return typeof digest === "string" ? digest : null;
}
