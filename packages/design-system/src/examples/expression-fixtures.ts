import {
  type AxisPoint,
  type AxisValue,
  axisValueOf,
  type BusinessView,
  buildColorPalette,
  COLOR_SWATCHES,
  colorOutcome,
  type ColorAxes,
  type ColorPaletteResult,
  type FoundationNode,
  PERSONALITY_AXES,
  type PersonalityAxis,
  type StoredEntry,
  STAND_IN_LINEUP,
  type Swatches,
  type TypographyScripts,
} from "@orivilo/intent-engine";
import { fixtures } from "../components/fixtures";
import { foundationProject } from "./business-fixtures";
import {
  answeredEntry,
  FIXTURE_NAME,
  givenEntry,
  HOSTILE_NAME,
  LONG_WORKING_NAME,
  lineupEntry,
  logoTypeEntry,
  nameEntry,
  ownColorEntry,
  scriptsEntry,
  skippedEntry,
} from "./foundation-fixtures";

/**
 * Fixture data for the brand expression stories (ORV-298, PR 1: Colour; PR 2: Typography). Every project is made by
 * hand to show a state: nobody gave these answers and nothing was saved. Each view goes through the
 * engine's `toBusinessView`, so a story shows what the screen gets from a saved project. The
 * lineups are ORV-20's own fixtures: the brand names are stand-ins, not real brands, and nothing
 * here says what any real brand's colour is.
 */

type Locale = "th" | "en";
type Gate = "open" | "skipped" | "agreed";

/** "Personality at point 4": each of the five axes at the fourth scale point (spec, "Acceptance criteria"). */
export const POINT_4: Record<PersonalityAxis, AxisPoint> = Object.fromEntries(
  PERSONALITY_AXES.map((axis) => [axis, 4 as AxisPoint]),
) as Record<PersonalityAxis, AxisPoint>;

/** The same personality at the second scale point: ORV-20's cool, bright case (W4 case 5). */
export const POINT_2: Record<PersonalityAxis, AxisPoint> = Object.fromEntries(
  PERSONALITY_AXES.map((axis) => [axis, 2 as AxisPoint]),
) as Record<PersonalityAxis, AxisPoint>;

/** The stand-in lineup of ORV-20 row 1: seven entries, violet, near black and orange crowded. */
export const STAND_IN: Array<{ name: string; hex: string }> = STAND_IN_LINEUP.map((row) => ({
  ...row,
}));

/** ORV-20 row 9: two lime entries added, so the lime candidate is crowded and the fallback is used. */
export const WITH_LIME = [
  ...STAND_IN,
  { name: "lime-a", hex: "#C6F432" },
  { name: "lime-b", hex: "#B5E61D" },
];

/** ORV-20 row 11: lime, cyan, magenta and teal each twice, so no candidate is free. */
export const EVERY_CANDIDATE_CROWDED = [
  { name: "lime-a", hex: "#C6F432" },
  { name: "lime-b", hex: "#B5E61D" },
  { name: "cyan-a", hex: "#00C8E0" },
  { name: "cyan-b", hex: "#10D0E8" },
  { name: "magenta-a", hex: "#D020B0" },
  { name: "magenta-b", hex: "#E030C0" },
  { name: "teal-a", hex: "#00C8A0" },
  { name: "teal-b", hex: "#10D0A8" },
];

/** Markup as a competitor's name: it must show as literal text (spec row 11). */
export const HOSTILE_COMPETITOR = "<img src=x onerror=alert(1)>";

/** Thai marks that stack above the line, as a competitor's name (design 4.5). */
export const MARKS_COMPETITOR = "ฟื้ปั้ปี๊ฟื้ ปิ่นโต้";

/** Twenty rows each named with 60 Thai characters and no space: the bound of spec row 14. */
export const NARROW_LINEUP = Array.from({ length: 20 }, (_, i) => {
  const number = String(i + 1).padStart(2, "0");
  return {
    name: `${number}${fixtures.longThai.slice(0, 58)}`,
    hex: `#${(0x5b3fd9 + i * 0x111).toString(16).toUpperCase().padStart(6, "0")}`,
  };
});

const personality = (points: Record<PersonalityAxis, AxisPoint>): StoredEntry =>
  givenEntry({}, points);

