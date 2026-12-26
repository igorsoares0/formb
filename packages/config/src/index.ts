/**
 * Start-up check of the production configuration. Every service has a development fallback
 * (emails go to a local outbox, AI drafts are simulated, Turnstile is skipped), so a forgotten
 * key would otherwise go unnoticed. Messages name variables and never include their values.
 */
export type Service = "web" | "worker";
type Env = Record<string, string | undefined>;

export interface EnvReport {
  /** False on a developer's machine, where the fallbacks are intended. */
  enforced: boolean;
  /** The service must not start. */
  errors: string[];
  /** Worth knowing, but the service can run. */
  warnings: string[];
}

const SECRET_MIN_LENGTH = 32;

function parseUrl(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

function isLocalHost(hostname: string): boolean {
  return hostname === "localhost" || hostname.endsWith(".localhost") || hostname === "127.0.0.1" || hostname === "[::1]";
}

/**
 * Real deployments are recognised by APP_URL, because `next start` and the E2E tests also run
 * with NODE_ENV=production on localhost.
 */
function isEnforced(env: Env): boolean {
  if (env.NODE_ENV === "development" || env.NODE_ENV === "test") return false;
  if (!env.APP_URL) return env.NODE_ENV === "production";
  const url = parseUrl(env.APP_URL);
  return !url || !isLocalHost(url.hostname);
}

/** NEXT_PUBLIC_* values are baked into the build, so setting them only at start-up has no effect. */
function buildHint(names: string[]): string {
  return names.some((name) => name.startsWith("NEXT_PUBLIC_")) ? " Set NEXT_PUBLIC_* values before `pnpm build`, then build again." : "";
}

export function checkEnv(env: Env, service: Service): EnvReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!isEnforced(env)) {
    if (env.NODE_ENV === "production") warnings.push("APP_URL points to localhost: production checks are off and development fallbacks may be used.");
    return { enforced: false, errors, warnings };
  }

  const need = (name: string, why: string) => {
    if (!env[name]) errors.push(`${name} is missing: ${why}.${buildHint([name])}`);
    return Boolean(env[name]);
  };
  const needHttps = (name: string, why: string) => {
    if (need(name, why) && parseUrl(env[name]!)?.protocol !== "https:") errors.push(`${name} must be an https:// URL.`);
  };

  need("DATABASE_URL", "the app has no database");
  needHttps("APP_URL", "links in emails and sign-in depend on it");
  need("RESEND_API_KEY", "emails would be written to disk instead of sent");
  need("EMAIL_FROM", "emails need a sender on a verified domain");
  needHttps("STORAGE_ENDPOINT", "file uploads need storage");
  need("STORAGE_ACCESS_KEY_ID", "file uploads need storage");
  need("STORAGE_SECRET_ACCESS_KEY", "file uploads need storage");
  need("STORAGE_PRIVATE_BUCKET", "respondent files need a bucket");
  need("STORAGE_PUBLIC_BUCKET", "form media needs a bucket");
  if (env.WEBHOOK_ALLOW_PRIVATE === "1") errors.push("WEBHOOK_ALLOW_PRIVATE must not be set: webhooks could reach the internal network.");

  if (service === "worker") {
    for (const name of ["STORAGE_BACKUP_BUCKET", "STORAGE_BACKUP_ACCESS_KEY_ID", "STORAGE_BACKUP_SECRET_ACCESS_KEY"]) need(name, "the database would have no backups");
    if (env.STORAGE_BACKUP_BUCKET && [env.STORAGE_PRIVATE_BUCKET, env.STORAGE_PUBLIC_BUCKET].includes(env.STORAGE_BACKUP_BUCKET)) errors.push("STORAGE_BACKUP_BUCKET must be a separate bucket.");
    if (env.STORAGE_BACKUP_ACCESS_KEY_ID && env.STORAGE_BACKUP_ACCESS_KEY_ID === env.STORAGE_ACCESS_KEY_ID) errors.push("STORAGE_BACKUP_ACCESS_KEY_ID must be a separate key: the web app's key must not reach the backups.");
  }
  if (service === "web") checkWeb(env, { errors, warnings, need, needHttps });
  return { enforced: true, errors, warnings };
}

