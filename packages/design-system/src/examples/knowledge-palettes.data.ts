import {
  buildColorPalette,
  COLOR_KEYS,
  COLOR_PALETTE_INPUTS,
  COLOR_RULES,
  STAND_IN_LINEUP,
  type ColorDecisionKey,
  type ColorInput,
  type ColorPaletteResult,
  type PaletteFailure,
} from "@orivilo/intent-engine";

/**
 * The inputs of the palette page (ORV-317 `palette-page-inputs-1`) and what the engine builds from
 * them. The two constants below are the only literals the page holds; every other value on the page
 * is read from the results (`palette-page-data-1`, guarded by `knowledge-palettes.test.ts`). The
 * page passes no `swatches` and never reads the curated swatch table itself.
 */

/**
 * ORIVILO's worked example: the facts of ORV-20 as the engine's tests hold them, with the stand-in
 * lineup. The lineup is a stand-in, not read from real brands.
 */
export const ORIVILO_INPUT: ColorInput = {
  facts: {
    personality: { playful: 65, expressive: 70, structured: 80, warm: 70, premium: 65 },
    industry: null,
    audiences: [],
    avoid: [],
  },
  lineup: STAND_IN_LINEUP,
};

/**
 * The failed-check demonstration (`palette-page-demo-1`, ORV-125 row 30's E1 input): ORIVILO's input
 * with a test rule that forces the signature to lime and two lime competitors added. The product
 * never uses this rule.
 */
export const DEMO_INPUT: ColorInput = {
  facts: {
    personality: { playful: 65, expressive: 70, structured: 80, warm: 70, premium: 65 },
    industry: null,
    audiences: [],
    avoid: [],
  },
  lineup: [
    ...STAND_IN_LINEUP,
    { name: "stand-in-h", hex: "#C6F432" },
    { name: "stand-in-i", hex: "#B5E61D" },
  ],
  rules: [
    ...COLOR_RULES,
    {
      schemaVersion: "1.0",
      version: 1,
      topic: "color",
      id: "color.signature.fixture-lime",
      priority: 90,
      when: { axis: "expressive", atLeast: 55 },
      then: [{ set: "signature", to: "lime" }],
      because: ["color.audit-the-category"],
    },
  ],
};

/** The values of the three decisions that tell one palette from another. */
export type Picks = Record<ColorDecisionKey, string>;

/** The decision values of a result, read from its evaluation; a decision the rules left open is empty. */
export function picksOf(result: ColorPaletteResult): Picks {
  const { decisions } = result.evaluation;
  return {
    signature: decisions.signature?.value ?? "",
    neutral: decisions.neutral?.value ?? "",
    canvas: decisions.canvas?.value ?? "",
  };
}

const samePicks = (a: Picks, b: Picks) => COLOR_KEYS.every((key) => a[key] === b[key]);

type Built = {
  orivilo: ColorPaletteResult;
  curated: readonly ColorPaletteResult[];
  demo: ColorPaletteResult;
};
let built: Built | undefined;

/** Built on first use and kept: the engine is pure, so the same input builds the same result. */
function palettes(): Built {
  built ??= {
    orivilo: buildColorPalette(ORIVILO_INPUT),
    curated: COLOR_PALETTE_INPUTS.map((input) => buildColorPalette(input)),
    demo: buildColorPalette(DEMO_INPUT),
  };
  return built;
}

export const oriviloPalette = (): ColorPaletteResult => palettes().orivilo;

/** The curated palette whose decision values, read from its own result, equal the picks. */
export function curatedPalette(picks: Picks): ColorPaletteResult {
  const found = palettes().curated.find((result) => samePicks(picksOf(result), picks));
  if (found === undefined) throw new Error("the page holds no palette for these picks");
  return found;
}

/** The result of the demonstration input: the engine hides the palette and names the failed check. */
export const demonstrationPalette = (): ColorPaletteResult => palettes().demo;

/** What an E1 failure names; null for any other failure shape. */
export function crowdedFailure(
  failure: PaletteFailure,
): Extract<PaletteFailure, { entries: number }> | null {
  return "entries" in failure ? failure : null;
}
