import { z } from "zod";
import { hexSchema, lineupSchema } from "../color-audit";
import { PERSONALITY_AXES } from "../knowledge";
import type { StoredBrandDraft } from "./brand-draft";
import type { StoredColorDraft } from "./color-draft";
import { ANSWER_MAX_CHARS, RAW_MAX_CHARS } from "./intake";
import {
  LOOK_OWN_MAX,
  LOOK_WORD_IDS,
  LOOK_WORDS,
  LOOK_WORDS_MAX,
  type LookWordId,
} from "./look-table";
import { thaiSpelled } from "./thai-spelling";
import { POSITIONING_STATEMENT_MAX } from "./positioning";
import { BUSINESS_ANSWER_KEYS, type BusinessAnswers } from "./reading";
import type { StoredVerbalDraft } from "./verbal-draft";

/**
 * The foundation entry contract (ORV-291 tech notes section 3; spec `foundation-entry-1`). One check
 * the client wrapper, the node views, the server action and the service share. Pure code, no AI.
 * PR 1 holds the node `identity-frame`, PR 2 adds `architecture` and `name`, PR 3 adds `core-idea`.
 * ORV-298 adds the `lineup` entry of `competitive-frame` (the competitors' colours the Colour node
 * reads), the `typography` answer (the scripts the brand writes in) and the `logo-type` answer
 * (whether the brand needs a small square mark on its own).
 * ORV-321 adds the owner's own colour (`color`, kind `own`).
 * ORV-362 lets a personality and a core idea name the draft they came from (`draft`), and records
 * what each rested on (`on`), which the server alone writes.
 * ORV-363 makes `color` `own` a pick of an offer too, and lets it be saved again.
 * ORV-376 adds the four parts of the brand words (`verbal-vision`, `verbal-values`, `verbal-voice`,
 * `verbal-messages`, kind `given`): agreed to from a draft, edited or written, with no skip.
 */

/** The bound of a working name, in UTF-16 units (ORV-126 "Rules and bounds", Inventory; W5). */
export const WORKING_NAME_MAX = 60;

/** The bound of a core idea, in UTF-16 units (ORV-126 "Rules and bounds", open question 10). */
export const CORE_IDEA_MAX = 300;

/** The bound of the name of an offered colour, in UTF-16 units (ORV-363 tech notes section 2). */
export const COLOR_NAME_MAX = 40;

/** The entry nodes of the brand words, one for each part, in the order of their pages (ORV-376). */
export const VERBAL_NODES = [
  "verbal-vision",
  "verbal-values",
  "verbal-voice",
  "verbal-messages",
] as const;
export type VerbalNodeId = (typeof VERBAL_NODES)[number];

export const isVerbalNode = (node: string): node is VerbalNodeId =>
  (VERBAL_NODES as readonly string[]).includes(node);

/** How many items a part of the brand words holds, drafted or the person's. */
export const VERBAL_KEPT = {
  values: { min: 2, max: 4 },
  messages: { min: 2, max: 5 },
  lines: 3,
  quotes: 2,
} as const;
export const VERBAL_SAMPLE_KEYS = ["hello", "offer", "doubt", "mistake"] as const;
/** The bound of a quote, in UTF-16 units. */
export const VERBAL_QUOTE_MAX = 120;

/** The stored value of each point of a personality scale, on ORV-20's 0 to 100 range (W3). */
export const AXIS_VALUES = [0, 25, 50, 75, 100] as const;
export type AxisValue = (typeof AXIS_VALUES)[number];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const projectId = z.string().regex(UUID);
// Every control character but a line break is dropped, then the text is trimmed; the raw cap keeps a
// padded payload cheap. In stored JSON one of them takes six characters, past what `brand` may hold.
const clean = (s: string) => s.replace(/(?![\n\r])\p{Cc}/gu, "").trim();
// Length is counted in UTF-16 units as `checkIntake` counts it; zod's own `max` counts code points.
const within = (max: number) => z.string().refine((s) => s.length <= max);
const required = (max: number) =>
  within(RAW_MAX_CHARS)
    .transform(clean)
    .pipe(z.string().min(1).pipe(within(max)));
const optional = (max: number) =>
  within(RAW_MAX_CHARS).transform(clean).pipe(within(max)).optional();
// An optional answer that is empty after the trim, or is there with no value, is not given: no key,
// never an empty string.
const withoutEmpty = <T extends Record<string, unknown>>(payload: T): T =>
  // The filter only removes keys, so the result still fits T's optional keys.
  Object.fromEntries(
    Object.entries(payload).filter(([, value]) => value !== "" && value !== undefined),
  ) as T;

const axisValue = z.literal([...AXIS_VALUES]);
const axes = z
  .object(Object.fromEntries(PERSONALITY_AXES.map((axis) => [axis, axisValue])) as AxesShape)
  .strict();
type AxesShape = Record<(typeof PERSONALITY_AXES)[number], typeof axisValue>;
const none = z.object({}).strict();

// ORV-362 tech notes section 4.2: the client names the draft, and for a core idea which of its three
// ideas. `as` and `on` are not in these shapes, so a client that sends one is refused.
const draftId = z.string().regex(UUID);
const option = z.literal([1, 2, 3]);
const draftRef = z.object({ id: draftId }).strict();
const ideaRef = z.object({ id: draftId, option }).strict();

