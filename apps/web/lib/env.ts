import "server-only";

function optional(name: string): string | undefined {
  const value = process.env[name];
  return value && value.length > 0 ? value : undefined;
}

function required(name: string): string {
  const value = optional(name);
  if (!value) throw new Error(`Missing environment variable ${name}. See .env.example.`);
  return value;
}

/** Server-side configuration. Read lazily so builds do not need every secret. */
export const env = {
  get appUrl() {
    return optional("APP_URL") ?? "http://localhost:3000";
  },
  /** Host (with port) that serves public forms at /<slug>, e.g. "formline.to". */
  get publicFormsHost() {
    return optional("PUBLIC_FORMS_HOST");
  },
  /** Base URL for public form links; falls back to the app's /f/ route. */
  get publicFormsUrl() {
    return optional("PUBLIC_FORMS_URL") ?? `${this.appUrl}/f`;
  },
  get authSecret() {
    return required("BETTER_AUTH_SECRET");
  },
  get responseSecret() {
    return required("RESPONSE_SECRET");
  },
  get google() {
    const clientId = optional("GOOGLE_CLIENT_ID");
    const clientSecret = optional("GOOGLE_CLIENT_SECRET");
    return clientId && clientSecret ? { clientId, clientSecret } : undefined;
  },
  get turnstileSecret() {
    return optional("TURNSTILE_SECRET_KEY");
  },
  /** Exposes /api/dev/* helpers (email outbox, plan switch). Never on in real production. */
  get devTools() {
    return process.env.NODE_ENV !== "production" || optional("FORMLINE_DEV_TOOLS") === "1";
  },
};

/** Public URL of a published form. */
export function publicFormUrl(slug: string): string {
  return `${env.publicFormsUrl.replace(/\/$/, "")}/${slug}`;
}
