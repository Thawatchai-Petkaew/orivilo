import { expect } from "storybook/test";
import type { Messages } from "../i18n/messages/index";
import { fill } from "../i18n/messages/index";
import { textOf } from "./business-story-helpers";

/**
 * The honesty play of ORV-339 spec row 27 (`logo-label-1`), shared by the logo mark stories and the
 * guidebook's: it reads the rendered words of a scope and holds four things.
 *
 * 1. Each `img` has, in its own `[data-draft]`, `[data-picked]` or `[data-item]`, exactly one draft
 *    label and exactly one model line, each the catalog's words.
 * 2. The words of `logo-label-1` (final, trademark, cleared, screened, unique, original, registrable
 *    and owned; the Thai words that say the same) appear only inside the draft label and the
 *    direction line, which the scan takes out before it reads the rest.
 * 3. No line says a logo is ready or done.
 * 4. A scope holds no more label lines than it holds draft holders, so a label never stands alone.
 */

/**
 * The Thai words are written as escapes so no Thai string stands in code outside the catalog
 * (`check-i18n`): trademark, not a copy, ownership, the real logo; and, for the second list,
 * finished, ready to use, complete.
 */
const WORDS = {
  en: [
    /\bfinal\b/i,
    /\btrademarks?\b/i,
    /\bcleared\b/i,
    /\bscreened\b/i,
    /\bunique\b/i,
    /\boriginal\b/i,
    /\bregistrable\b/i,
    /\bowned\b/i,
  ],
  th: [
    new RegExp(
      "\u0e40\u0e04\u0e23\u0e37\u0e48\u0e2d\u0e07\u0e2b\u0e21\u0e32\u0e22\u0e01\u0e32\u0e23\u0e04\u0e49\u0e32",
    ),
    new RegExp("\u0e44\u0e21\u0e48\u0e0b\u0e49\u0e33"),
    new RegExp(
      "\u0e04\u0e27\u0e32\u0e21\u0e40\u0e1b\u0e47\u0e19\u0e40\u0e08\u0e49\u0e32\u0e02\u0e2d\u0e07",
    ),
    new RegExp("\u0e42\u0e25\u0e42\u0e01\u0e49\u0e08\u0e23\u0e34\u0e07"),
  ],
} as const;

const DONE = {
  en: [/\bready\b/i, /\bdone\b/i, /\bfinished\b/i, /\bcomplete(?:d)?\b/i],
  th: [
    new RegExp("\u0e40\u0e2a\u0e23\u0e47\u0e08"),
    new RegExp("\u0e1e\u0e23\u0e49\u0e2d\u0e21\u0e43\u0e0a\u0e49"),
    new RegExp("\u0e2a\u0e21\u0e1a\u0e39\u0e23\u0e13\u0e4c"),
  ],
} as const;

/** The scope's words with the two lines `logo-label-1` names taken out. */
export function textOutsideLabelLines(scope: Element): string {
  const clone = scope.cloneNode(true) as Element;
  for (const line of clone.querySelectorAll("[data-draft-label], [data-direction]")) line.remove();
  return textOf(clone);
}

export async function expectLogoHonesty(scope: Element, m: Messages, locale: "th" | "en") {
  const images = [...scope.querySelectorAll("img")];
  for (const img of images) {
    const holder = img.closest("[data-draft], [data-picked], [data-item]");
    await expect(holder, `an image outside any draft: ${img.getAttribute("alt")}`).not.toBeNull();
    const labels = holder?.querySelectorAll("[data-draft-label]") ?? [];
    const models = holder?.querySelectorAll("[data-draft-model]") ?? [];
    await expect(labels).toHaveLength(1);
    await expect(models).toHaveLength(1);
    await expect(textOf(labels[0] as Element)).toBe(m.business.logoMark.draftLabel);
    await expect(textOf(models[0] as Element)).toMatch(
      new RegExp(
        `^${fill(m.business.logoMark.model, { model: "@@" })
          .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
          .replace("@@", "\\S+")}$`,
      ),
    );
  }
  const holders = [scope, ...scope.querySelectorAll("*")].filter((el) =>
    el.matches("[data-draft], [data-item=logo-mark]"),
  );
  const lines = scope.querySelectorAll("[data-draft-label]");
  await expect(lines.length).toBeLessThanOrEqual(holders.length);
  // The picked panel is also a `[data-draft]`, so a draft that failed to load keeps its label.
  const rest = textOutsideLabelLines(scope);
  for (const word of WORDS[locale])
    await expect(rest, `${word} outside the label lines`).not.toMatch(word);
  for (const word of DONE[locale])
    await expect(rest, `${word} says a logo is done`).not.toMatch(word);
}