/** Positioning agreed, personality at point 4 and no lineup: spec row 2, the partly state. */
export const partly = (locale: Locale): BusinessView =>
  foundationProject(locale, "agreed", [personality(POINT_4)]);

/** The same project after the person gave the lineup of the stories (`entries` after the stub's save). */
export const withLineup = (
  locale: Locale,
  lineup: Array<{ name: string; hex: string }>,
  gate: Gate = "agreed",
  points: Record<PersonalityAxis, AxisPoint> = POINT_4,
): BusinessView => foundationProject(locale, gate, [personality(points), lineupEntry(lineup)]);

/** Spec row 3 after the save: signature Lime by `color.signature.lime-warm`, a decided colour. */
export const decided = (locale: Locale): BusinessView => withLineup(locale, STAND_IN);
/**
 * ORV-320 design A18: the personality of the "Colour palette, cyan signature" story, expressive 4,
 * warm 2 and premium 4. With the stand-in lineup the rules choose Cyan (`color.signature.cyan-cool`),
 * Cool greys (`color.neutral.cool`) and a Soft background (`color.canvas.soft`).
 */
export const CYAN_POINTS: Record<PersonalityAxis, AxisPoint> = { ...POINT_4, warm: 2 };
export const cyan = (locale: Locale): BusinessView =>
  withLineup(locale, STAND_IN, "agreed", CYAN_POINTS);

/** ORV-320 row 16: a lineup of two competitors, so the colour decides with the thin-lineup line. */
export const thinLineup = (locale: Locale): BusinessView =>
  withLineup(locale, STAND_IN.slice(0, 2));
/** ORV-320 row 16: a lineup of three, the least that carries no warning. */
export const threeLineup = (locale: Locale): BusinessView =>
  withLineup(locale, STAND_IN.slice(0, 3));

/**
 * ORV-320 row 15, a fixture and nothing else: with curated swatches every palette the rules can
 * produce passes its checks (ORV-125 row 29), so the board reaches the gated state only like this.
 * The project is row 20's points (expressive 4, warm 3, premium 4) with the stand-in lineup, so the
 * decisions read Lime, Near neutral greys and Soft; the palette is the engine's own result for
 * ORV-125 row 30's E7 input, the near set's light `text.secondary` at #9A99A3, and the node takes
 * its roles, checks and gate from `colorOutcome` of that result.
 */
export const gated = (locale: Locale): BusinessView => {
  const view = withLineup(locale, STAND_IN, "agreed", { ...POINT_4, warm: 3 });
  const axes: ColorAxes = { expressive: 75, warm: 50, premium: 75 };
  const swatches = structuredClone(COLOR_SWATCHES) as unknown as Record<
    string,
    Record<string, Record<string, Record<"light" | "dark", string>>>
  >;
  const cell = swatches["neutral"]?.["near"]?.["text.secondary"];
  if (cell === undefined) throw new Error("gated fixture: no near text.secondary swatch");
  cell.light = "#9A99A3";
  const result = buildColorPalette({
    facts: {
      personality: { playful: 50, structured: 50, ...axes },
      industry: null,
      audiences: [],
      avoid: [],
    },
    lineup: STAND_IN_LINEUP,
    swatches: swatches as unknown as Swatches,
  });
  const outcome = colorOutcome(result, axes);
  return {
    ...view,
    foundation: view.foundation.map((node) =>
      node.id === "color"
        ? {
            ...node,
            gated: outcome.gated,
            notDecided: outcome.notDecided,
            roles: outcome.roles,
            checks: outcome.checks,
            failedChecks: outcome.failedChecks,
          }
        : node,
    ),
  };
};

/**
 * A fixture for the view's own guard (`palette-status-1`): the gated node of `gated`, with the roles
 * of the decided colour put back on it. The engine never gives a gated palette a role; the view must
 * draw none of them if a node did.
 */
export const gatedHoldingValues = (locale: Locale): BusinessView => {
  const roles = decided(locale).foundation.find((node) => node.id === "color");
  if (roles?.id !== "color") throw new Error("gatedHoldingValues: no colour node");
  const view = gated(locale);
  return {
    ...view,
    foundation: view.foundation.map((node) =>
      node.id === "color" ? { ...node, roles: roles.roles } : node,
    ),
  };
};

