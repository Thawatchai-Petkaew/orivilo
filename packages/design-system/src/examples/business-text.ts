import {
  type AxisPoint,
  BUSINESS_FIELDS,
  type BusinessFieldId,
  type BusinessFieldLabelKey,
  type BusinessFieldReading,
  type BusinessNodeId,
  type BusinessView,
  type BusinessReadReason,
  CULTURE_FLAGS,
  type CultureFlag,
  type FoundationFieldKey,
  type FoundationNode,
  type Face,
  type FoundationNodeId,
  type InputEvidence,
  type IntakeField,
  type MarkRef,
  OWN_CHECK_IDS,
  OWN_NOT_RUN,
  type OwnCheck,
  PALETTE_ROLES,
  type PaletteCheck,
  type PaletteFailure,
  type PersonalityAxis,
  PROXY_QUESTIONS,
  type ProxyQuestionId,
  type TypographyScripts,
} from "@orivilo/intent-engine";
import type { EvidenceItem } from "../components/index";
import { formatNumber } from "../i18n/format";
import { DATE_TAGS, type Locale } from "../i18n/locale";
import { fill, type Messages } from "../i18n/messages/index";
import type {
  DraftActionKey,
  DraftedNextStep,
  NextActionKey,
  NextStep,
  PathState,
} from "./next-step";

/**
 * Looks the engine's keys up in the catalog for the three business screens (ORV-281 tech notes
 * section 9). The engine holds keys, never resolved text; `business-strings.test.ts` proves every
 * key below resolves in both languages and equals the catalog entry the engine names.
 */

type Business = Messages["business"];

const NODE_KEY = {
  situation: "situation",
  "business-core": "businessCore",
  audience: "audience",
  "competitive-frame": "competitiveFrame",
  positioning: "positioning",
  // The foundation nodes of ORV-291.
  "identity-frame": "identityFrame",
  architecture: "architecture",
  name: "name",
  "core-idea": "coreIdea",
  "logo-type": "logoType",
  "logo-mark": "logoMark",
  color: "color",
  typography: "typography",
} as const satisfies Record<BusinessNodeId | FoundationNodeId, keyof Business["node"]>;

export function nodeTitle(m: Messages, id: BusinessNodeId | FoundationNodeId): string {
  return m.business.node[NODE_KEY[id]];
}

/**
 * The state line of a business node (`node-state-1`): the catalog's line for its state, except that
 * on the four lead nodes `proposed` reads "From your answers": their value is what the person said,
 * and the screen cannot confirm it (ORV-346 open question 2, ORV-355 row 7). Positioning keeps
 * "Not confirmed yet": its gate is the confirmation.
 */
export function nodeStateLine(
  m: Messages,
  id: BusinessNodeId,
  state: keyof Business["state"],
): string {
  return state === "proposed" && id !== "positioning"
    ? m.business.state.fromAnswers
    : m.business.state[state];
}

/** The node titles of `refs` as one line: `Intl.ListFormat`, type `conjunction`, in the page's locale. */
export function listOfNodes(m: Messages, locale: Locale, refs: readonly MarkRef[]): string {
  return new Intl.ListFormat(DATE_TAGS[locale], { type: "conjunction" }).format(
    refs.map((ref) => nodeTitle(m, ref)),
  );
}

/** Words as one line: `Intl.ListFormat`, type `conjunction`, in the page's locale. */
export function listOfWords(locale: Locale, words: readonly string[]): string {
  return new Intl.ListFormat(DATE_TAGS[locale], { type: "conjunction" }).format(words);
}

type ColorNode = Extract<FoundationNode, { id: "color" }>;
type Color = Business["color"];

/** The word of a colour family, a key of `business.color.family.*`. */
export function familyWord(m: Messages, family: keyof Color["family"]): string {
  return m.business.color.family[family];
}

/** The word of a neutral decision, a key of `business.color.neutral.*`. */
export function neutralWord(m: Messages, value: keyof Color["neutral"]): string {
  return m.business.color.neutral[value];
}

/** The word of a canvas decision, a key of `business.color.canvas.*`. */
export function canvasWord(m: Messages, value: keyof Color["canvas"]): string {
  return m.business.color.canvas[value];
}

/** The crowded families as one line, or `business.color.noneCrowded` when none is. */
export function crowdedLine(
  m: Messages,
  locale: Locale,
  crowded: ReadonlyArray<keyof Color["family"]>,
): string {
  return crowded.length === 0
    ? m.business.color.noneCrowded
    : listOfWords(
        locale,
        crowded.map((family) => familyWord(m, family)),
      );
}

