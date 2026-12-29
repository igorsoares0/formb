/* Content security policies: what a page may load and run, so that injected markup can do little. */

const VIDEO_PLAYERS = "https://www.youtube-nocookie.com https://player.vimeo.com";
const TURNSTILE = "https://challenges.cloudflare.com";
const PADDLE = "https://*.paddle.com";
/** Form authors link images and videos from any site. */
const ANY_MEDIA = "https: http: data: blob:";

/** Browsers send files straight to storage, with signed URLs. */
function storageOrigin(): string {
  return URL.parse(process.env.STORAGE_ENDPOINT ?? "")?.origin ?? "";
}

function policy(rules: Record<string, string>): string {
  return Object.entries(rules).map(([name, sources]) => `${name} ${sources}`.trim()).join("; ");
}

/** Public form pages: no inline scripts at all. No `frame-ancestors`, because forms are embedded anywhere. */
export const formPageCsp = () =>
  policy({
    "default-src": "'none'",
    "script-src": `'self' ${TURNSTILE}`,
    "style-src": "'unsafe-inline'",
    "font-src": "'self'",
    "img-src": `'self' ${ANY_MEDIA}`,
    "media-src": `'self' ${ANY_MEDIA}`,
    "frame-src": `${VIDEO_PLAYERS} ${TURNSTILE}`,
    "connect-src": `'self' ${storageOrigin()}`,
    "base-uri": "'none'",
    "form-action": "'none'",
  });

/** App pages: the rules that cannot break anything Next.js or Paddle load. */
export const APP_CSP = policy({ "frame-ancestors": "'none'", "object-src": "'none'", "base-uri": "'self'", "form-action": "'self'" });

/**
 * App pages, not enforced yet: browsers only write what it would block to the console. Paddle's
 * checkout has to be tried with it first. Next.js needs inline scripts here, because pages with a
 * prerendered shell cannot carry nonces.
 */
export const appCspReportOnly = () =>
  policy({
    "default-src": "'self'",
    "script-src": `'self' 'unsafe-inline' ${PADDLE}`,
    "style-src": `'self' 'unsafe-inline' ${PADDLE}`,
    "font-src": "'self' data:",
    "img-src": `'self' ${ANY_MEDIA}`,
    "media-src": `'self' ${ANY_MEDIA}`,
    "frame-src": `'self' ${VIDEO_PLAYERS} ${PADDLE}`,
    "connect-src": `'self' ${storageOrigin()} ${PADDLE}`,
  });
