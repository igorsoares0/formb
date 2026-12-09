import type { RespondentMessages, Theme, ThemeChrome } from "@formline/form-core/runtime";

/** Page furniture of a theme (see themeSchema.chrome). */
export function chromeOf(theme: Theme): ThemeChrome {
  return theme.chrome ?? "standard";
}

/** Header or footer counter, written the way each theme sets it. */
export function counterText(chrome: ThemeChrome, messages: RespondentMessages, current: number, total: number): string {
  if (chrome === "ledger") return `${current} / ${total}`;
  if (chrome === "zine") return `${String(current).padStart(2, "0")}/${String(total).padStart(2, "0")}`;
  return messages.questionOf(current, total);
}

/** Label of the button that moves to the next question (the last one says Submit). */
export function nextLabel(chrome: ThemeChrome, messages: RespondentMessages): string {
  if (chrome === "ledger" || chrome === "poster") return messages.continue;
  if (chrome === "zine") return `${messages.nextStep} →`;
  return messages.ok;
}

/** Whether the OK button shows a tick after its label. */
export function nextHasTick(chrome: ThemeChrome): boolean {
  return chrome === "standard";
}

/** Text beside the button on a question ("press Enter ↵", "or press Enter"), or nothing. */
export function enterHint(chrome: ThemeChrome, messages: RespondentMessages): string | null {
  if (chrome === "standard") return messages.pressEnter;
  if (chrome === "ledger") return messages.orPressEnter;
  return null;
}

/** Headers and footers that sit inside the question column instead of across the page. */
export function chromeInColumn(chrome: ThemeChrome): boolean {
  return chrome === "zine" || chrome === "poster";
}