/**
 * The reason line of a decision (`color-node-1`): the catalog's sentence filled with the scale points
 * and the family words the engine gave. A reason for a decision the engine did not make, or with no
 * points, throws: a view prints no guess.
 */
export function colorReason(
  m: Messages,
  node: Pick<ColorNode, "points" | "decisions">,
  which: "signature" | "fallback" | "neutral" | "canvas",
): string {
  const { points, decisions } = node;
  if (points === null || decisions === null) throw new Error("colorReason: no decision to explain");
  const because = m.business.color.because;
  if (which === "neutral" || which === "canvas") {
    if ((which === "neutral" ? decisions.neutral : decisions.canvas) === null) {
      throw new Error(`colorReason: no ${which} decision`);
    }
    return which === "neutral"
      ? fill(because.neutral, { warm: String(points.warm) })
      : fill(because.canvas, { premium: String(points.premium) });
  }
  const signature = decisions.signature;
  if (signature === null || signature.because !== which) {
    throw new Error(`colorReason: the signature is not a ${which} decision`);
  }
  const shared = {
    expressive: String(points.expressive),
    warm: String(points.warm),
    family: familyWord(m, signature.value),
  };
  if (which === "signature") return fill(because.signature, shared);
  if (signature.preferred === null)
    throw new Error("colorReason: a fallback names its first family");
  return fill(because.fallback, { ...shared, preferred: familyWord(m, signature.preferred) });
}

/** The rule line of a decision: `business.decision.rule` with the rule id as the engine gave it. */
export function decisionRule(m: Messages, rule: string): string {
  return fill(m.business.decision.rule, { rule });
}

/** Why the signature is open: the lineup wait, or the two families both crowded; null when it is not. */
export function signatureOpenLine(m: Messages, open: ColorNode["signatureOpen"]): string | null {
  if (open === null) return null;
  return open.why === "waitsForLineup"
    ? m.business.color.waitsForLineup
    : fill(m.business.color.bothCrowded, {
        first: familyWord(m, open.first),
        second: familyWord(m, open.second),
      });
}

// ----- the palette on the board (ORV-320, `palette-board-1`, `colour-swatch-1`) -----

type Roles = ColorNode["roles"];
type DecisionKey = "signature" | "neutral" | "canvas";

/**
 * `colour-swatch-1`: a fill is drawn only for a value that matches `^#[0-9A-F]{6}$`, the engine's own
 * hex form. Anything else (today only the light `border.card`, `transparent`) gets no fill. The
 * whole pattern, never a `#` prefix: the value reaches a `style` attribute, so a longer text with a
 * hex at its start must not pass.
 */
const HEX_VALUE = /^#[0-9A-F]{6}$/;
export function hexFill(value: string): string | null {
  return HEX_VALUE.test(value) ? value : null;
}

/** The paths of the roles one decision sets, in `PALETTE_ROLES` order; a role belongs to its first decision. */
export function rolePathsOf(roles: Roles, key: DecisionKey): string[] {
  return PALETTE_ROLES.filter((path) => roles[path]?.decisions[0] === key);
}

/**
 * The six labelled groups of the signature set (design A18, W8): the roles whose first decision is
 * `signature`, `brand.signature` left out because it leads, grouped by the text before the first `.`
 * of the path, groups in the order their first path appears in `PALETTE_ROLES`. Derived, never typed.
 */
export function signatureGroups(roles: Roles): Array<{ segment: string; paths: string[] }> {
  const groups = new Map<string, string[]>();
  for (const path of rolePathsOf(roles, "signature")) {
    if (path === "brand.signature") continue;
    const segment = path.split(".")[0] ?? path;
    groups.set(segment, [...(groups.get(segment) ?? []), path]);
  }
  return [...groups].map(([segment, paths]) => ({ segment, paths }));
}

/** The one list of group labels: the six first segments of the signature roles, in their order. */
export const PALETTE_GROUP_KEYS = [
  "brand",
  "text",
  "action",
  "selection",
  "surface",
  "focus",
] as const;
type PaletteGroupKey = (typeof PALETTE_GROUP_KEYS)[number];

const isGroupKey = (segment: string): segment is PaletteGroupKey =>
  (PALETTE_GROUP_KEYS as readonly string[]).includes(segment);