/**
 * A fixture, not a palette the rules give: the curated sets hold one value for the signature colour
 * in both modes, so a view that drew the light value twice would look right on them. Here the dark
 * value of `brand.signature` is another hex, so each tile can be told from the other.
 */
export const signatureTwoValues = (locale: Locale): BusinessView => {
  const view = decided(locale);
  return {
    ...view,
    foundation: view.foundation.map((node) => {
      if (node.id !== "color") return node;
      const signature = node.roles["brand.signature"];
      if (signature === undefined) throw new Error("signatureTwoValues: no signature colour");
      const carried = node.carried;
      return {
        ...node,
        roles: { ...node.roles, "brand.signature": { ...signature, dark: "#2A2140" } },
        carried:
          carried === null || carried.palette === null
            ? carried
            : {
                ...carried,
                palette: {
                  ...carried.palette,
                  signature: { ...carried.palette.signature, dark: "#2A2140" },
                },
              },
      };
    }),
  };
};

/** Spec row 5: Lime is crowded, so Cyan is the fallback. */
export const fallback = (locale: Locale): BusinessView => withLineup(locale, WITH_LIME);
/** Spec row 6: both candidates are crowded, the signature stays open. */
export const bothCrowded = (locale: Locale): BusinessView =>
  withLineup(locale, EVERY_CANDIDATE_CROWDED);
/** Spec row 14: 20 competitors with a 60 character Thai name each. */
export const twenty = (locale: Locale): BusinessView => withLineup(locale, NARROW_LINEUP);
/** Spec row 11: the first competitor's name is markup. */
export const hostile = (locale: Locale): BusinessView =>
  withLineup(locale, [{ name: HOSTILE_COMPETITOR, hex: "#5B3FD9" }, ...STAND_IN.slice(1)]);

/** Spec row 7, first case: positioning agreed and a skipped personality, so the rules ask for it. */
export const asksPersonality = (locale: Locale): BusinessView =>
  foundationProject(locale, "agreed", [skippedEntry]);
/** Spec row 7, second case: positioning agreed and no personality entry, so Colour waits for it. */
export const waitsForPersonality = (locale: Locale): BusinessView =>
  foundationProject(locale, "agreed");
/** Spec row 7, third case: positioning with no choice and no personality entry. */
export const waitsForPositioning = (locale: Locale): BusinessView =>
  foundationProject(locale, "open");

/** Spec row 8, first case: positioning skipped, so a decided colour is provisional. */
export const provisional = (locale: Locale): BusinessView =>
  withLineup(locale, STAND_IN, "skipped");
/** Spec row 8, second case: a given personality while positioning is not agreed, so not yet checked. */
export const unchecked = (locale: Locale): BusinessView => withLineup(locale, STAND_IN, "open");
/** Spec row 8, third case: positioning skipped and no lineup, a partly worked out colour. */
export const provisionalPartly = (locale: Locale): BusinessView =>
  foundationProject(locale, "skipped", [personality(POINT_4)]);

// ----- the owner's colour (ORV-321, slice 3 of ORV-314) -----

/**
 * The owner's colour of spec row 20: from the know-how document's case C12. A fixture: nobody gave
 * it and nothing was saved. Its numbers (the crowd check fails with 3 entries, white text 7.289,
 * the page 6.611 in light and 2.486 in dark) come from the engine's own result for the project below.
 */
export const OWN_HEX = "#7A22C7";

/** Row 20's personality: expressive 4, warm 3 and premium 4, the points of the gated fixture too. */
export const OWN_POINTS: Record<PersonalityAxis, AxisPoint> = { ...POINT_4, warm: 3 };

/** The project of row 20 with no owner's colour: what the rules give on their own. */
export const withoutOwnColour = (locale: Locale): BusinessView =>
  withLineup(locale, STAND_IN, "agreed", OWN_POINTS);

/** The project of row 20: the stand-in lineup and the owner's colour `#7A22C7` (spec row 21). */
export const ownColour = (locale: Locale, hex: string = OWN_HEX): BusinessView =>
  foundationProject(locale, "agreed", [
    personality(OWN_POINTS),
    lineupEntry(STAND_IN),
    ownColorEntry(hex),
  ]);

