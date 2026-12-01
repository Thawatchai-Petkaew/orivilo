import type { Lineup } from "./color-audit";
import type { ColorInput } from "./color-rules";
import type { BriefFacts } from "./rules";

/**
 * STAND-IN lineup for the ORIVILO worked example (ORV-20 spec, decision 3). These hexes stand for
 * the brand CI method's audit conclusion (§5.1: violet 250 to 265, black, cream with clay). They
 * are not sampled from any real brand's assets, and the names are deliberately not brand names.
 */
export const STAND_IN_LINEUP: Lineup = [
  { name: "stand-in-a", hex: "#5B3FD9" },
  { name: "stand-in-b", hex: "#6E4AE8" },
  { name: "stand-in-c", hex: "#7B5CF0" },
  { name: "stand-in-d", hex: "#111111" },
  { name: "stand-in-e", hex: "#0A0A0A" },
  { name: "stand-in-f", hex: "#D2691E" },
  { name: "stand-in-g", hex: "#C8743F" },
];

/** ORIVILO's vector, the stand-in worked example of ORV-20, with the three axes the 24 inputs move. */
const paletteFacts = (expressive: number, warm: number, premium: number): BriefFacts => ({
  personality: { playful: 65, expressive, structured: 80, warm, premium },
  industry: null,
  audiences: [],
  avoid: [],
});

/** The stand-in lineup plus a crowd of two, named so no name repeats the lineup's. */
const withCrowd = (...hexes: [string, string]): Lineup => [
  ...STAND_IN_LINEUP,
  { name: "crowd-a", hex: hexes[0] },
  { name: "crowd-b", hex: hexes[1] },
];

/** One row per signature and neutral: its axes, and the crowd that sends the signature to its fallback. */
const PALETTE_ROWS: readonly { expressive: number; warm: number; crowd?: [string, string] }[] = [
  { expressive: 70, warm: 20, crowd: ["#00B8D9", "#22C5E8"] }, // lime, cool: cyan crowded
  { expressive: 70, warm: 70 }, // lime, near
  { expressive: 70, warm: 80 }, // lime, warm
  { expressive: 70, warm: 20 }, // cyan, cool
  { expressive: 70, warm: 40 }, // cyan, near
  { expressive: 70, warm: 80, crowd: ["#C6F432", "#B5E61D"] }, // cyan, warm: lime crowded
  { expressive: 30, warm: 20, crowd: ["#14B8A6", "#0D9488"] }, // magenta, cool: teal crowded
  { expressive: 30, warm: 70 }, // magenta, near
  { expressive: 30, warm: 80 }, // magenta, warm
  { expressive: 30, warm: 20 }, // teal, cool
  { expressive: 30, warm: 40 }, // teal, near
  { expressive: 30, warm: 80, crowd: ["#D946EF", "#C026D3"] }, // teal, warm: magenta crowded
];

/**
 * One input for each of the 24 decision combinations (ORV-125 row 29), in the order signature
 * (lime, cyan, magenta, teal), then neutral (cool, near, warm), then canvas (soft, bright). Premium
 * 70 gives `soft`, 40 gives `bright`. No crowd is in the family of the signature it leads to.
 */
export const COLOR_PALETTE_INPUTS: readonly ColorInput[] = PALETTE_ROWS.flatMap((row) =>
  [70, 40].map((premium): ColorInput => ({
    facts: paletteFacts(row.expressive, row.warm, premium),
    lineup: row.crowd === undefined ? STAND_IN_LINEUP : withCrowd(...row.crowd),
  })),
);
