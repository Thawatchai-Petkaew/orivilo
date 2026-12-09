// Computes every text and kept non-text contrast pair of the semantic layer and of the recipes under
// the neutral set, every profile and every brand profile, in both modes, and exits 1 when any floored
// pair is under its floor or any colour token is neither paired nor exempt (spec E0-5). Run:
// pnpm contrast (also a CI step). `--all` lists passing pairs too.
//
// The resting and hovered boundary of a control is not floored in these sets (ADR 0024, ORV-322):
// the four semantic pairs of BOUNDARY_RULES, the slots of BOUNDARY_RECIPE_PAIRS and the stops of
// RIM_RULES (the edge of light, ADR 0026, with the stage's rim of ORV-347) are computed and printed
// by name with their ratios and no pass or fail. Text on a translucent surface is floored over its
// worst backdrop (TRANSLUCENT_RULES, `uil-translucent-1`; the stage entries read each backdrop
// through the member's own saturate and, for the inner layer, the node's glass under it). The output
// makes no claim of WCAG 2.2 success criterion 1.4.11.
import { CONTRAST_SETS } from "../src/profiles/index.ts";
import {
  BOUNDARY_RECIPE_PAIRS,
  RECIPE_PAIRS,
  type RecipePairResult,
  recipePairResults,
} from "../src/recipes/pairs.ts";
import {
  RIM_RULES,
  TRANSLUCENT_RULES,
  checkContrast,
  checkTranslucent,
  reportBoundary,
  reportRim,
  semanticPairs,
  staleExemptions,
  unexplainedColours,
} from "../src/tokens/contrast-pairs.ts";
import { MODES, tokens } from "../src/tokens/index.ts";

const all = process.argv.includes("--all");
const results = checkContrast(CONTRAST_SETS, { boundary: "report" });
const failures = results.filter((r) => !r.pass);

const line = (r: (typeof results)[number]) =>
  `${r.pass ? "pass" : "FAIL"}  ${r.profile.padEnd(12)} ${r.mode.padEnd(5)} ${r.fg.padEnd(24)} on ${r.bg.padEnd(24)} ${String(r.ratio ?? "n/a").padStart(5)} / ${r.floor}  (${r.fgValue} on ${r.bgValue})`;

for (const r of all ? results : failures) console.log(line(r));

const recipes = recipePairResults(CONTRAST_SETS, RECIPE_PAIRS, MODES);
const recipeFailures = recipes.filter((r) => !passes(r));

function passes(r: RecipePairResult): boolean {
  return "floor" in r.pair && r.ratio !== null && r.ratio >= r.pair.floor;
}

const recipeLine = (r: RecipePairResult) =>
  `${passes(r) ? "pass" : "FAIL"}  ${r.profile.padEnd(12)} ${r.mode.padEnd(5)} ${`${r.pair.recipe} | ${r.pair.slot}`.padEnd(44)} ${r.pair.fg} on ${r.pair.bg} ${String(r.ratio ?? "n/a").padStart(5)} / ${"floor" in r.pair ? r.pair.floor : "none"}  (${r.fgValue} on ${r.bgValue})`;

for (const r of all ? recipes : recipeFailures) console.log(recipeLine(r));

// Text on a translucent surface: the surface at its share over each backdrop of its member, the
// lowest exact ratio kept. A FAIL line for any pair under its floor; with `--all`, every pair.
const translucent = checkTranslucent(CONTRAST_SETS);
const translucentFailures = translucent.filter((r) => !r.pass);
const translucentLine = (r: (typeof translucent)[number]) =>
  `${r.pass ? "pass" : "FAIL"}  ${r.profile.padEnd(12)} ${r.mode.padEnd(5)} ${r.member} | ${r.fg} ${r.ratio.toFixed(2)} / ${r.floor}  (lowest over ${r.backdrop})`;
for (const r of all ? translucent : translucentFailures) console.log(translucentLine(r));

