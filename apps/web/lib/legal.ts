/**
 * Facts the legal pages depend on. Fill in the bracketed values and set `draft` to false once
 * a lawyer has reviewed the texts (the pages show a draft notice until then).
 */
export const LEGAL = {
  draft: true,
  lastUpdated: "December 25, 2026",
  company: "[Company legal name]",
  address: "[Registered address]",
  jurisdiction: "[Country or state whose law applies]",
  courts: "[City and country of the courts]",
  /** EU standard contractual clauses need the law and courts of an EU member state, wherever the company is. */
  sccCountry: "[EU member state]",
  supportEmail: "hello@formline.app",
  privacyEmail: "privacy@formline.app",
  abuseEmail: "abuse@formline.app",
  /**
   * Days after account deletion until data is gone, backups included: purge-deleted removes it
   * after 30 days, then the last backup holding it must expire (keep backups for 28 days at most).
   */
  deletionDays: 60,
  /** Refund window for a new subscription or an annual renewal. */
  refundDays: 14,
  minimumAge: 16,
  /** DPA: longest time to tell customers about a breach once we know of it. */
  breachNoticeHours: 48,
  /** DPA: notice before a new sub-processor starts handling responses. */
  subprocessorNoticeDays: 30,
} as const;

export interface Processor {
  name: string;
  purpose: string;
  location: string;
  /** What it does with respondents' answers. Set only for the DPA's sub-processors. */
  responses?: string;
}

/** Companies that handle personal data for Formline: all in the privacy policy, those with `responses` in the DPA. */
export const PROCESSORS: readonly Processor[] = [
  { name: "Hetzner Online", purpose: "Servers and the database", location: "Germany (EU)", responses: "Hosts the app and the database where answers are stored" },
  {
    name: "Cloudflare",
    purpose: "Network, file storage (R2) and bot protection on forms (Turnstile)",
    location: "Global network; EU and US",
    responses: "Carries traffic to forms, stores uploaded files and backups, and tells people from bots",
  },
  {
    name: "Resend",
    purpose: "Sending emails: confirmations, password resets, notifications",
    location: "United States",
    responses: "Sends new-response notifications and confirmations, which can contain answers, when they are switched on",
  },
  { name: "Paddle", purpose: "Checkout, payments, invoices and tax (Merchant of Record)", location: "United Kingdom" },
  { name: "Anthropic", purpose: "Drafting forms from your description, only when you use “Describe it”", location: "United States" },
  // Error reports must leave answers out; if they ever carry them, set `responses` and give notice first.
  { name: "Sentry", purpose: "Error reports, so we can fix bugs", location: "United States or EU" },
  { name: "Google", purpose: "Sign-in, only if you choose “Continue with Google”", location: "United States" },
];
