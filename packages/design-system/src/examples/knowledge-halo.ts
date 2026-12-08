import { expect } from "storybook/test";

/**
 * The ink check of design E9 (ORV-345, after the second sign-off of PR 292): with keyboard focus on
 * a knowledge link, the outer edge of its focus halo stays clear of the glyph ink of the nearest
 * line over it and of the nearest line under it, for the worst glyph that line can hold. Shared by
 * the plays of the three knowledge pages; not a component of the library.
 *
 * The check reads glyph bounds, not a screenshot. The layout and the baseline read the same on every
 * runner; the fixture's glyph bound is the outline on macOS and snapped to whole pixels on the Linux
 * runner, so a reading moves by up to half a pixel per edge between them. The fixture is set in the
 * neighbour line's computed font with `measureText`, and laid on that line's
 * box the way the browser lays a line (the baseline at the box top plus half of the line height
 * less the font's ascent and descent, plus the ascent). The Thai fixture is built from code
 * points, so no Thai string stands outside the locale catalog.
 */

/** How far the halo reaches beyond the link's box (DESIGN.md section 7; the global focus rule). */
export const HALO_REACH = 4;

/** The worst glyphs a line can hold: a Thai-capable line (copy, a term, a meta line) or an id line. */
export const WORST_INK = {
  /**
   * A consonant with an upper vowel and a tone mark, then the deepest lower marks. Built from code
   * points: a Thai string stands in the locale catalog only, and the copy check scans this file.
   */
  thai: String.fromCodePoint(
    0x0e02,
    0x0e36,
    0x0e49,
    0x0e19,
    0x0e1f,
    0x0e37,
    0x0e49,
    0x0e19,
    0x0e0b,
    0x0e37,
    0x0e49,
    0x0e2d,
    0x20,
    0x0e0e,
    0x0e39,
    0x0e0f,
    0x0e39,
  ),
  /** An engine slug: the tallest ascenders, a dot, then the deepest descenders. */
  id: "bdfhkl.gjpqy",
} as const;

/**
 * The least distance from the halo's edge to the fixture's glyph bounds, in px: the 2 px bound of
 * the design plus what a glyph bound reads short of the drawn ink in its proof (up to 1.5 px at the
 * top of a Thai-capable line, 1.7 at the top of an id line, 0.3 at the bottom of any line). The
 * `over` bound is that derivation itself, 2 px plus 0.3, with no rounding up.
 */
export const HALO_CLEAR = {
  /** From the halo edge under the link to the glyph top of the line under it. */
  under: { thai: 3.5, id: 3.7 },
  /** From the glyph bottom of the line over the link to the halo edge over it. */
  over: { thai: 2.3, id: 2.3 },
} as const;

export type InkKind = keyof typeof WORST_INK;

/** A line next to the link: the element that holds the text, and what that text can hold. */
export type HaloNeighbour = { line: HTMLElement; holds: InkKind };

/** The font of a line as a canvas takes it, from the line's computed style. */
function fontOf(line: HTMLElement) {
  const style = getComputedStyle(line);
  return `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
}

/**
 * Load the face the fixture is set in before it is measured. `document.fonts.ready` waits only for
 * loads already running, and a unicode-range face (Sarabun's Thai) starts loading when text asks for
 * it, so a play that is the first to need it would measure in a fallback font and read lenient
 * (1.4 px in the proof of 2026-12-08). Red when no face is found for the fixture or one fails.
 */
async function loadFaceOf(line: HTMLElement, holds: InkKind) {
  const font = fontOf(line);
  const faces = await document.fonts.load(font, WORST_INK[holds]);
  expect(faces.length, `a face is found for the ${holds} fixture in ${font}`).toBeGreaterThan(0);
  expect(
    faces.map((face) => face.status),
    `every face of the ${holds} fixture is loaded in ${font}`,
  ).toEqual(faces.map(() => "loaded"));
  expect(document.fonts.check(font, WORST_INK[holds]), `${font} is available for ${holds}`).toBe(
    true,
  );
}

/** The glyph bounds of the fixture laid on the line's first or last line box, in viewport px. */
function inkOf(line: HTMLElement, holds: InkKind, which: "first" | "last") {
  const style = getComputedStyle(line);
  const lineHeight = parseFloat(style.lineHeight);
  expect(lineHeight, "a neighbour line has a numeric line-height").toBeGreaterThan(0);
  const rect = line.getBoundingClientRect();
  const boxTop =
    which === "first"
      ? rect.top + parseFloat(style.borderTopWidth) + parseFloat(style.paddingTop)
      : rect.bottom -
        parseFloat(style.borderBottomWidth) -
        parseFloat(style.paddingBottom) -
        lineHeight;
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) throw new RangeError("no 2d canvas");
  ctx.font = fontOf(line);
  const m = ctx.measureText(WORST_INK[holds]);
  const baseline =
    boxTop +
    (lineHeight - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 +
    m.fontBoundingBoxAscent;
  return {
    top: baseline - m.actualBoundingBoxAscent,
    bottom: baseline + m.actualBoundingBoxDescent,
  };
}

/**
 * Focus the link as a keyboard does and assert the focus line and halo are drawn. A link keeps the
 * focus after the check so a screenshot of the same story shows it.
 */
async function focusWithKeyboard(link: HTMLElement) {
  link.focus();
  await expect(link).toHaveFocus();
  await expect(link.matches(":focus-visible"), "the link takes the keyboard's focus line").toBe(
    true,
  );
  await expect(getComputedStyle(link).boxShadow, "the halo is drawn").not.toBe("none");
}

/**
 * With keyboard focus on `link`, the halo's outer edge (the link's box less `HALO_REACH` at the top,
 * plus it at the bottom) is at least `HALO_CLEAR` from the fixture ink of the line over it and of the
 * line under it. A neighbour is given only where the place has one in the halo's columns.
 */
export async function expectHaloClearOfInk(
  link: HTMLElement,
  where: { over?: HaloNeighbour; under?: HaloNeighbour },
  place: string,
) {
  await document.fonts.ready;
  // The faces load before the box is read: a face arriving later could reflow the page.
  if (where.over) await loadFaceOf(where.over.line, where.over.holds);
  if (where.under) await loadFaceOf(where.under.line, where.under.holds);
  await focusWithKeyboard(link);
  const box = link.getBoundingClientRect();
  if (where.over) {
    const ink = inkOf(where.over.line, where.over.holds, "last");
    const clear = box.top - HALO_REACH - ink.bottom;
    expect(
      clear,
      `${place}: the halo's top edge is ${clear.toFixed(1)} px under the ink of the line over it, ${HALO_CLEAR.over[where.over.holds]} wanted`,
    ).toBeGreaterThanOrEqual(HALO_CLEAR.over[where.over.holds]);
  }
  if (where.under) {
    const ink = inkOf(where.under.line, where.under.holds, "first");
    const clear = ink.top - (box.bottom + HALO_REACH);
    expect(
      clear,
      `${place}: the halo's bottom edge is ${clear.toFixed(1)} px over the ink of the line under it, ${HALO_CLEAR.under[where.under.holds]} wanted`,
    ).toBeGreaterThanOrEqual(HALO_CLEAR.under[where.under.holds]);
  }
}
