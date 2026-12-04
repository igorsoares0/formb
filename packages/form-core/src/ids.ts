const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

/** Short random id for blocks, options, rules and endings. */
export function newId(length = 8): string {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}
