/**
 * The brand's colour as code judges and shows it (ORV-363 tech notes sections 3 and 4; spec
 * `colour-offer-1`, ADR 0030): which offers of the model may be shown, the cautions of a colour and
 * the small palette of a brand, `brand-palette-1`. Pure, and no model is called here. These are
 * values of the customer's brand, never a token, profile or recipe of the Studio.
 */

import { cultureFlagsOf, type CultureFlag, type LineupAudit } from "../color-audit";
import { COLOR_SWATCHES, FEEDBACK_FAMILIES, surfaceCanvasOf } from "../color-palette";
import type { SwatchValue } from "../color-palette";
import type { ColorDecisionValue } from "../rules";
import { ownColourOf, type ColorOutcome, type OwnCheck, type OwnColour } from "./expression";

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
    crowd: checkOf(colour, "crowd"),
    culture: cultureFlagsOf(hex),
  };
}

/** The hex with its HSL lightness raised by `points` of 100. */
function lighter(hex: string, points: number): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const from = (max + min) / 2;
  const saturation = delta === 0 ? 0 : delta / (1 - Math.abs(2 * from - 1));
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

/** The hex itself when it stands out on the dark canvas, else the first lighter one of its hue. */
function darkValueOf(hex: string): string {
  let value = hex;
  // Ends at white at the latest, which stands out on every dark canvas.
  for (let points = 1; checkOf(judged(value), "page", "dark").result !== "pass"; points += 1) {
    value = lighter(hex, points);
  }
  return value;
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
