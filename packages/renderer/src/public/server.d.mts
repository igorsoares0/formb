import type { Locale, Theme } from "@formline/form-core/runtime";
import type { PublicPageData } from "./data";

export interface PageShell {
  title: string;
  assetBase: string;
  fontsCss?: string;
  preloadFonts?: string[];
}
export type { PublicPageData };
export declare function renderPublicPage(data: PublicPageData, shell: PageShell): string;
export declare function renderMessagePage(input: { title: string; body: string; lang: Locale | "en"; theme?: Theme }, shell: PageShell): string;