const identityEntry = z.discriminatedUnion("kind", [
  z
    .object({
      projectId,
      node: z.literal("identity-frame"),
      kind: z.literal("given"),
      payload: z
        .object({
          axes,
          person: optional(ANSWER_MAX_CHARS),
          never: optional(ANSWER_MAX_CHARS),
          draft: draftRef.optional(),
        })
        .strict()
        .transform(withoutEmpty),
    })
    .strict(),
  z
    .object({
      projectId,
      node: z.literal("identity-frame"),
      kind: z.literal("skipped"),
      payload: none,
    })
    .strict(),
]);

// `architecture-derive-1`: one answer, not skippable.
const architectureEntry = z.discriminatedUnion("kind", [
  z
    .object({
      projectId,
      node: z.literal("architecture"),
      kind: z.literal("answered"),
      payload: z.object({ subBrands: z.boolean() }).strict(),
    })
    .strict(),
]);

// `working-name-1`: the person's own text, given only, not skippable.
const nameEntry = z.discriminatedUnion("kind", [
  z
    .object({
      projectId,
      node: z.literal("name"),
      kind: z.literal("given"),
      payload: z.object({ name: required(WORKING_NAME_MAX) }).strict(),
    })
    .strict(),
]);

// `core-idea-gate-1`: a statement, written or skipped. It is the person's own words, or, when
// `draft` names one, an idea they picked from a draft and may have edited.
const coreIdeaEntry = z.discriminatedUnion("kind", [
  z
    .object({
      projectId,
      node: z.literal("core-idea"),
      kind: z.literal("written"),
      payload: z
        .object({
          statement: required(CORE_IDEA_MAX),
          remember: optional(ANSWER_MAX_CHARS),
          draft: ideaRef.optional(),
        })
        .strict()
        .transform(withoutEmpty),
    })
    .strict(),
  z
    .object({
      projectId,
      node: z.literal("core-idea"),
      kind: z.literal("skipped"),
      payload: none,
    })
    .strict(),
]);

// ORV-298 `expression-entry-1`, PR 1. U+0000 is dropped from each name before ORV-20's
// `lineupSchema`, which trims, bounds (1 to 60, counted in code points), upper-cases the colour and
// refuses a repeated name, unchanged. Anything that is not an array of objects with a text name
// passes through as it is, for `lineupSchema` to refuse.
const dropNulInNames = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map((row: unknown) =>
        typeof row === "object" && row !== null && "name" in row && typeof row.name === "string"
          ? { ...row, name: row.name.replaceAll("\u0000", "") }
          : row,
      )
    : value;

// The competitors' main colours, given by the person; not skippable.
const lineupEntry = z.discriminatedUnion("kind", [
  z
    .object({
      projectId,
      node: z.literal("competitive-frame"),
      kind: z.literal("lineup"),
      payload: z.object({ lineup: z.preprocess(dropNulInNames, lineupSchema) }).strict(),
    })
    .strict(),
]);

/** The one home of the three answers of `typography-node-1`; `expression.ts` imports it from here. */
export const TYPOGRAPHY_SCRIPTS = ["thai-latin", "thai", "latin"] as const;
export type TypographyScripts = (typeof TYPOGRAPHY_SCRIPTS)[number];

// ORV-298 `typography-node-1`: the scripts the brand writes in, one answer, not skippable.
const typographyEntry = z.discriminatedUnion("kind", [
  z
    .object({
      projectId,
      node: z.literal("typography"),
      kind: z.literal("answered"),
      payload: z.object({ scripts: z.enum(TYPOGRAPHY_SCRIPTS) }).strict(),
    })
    .strict(),
]);

// ORV-298 `logo-type-1`: whether the brand needs a small square mark on its own, one answer, not
// skippable. Whether the name is too long to ask is the door's check (`entryAllowed`), not the shape's.
const logoTypeEntry = z.discriminatedUnion("kind", [
  z
    .object({
      projectId,
      node: z.literal("logo-type"),
      kind: z.literal("answered"),
      payload: z.object({ appIcon: z.boolean() }).strict(),
    })
    .strict(),
]);

// own-colour-1: the person's colour. `hexSchema` takes `#RRGGBB` in either case and gives it upper
// case; anything else is refused at the door (ORV-314 comment 10919). ORV-363: `draft` names the
// offer they picked; `name`, `as` and `on` are not in the shape, so a client that sends one is
// refused. It can be saved again.
const ownEntry = z.discriminatedUnion("kind", [
  z
    .object({
      projectId,
      node: z.literal("color"),
      kind: z.literal("own"),
      payload: z.object({ hex: hexSchema, draft: ideaRef.optional() }).strict(),
    })
    .strict(),
]);

/** A part holds a vision or a mission; either alone is enough. */
const hasSentence = (p: { vision?: unknown; mission?: unknown }) =>
  p.vision !== undefined || p.mission !== undefined;

/**
 * The words of the four parts, once for what a person sends (bounds of the person, trimmed) and once
 * for a row read back (exact, with the quotes the server alone writes).
 */
function verbalShapes<
  T extends z.ZodType<string>,
  O extends z.ZodType<string | undefined>,
  Q extends z.ZodRawShape,
