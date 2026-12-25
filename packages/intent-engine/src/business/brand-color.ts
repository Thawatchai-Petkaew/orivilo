/**
 * The brand's colour as code judges and shows it (ORV-363 tech notes sections 3 and 4; spec
 * `colour-offer-1`, ADR 0030): which offers of the model may be shown, the cautions of a colour,
 * the small palette of a brand, `brand-palette-1`, and which colour stands, `colour-carry-2`
 * (section 5). Pure, and no model is called here. These are values of the customer's brand, never a
 * token, profile or recipe of the Studio.
 */

import {
  classifyHex,
  cultureFlagsOf,
  type CultureFlag,
  type HueFamily,
  type LineupAudit,
} from "../color-audit";
import { contrastRatio } from "../measures/page";
import { COLOR_SWATCHES, FEEDBACK_FAMILIES, surfaceCanvasOf } from "../color-palette";
import type { SwatchValue } from "../color-palette";
import type { ColorDecisionValue } from "../rules";
import type { BusinessFieldLabelKey } from "./view";
import {
  ownColourOf,
  type ColorOutcome,
  type OwnCheck,
  type OwnColour,
  type SignatureFamily,
} from "./expression";

type Neutral = ColorDecisionValue<"neutral">;
type Canvas = ColorDecisionValue<"canvas">;

/**
 * The least favourable canvases the rules can choose, `warm` and `soft`: the darkest light one and
 * the lightest dark one. What passes on them passes on every canvas.
 */
const HARDEST: Pick<ColorOutcome, "neutral" | "canvas"> = {
  neutral: { value: "warm", rule: "" },
  canvas: { value: "soft", rule: "" },
};

/** `own-colour-checks-1` over one hex. A value that is no `#RRGGBB` in upper case is a bug here. */
function judged(hex: string, audit: LineupAudit | null = null): OwnColour {
  const colour = ownColourOf(hex, { ...HARDEST, audit });
  if (colour === null) throw new Error("A colour is #RRGGBB in upper case.");
  return colour;
}

/** The check of an id; `page` runs once per mode. */
const checkOf = <Id extends OwnCheck["id"]>(
  colour: OwnColour,
  id: Id,
  mode?: "light" | "dark",
): Extract<OwnCheck, { id: Id }> =>
  colour.checks.find(
    (check) => check.id === id && (mode === undefined || ("mode" in check && check.mode === mode)),
    // `ownColourOf` always returns every check, each id once and `page` once per mode.
  ) as Extract<OwnCheck, { id: Id }>;

/** Why `colour-offer-1` drops an offer, in the order the parts are asked. */
export type OfferFault = "text" | "page" | "family";

/** How many offers stand (spec `colour-offer-1`). */
const KEPT_MAX = 3;

/**
 * `colour-offer-1`: walks the offers in the model's order and keeps the first three that pass the
 * `text` check and the light `page` check, each of another colour family. A failed offer is
 * dropped, never repaired. `dropped` counts every failed offer, also after the third kept one.
 */
export function keptOffers<T extends { hex: string }>(
  offers: readonly T[],
): { kept: T[]; dropped: Record<OfferFault, number> } {
  const kept: T[] = [];
  const families = new Set<string>();
  const dropped: Record<OfferFault, number> = { text: 0, page: 0, family: 0 };
  for (const offer of offers) {
    const colour = judged(offer.hex);
    if (checkOf(colour, "text").result !== "pass") dropped.text += 1;
    else if (checkOf(colour, "page", "light").result !== "pass") dropped.page += 1;
    else if (families.has(colour.family)) dropped.family += 1;
    else if (kept.length < KEPT_MAX) {
      kept.push(offer);
      families.add(colour.family);
    }
  }
  return { kept, dropped };
}

/** The families close to the status colours of an app: E5's, and `teal`, the product's own success. */
export const STATUS_FAMILIES: readonly string[] = Object.freeze([...FEEDBACK_FAMILIES, "teal"]);

export type ColourCautions = {
  /** Close to the status colours of an app. */
  status: boolean;
  /** No ink reads on it at 4.5 to 1 (the `text` check). Never true for a kept offer. */
  hardToRead: boolean;
  /** Under 3 to 1 on the darkest light background (the `page` check). Never true for a kept offer. */
  faint: boolean;
  /** Among the competitors' colours; not run with none given. */
  crowd: Extract<OwnCheck, { id: "crowd" }>;
  /** `color-culture-1`. */
  culture: CultureFlag[];
};

