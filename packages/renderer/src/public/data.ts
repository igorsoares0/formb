import type { FormDocument, HiddenValues } from "@formline/form-core/runtime";

/** Everything the public form page needs; serialised into the HTML for hydration. */
export interface PublicPageData {
  slug: string;
  form: FormDocument;
  hidden: HiddenValues;
  showBadge: boolean;
  turnstileSiteKey?: string;
  /** Origin of the API when it differs from the page (empty means same origin). */
  apiBase?: string;
  /** Rendered inside the embed script's iframe. */
  embed?: boolean;
}