// The boundary pairs, one line each with the ratio per set and mode. `none` is an edge that is none.
const ratioText = (ratio: number | null) => (ratio === null ? "none" : String(ratio));
const perSet = (
  rows: { profile: string; mode: string; ratio: number | null }[],
  format: (ratio: number | null) => string = ratioText,
) =>
  CONTRAST_SETS.map(({ id }) =>
    MODES.map(
      (mode) =>
        `${mode} ${format(rows.find((r) => r.profile === id && r.mode === mode)?.ratio ?? null)}`,
    ).join(", "),
  )
    .map((text, i) => `${CONTRAST_SETS[i]?.id}: ${text}`)
    .join("; ");

const boundarySemantic = reportBoundary(CONTRAST_SETS);
const boundarySemanticKeys = [...new Set(boundarySemantic.map((r) => `${r.fg} on ${r.bg}`))];
for (const key of boundarySemanticKeys) {
  const rows = boundarySemantic.filter((r) => `${r.fg} on ${r.bg}` === key);
  console.log(`report  semantic | ${key}  ${perSet(rows)}`);
}
const boundaryRecipes = recipePairResults(CONTRAST_SETS, BOUNDARY_RECIPE_PAIRS, MODES);
for (const pair of BOUNDARY_RECIPE_PAIRS) {
  const rows = boundaryRecipes.filter((r) => r.pair === pair);
  console.log(`report  ${pair.recipe} | ${pair.slot}  ${pair.fg} on ${pair.bg}  ${perSet(rows)}`);
}

// The rim, one line per rule, stop and parent: two decimals, no pass or fail (ADR 0026).
const rim = reportRim(CONTRAST_SETS);
const rimKeys = [...new Set(rim.map((r) => `${r.kind} ${r.stop} on ${r.ground} over ${r.on}`))];
for (const key of rimKeys) {
  const rows = rim.filter((r) => `${r.kind} ${r.stop} on ${r.ground} over ${r.on}` === key);
  console.log(`report  rim | ${key}  ${perSet(rows, (ratio) => (ratio ?? 0).toFixed(2))}`);
}

const problems: string[] = [];
for (const { id, set } of CONTRAST_SETS) {
  for (const path of unexplainedColours(set))
    problems.push(`${id}: ${path} is in no pair and not exempt`);
  for (const path of staleExemptions(set)) problems.push(`${id}: exemption for ${path} is stale`);
}
for (const p of problems) console.log(`FAIL  ${p}`);

// The lowest ratio among the floored semantic pairs, as the line has always printed it. A floored
// recipe pair can sit exactly at its floor of 3 (a disabled label), so the recipe list has its own
// floor check above and is not part of this figure.
const lowest = results.reduce((min, r) =>
  r.ratio !== null && (min.ratio === null || r.ratio < min.ratio) ? r : min,
);

const semanticCount = semanticPairs(tokens).length;
const sets = CONTRAST_SETS.length;
const modes = MODES.length;
const underFloor = failures.length + recipeFailures.length + translucentFailures.length;
const translucentPairs = TRANSLUCENT_RULES.reduce((n, rule) => n + rule.fg.length, 0);
console.log(
  `\n${semanticCount} semantic pairs x ${sets} sets x ${modes} modes = ${results.length} checks; ${RECIPE_PAIRS.length} recipe pairs x ${sets} x ${modes} = ${recipes.length} checks; ${translucentPairs} translucent pairs = ${translucent.length} checks over their worst backdrop; ${underFloor} under floor, ${problems.length} unexplained; lowest ${lowest.ratio} (${lowest.fg} on ${lowest.bg}, ${lowest.profile} ${lowest.mode})`,
);
const rimPairs = RIM_RULES.reduce((n, rule) => n + rule.on.length * 2, 0);
console.log(
  `${boundarySemanticKeys.length} semantic, ${BOUNDARY_RECIPE_PAIRS.length} recipe boundary and ${rimPairs} rim pairs x ${sets} x ${modes} = ${boundarySemantic.length + boundaryRecipes.length + rim.length} reported with no floor (ADR 0024); no claim of WCAG 2.2 SC 1.4.11`,
);
if (underFloor > 0 || problems.length > 0) process.exit(1);