/** `palette.group.<segment>`. A segment with no label throws: a new segment fails, never a raw key. */
export function paletteGroupLabel(m: Messages, segment: string): string {
  if (!isGroupKey(segment))
    throw new Error(`paletteGroupLabel: no label for the group "${segment}"`);
  return m.business.color.palette.group[segment];
}

const NUMBER_TOKEN = /^\d[\d.,]*$/;
const STARTS_WITH_DIGIT = /^\d/;
const ENDS_IN_PUNCTUATION = /\p{P}$/u;
const THAI_LEAD = /^\p{Script=Thai}{1,4}$/u;
/** Where a string splits (ORV-338 design C12): ASCII white space only, so a no-break space stays inside its part. */
const ASCII_WHITE_SPACE = /[ \t\n\r\f]+/;

/**
 * The parts a line breaks between (ORV-320 design A20): one pass over the string's space-separated
 * tokens (split at ASCII white space only, so a U+00A0 keeps its two words in one part, ORV-338
 * design C12), left to right, with a rule that names no word. (a) A ratio, a number token, any one token
 * and a token that starts with a digit ("4.5 to 1", and the Thai ratio of `checks.E7`), is one part.
 * (b) A count, a number token that starts no ratio, takes the token after it ("58 checks") and joins
 * the part before it when that part is one plain token that does not end in punctuation ("gave 2
 * competitors.", not "more: 32 checks"). (c) A lead, one token of one to four Thai-script
 * characters, joins the part after it (the lead of `palette.signatureRolesOpen`); the last part
 * joins nothing. The parts joined with single spaces are the string.
 */
export function phraseParts(text: string): string[] {
  const tokens = text.split(ASCII_WHITE_SPACE).filter(Boolean);
  // `plain` marks a part that is one token on its own: the only kind a count or a lead may join.
  const parts: Array<{ text: string; plain: boolean }> = [];
  for (let i = 0; i < tokens.length;) {
    const token = tokens[i] as string;
    const isNumber = NUMBER_TOKEN.test(token);
    if (isNumber && STARTS_WITH_DIGIT.test(tokens[i + 2] ?? "")) {
      parts.push({ text: tokens.slice(i, i + 3).join(" "), plain: false });
      i += 3;
    } else if (isNumber && i + 1 < tokens.length) {
      const count = `${token} ${tokens[i + 1] as string}`;
      i += 2;
      const before = parts[parts.length - 1];
      if (before?.plain === true && !ENDS_IN_PUNCTUATION.test(before.text)) {
        before.text = `${before.text} ${count}`;
        before.plain = false;
      } else {
        parts.push({ text: count, plain: false });
      }
    } else {
      parts.push({ text: token, plain: true });
      i += 1;
    }
  }
  const out: string[] = [];
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i] as { text: string; plain: boolean };
    const next = parts[i + 1];
    if (next !== undefined && THAI_LEAD.test(part.text)) {
      parts[i + 1] = { text: `${part.text} ${next.text}`, plain: false };
    } else {
      out.push(part.text);
    }
  }
  return out;
}

export type TraceRun = { rules: string[]; because: string[]; paths: string[] };

/**
 * The runs of one decision's roles with the same rules and the same reasons (design A13): the trace
 * is stated once over each run, in the order the first role of each appears.
 */
export function traceRuns(roles: Roles, key: DecisionKey): TraceRun[] {
  const runs = new Map<string, TraceRun>();
  for (const path of rolePathsOf(roles, key)) {
    const role = roles[path];
    if (role === undefined) continue;
    const id = JSON.stringify([role.rules, role.because]);
    const run = runs.get(id) ?? { rules: role.rules, because: role.because, paths: [] };
    run.paths.push(path);
    runs.set(id, run);
  }
  return [...runs.values()];
}

/** `palette.trace`: the rule ids and the reason ids of a run, each joined with ", " in both languages. */
export function traceLine(m: Messages, run: Pick<TraceRun, "rules" | "because">): string {
  return fill(m.business.color.palette.trace, {
    rules: run.rules.join(", "),
    because: run.because.join(", "),
  });
}

/** How many of the 35 roles the palette does not hold: `palette.signatureRolesOpen`'s `{count}`. */
export function rolesOpenCount(roles: Roles): number {
  return PALETTE_ROLES.length - Object.keys(roles).length;
}

