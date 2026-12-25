/**
 * Trial for ORV-371, not product code. Paints a blank ORIVILO scene in another brand's colour.
 *
 * The six scenes in `.storybook/static/orv-274/` were made with one flat violet, #7A22C7. Only the
 * violet pixels move, in OKLab, so the black phone, the white card, the wall and the light stay as
 * they are. Lightness moves with the colour: a yellow brand gets a light sign, not a dark one.
 *
 * Input and output are RGBA bytes, as `ImageData.data` holds them. No library.
 */
const SCENE_VIOLET = "#7A22C7";
/** A hue this near the violet is painted whole; the weight falls to nothing over the next 20 degrees. */
const HUE_WHOLE = 35;
const HUE_FADE = 20;
/** Below this chroma a pixel is grey, and grey has no hue to move. */
const GREY_CHROMA = 0.03;

const LINEAR = Float64Array.from({ length: 256 }, (_, v) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});
const toByte = (c) =>
  255 * (c <= 0.0031308 ? 12.92 * Math.max(c, 0) : 1.055 * Math.min(c, 1) ** (1 / 2.4) - 0.055);

function oklab(r, g, b) {
  const [R, G, B] = [LINEAR[r], LINEAR[g], LINEAR[b]];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function hexToOklab(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return oklab(n >> 16, (n >> 8) & 255, n & 255);
}

const clamp = (x, low, high) => Math.min(high, Math.max(low, x));

/** @param {Uint8ClampedArray} rgba  @param {string} hex the brand's signature colour, "#5A7D61" */
export function recolourScene(rgba, hex) {
  const [vL, vA, vB] = hexToOklab(SCENE_VIOLET);
  const [tL, tA, tB] = hexToOklab(hex);
  const vChroma = Math.hypot(vA, vB);
  const vHue = Math.atan2(vB, vA);
  const out = new Uint8ClampedArray(rgba);
  for (let i = 0; i < rgba.length; i += 4) {
    const [L, a, b] = oklab(rgba[i], rgba[i + 1], rgba[i + 2]);
    const chroma = Math.hypot(a, b);
    let off = Math.abs(Math.atan2(b, a) - vHue) * (180 / Math.PI);
    if (off > 180) off = 360 - off;
    const violet =
      clamp((HUE_WHOLE + HUE_FADE - off) / HUE_FADE, 0, 1) * clamp(chroma / GREY_CHROMA, 0, 1);
    if (violet === 0) continue;
    // How much of the flat violet this pixel holds: 1 on the lit surface, less in shadow and glow.
    const share = clamp(chroma / vChroma, 0, 1.2);
    const l2 = L + violet * Math.min(share, 1) * (tL - vL) * clamp(L / vL, 0, 1.1);
    const a2 = a * (1 - violet) + share * tA * violet;
    const b2 = b * (1 - violet) + share * tB * violet;
    const l = (l2 + 0.3963377774 * a2 + 0.2158037573 * b2) ** 3;
    const m = (l2 - 0.1055613458 * a2 - 0.0638541728 * b2) ** 3;
    const s = (l2 - 0.0894841775 * a2 - 1.291485548 * b2) ** 3;
    out[i] = toByte(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
    out[i + 1] = toByte(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
    out[i + 2] = toByte(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
  }
  return out;
}
