/**
 * Facts the legal pages depend on. Fill in the bracketed values and set `draft` to false once
 * a lawyer has reviewed the texts (the pages show a draft notice until then).
 */
export const LEGAL = {
  draft: true,
  lastUpdated: "December 9, 2026",
  company: "[Company legal name]",
  address: "[Registered address]",
  jurisdiction: "[Country or state whose law applies]",
  courts: "[City and country of the courts]",
  supportEmail: "hello@formline.app",
  privacyEmail: "privacy@formline.app",
  abuseEmail: "abuse@formline.app",
  /** Days after account deletion until data (backups included) is gone; matches purge-deleted. */
  deletionDays: 30,
  /** Refund window for a new subscription or an annual renewal. */
  refundDays: 14,
  minimumAge: 16,
} as const;