const modeWord = (m: Messages, mode: "light" | "dark") =>
  mode === "light" ? m.business.color.palette.light : m.business.color.palette.dark;

/**
 * A ratio as a failing line prints it: cut to two places, never rounded, so a 4.4999 against a floor
 * of 4.5 never reads as 4.5. The small term keeps 2.3 from becoming 2.29 in floating point.
 */
const ratioWord = (ratio: number, locale: Locale) =>
  formatNumber(Math.floor(ratio * 100 + 1e-9) / 100, locale);

/** The line of one failure a failed check names (`palette-checks-1`, design A10). */
export function failureLine(m: Messages, locale: Locale, failure: PaletteFailure): string {
  const fail = m.business.color.fail;
  if ("fgHex" in failure) {
    return fill(fail.pair, {
      fg: failure.fg,
      bg: failure.bg,
      mode: modeWord(m, failure.mode),
      fgHex: failure.fgHex,
      bgHex: failure.bgHex,
      ratio: ratioWord(failure.ratio, locale),
      floor: formatNumber(failure.floor, locale),
    });
  }
  if ("entries" in failure) {
    return fill(fail.crowded, {
      family: familyWord(m, failure.family),
      entries: formatNumber(failure.entries, locale),
    });
  }
  if ("first" in failure) return fill(fail.order, { first: failure.first, second: failure.second });
  if ("item" in failure) return fill(fail.trace, { item: failure.item });
  if ("hex" in failure) {
    return fill(fail.feedback, {
      mode: modeWord(m, failure.mode),
      hex: failure.hex,
      family: familyWord(m, failure.family),
    });
  }
  const key = foundationFieldLabel(m, failure.key);
  return failure.role === undefined
    ? fill(fail.open, { key })
    : fill(fail.openRole, { key, role: failure.role });
}

export type CheckLines = {
  /** The check's name; E7 and E8 carry how many pairs they judged. */
  name: string;
  result: PaletteCheck["result"];
  /** `checks.notRun` with its reason, only for a check that did not run. */
  notRun: string | null;
  failures: string[];
};

/** What one check shows (design A10): its name, its result, why it did not run, each failure. */
export function checkLines(m: Messages, locale: Locale, check: PaletteCheck): CheckLines {
  const checks = m.business.color.checks;
  const judged = formatNumber(check.judged, locale);
  const name =
    check.id === "E7"
      ? fill(checks.E7, { judged })
      : check.id === "E8"
        ? fill(checks.E8, { judged })
        : checks[check.id];
  let notRun: string | null = null;
  if (check.result === "not-run") {
    if (check.id === "E1" || check.id === "E5") {
      notRun = fill(checks.notRun, { why: checks.notRunNoSignature });
    } else if (check.id === "E7" || check.id === "E8") {
      notRun = fill(checks.notRun, { why: checks.notRunNoPair });
    } else {
      throw new Error(`checkLines: ${check.id} has no not-run reason`);
    }
  }
  return {
    name,
    result: check.result,
    notRun,
    failures: check.failures.map((failure) => failureLine(m, locale, failure)),
  };
}

// ----- the owner's colour and the Thai culture caution (ORV-321, `own-colour-1`, `color-culture-1`) -----

/** `own.notRun*`: the line of each reason an own check did not run, by the engine's closed list. */
const OWN_NOT_RUN_KEY = {
  noLineup: "notRunNoLineup",
  noCanvas: "notRunNoCanvas",
} as const satisfies Record<(typeof OWN_NOT_RUN)[number], keyof Color["own"]>;

/** A line of the catalog's `own` group; a key it does not hold throws, so a new member never shows a raw key. */
function ownLine(m: Messages, key: string): string {
  const line: unknown = (m.business.color.own as unknown as Record<string, unknown>)[key];
  if (typeof line !== "string") throw new Error(`ownLine: no own line "${key}"`);
  return line;
}

/** The line of one own check, `own.check.<id>`; an id outside `OWN_CHECK_IDS` throws. */
function ownCheckName(m: Messages, id: string): string {
  const line: unknown = (m.business.color.own.check as Record<string, unknown>)[id];
  if (!(OWN_CHECK_IDS as readonly string[]).includes(id) || typeof line !== "string") {
    throw new Error(`ownCheckName: no own check "${id}"`);
  }
  return line;
}

/** `own.ink.light` or `own.ink.dark`: the ink the text check judged. */
function ownInkWord(m: Messages, ink: "light" | "dark"): string {
  return ink === "light" ? m.business.color.own.ink.light : m.business.color.own.ink.dark;
}