interface Checks extends Pick<EnvReport, "errors" | "warnings"> {
  need: (name: string, why: string) => boolean;
  needHttps: (name: string, why: string) => void;
}

function checkWeb(env: Env, { errors, warnings, need, needHttps }: Checks): void {
  for (const name of ["BETTER_AUTH_SECRET", "RESPONSE_SECRET"]) {
    if (need(name, "generate one with `openssl rand -base64 32`") && env[name]!.length < SECRET_MIN_LENGTH) {
      errors.push(`${name} is too short: use at least ${SECRET_MIN_LENGTH} characters.`);
    }
  }
  if (env.BETTER_AUTH_SECRET && env.BETTER_AUTH_SECRET === env.RESPONSE_SECRET) errors.push("BETTER_AUTH_SECRET and RESPONSE_SECRET must be different.");
  if (env.FORMLINE_DEV_TOOLS === "1") errors.push("FORMLINE_DEV_TOOLS must not be set: it exposes emails and plan switching.");

  need("PUBLIC_FORMS_HOST", "public forms need their own host");
  needHttps("PUBLIC_FORMS_URL", "public form links depend on it");
  const formsUrl = parseUrl(env.PUBLIC_FORMS_URL ?? "");
  if (formsUrl && env.PUBLIC_FORMS_HOST && formsUrl.host !== env.PUBLIC_FORMS_HOST) errors.push("PUBLIC_FORMS_HOST must be the host of PUBLIC_FORMS_URL.");
  needHttps("STORAGE_PUBLIC_URL", "form images are loaded from it");

  need("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "forms would have no bot protection");
  need("TURNSTILE_SECRET_KEY", "forms would have no bot protection");

  // AI_PROVIDER=claude alone is valid: the SDK can find other credentials.
  if (env.AI_PROVIDER ? env.AI_PROVIDER !== "claude" : !env.ANTHROPIC_API_KEY) {
    errors.push("AI drafts would be simulated: set ANTHROPIC_API_KEY (and leave AI_PROVIDER empty or \"claude\").");
  }
  if (Boolean(env.GOOGLE_CLIENT_ID) !== Boolean(env.GOOGLE_CLIENT_SECRET)) errors.push("Google sign-in needs both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.");
  if (!env.ADMIN_EMAILS) warnings.push("ADMIN_EMAILS is empty: nobody can open the abuse review queue.");

  checkPaddle(env, { errors, warnings });
}

const PADDLE_KEYS = ["NEXT_PUBLIC_PADDLE_CLIENT_TOKEN", "PADDLE_PRICE_MONTHLY", "PADDLE_PRICE_YEARLY", "PADDLE_API_KEY", "PADDLE_WEBHOOK_SECRET"];

/** Billing is all or nothing: launching with only the Free plan is fine, a half-configured checkout is not. */
function checkPaddle(env: Env, { errors, warnings }: Pick<EnvReport, "errors" | "warnings">): void {
  const missing = PADDLE_KEYS.filter((name) => !env[name]);
  if (missing.length === PADDLE_KEYS.length) {
    warnings.push("Paddle is not configured: nobody can upgrade to Pro.");
    return;
  }
  if (missing.length > 0) errors.push(`Paddle is only partly configured, so customers could pay without getting Pro. Missing: ${missing.join(", ")}.${buildHint(missing)}`);
  const server = env.PADDLE_ENVIRONMENT === "production";
  const browser = env.NEXT_PUBLIC_PADDLE_ENVIRONMENT === "production";
  if (server !== browser) errors.push("PADDLE_ENVIRONMENT and NEXT_PUBLIC_PADDLE_ENVIRONMENT must match.");
  else if (!server) warnings.push("Paddle is in sandbox mode: no real payments.");
}

/** Prints the report and stops the process when the production configuration is incomplete. */
export function enforceEnv(service: Service, env: Env = process.env): void {
  const { errors, warnings } = checkEnv(env, service);
  for (const warning of warnings) console.warn(`[config] ${warning}`);
  if (errors.length === 0) return;
  console.error(`[config] The ${service === "web" ? "web app" : "worker"} cannot start. Fix ${errors.length} setting${errors.length === 1 ? "" : "s"} (see .env.example):\n${errors.map((e) => `  - ${e}`).join("\n")}`);
  process.exit(1);
}