/**
 * Spec row 23, first case: row 12's project with the owner's colour `#785A00`, a yellow that the
 * Thai culture check cautions twice (W3). The colour is a fixture, not a brand's.
 */
export const ownCaution = (locale: Locale): BusinessView =>
  foundationProject(locale, "agreed", [
    personality(POINT_4),
    lineupEntry(STAND_IN),
    ownColorEntry("#785A00"),
  ]);

/** The partly state (a personality, no lineup) with an owner's colour: the crowd check cannot run. */
export const partlyOwn = (locale: Locale): BusinessView =>
  foundationProject(locale, "agreed", [personality(POINT_4), ownColorEntry(OWN_HEX)]);

/** Spec row 23, second case, after the owner gave a colour: the next step stays and the colour follows it. */
export const bothCrowdedOwn = (locale: Locale): BusinessView =>
  foundationProject(locale, "agreed", [
    personality(POINT_4),
    lineupEntry(EVERY_CANDIDATE_CROWDED),
    ownColorEntry(OWN_HEX),
  ]);

/**
 * A fixture for the view's caution on the rules' signature (`color-culture-1`, design B5), and
 * nothing else: with today's rules the signature is never yellow or red, so the engine gives
 * `signatureCulture` as `[]` in every state. Here the decided node takes a flag the engine never
 * gives, so the view's own path is drawn once.
 */
export const signatureCautioned = (locale: Locale): BusinessView => {
  const view = decided(locale);
  return {
    ...view,
    foundation: view.foundation.map((node) =>
      node.id === "color" && node.carried !== null
        ? {
            ...node,
            signatureCulture: ["culture.yellow"],
            carried: { ...node.carried, culture: ["culture.yellow"] },
          }
        : node,
    ),
  };
};

// ----- changing the competitors' colours (ORV-321 PR B, rows 37 to 46) -----

/**
 * A view of stored entries whose Colour node takes the decisions, roles and checks of a rule result
 * the engine gives for the same facts and lineup and that `patch` then changes, the way `gated`
 * does (row 15): a labelled fixture, never a hand-typed outcome. `buildColorPalette` and
 * `colorOutcome` are the engine's own; the controls and the lineup stay those of the stored
 * entries, which a patch to the rule result does not touch (`lineup-change-1`).
 */
const withPatchedRules = (
  view: BusinessView,
  points: Record<PersonalityAxis, AxisPoint>,
  patch: (result: ColorPaletteResult) => ColorPaletteResult,
  state: FoundationNode["state"],
): BusinessView => {
  const personality = Object.fromEntries(
    PERSONALITY_AXES.map((axis) => [axis, axisValueOf(points[axis])]),
  ) as Record<PersonalityAxis, AxisValue>;
  const result = patch(
    buildColorPalette({
      facts: { personality, industry: null, audiences: [], avoid: [] },
      lineup: STAND_IN_LINEUP,
    }),
  );
  const outcome = colorOutcome(result, {
    expressive: personality.expressive,
    warm: personality.warm,
    premium: personality.premium,
  });
  return {
    ...view,
    foundation: view.foundation.map((n) =>
      n.id === "color"
        ? {
            ...n,
            state,
            decisions: {
              signature: outcome.signature,
              neutral: outcome.neutral,
              canvas: outcome.canvas,
            },
            signatureOpen: outcome.signatureOpen,
            notDecided: outcome.notDecided,
            gated: outcome.gated,
            roles: outcome.roles,
            checks: outcome.checks,
            failedChecks: outcome.failedChecks,
          }
        : n,
    ),
  };
};

/**
 * Row 38, partly: row 12's lineup with the canvas decision left open, built as row 15's is. The
 * rules give the signature and the greys and no background, so two decisions are made.
 */
export const changePartly = (locale: Locale): BusinessView =>
  withPatchedRules(
    decided(locale),
    POINT_4,
    (result) => ({
      ...result,
      evaluation: {
        ...result.evaluation,
        decisions: Object.fromEntries(
          Object.entries(result.evaluation.decisions).filter(([key]) => key !== "canvas"),
        ),
      },
    }),
    "partly",
  );