/** What one check of the owner's colour shows: its name with its numbers, its result and its failure line. */
export type OwnCheckLines = {
  name: string;
  result: OwnCheck["result"];
  /** `checks.notRun` with its reason, only for a check that did not run. */
  notRun: string | null;
  failures: string[];
};

/**
 * One own check as the view draws it (design B2, B4). The name carries the numbers of a text or a
 * page check (`{ink}`, `{ratio}`, `{mode}`, the catalog's number format). A page check that did not
 * run has no ratio to print, so its name stops at the colon that ends its subject ("Stands out from
 * the background, Light") and `checks.notRun` says why. A crowd check that failed adds
 * `fail.crowded` with the family and how many competitors use it. A failed check is shown and keeps
 * the colour. A check id the engine adds and the catalog lacks throws.
 */
export function ownCheckLines(m: Messages, locale: Locale, check: OwnCheck): OwnCheckLines {
  const template = ownCheckName(m, check.id);
  const notRun =
    check.result === "not-run"
      ? fill(m.business.color.checks.notRun, { why: ownLine(m, OWN_NOT_RUN_KEY[check.why]) })
      : null;
  const failures: string[] = [];
  let name = template;
  if (check.id === "text") {
    name = fill(template, {
      ink: ownInkWord(m, check.ink),
      ratio: formatNumber(check.ratio, locale),
    });
  } else if (check.id === "page") {
    const subject = fill(template, { mode: modeWord(m, check.mode), ratio: "" });
    name =
      check.result === "not-run"
        ? subject.slice(0, subject.indexOf(":"))
        : fill(template, {
            mode: modeWord(m, check.mode),
            ratio: formatNumber(check.ratio, locale),
          });
  } else if (check.id === "crowd" && check.result === "fail") {
    failures.push(
      fill(m.business.color.fail.crowded, {
        family: familyWord(m, check.family),
        entries: formatNumber(check.entries, locale),
      }),
    );
  }
  return { name, result: check.result, notRun, failures };
}

/**
 * The line of one Thai culture caution (`color-culture-1`): `culture.yellow` or `culture.political`,
 * by the engine's closed list, which `culture.source` follows in the view. A flag the catalog does not
 * hold throws, so a new flag fails the view's story and never shows a raw key.
 */
export function cultureLine(m: Messages, flag: CultureFlag): string {
  const key = flag.slice("culture.".length);
  const line: unknown = (m.business.color.culture as Record<string, unknown>)[key];
  if (!(CULTURE_FLAGS as readonly string[]).includes(flag) || typeof line !== "string") {
    throw new Error(`cultureLine: no culture line for "${flag}"`);
  }
  return line;
}

/** The word of a scripts answer, a key of `business.typography.scripts.*` (`typography-node-1`). */
export function scriptsWord(m: Messages, scripts: TypographyScripts): string {
  const words = m.business.typography.scripts;
  return scripts === "thai-latin" ? words.thaiLatin : words[scripts];
}

/** The word of a family's style, a key of `business.typography.style.*`. */
export function styleWord(m: Messages, style: Face["style"]): string {
  return m.business.typography.style[style];
}

/** The licence line of a family: `business.typography.licence` with the licence name as written. */
export function licenceLine(m: Messages, face: Face): string {
  return fill(m.business.typography.licence, { licence: face.licence });
}

/** The reason of a Thai family's role, or null for a family that has none (the Latin one). */
export function faceBecause(m: Messages, face: Face): string | null {
  return face.because === null ? null : m.business.typography.because[face.because];
}

type LogoTypeOutcome = NonNullable<Extract<FoundationNode, { id: "logo-type" }>["decision"]>;

/** The word of a logo type, a key of `business.logoType.*` (`logo-type-1`). */
export function logoTypeWord(m: Messages, type: LogoTypeOutcome["type"]): string {
  return type === "wordmark" ? m.business.logoType.wordmark : m.business.logoType.symbolPlusName;
}

/** The reason of a logo type, a key of `business.logoType.because.*`, in the order the engine gave. */
export function logoTypeReason(m: Messages, reason: LogoTypeOutcome["reasons"][number]): string {
  return m.business.logoType.because[reason];
}

/** The word of an answer to the small square mark question, a key of `business.logoType.appIcon.*`. */
export function appIconWord(m: Messages, answer: boolean): string {
  return answer ? m.business.logoType.appIcon.yes : m.business.logoType.appIcon.no;
}