>(text: (max: number) => T, maybe: (max: number) => O, quotes: Q) {
  const { values, messages, lines } = VERBAL_KEPT;
  return {
    vision: { vision: maybe(300), mission: maybe(300) },
    values: {
      values: z
        .array(z.object({ title: text(60), line: text(160), ...quotes }).strict())
        .min(values.min)
        .max(values.max),
    },
    voice: {
      lines: z
        .array(z.object({ word: text(40), sounds: text(160), avoid: text(160) }).strict())
        .max(lines),
      samples: z
        .object({ hello: maybe(160), offer: maybe(160), doubt: maybe(160), mistake: maybe(160) })
        .strict()
        .transform(withoutEmpty)
        .refine((samples) => Object.keys(samples).length > 0),
    },
    messages: {
      messages: z
        .array(z.object({ text: text(100), ...quotes }).strict())
        .min(messages.min)
        .max(messages.max),
    },
  };
}

// ORV-376 tech notes section 5: the words as shown or written, and the draft they came from.
// `quotes`, `as` and `on` are not in these shapes, so a client that sends one is refused.
const sent = verbalShapes(required, optional, {});
const given = <N extends VerbalNodeId, P extends z.ZodType>(node: N, payload: P) =>
  z.object({ projectId, node: z.literal(node), kind: z.literal("given"), payload }).strict();
const draftKey = { draft: draftRef.optional() };
const verbalEntries = [
  given(
    "verbal-vision",
    z
      .object({ ...sent.vision, ...draftKey })
      .strict()
      .transform(withoutEmpty)
      .refine(hasSentence),
  ),
  given("verbal-values", z.object({ ...sent.values, ...draftKey }).strict()),
  given("verbal-voice", z.object({ ...sent.voice, ...draftKey }).strict()),
  given("verbal-messages", z.object({ ...sent.messages, ...draftKey }).strict()),
] as const;

/** A look word as an entry holds it: an id of the table, or the person's own text. */
export type LookEntryWord = { id: LookWordId } | { text: string };

const ONE_LINE = /^[^\n\r\u2028\u2029]*$/;
/** Case, runs of spaces and the two Thai spellings of แ and ำ aside. */
const lookKeyOf = (text: string) => thaiSpelled(text).replace(/\s+/g, " ").toLowerCase();
/** The table's word for a typed one, in either language, by that key. */
const LOOK_ID_OF = new Map(
  LOOK_WORDS.flatMap((w) => [
    [lookKeyOf(w.th), w.id],
    [lookKeyOf(w.en), w.id],
  ]),
);

/**
 * The words as stored (ORV-370 tech notes section 2): a typed word of the table becomes its id, a
 * word said twice is dropped, and the table's words come first, in its order.
 */
function lookListOf(
  words: ReadonlyArray<{ id?: LookWordId | undefined; text?: string | undefined }>,
): LookEntryWord[] {
  const ids = new Set<LookWordId>();
  const own = new Map<string, string>();
  for (const { id, text = "" } of words) {
    const key = lookKeyOf(text);
    const known = id ?? LOOK_ID_OF.get(key);
    if (known !== undefined) ids.add(known);
    else if (!own.has(key)) own.set(key, text);
  }
  return [
    ...LOOK_WORD_IDS.filter((id) => ids.has(id)).map((id) => ({ id })),
    ...[...own.values()].map((text) => ({ text })),
  ];
}

// ORV-370: the person's look words, `{ id }` or `{ text }` each. One object with both keys optional,
// so a problem of a text is named at its own path.
const lookEntry = z
  .object({
    projectId,
    node: z.literal("look-feel"),
    kind: z.literal("given"),
    payload: z
      .object({
        words: z
          .array(
            z
              .object({
                id: z.enum(LOOK_WORD_IDS).optional(),
                text: required(LOOK_OWN_MAX).pipe(z.string().regex(ONE_LINE)).optional(),
              })
              .strict()
              .refine((w) => (w.id === undefined) !== (w.text === undefined)),
          )
          .min(1)
          .max(LOOK_WORDS_MAX)
          .transform(lookListOf),
      })
      .strict(),
  })
  .strict();

const entryInputSchema = z.discriminatedUnion("node", [
  identityEntry,
  architectureEntry,
  nameEntry,
  coreIdeaEntry,
  lineupEntry,
  typographyEntry,
  logoTypeEntry,
  ownEntry,
  lookEntry,
  ...verbalEntries,
]);

/** The checked entry. Answers are trimmed; length is counted in UTF-16 units, as `checkIntake`. */
export type EntryInput = z.infer<typeof entryInputSchema>;

/**
 * An entry as a screen sends it: `EntryInput` without the project, which the caller knows. The brand
 * words and the look words are left out until a screen sends them (ORV-376 and ORV-370, tasks U1);
 * the door takes them already.
 */
export type EntryRequest = EntryInput extends infer E
  ? E extends { node: VerbalNodeId | "look-feel" }
    ? never
    : E extends unknown
      ? Omit<E, "projectId">
      : never
  : never;

export type EntryProblem = {
  /** The dotted path of the field (`payload.person`, `kind`); empty when the input is no object. */
  path: string;
  kind: "required" | "too-long" | "invalid" | "unknown-key";
};

export type EntryCheck = { ok: true; entry: EntryInput } | { ok: false; problems: EntryProblem[] };

/**
 * The text paths: a failed length bound there gives `too-long`, a text that is empty after the trim
 * (`too_small`) gives `required`.
 */