/** The cautions of a colour's light hex, whatever its source. None drops or changes a colour. */
export function cautionsOf(hex: string, audit: LineupAudit | null): ColourCautions {
  const colour = judged(hex, audit);
  return {
    status: STATUS_FAMILIES.includes(colour.family),
    hardToRead: checkOf(colour, "text").result === "fail",
    faint: checkOf(colour, "page", "light").result === "fail",
    crowd: checkOf(colour, "crowd"),
    culture: cultureFlagsOf(hex),
  };
}

/** The hex with its HSL lightness raised by `points` of 100. With `grey`, the hue is dropped. */
function lighter(hex: string, points: number, grey: boolean): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const from = (max + min) / 2;
  const saturation = grey || delta === 0 ? 0 : delta / (1 - Math.abs(2 * from - 1));
  // The hue in sixths of the circle.
  let sector = 0;
  if (delta !== 0) {
    if (max === r) sector = (g - b) / delta;
    else if (max === g) sector = (b - r) / delta + 2;
    else sector = (r - g) / delta + 4;
  }
  const lightness = Math.min(1, from + points / 100);
  const reach = saturation * Math.min(lightness, 1 - lightness);
  const channel = (offset: number) => {
    const k = (offset + sector * 2 + 12) % 12;
    const value = lightness - reach * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`.toUpperCase();
}

/** The lightest of the dark canvases, `HARDEST`: what reads on it reads on every one. */
const DARK_CANVAS = surfaceCanvasOf("warm", "soft").dark;
const DARK_VALUE_MIN = 7;
const DARK_VALUE_APART = 1.5;

/**
 * The value for dark grounds (ORV-361 design section 3): a colour that reaches 7 to 1 on the dark
 * canvas keeps its hex, every other one takes the first lighter value of its hue that reaches 7
 * there and stands 1.5 from the colour itself. An ink has no hue worth naming (`classifyHex`), so its
 * value is a grey: a near black's HSL saturation is close to full and would make it vivid.
 */
function darkValueOf(hex: string): string {
  const ratio = (a: string, b: string) => contrastRatio(a.slice(1), b.slice(1));
  if (ratio(hex, DARK_CANVAS) >= DARK_VALUE_MIN) return hex;
  const family = classifyHex(hex);
  const grey = family === "ink" || family === "paper";
  let value = hex;
  // Ends at white at the latest, which reads on the dark canvas and stands apart from such a colour.
  for (
    let points = 1;
    ratio(value, DARK_CANVAS) < DARK_VALUE_MIN || ratio(value, hex) < DARK_VALUE_APART;
    points += 1
  ) {
    value = lighter(hex, points, grey);
  }
  return value;
}

/** Black or white for small text on a colour: the one that reads better, never under 4.58 to 1. */
export function swatchInkOf(hex: string): "#000000" | "#FFFFFF" {
  const ratio = (ink: string) => contrastRatio(ink, hex.slice(1));
  return ratio("000000") >= ratio("FFFFFF") ? "#000000" : "#FFFFFF";
}

export type BrandPalette = {
  signature: SwatchValue;
  /** The text on the signature. */
  onSignature: SwatchValue;
  /** `text.primary`, `text.secondary` and `border.subtle` of the grey set; null with no decision. */
  greys: { primary: SwatchValue; secondary: SwatchValue; border: SwatchValue } | null;
  background: SwatchValue | null;
};

/**
 * `brand-palette-1`: six values from the chosen hex and the two decisions of the personality. The
 * light signature is the hex and code never changes it. A missing decision leaves its parts null:
 * no default is filled in (ADR 0017 decision 5).
 */
export function brandPaletteOf(
  hex: string,
  neutral: Neutral | null,
  canvas: Canvas | null,
): BrandPalette {
  const dark = darkValueOf(hex);
  const inkOn = (value: string) => checkOf(judged(value), "text").inkHex;
  const set = neutral === null ? null : COLOR_SWATCHES.neutral[neutral];
  return {
    signature: { light: hex, dark },
    onSignature: { light: inkOn(hex), dark: inkOn(dark) },
    greys:
      set === null
        ? null
        : {
            primary: { ...set["text.primary"] },
            secondary: { ...set["text.secondary"] },
            border: { ...set["border.subtle"] },
          },
    background: neutral === null || canvas === null ? null : surfaceCanvasOf(neutral, canvas),
  };
}

/** The six parts of the rules' signature, read from its roles; null when a gate holds them back. */
function rulesPaletteOf(roles: ColorOutcome["roles"]): BrandPalette | null {
  const value = (role: string): SwatchValue | null => {
    const found = roles[role];
    return found === undefined ? null : { light: found.light, dark: found.dark };
  };
  const signature = value("brand.signature");
  const onSignature = value("brand.ink");
  if (signature === null || onSignature === null) return null;
  const primary = value("text.primary");
  const secondary = value("text.secondary");
  const border = value("border.subtle");
  return {
    signature,
    onSignature,
    greys:
      primary === null || secondary === null || border === null
        ? null
        : { primary, secondary, border },
    background: value("surface.canvas"),
  };
}

/** The words of the person's an offer rests on, under the label of their answer. */
export type ColourQuote = { labelKey: BusinessFieldLabelKey; text: string };

export type CarriedColour = {
  /** The light value; null when a failed palette check keeps every value back. */
  hex: string | null;
  /** `name`, `reason` and `quote` are of the offer that gave the colour, else null; so is `modelId`. */
  name: string | null;
  reason: string | null;
  modelId: string | null;
  quote: ColourQuote | null;
  /**
   * The draft and option a picked colour came from, to keep it again. Null for every other source,
   * and for a pick whose draft the server would refuse (one of an earlier intake).
   */
  draft: { id: string; option: 1 | 2 | 3 } | null;
  /** `brand-palette-1`; null with no value to read it from. */
  palette: BrandPalette | null;
  /** The cautions; with no `hex`, none. */
  crowd: ColourCautions["crowd"] | null;
  status: boolean;
  hardToRead: boolean;
  faint: boolean;
  culture: CultureFlag[];
} & (
  | { from: "picked" | "own" | "draft"; family: HueFamily }
  | { from: "rules"; family: SignatureFamily }
);

/** The offer a picked colour came from, as far as it is known. */
export type PickedOffer = {
  name: string;
  reason: string | null;
  modelId: string | null;
  quote: ColourQuote | null;
  draft: { id: string; option: 1 | 2 | 3 } | null;
};

/**
 * `colour-carry-2` (tech notes section 5), first match: the person's colour, picked or their own;
 * offer 1 of the stored draft; the signature the rules decided against the competitors' colours;
 * none. No family is guessed from the personality alone.
 *
 * `picked` is the offer the person's colour came from, null when they typed their own. `draft` is
 * the draft at hand.
 */
export function colourCarryOf(
  outcome: Pick<ColorOutcome, "own" | "signature" | "neutral" | "canvas" | "roles" | "audit">,
  picked: PickedOffer | null = null,
  draft: {
    modelId: string;
    options: ReadonlyArray<{ hex: string; name: string; reason: string; quote?: ColourQuote }>;
  } | null = null,
): CarriedColour | null {
  const { own, signature, neutral, canvas, roles, audit } = outcome;
  const noOffer = { name: null, reason: null, modelId: null, quote: null, draft: null };
  const shown = (hex: string) => ({
    hex,
    palette: brandPaletteOf(hex, neutral?.value ?? null, canvas?.value ?? null),
    ...cautionsOf(hex, audit),
  });

  if (own !== null) {
    const source =
      picked === null
        ? { from: "own" as const, ...noOffer }
        : { from: "picked" as const, ...picked };
    return { ...source, family: own.family, ...shown(own.hex) };
  }
  const first = draft?.options[0];
  if (draft !== null && first !== undefined) {
    const { hex, name, reason, quote = null } = first;
    return {
      from: "draft",
      family: classifyHex(hex),
      name,
      reason,
      modelId: draft.modelId,
      quote,
      draft: null,
      ...shown(hex),
    };
  }

  if (signature === null) return null;
  // The families the signature rules name are the signature's own list.
  const family = signature.value as SignatureFamily;
  const hex = roles["brand.signature"]?.light ?? null;
  return {
    from: "rules",
    family,
    ...noOffer,
    hex,
    palette: rulesPaletteOf(roles),
    ...(hex === null
      ? { crowd: null, status: false, hardToRead: false, faint: false, culture: [] }
      : cautionsOf(hex, audit)),
  };
}