/**
 * The name length line (`name-length-1`) in two parts, around the person's working name: the
 * catalog's sentence cut at `{name}`, its `{n}` and `{max}` filled with the length and the bound the
 * engine gave. The name is never filled into the template, so the view puts it between the parts as
 * a text node of its own and a name that spells a slot stays literal.
 */
export function nameLengthLine(
  m: Messages,
  outcome: Pick<LogoTypeOutcome, "length" | "max">,
): { before: string; after: string } {
  const [before = "", after = ""] = m.business.logoType.nameLength.split("{name}");
  const params = { n: outcome.length, max: outcome.max };
  return { before: fill(before, params), after: fill(after, params) };
}

/** The name of a foundation field, a key of `business.field.*`. */
export function foundationFieldLabel(m: Messages, field: FoundationFieldKey): string {
  return m.business.field[field];
}

/**
 * The state line of a foundation node (`foundation-marks-1`): the catalog's line for its state key,
 * and for `waiting` the line with the nodes it waits for.
 */
export function foundationStateLine(m: Messages, locale: Locale, node: FoundationNode): string {
  return node.state === "waiting"
    ? fill(m.business.state.waiting, { nodes: listOfNodes(m, locale, node.waitingFor) })
    : m.business.state[node.state];
}

/**
 * The provisional pair of a derived result that rests on a skipped step (`foundation-marks-1`):
 * `strategy.provisional`, then `business.marks.restsOn` with its nodes. Both or neither, so a
 * "rests on" line never stands without the line that says what it means.
 */
export function provisionalLines(
  m: Messages,
  locale: Locale,
  node: Pick<FoundationNode, "restsOn">,
): { provisional: string; restsOn: string } | null {
  return node.restsOn.length === 0
    ? null
    : {
        provisional: m.strategy.provisional,
        restsOn: fill(m.business.marks.restsOn, { nodes: listOfNodes(m, locale, node.restsOn) }),
      };
}

/** `business.marks.unchecked` with its nodes, or null when the node rests on nothing unchecked. */
export function uncheckedLine(
  m: Messages,
  locale: Locale,
  node: Pick<FoundationNode, "unchecked">,
): string | null {
  return node.unchecked.length === 0
    ? null
    : fill(m.business.marks.unchecked, { nodes: listOfNodes(m, locale, node.unchecked) });
}

type Tail<T, P extends string> = T extends `${P}${infer K}` ? K : never;
type FieldKey = Tail<(typeof BUSINESS_FIELDS)[number]["labelKey"], "business.field.">;
type QuestionKey = Tail<(typeof PROXY_QUESTIONS)[number]["key"], "business.question.">;

/** Both records are built from the engine's tables, whose keys the two `Tail` types above close. */
const FIELD_KEY = Object.fromEntries(
  BUSINESS_FIELDS.map((f) => [f.id, f.labelKey.slice("business.field.".length)]),
) as Record<BusinessFieldId, FieldKey & keyof Business["field"]>;

const QUESTION_KEY = Object.fromEntries(
  PROXY_QUESTIONS.map((q) => [q.id, q.key.slice("business.question.".length)]),
) as Record<ProxyQuestionId, QuestionKey & keyof Business["question"]>;

export function fieldLabel(m: Messages, field: BusinessFieldId): string {
  return m.business.field[FIELD_KEY[field]];
}

/** The catalog line a field label key names (the quote labels of a drafted option). */
export function labelOfKey(m: Messages, key: BusinessFieldLabelKey): string {
  return m.business.field[key.slice("business.field.".length) as keyof Business["field"]];
}

export function questionText(m: Messages, id: ProxyQuestionId): string {
  return m.business.question[QUESTION_KEY[id]];
}

/** The label of each intake field, in the catalog entry `INTAKE_FIELDS` names. */
export function intakeLabel(m: Messages, key: IntakeField): string {
  switch (key) {
    case "projectName":
      return m.business.intake.projectName;
    case "idea":
      return m.business.question.offer;
    case "industry":
      return m.business.intake.industry;
    case "customers":
      return m.business.question.bestCustomer;
    case "problem":
      return m.business.question.problem;
    case "competitors":
      return m.business.question.instead;
    case "value":
      return m.business.question.only;
    case "website":
      return m.business.intake.website;
  }
}