const VERBAL_TEXT_PATH =
  /^payload\.(vision|mission|samples\.\w+|values\.\d+\.(title|line)|lines\.\d+\.(word|sounds|avoid)|messages\.\d+\.text|words\.\d+\.text)$/;

const TEXT_PATHS: readonly string[] = [
  "payload.person",
  "payload.never",
  "payload.name",
  "payload.statement",
  "payload.remember",
];

const isTextPath = (path: string) => TEXT_PATHS.includes(path) || VERBAL_TEXT_PATH.test(path);

/** A competitor's name in a lineup: its own bound, apart from the text paths (a repeat is `custom`). */
const LINEUP_NAME_PATH = /^payload\.lineup\.\d+\.name$/;

const valueAt = (source: unknown, path: ReadonlyArray<PropertyKey>): unknown =>
  path.reduce<unknown>(
    (at, key) =>
      typeof at === "object" && at !== null ? (at as Record<PropertyKey, unknown>)[key] : undefined,
    source,
  );

/**
 * Checks what the person sent. Never throws. A problem carries a path and a kind, never the value,
 * so a refusal can be logged and returned without the person's words. An unrecognised key gives one
 * problem at the key's own name.
 */
export function checkEntry(input: unknown): EntryCheck {
  const parsed = entryInputSchema.safeParse(input);
  if (parsed.success) return { ok: true, entry: parsed.data };
  const problems: EntryProblem[] = [];
  const add = (problem: EntryProblem) => problems.push(problem);
  for (const issue of parsed.error.issues) {
    const path = issue.path.map(String).join(".");
    if (issue.code === "unrecognized_keys") {
      for (const key of issue.keys)
        add({ path: [...issue.path, key].join("."), kind: "unknown-key" });
    } else if (issue.path.length === 0) {
      add({ path, kind: "invalid" });
    } else if (isTextPath(path) && issue.code === "custom") {
      // On a text path the only custom check is the length bound.
      add({ path, kind: "too-long" });
    } else if (isTextPath(path) && issue.code === "too_small") {
      add({ path, kind: "required" });
    } else if (LINEUP_NAME_PATH.test(path) && issue.code === "too_big") {
      add({ path, kind: "too-long" });
    } else if (LINEUP_NAME_PATH.test(path) && issue.code === "too_small") {
      add({ path, kind: "required" });
    } else if (valueAt(input, issue.path) === undefined) {
      add({ path, kind: "required" });
    } else {
      add({ path, kind: "invalid" });
    }
  }
  return { ok: false, problems };
}