/** Row 38, asks for the personality: row 12's lineup with the personality node skipped (C2 with a lineup). */
export const changeAsksPersonality = (locale: Locale): BusinessView =>
  foundationProject(locale, "agreed", [skippedEntry, lineupEntry(STAND_IN)]);

/** Row 38, waits for another node: row 12's lineup with Positioning not yet agreed (C1 with a lineup). */
export const changeWaitsPositioning = (locale: Locale): BusinessView =>
  foundationProject(locale, "open", [lineupEntry(STAND_IN)]);

/**
 * Row 38, not decided: a conflicted rule result with row 12's lineup, built as row 15's is. No
 * decision shows and the view says the rules could not decide.
 */
export const changeNotDecided = (locale: Locale): BusinessView =>
  withPatchedRules(
    decided(locale),
    POINT_4,
    (result) => ({ ...result, status: "conflicted", failedChecks: [] }),
    "needsAnswer",
  );

/** Row 42: row 12's personality and a lineup of two, `stand-in-a` `#5B3FD9` and `stand-in-d` `#111111`. */
export const TWO_BRANDS = [STAND_IN[0], STAND_IN[3]] as Array<{ name: string; hex: string }>;
export const twoBrands = (locale: Locale): BusinessView => withLineup(locale, TWO_BRANDS);

/** The entries a project holds before it saves a lineup, so a stub's save replaces the lineup alone. */
export const withoutLineupEntries = (
  points: Record<PersonalityAxis, AxisPoint> = POINT_4,
  own?: string,
): StoredEntry[] => [personality(points), ...(own === undefined ? [] : [ownColorEntry(own)])];

/**
 * Row 46's guard for the swatch of the owner's colour: the project of row 20 with the owner's hex
 * held in a form the engine never gives (lower case, then a value that would carry a style rule).
 * A node built by hand; the view must draw no fill for either (`hexFill`, the second guard).
 */
export const ownColourBadHex = (locale: Locale, hex: string): BusinessView => {
  const view = ownColour(locale);
  return {
    ...view,
    foundation: view.foundation.map((node) =>
      node.id === "color" && node.own !== null && node.carried !== null
        ? {
            ...node,
            own: { ...node.own, hex },
            carried: {
              ...node.carried,
              hex,
              palette:
                node.carried.palette === null
                  ? null
                  : { ...node.carried.palette, signature: { light: hex, dark: hex } },
            },
          }
        : node,
    ),
  };
};

// ----- Typography (ORV-298 PR 2) -----

/** Spec row 18, before: positioning agreed, personality at point 4 and no typography entry. */
export const asksScripts = (locale: Locale): BusinessView =>
  foundationProject(locale, "agreed", [personality(POINT_4)]);

/** Spec rows 18 and 19, after the save: the families of the answer, a decided typography. */
export const typographyDecided = (
  locale: Locale,
  scripts: TypographyScripts = "thai-latin",
): BusinessView =>
  foundationProject(locale, "agreed", [personality(POINT_4), scriptsEntry(scripts)]);

/** Spec row 21, first case: positioning agreed and a skipped personality, so the families are provisional. */
export const typographyProvisional = (locale: Locale): BusinessView =>
  foundationProject(locale, "agreed", [skippedEntry, scriptsEntry("thai-latin")]);
/** Spec row 21, second case: a given personality while positioning is not agreed, so not yet checked. */
export const typographyUnchecked = (locale: Locale): BusinessView =>
  foundationProject(locale, "open", [personality(POINT_4), scriptsEntry("thai-latin")]);
/** Spec row 21, third case: positioning agreed, no personality entry and an answer: it waits for Brand personality. */
export const typographyWaitsForPersonality = (locale: Locale): BusinessView =>
  foundationProject(locale, "agreed", [scriptsEntry("thai-latin")]);
/** Spec row 21, fourth case: positioning with no choice, no personality entry and an answer. */
export const typographyWaitsForPositioning = (locale: Locale): BusinessView =>
  foundationProject(locale, "open", [scriptsEntry("thai-latin")]);
/** Design T12: waiting and not answered, so the question is offered whatever the marks. */
export const typographyWaitsAndAsks = (locale: Locale): BusinessView =>
  foundationProject(locale, "agreed");

// ----- Logo type (ORV-298 PR 3) -----

/** The long working name of spec row 31: eighteen characters once the spaces are left out. */
export const CHASE_NAME = "Chase Manhattan Bank";