/** The example under a question of the form (`example-1`); the name and the website need none. */
export function intakeExample(m: Messages, key: IntakeField): string | undefined {
  return key === "projectName" || key === "website" ? undefined : m.business.intake.example[key];
}

/** The date a project was saved, as `formatReadAt` of the brand report shows a read: Bangkok time. */
export function formatSavedAt(iso: string, locale: Locale): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(DATE_TAGS[locale], {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Bangkok",
  }).format(date);
}

/**
 * A personality point as words from the scale's two ends (`axis-words-1`, ORV-362): the end's own
 * word at 1 and 5, "leans towards" it at 2 and 4, "in the middle" at 3. Never a level number.
 */
export function axisWords(m: Messages, axis: PersonalityAxis, point: AxisPoint): string {
  const { low, high } = m.business.axis[axis];
  const end = point < 3 ? low : high;
  if (point === 1 || point === 5) return end;
  return point === 3
    ? m.business.identity.between
    : fill(m.business.identity.leans, { end: inside(end) });
}

/** Inside a sentence a word starts small. Thai has no case, so it reads unchanged. */
const inside = (words: string) => words.charAt(0).toLowerCase() + words.slice(1);

/** The name of a scale's point: the digit that shows on it, then its words (WCAG 2.5.3). */
export function axisPointName(m: Messages, axis: PersonalityAxis, point: AxisPoint): string {
  return fill(m.business.identity.pointName, {
    point: String(point),
    words: inside(axisWords(m, axis, point)),
  });
}

/** Notes, meta: the `FIELD_NOTE` of the brand report. */
export const FIELD_NOTE = "text-body-sm text-text-secondary";

/**
 * The line `business-read-1` gives for each reason a result has no model reading. On a board a run
 * drafts on it ends where it stops being true: not only the person's own words are shown there.
 */
export function readReasonLine(m: Messages, reason: BusinessReadReason, drafted = false): string {
  const words = m.business.errors;
  switch (reason) {
    case "ai-not-configured":
      return drafted ? words.aiNotConfiguredRun : words.aiNotConfigured;
    case "ai-failed":
      return drafted ? words.aiFailedRun : words.aiFailed;
    case "ai-rate-limited":
      return drafted ? words.aiRateLimitedRun : words.aiRateLimited;
    case "ai-spend-cap":
      return drafted ? words.aiSpendCapRun : words.aiSpendCap;
  }
}

/**
 * "Read by AI (model). Check it before you use it." from the catalog key
 * `brandReport.engine["evidence.fromModel"]`, the model the saved record names. The key holds the
 * engine's line word for word (`brand-report-strings.test.ts` pins it), as `belowFloorLine` reads
 * its own (ORV-287 row 8).
 */
export function fromModelNote(m: Messages, modelId: string): string {
  return fill(m.brandReport.engine["evidence.fromModel"], { model: modelId });
}

/**
 * "Too uncertain to use: the text has fewer than 20 words", from the brand report's catalog table of
 * the engine's lines, which holds `evidence.belowFloor` and the `quality.*` reasons.
 */
export function belowFloorLine(m: Messages, reading: BusinessFieldReading): string {
  return fill(m.brandReport.engine["evidence.belowFloor"], {
    reason: reading.quality.map((key) => m.brandReport.engine[key]).join(", "),
  });
}

/** An evidence item as `EvidenceSpan` takes it: a quote of the brief, or none when it is not one. */
export function briefItem(item: InputEvidence): EvidenceItem | undefined {
  return item.inputKind === "brief-text" ? { ...item, inputKind: "brief-text" } : undefined;
}

/** The items of a list that are quotes of the brief. */
export function briefItems(items: readonly InputEvidence[]): EvidenceItem[] {
  return items.flatMap((item) => briefItem(item) ?? []);
}

/**
 * The quotes a reading drew on, as the reading's own: a model reading's quotes say an AI model read
 * them, as its pill card does (ORV-283, row D6). The record keeps each span's own `fromModel`.
 */
export function readingQuotes(reading: BusinessFieldReading): EvidenceItem[] {
  return briefItems(reading.spans).map((item) => ({ ...item, fromModel: reading.item.fromModel }));
}

// ----- the next step of the board (ORV-346, `next-action-1`, `path-end-1`) -----