const iso = z.iso.datetime();
const base = { id: z.string().min(1), createdAt: iso };
const storedText = z.string().min(1).pipe(within(ANSWER_MAX_CHARS));
const storedName = z.string().min(1).pipe(within(WORKING_NAME_MAX));
const storedStatement = z.string().min(1).pipe(within(CORE_IDEA_MAX));
// A stored colour is already upper case: a row changed outside the app fails, never reads as a colour.
const storedHex = z.string().regex(/^#[0-9A-F]{6}$/);
// Where a value came from and what it rested on. A row without them is older than ORV-362.
const draftedAs = z.enum(["picked", "edited"]);
// Accepted by the choice in code points, so zod's `max` here too: `within` would refuse a saved one.
const storedPositioning = z.string().min(1).max(POSITIONING_STATEMENT_MAX).nullable();
/** A personality as a row holds it; a brand draft records the one it rested on in the same form. */
export const storedPersonality = z
  .object({ axes, person: storedText.optional(), never: storedText.optional() })
  .strict();

/**
 * What a picked colour rested on (ORV-363 tech notes section 6), without any status. A draft of
 * colours records the same, with the texts from other nodes beside it.
 */
export const colorOnSchema = z
  .object({
    positioning: storedPositioning,
    personality: storedPersonality.nullable(),
    coreIdea: storedStatement.nullable(),
  })
  .strict();

/**
 * What a draft of the brand words rested on, and from S2 what each of their entries did (ORV-376
 * tech notes section 6): the values without their status. `answers` is the fingerprint of the given
 * answers, enough to see a change and no second copy of what the person wrote. A draft records the
 * texts from other nodes beside it, as a draft of colours does: `linked-texts` cannot be imported
 * here, because it reads the node list of `foundation-marks`, which reads this file.
 */
export const verbalOnSchema = colorOnSchema.extend({
  answers: z.string().regex(/^[0-9a-f]{8}$/),
  name: storedName.nullable(),
});

export type VerbalOn = z.infer<typeof verbalOnSchema>;

/**
 * The name as the basis records it. A name nobody has saved that one of the given answers holds, in
 * any case, is the owner's ordinary word and no brand name: it is recorded as null, so saving the
 * first brand name marks nothing.
 */
export function verbalBasisName(
  name: { status: "agreed" | "draft"; text: string } | null,
  answers: BusinessAnswers,
): string | null {
  if (name === null || name.status === "agreed") return name?.text ?? null;
  const word = name.text.toLowerCase();
  const held = Object.values(answers).some((answer) => answer?.toLowerCase().includes(word));
  return held ? null : name.text;
}

/** One quote of a value or a message: the owner's own words, with their place in an answer. */
export const verbalQuoteSchema = z
  .object({
    answer: z.enum(BUSINESS_ANSWER_KEYS),
    /** The first place the text occurs in the answer. */
    start: z.number().int().min(0),
    end: z.number(),
    text: z.string().min(1).pipe(within(VERBAL_QUOTE_MAX)),
  })
  .strict()
  .refine((quote) => quote.end - quote.start === quote.text.length);
export type VerbalQuote = z.infer<typeof verbalQuoteSchema>;

const held = (max: number) => z.string().min(1).pipe(within(max));
const kept = verbalShapes(held, (max) => held(max).optional(), {
  quotes: z.array(verbalQuoteSchema).min(1).max(VERBAL_KEPT.quotes).optional(),
});
// The server writes both: the draft a part came from, and what the words rested on.
const restedOn = {
  draft: z.object({ id: draftId, as: draftedAs }).strict().optional(),
  on: verbalOnSchema,
};
const storedGiven = <N extends VerbalNodeId, P extends z.ZodType>(node: N, payload: P) =>
  z.object({ ...base, node: z.literal(node), kind: z.literal("given"), payload }).strict();
const storedVerbalEntries = [
  storedGiven(
    "verbal-vision",
    z
      .object({ ...kept.vision, ...restedOn })
      .strict()
      .refine(hasSentence),
  ),
  storedGiven("verbal-values", z.object({ ...kept.values, ...restedOn }).strict()),
  storedGiven("verbal-voice", z.object({ ...kept.voice, ...restedOn }).strict()),
  storedGiven("verbal-messages", z.object({ ...kept.messages, ...restedOn }).strict()),
] as const;

// The person's colour, typed or picked. A pick holds `name`, `draft` and `on`, all three or none.
const storedColour = z.union([
  z.object({ hex: storedHex }).strict(),
  z
    .object({
      hex: storedHex,
      name: z.string().min(1).pipe(within(COLOR_NAME_MAX)),
      draft: z.object({ id: draftId, option, as: z.literal("picked") }).strict(),
      on: colorOnSchema,
    })
    .strict(),
]);

/**
 * A row read back: the same arms with exact bounds and no transform (a stored text is already
 * clean). A row that fails it is `invalid-stored`, as a choice is.
 */
export const storedEntrySchema = z.discriminatedUnion("node", [
  z.discriminatedUnion("kind", [
    z
      .object({
        ...base,
        node: z.literal("identity-frame"),
        kind: z.literal("given"),
        payload: storedPersonality.extend({
          draft: z.object({ id: draftId, as: draftedAs }).strict().optional(),
          on: z.object({ positioning: storedPositioning }).strict().optional(),
        }),
      })
      .strict(),
    z
      .object({
        ...base,
        node: z.literal("identity-frame"),
        kind: z.literal("skipped"),
        payload: none,
      })
      .strict(),
  ]),
  z
    .object({
      ...base,
      node: z.literal("architecture"),
      kind: z.literal("answered"),
      payload: z.object({ subBrands: z.boolean() }).strict(),
    })
    .strict(),
  z
    .object({
      ...base,
      node: z.literal("name"),
      kind: z.literal("given"),
      payload: z.object({ name: storedName }).strict(),
    })
    .strict(),
  z.discriminatedUnion("kind", [
    z
      .object({
        ...base,
        node: z.literal("core-idea"),
        kind: z.literal("written"),
        payload: z
          .object({
            statement: storedStatement,
            remember: storedText.optional(),
            draft: z.object({ id: draftId, option, as: draftedAs }).strict().optional(),
            on: z
              .object({ positioning: storedPositioning, personality: storedPersonality.nullable() })
              .strict()
              .optional(),
          })
          .strict(),
      })
      .strict(),
    z
      .object({ ...base, node: z.literal("core-idea"), kind: z.literal("skipped"), payload: none })
      .strict(),
  ]),
  z
    .object({
      ...base,
      node: z.literal("competitive-frame"),
      kind: z.literal("lineup"),
      payload: z.object({ lineup: lineupSchema }).strict(),
    })
    .strict(),
  z
    .object({
      ...base,
      node: z.literal("typography"),
      kind: z.literal("answered"),
      payload: z.object({ scripts: z.enum(TYPOGRAPHY_SCRIPTS) }).strict(),
    })
    .strict(),
  z
    .object({
      ...base,
      node: z.literal("logo-type"),
      kind: z.literal("answered"),
      payload: z.object({ appIcon: z.boolean() }).strict(),
    })
    .strict(),
  z
    .object({
      ...base,
      node: z.literal("color"),
      kind: z.literal("own"),
      payload: storedColour,
    })
    .strict(),
  z
    .object({
      ...base,
      node: z.literal("look-feel"),
      kind: z.literal("given"),
      payload: z
        .object({
          words: z
            .array(
              z.union([
                z.object({ id: z.enum(LOOK_WORD_IDS) }).strict(),
                z.object({ text: z.string().min(1).pipe(within(LOOK_OWN_MAX)) }).strict(),
              ]),
            )
            .min(1)
            .max(LOOK_WORDS_MAX),
        })
        .strict(),
    })
    .strict(),
  ...storedVerbalEntries,
]);

export type StoredEntry = z.infer<typeof storedEntrySchema>;

/** The newest entry of each node, typed by its node: the slot of a node holds that node's entry. */
export type NewestByNode = {
  [N in StoredEntry["node"]]: Extract<StoredEntry, { node: N }> | null;
};

/** The newest entry of each node (`created_at` desc, then `id` desc), or null. Order-independent. */
export function newestByNode(entries: readonly StoredEntry[]): NewestByNode {
  const newest: Record<StoredEntry["node"], StoredEntry | null> = {
    "identity-frame": null,
    architecture: null,
    name: null,
    "core-idea": null,
    "competitive-frame": null,
    typography: null,
    "logo-type": null,
    color: null,
    "verbal-vision": null,
    "verbal-values": null,
    "verbal-voice": null,
    "verbal-messages": null,
    "look-feel": null,
  };
  for (const entry of entries) {
    const at = newest[entry.node];
    if (at === null || isNewer(entry, at)) newest[entry.node] = entry;
  }
  // Each slot is only ever filled from an entry of its own node, which the loop's key guarantees.
  return newest as NewestByNode;
}

/**
 * Later `createdAt` wins. `createdAt` reaches the engine in milliseconds while the table orders by
 * microseconds, so on equal times the given entry is the newer: the door refuses a skip once a
 * given entry is saved, so a given entry is never older than a skip. The larger `id` decides only
 * between two entries of one kind. Two rows of one kind exist for a lineup, a given answer and a
 * written one (ADR 0023, ADR 0029), and the service hands the engine one row per pair, so a caller
 * that is not the service is the only one that meets the tie.
 */
function isNewer(a: StoredEntry, b: StoredEntry): boolean {
  const byTime = Date.parse(a.createdAt) - Date.parse(b.createdAt);
  if (byTime !== 0) return byTime > 0;
  const aSkipped = a.kind === "skipped";
  return aSkipped === (b.kind === "skipped") ? a.id > b.id : !aSkipped;
}

/** The personality an answer rested on: the parts of a personality, with nothing about its source. */
export type PersonalityOn = {
  axes: Record<(typeof PERSONALITY_AXES)[number], AxisValue>;
  person?: string;
  never?: string;
};

/** A draft's personality as an entry holds it: the three words are the person field. */
export function draftedPersonality(draft: StoredBrandDraft) {
  const { axes: drafted, words, never } = draft.brand.personality;
  return { axes: drafted, person: words.join(", "), never };
}

/**
 * The entry a stored draft's personality stands in for while the person has not answered
 * (`draft-values-1`, ORV-368). It is never stored and never read as an answer.
 */
export function standInPersonality(draft: StoredBrandDraft): StoredEntry {
  return {
    id: "stand-in",
    createdAt: new Date(0).toISOString(),
    node: "identity-frame",
    kind: "given",
    payload: draftedPersonality(draft),
  };
}

/**
 * The personality now (tech notes section 6): the given answer, else the draft's, else null. A skip
 * gives null: the person chose to go on without one.
 */
export function personalityNow(
  newest: NewestByNode,
  draft: StoredBrandDraft | null,
): PersonalityOn | null {
  const entry = newest["identity-frame"];
  if (entry === null) return draft === null ? null : draftedPersonality(draft);
  if (entry.kind === "skipped") return null;
  const { axes: given, person, never } = entry.payload;
  return {
    axes: given,
    ...(person === undefined ? {} : { person }),
    ...(never === undefined ? {} : { never }),
  };
}

/**
 * The core idea now (ORV-363 tech notes section 6): the written one, else idea 1 of the brand draft,
 * else null. A skip gives null.
 */
export function coreIdeaNow(newest: NewestByNode, draft: StoredBrandDraft | null): string | null {
  const entry = newest["core-idea"];
  if (entry === null) return draft?.options[0]?.statement ?? null;
  return entry.kind === "written" ? entry.payload.statement : null;
}

/** What the server knows when it saves an answer. None of it is taken from the client. */
export type AnswerSources = {
  /** The stored brand draft of the newest intake. */
  draft: StoredBrandDraft | null;
  /** The positioning now (`positioningNow`). */
  positioning: string | null;
  /** The personality now (`personalityNow`). */
  personality: PersonalityOn | null;
  /** The saved answers: the one being replaced may hold a draft's id and option. */
  newest: NewestByNode;
  /** For the colour entry. Absent, no pick can be stored. */
  color?: {
    /** The colour draft at hand: of the basis that holds now, else the newest; null with none. */
    atHand: StoredColorDraft | null;
    /** The draft the client names, read by its id; absent or null when it was not read. */
    named?: StoredColorDraft | null;
    /** The core idea now (`coreIdeaNow`). */
    coreIdea: string | null;
  };
  /** For the entries of the brand words. Absent, none can be stored. */
  verbal?: {
    /** What holds now (`verbalBasisNow`); the entry records it. */
    now: VerbalOn;
    /** The verbal draft at hand: of the basis that holds now, else the newest; null with none. */
    atHand: StoredVerbalDraft | null;
    /** The draft the client names, read by its id; absent or null when it was not read. */
    named?: StoredVerbalDraft | null;
  };
};

/**
 * Whether two texts say the same words. Both sides are cleaned the same way, so a stored value
 * always equals itself, whatever characters an older app stored in it (ORV-368 review R3).
 */
const sameWords = (sent: string | undefined, held: string | undefined) =>
  (sent === undefined ? undefined : clean(sent)) === (held === undefined ? undefined : clean(held));

/** A personality as sent or as held: a key of a checked entry may be there with no value. */
type Compared = {
  axes: PersonalityOn["axes"];
  person?: string | undefined;
  never?: string | undefined;
};

export const samePersonality = (sent: Compared, held: Compared) =>
  PERSONALITY_AXES.every((axis) => sent.axes[axis] === held.axes[axis]) &&
  sameWords(sent.person, held.person) &&
  sameWords(sent.never, held.never);

/**
 * Whether a brand draft rests on what is now (ORV-368 tech notes section 4): the one answer the
 * read, the door and the standing share. `personality` is the person's own given one, null with no
 * answer or a skip. A draft made with no personality rests on its own too, so taking that one word
 * for word keeps it current. `brand` is read part by part, so a stored row that no longer parses
 * as a whole can still be asked.
 */
export function brandDraftRestsOn(
  draft: {
    brand: {
      personality?: StoredBrandDraft["brand"]["personality"] | undefined;
      on?: StoredBrandDraft["brand"]["on"] | undefined;
    };
  },
  now: { positioning: string | null; personality: PersonalityOn | null },
): boolean {
  const { on, personality: own } = draft.brand;
  if (on === undefined || on.positioning !== now.positioning) return false;
  const held = on.personality ?? null;
  if (held !== null) return now.personality !== null && samePersonality(held, now.personality);
  if (now.personality === null) return true;
  if (own === undefined) return false;
  const drafted = { axes: own.axes, person: own.words.join(", "), never: own.never };
  return samePersonality(drafted, now.personality);
}

/**
 * The payload to store for a checked entry (tech notes sections 4.2 and 5). A personality or a core
 * idea gains `on`. One that came from a draft gains `draft`: `picked` when it equals the draft, and
 * then the draft's own values are the ones stored; `edited` otherwise, with the person's. It came
 * from the draft the client names, else from the newest intake's when the words are equal to one of
 * its own (ORV-362 comment 11502), else from the one the saved answer names. A draft that cannot be
 * read is compared by the words of the saved answer that names it. Every other entry is stored as
 * sent. Null when the named draft is neither the one at hand nor the saved answer's.
 *
 * A colour (ORV-363 tech notes section 6) that names a draft, or whose hex equals an offer of the
 * draft at hand, is stored as picked: hex and name from the draft, with `on`. Null when the named
 * draft was not read or its option has another hex. Any other typed hex is the person's own.
 */
export function storedPayloadOf(
  entry: EntryInput,
  sources: AnswerSources,
): StoredEntry["payload"] | null {
  const { draft, positioning, personality, newest } = sources;
  if (entry.node === "identity-frame" && entry.kind === "given") {
    const { draft: named, ...own } = entry.payload;
    const on = { positioning };
    const saved = newest["identity-frame"];
    const last = saved?.kind === "given" ? saved.payload : null;
    const from =
      named ??
      (draft !== null && samePersonality(own, draftedPersonality(draft))
        ? { id: draft.id }
        : last?.draft);
    if (from === undefined) return { ...own, on };
    if (draft?.id === from.id) {
      const drafted = draftedPersonality(draft);
      return samePersonality(own, drafted)
        ? { ...drafted, draft: { id: from.id, as: "picked" }, on }
        : { ...own, draft: { id: from.id, as: "edited" }, on };
    }
    if (last?.draft?.id !== from.id) return null;
    const as = samePersonality(own, last) ? last.draft.as : "edited";
    return { ...own, draft: { id: from.id, as }, on };
  }
  if (entry.node === "core-idea" && entry.kind === "written") {
    const { draft: named, ...own } = entry.payload;
    const on = { positioning, personality };
    const saved = newest["core-idea"];
    const last = saved?.kind === "written" ? saved.payload : null;
    const at = draft?.options.findIndex((idea) => sameWords(own.statement, idea.statement)) ?? -1;
    const from =
      named ??
      // `at` is 0, 1 or 2: a draft holds exactly three ideas.
      (draft !== null && at >= 0 ? { id: draft.id, option: (at + 1) as 1 | 2 | 3 } : last?.draft);
    if (from === undefined) return { ...own, on };
    const ref = { id: from.id, option: from.option };
    const idea = draft?.id === from.id ? draft.options[from.option - 1] : undefined;
    if (idea !== undefined) {
      return sameWords(own.statement, idea.statement)
        ? { ...own, statement: idea.statement, draft: { ...ref, as: "picked" }, on }
        : { ...own, draft: { ...ref, as: "edited" }, on };
    }
    // Only the option the saved answer holds has words left to compare with.
    if (last?.draft?.id !== from.id || last.draft.option !== from.option) return null;
    const as = sameWords(own.statement, last.statement) ? last.draft.as : "edited";
    return { ...own, draft: { ...ref, as }, on };
  }
  if (entry.node === "color") return colourPayloadOf(entry.payload, sources);
  if (
    entry.node === "verbal-vision" ||
    entry.node === "verbal-values" ||
    entry.node === "verbal-voice" ||
    entry.node === "verbal-messages"
  ) {
    return verbalPayloadOf(entry, sources);
  }
  return entry.payload;
}

type Quoted = { quotes?: VerbalQuote[] | undefined };

/** The words of one part of the brand words, as a draft, an entry and a request hold them. */
export type VerbalWords =
  | { vision?: string | undefined; mission?: string | undefined }
  | { values: (Quoted & { title: string; line: string })[] }
  | {
      lines: { word: string; sounds: string; avoid: string }[];
      samples: Partial<Record<(typeof VERBAL_SAMPLE_KEYS)[number], string | undefined>>;
    }
  | { messages: (Quoted & { text: string })[] };

/** The texts of one part in one order, without its quotes: what is compared and searched. */
export function verbalTextsOf(words: VerbalWords): string[] {
  if ("values" in words) return words.values.flatMap((v) => [v.title, v.line]);
  if ("messages" in words) return words.messages.map((m) => m.text);
  if ("samples" in words) {
    return [
      ...words.lines.flatMap((l) => [l.word, l.sounds, l.avoid]),
      ...VERBAL_SAMPLE_KEYS.map((key) => words.samples[key] ?? ""),
    ];
  }
  return [words.vision ?? "", words.mission ?? ""];
}

/** Whether two parts say the same words, whatever their quotes. */
export function sameVerbalWords(a: VerbalWords, b: VerbalWords): boolean {
  const theirs = verbalTextsOf(b);
  const mine = verbalTextsOf(a);
  return mine.length === theirs.length && mine.every((text, i) => sameWords(text, theirs[i]));
}

/** The person's words, where an item left as `from` holds it keeps its quotes. */
function withQuotesOf(own: VerbalWords, from: VerbalWords): VerbalWords {
  if ("values" in own && "values" in from) {
    return {
      values: own.values.map(
        (item) =>
          from.values.find((v) => sameWords(item.title, v.title) && sameWords(item.line, v.line)) ??
          item,
      ),
    };
  }
  if ("messages" in own && "messages" in from) {
    return {
      messages: own.messages.map(
        (item) => from.messages.find((m) => sameWords(item.text, m.text)) ?? item,
      ),
    };
  }
  return own;
}

/** The words alone: a part of a draft, or an entry's payload, without the keys named. */
export function verbalWordsOf(held: object, ...drop: string[]): VerbalWords {
  // Every caller passes a part or a payload, whose other keys are the words.
  return Object.fromEntries(
    Object.entries(held).filter(([key]) => !drop.includes(key)),
  ) as VerbalWords;
}

/** The words of the part a node holds, in a draft; undefined when the draft has no such part. */
export function draftedWords(
  draft: StoredVerbalDraft | null | undefined,
  node: VerbalNodeId,
): VerbalWords | undefined {
  const found = draft?.options.find((option) => `verbal-${option.part}` === node);
  return found === undefined ? undefined : verbalWordsOf(found, "part");
}

/**
 * The entry of one part (ORV-376 tech notes section 5), by the rule of the personality: the draft
 * that is named, else the one at hand when the words are equal, else the one the saved entry names.
 * Words equal to the draft's are stored as `picked`, with the draft's quotes. A draft that cannot
 * be read is compared by the words of the saved entry that names it. Null when the named draft is
 * neither the one read nor the saved entry's.
 */
function verbalPayloadOf(
  entry: Extract<EntryInput, { node: VerbalNodeId }>,
  { verbal, newest }: AnswerSources,
): StoredEntry["payload"] | null {
  if (verbal === undefined) return null;
  const { draft: named, ...own }: { draft?: { id: string } | undefined } & VerbalWords =
    entry.payload;
  const { now: on, atHand } = verbal;
  const saved = newest[entry.node]?.payload;
  const offered = draftedWords(atHand, entry.node);
  const from =
    named ??
    (atHand !== null && offered !== undefined && sameVerbalWords(own, offered)
      ? { id: atHand.id }
      : saved?.draft);
  if (from === undefined) return { ...own, on };
  const read = [verbal.named, atHand].find((draft) => draft?.id === from.id);
  const drafted = draftedWords(read, entry.node);
  if (drafted !== undefined) {
    return sameVerbalWords(own, drafted)
      ? { ...drafted, draft: { id: from.id, as: "picked" }, on }
      : { ...withQuotesOf(own, drafted), draft: { id: from.id, as: "edited" }, on };
  }
  if (saved?.draft?.id !== from.id) return null;
  const last = verbalWordsOf(saved, "draft", "on");
  const as = sameVerbalWords(own, last) ? saved.draft.as : "edited";
  return { ...withQuotesOf(own, last), draft: { id: from.id, as }, on };
}

function colourPayloadOf(
  { hex, draft: named }: Extract<EntryInput, { node: "color" }>["payload"],
  { color, positioning, personality }: AnswerSources,
): StoredEntry["payload"] | null {
  const atHand = color?.atHand ?? null;
  const at = atHand?.options.findIndex((offer) => offer.hex === hex) ?? -1;
  // `at` is 0, 1 or 2: a draft holds at most three offers.
  const from =
    named ??
    (atHand !== null && at >= 0 ? { id: atHand.id, option: (at + 1) as 1 | 2 | 3 } : undefined);
  if (from === undefined) return { hex };
  const draft = [color?.named, atHand].find((read) => read?.id === from.id);
  const offer = draft?.options[from.option - 1];
  if (color === undefined || offer?.hex !== hex) return null;
  return {
    hex,
    name: offer.name,
    draft: { id: from.id, option: from.option, as: "picked" },
    on: { positioning, personality, coreIdea: color.coreIdea },
  };
}
