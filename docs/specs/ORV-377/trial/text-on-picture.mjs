/**
 * Trial for ORV-377, not product code. Words that stand on a picture (`text-on-picture-1`): which of
 * two paints they take, and how much of the opposite paint is laid under them, so that they read at
 * 4.5:1 on whatever the picture shows there. The same picture always gives the same answer.
 *
 * Input is RGBA bytes, as `ImageData.data` holds them. No library.
 */

/** Text needs this contrast (WCAG 1.4.3, and rule 7 of the book). */
const NEEDED = 4.5;
/** One sample in twenty may miss it: a single bright leaf does not decide for the whole picture. */
const SHARE = 0.05;
/** How much is laid under the words, least first. The last one passes on any picture, white or black. */
const VEILS = [0, 0.12, 0.24, 0.36, 0.48, 0.6, 0.72];

const linear = Array.from({ length: 256 }, (_, v) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});
const light = (r, g, b) => 0.2126 * linear[r] + 0.7152 * linear[g] + 0.0722 * linear[b];
const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const parse = (hex) => {
  const n = Number.parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};

/**
 * @param {Uint8ClampedArray} rgba the picture as the page shows it (cropped), any size
 * @param {number} width
 * @param {{ x: number, y: number, w: number, h: number }[]} boxes where words stand, in shares of the picture
 * @param {{ dark: string, light: string }} paints the brand's text colour and white, as hex
 * @returns {{ paint: "dark" | "light", veil: number }} `veil` is the share of the opposite paint under the words
 */
export function textOnPicture(rgba, width, boxes, paints) {
  const height = rgba.length / 4 / width;
  const at = [];
  for (const box of boxes) {
    const x1 = Math.min(width, Math.ceil((box.x + box.w) * width));
    const y1 = Math.min(height, Math.ceil((box.y + box.h) * height));
    for (let y = Math.max(0, Math.floor(box.y * height)); y < y1; y += 1) {
      for (let x = Math.max(0, Math.floor(box.x * width)); x < x1; x += 1)
        at.push((y * width + x) * 4);
    }
  }
  /** The first veil that lets these words read, as its place in VEILS. */
  const least = (words, ground) => {
    const own = light(...words);
    const step = VEILS.findIndex((v) => {
      const on = (c, k) => Math.round(rgba[c] * (1 - v) + ground[k] * v);
      const missed = at.filter(
        (i) => contrast(own, light(on(i, 0), on(i + 1, 1), on(i + 2, 2))) < NEEDED,
      );
      return missed.length <= at.length * SHARE;
    });
    return step < 0 ? VEILS.length - 1 : step;
  };
  const [dark, pale] = [parse(paints.dark), parse(paints.light)];
  const asDark = least(dark, pale);
  const asLight = least(pale, dark);
  // The paint that hides less of the picture. Where dark words need a veil too, light ones win up to
  // two steps more: a photograph takes a shadow well, a white veil looks like fog.
  const paint = asDark === 0 || asLight > asDark + 2 ? "dark" : "light";
  return { paint, veil: VEILS[paint === "dark" ? asDark : asLight] };
}