/** The words of each action key `nextStepOf` can name: the catalog entry the key is. */
const ACTION_TEXT: Record<NextActionKey | DraftActionKey, (m: Messages) => string> = {
  "business.positioning.draft": (m) => m.business.positioning.draft,
  "business.positioning.writeOwn": (m) => m.business.positioning.writeOwn,
  "business.next.pickOption": (m) => m.business.next.pickOption,
  "business.next.checkPersonality": (m) => m.business.next.checkPersonality,
  "business.next.confirmName": (m) => m.business.next.confirmName,
  "business.identity.describe": (m) => m.business.identity.describe,
  "business.question.subBrands": (m) => m.business.question.subBrands,
  "business.name.give": (m) => m.business.name.give,
  "business.question.appIcon": (m) => m.business.question.appIcon,
  "business.logoMark.draw": (m) => m.business.logoMark.draw,
  "business.next.pickDraft": (m) => m.business.next.pickDraft,
  "business.logoMark.drawAgain": (m) => m.business.logoMark.drawAgain,
  "business.color.give": (m) => m.business.color.give,
  "business.question.scripts": (m) => m.business.question.scripts,
};

/** The words of the action a step names: the button label, or the question the step asks. */
export function nextActionLine(
  m: Messages,
  step: Extract<DraftedNextStep, { kind: "next" }>,
): string {
  return ACTION_TEXT[step.action](m);
}

/** The lines of the region's plane (design 3.2 and 4); `reason` goes under the button, not in the plane. */
export type PlaneLines = {
  /** `business.next.title` over a node, none in a D or X state. */
  eyebrow: string | null;
  headline: string;
  line: string;
  /** N12 only: Colour's own line, which says why the step is on Brand personality. */
  reason: string | null;
};

/**
 * What the region says for a step: the node and the action in an N state, the done lines in D1 and
 * D2, "this version cannot go on from {node}" and the node's reason in X1 to X3 (X3 reads the state
 * line of the node in `view`). Resolved text, so a language switch draws again with no new load.
 */
export function nextPlaneLines(
  m: Messages,
  locale: Locale,
  step: DraftedNextStep,
  view: BusinessView,
): PlaneLines {
  const next = m.business.next;
  if (step.kind === "next") {
    return {
      eyebrow: next.title,
      headline: nodeTitle(m, step.node),
      line: nextActionLine(m, step),
      reason: step.reason === undefined ? null : m.business.color.needsPersonality,
    };
  }
  if (step.kind === "done") {
    return step.state === "D1"
      ? { eyebrow: null, headline: next.doneTitle, line: next.done, reason: null }
      : {
          eyebrow: null,
          headline: fill(next.doneSkippedTitle, { count: formatNumber(step.skipped, locale) }),
          line: next.doneSkipped,
          reason: null,
        };
  }
  const reasons = {
    "business.architecture.notInVersion": m.business.architecture.notInVersion,
    "business.color.notDecided": m.business.color.notDecided,
    stateLine: stateLineOf(m, locale, view, step.node),
  } as const;
  return {
    eyebrow: null,
    headline: fill(next.stopped, { node: nodeTitle(m, step.node) }),
    line: reasons[step.reason],
    reason: null,
  };
}

/** The state line of a path node as its card reads it. */
function stateLineOf(
  m: Messages,
  locale: Locale,
  view: BusinessView,
  id: Extract<NextStep, { kind: "stopped" }>["node"],
): string {
  const foundation = view.foundation.find((n) => n.id === id);
  if (foundation !== undefined) return foundationStateLine(m, locale, foundation);
  const node = view.nodes.find((n) => n.id === id);
  return node === undefined ? "" : nodeStateLine(m, node.id, node.state);
}

/** The word the path rail puts beside a node (design 3.3); a skipped node keeps the card's own word. */
export function railWord(m: Messages, state: PathState): string {
  const words: Record<PathState, string> = {
    next: m.business.next.title,
    done: m.business.next.rail.done,
    waiting: m.business.next.rail.waiting,
    skipped: m.business.state.skipped,
    stopped: m.business.next.rail.stopped,
    open: m.business.next.rail.open,
  };
  return words[state];
}

/**
 * Who made a saved answer that came from a draft (`plain-label-1`): taken as it was, or changed by
 * the person. Undefined for the person's own words. Read from `by`, never from the words.
 */
export const draftedLine = (m: Messages, label: string | undefined): string | undefined =>
  label === "business.positioning.by.picked"
    ? m.business.draft.chosen
    : label === "business.positioning.by.edited"
      ? m.business.draft.edited
      : undefined;