/** The project every logo type fixture stands on: Brand architecture answered "no", so it is derived. */
const ARCHITECTURE_NO = answeredEntry(false);

/** Spec rows 29 and 30, before: positioning agreed, architecture "no", the name "ORIVILO" and no answer. */
export const asksAppIcon = (locale: Locale): BusinessView =>
  foundationProject(locale, "agreed", [ARCHITECTURE_NO, nameEntry(FIXTURE_NAME)]);

/** Spec rows 29 and 30, after the save: the decided logo type of an answer, for a name. */
export const logoTypeDecided = (
  locale: Locale,
  appIcon: boolean,
  name: string = FIXTURE_NAME,
): BusinessView =>
  foundationProject(locale, "agreed", [ARCHITECTURE_NO, nameEntry(name), logoTypeEntry(appIcon)]);

/** Spec row 31: a long name and no answer: symbol plus name, and no question to ask. */
export const logoTypeLongName = (locale: Locale): BusinessView =>
  foundationProject(locale, "agreed", [ARCHITECTURE_NO, nameEntry(CHASE_NAME)]);

/** Design L9: a long name and a "yes" stored before the name was given: both reasons show. */
export const logoTypeLongNameYes = (locale: Locale): BusinessView =>
  foundationProject(locale, "agreed", [
    ARCHITECTURE_NO,
    nameEntry(CHASE_NAME),
    logoTypeEntry(true),
  ]);

/** Spec row 36: a working name of 60 Thai characters with no space, so the name is long. */
export const logoTypeThaiLongName = (locale: Locale): BusinessView =>
  foundationProject(locale, "agreed", [ARCHITECTURE_NO, nameEntry(LONG_WORKING_NAME)]);

/** Thai marks that stack above the line, as a working name (design 4.5): a short name. */
export const MARKS_NAME = "ฟื้ปั้ปี๊ฟื้ ปิ่นโต้";

/** The same project with a name of marks and the answer "no": the length line holds the stacked marks. */
export const logoTypeMarksName = (locale: Locale): BusinessView =>
  logoTypeDecided(locale, false, MARKS_NAME);

/** Spec row 35: the working name is markup, and the answer is "no". */
export const logoTypeHostile = (locale: Locale): BusinessView =>
  logoTypeDecided(locale, false, HOSTILE_NAME);

/** Spec row 32, first case: positioning agreed, architecture "no", no name: it waits for Name. */
export const logoTypeWaitsForName = (locale: Locale): BusinessView =>
  foundationProject(locale, "agreed", [ARCHITECTURE_NO]);
/** Spec row 32, second case: architecture "yes" leaves it open, so Logo type waits for it. */
export const logoTypeWaitsForArchitecture = (locale: Locale): BusinessView =>
  foundationProject(locale, "agreed", [answeredEntry(true)]);
/** Spec row 32, third case: positioning went stale after it was agreed: it waits for Positioning. */
export const logoTypeWaitsForPositioning = (locale: Locale): BusinessView =>
  foundationProject(locale, "stale", [ARCHITECTURE_NO, nameEntry(FIXTURE_NAME)]);
/** Design L11: waiting and answered, so the answer shows and no decision does. */
export const logoTypeWaitsAnswered = (locale: Locale): BusinessView =>
  foundationProject(locale, "stale", [
    ARCHITECTURE_NO,
    nameEntry(FIXTURE_NAME),
    logoTypeEntry(false),
  ]);

/** Spec row 33: positioning skipped, the answer "no" and a name: the decision is provisional. */
export const logoTypeProvisional = (locale: Locale): BusinessView =>
  foundationProject(locale, "skipped", [
    ARCHITECTURE_NO,
    nameEntry(FIXTURE_NAME),
    logoTypeEntry(false),
  ]);

/** Every expression node decided on one project: a personality, a lineup, a typography and a logo type. */
export const allDecided = (locale: Locale): BusinessView =>
  foundationProject(locale, "agreed", [
    personality(POINT_4),
    lineupEntry(STAND_IN),
    scriptsEntry("thai-latin"),
    ARCHITECTURE_NO,
    nameEntry(FIXTURE_NAME),
    logoTypeEntry(false),
  ]);
