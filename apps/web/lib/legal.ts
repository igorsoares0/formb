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
} as const;
