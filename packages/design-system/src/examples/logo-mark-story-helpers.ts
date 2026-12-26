import { expect } from "storybook/test";
import type { Messages } from "../i18n/messages/index";
import { fill } from "../i18n/messages/index";
import { atWindow, textOf } from "./business-story-helpers";

/**
 * The honesty play of ORV-339 spec row 27 (`logo-label-1`), shared by the logo mark stories and the
 * guidebook's: it reads the rendered words of a scope and holds four things.
 *
 * 1. A picture among the drafts of a round (`ul[data-drafts]`) has, on its own tile, exactly one
 *    short mark; the round has, once and beside its list, exactly one `[data-round-notice]` with the
 *    whole draft label and the model line, and the picture is described by it (ORV-393). Every other
 *    `img` has, in its own `[data-draft]`, `[data-picked]` or `[data-item]`, exactly one draft label
 *    and exactly one model line. Each is the catalog's words.
 * 2. The words of `logo-label-1` (final, trademark, cleared, screened, unique, original, registrable
 *    and owned; the Thai words that say the same) appear only inside the draft label and the
 *    direction line, which the scan takes out before it reads the rest.
 * 3. No line says a logo is ready or done.
 * 4. A scope holds no more label lines than it holds draft holders, so a label never stands alone.
 *
 * For a round, the notice and every mark must also be seen (not only in the DOM), and every button
 * in a tile must be described by that notice.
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

/** Exactly one draft label and one model line in `holder`, each the catalog's words. */
async function expectWholeLabel(holder: Element, m: Messages) {
  const labels = holder.querySelectorAll("[data-draft-label]");
  const models = holder.querySelectorAll("[data-draft-model]");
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

/** A person sees it: displayed, not hidden or clear, and larger than a clipped pixel. */
async function expectSeen(el: Element, what: string) {
  await expect(el, what).toBeVisible();
  const box = el.getBoundingClientRect();
  await expect(Math.min(box.width, box.height), what).toBeGreaterThan(1);
}

export async function expectLogoHonesty(scope: Element, m: Messages, locale: "th" | "en") {
  // A round says the whole notice once, beside its drafts, and each tile carries the short mark.
  for (const round of scope.querySelectorAll("ul[data-drafts]")) {
    const notices = round.parentElement?.querySelectorAll(":scope > [data-round-notice]") ?? [];
    await expect(notices, "a round without its one notice").toHaveLength(1);
    const notice = notices[0] as Element;
    await expectWholeLabel(notice, m);
    for (const line of notice.querySelectorAll("[data-draft-label], [data-draft-model]"))
      await expectSeen(line, "a round's notice nobody sees");
    for (const tile of round.querySelectorAll("[data-draft]")) {
      const marks = tile.querySelectorAll("[data-draft-mark]");
      await expect(marks, "a draft without its mark").toHaveLength(1);
      await expect(textOf(marks[0] as Element)).toBe(m.business.logoMark.shortMark);
      await expectSeen(marks[0] as Element, "a mark nobody sees");
      for (const button of tile.querySelectorAll("button, [role=button]"))
        await expect(
          button.getAttribute("aria-describedby"),
          `a button not described by the notice: ${button.textContent}`,
        ).toBe(notice.id);
    }
  }
  for (const img of scope.querySelectorAll("img")) {
    const holder = img.closest("[data-draft], [data-picked], [data-item]");
    await expect(holder, `an image outside any draft: ${img.getAttribute("alt")}`).not.toBeNull();
    const round = img.closest("ul[data-drafts]");
    if (round === null) {
      await expectWholeLabel(holder as Element, m);
      // The pick's picture is described by the labels beside it (row 7).
      if (holder?.matches("[data-picked]")) {
        const by = document.getElementById(img.getAttribute("aria-describedby") ?? "");
        await expect(by, "the pick's picture with no description").toBe(
          holder.querySelector("[data-labels]"),
        );
      }
      continue;
    }
    const described = document.getElementById(img.getAttribute("aria-describedby") ?? "");
    await expect(described, "a picture with no description").not.toBeNull();
    await expect(
      described?.closest("[data-round-notice]")?.parentElement,
      "described by another round's notice",
    ).toBe(round.parentElement);
    await expectWholeLabel(described as Element, m);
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

/**
 * The phrase play of ORV-339 design P3 (rows 22 to 26 and 28): a copy line set in phrases breaks
 * between its phrases and never inside one. The view and the guidebook item set every line of the
 * design's list A in `Phrases`: each part an inline block that cannot break inside itself unless it
 * is wider than its line. A line that is not set in phrases has no inline block in it, so it fails
 * the first check; a phrase that breaks inside itself is taller than one line, so it fails the
 * second.
 */
const PHRASE = "span.inline-block";

/** The windows of design P3 and the Thai lines read at each. */
export const PHRASE_WIDTHS = [360, 390, 414, 1440] as const;

/** The deepest elements of the scope whose whole text is `line` (no child holds it all). */
const holdersOf = (scope: Element, line: string) =>
  [...scope.querySelectorAll<HTMLElement>("*")].filter(
    (el) => el.textContent === line && ![...el.children].some((c) => c.textContent === line),
  );

/**
 * Every line in `lines` is shown, set in phrases, and no phrase of it is taller than one line: each
 * innermost inline block has the height of its own line height, within 0.5, so no rendered line
 * starts or ends inside a phrase. The text is compared as the catalog holds it, U+200B and U+00A0
 * included, so a line whose marks were dropped is not found.
 */
export async function expectPhrasesWhole(scope: Element, lines: readonly string[]) {
  for (const line of lines) {
    const holders = holdersOf(scope, line);
    await expect(holders.length, `no element holds the line "${line}"`).toBeGreaterThan(0);
    for (const holder of holders) {
      const phrases = holder.matches(PHRASE) ? [holder] : [...holder.querySelectorAll(PHRASE)];
      await expect(phrases.length, `"${line}" is not set in phrases`).toBeGreaterThan(0);
      for (const phrase of phrases.filter((p) => p.querySelector(PHRASE) === null)) {
        const one = parseFloat(getComputedStyle(phrase).lineHeight);
        await expect(Number.isNaN(one), "a line height in pixels").toBe(false);
        const taller = phrase.getBoundingClientRect().height - one;
        await expect(
          Math.abs(taller),
          `"${phrase.textContent}" breaks inside itself: ${taller}px beyond one line`,
        ).toBeLessThanOrEqual(0.5);
      }
    }
  }
}

/**
 * Each `[data-draft-model]` in the scope holds the model id in exactly two phrases split after its
 * one slash, the first ending in "/", with a `<wbr>` between them (design P3 c): the id breaks only
 * at its slash, never at a hyphen, a dot or a digit.
 */
export async function expectModelIdWhole(scope: Element, modelId: string) {
  const cut = modelId.indexOf("/") + 1;
  const [head, tail] = [modelId.slice(0, cut), modelId.slice(cut)];
  const models = [...scope.querySelectorAll("[data-draft-model]")];
  await expect(models.length, "a model line to read").toBeGreaterThan(0);
  for (const model of models) {
    const spans = [...model.querySelectorAll(PHRASE)];
    const first = spans.filter((s) => (s.textContent ?? "").includes(head));
    const second = spans.filter((s) => (s.textContent ?? "").includes(tail));
    await expect(first, `the id's head "${head}" in one phrase`).toHaveLength(1);
    await expect(second, `the id's tail "${tail}" in one phrase`).toHaveLength(1);
    await expect(first[0]).not.toBe(second[0]);
    await expect(first[0]?.textContent?.endsWith("/")).toBe(true);
    await expect(first[0]?.nextElementSibling?.tagName).toBe("WBR");
    await expect(first[0]?.nextElementSibling?.nextElementSibling).toBe(second[0]);
  }
}

/**
 * `check` at each of the four windows of design P3, with the lines whole and no horizontal scroll at
 * each. `check` takes the width, for the layout a window changes.
 */
export async function expectPhrasesAtEveryWidth(
  scope: Element,
  lines: readonly string[],
  check?: (width: number) => Promise<void>,
) {
  for (const width of PHRASE_WIDTHS) {
    await atWindow(width, 1000, async () => {
      await expectPhrasesWhole(scope, lines);
      await expect(
        document.documentElement.scrollWidth,
        `no horizontal scroll at ${width}`,
      ).toBeLessThanOrEqual(width);
      await check?.(width);
    });
  }
}
