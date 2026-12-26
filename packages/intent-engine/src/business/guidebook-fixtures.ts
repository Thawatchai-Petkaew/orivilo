import { STAND_IN_LINEUP } from "../color-fixtures";
import { storedEntrySchema, type StoredEntry } from "./foundation";
import { storedIntakeSchema } from "./intake";
import type { StoredChoice } from "./positioning";
import { logoFrameOf, type LogoFrameReady } from "./logo-image";
import {
  toBusinessView,
  type LogoDraftVariation,
  type SavedBusiness,
  type StoredLogoPick,
  type StoredLogoRound,
} from "./view";

// The fixtures of the guidebook tests (ORV-302), moved without change from `guidebook.test.ts` so
// the logo image tests (ORV-339) build their views from the same `DONE` project and entries.
// Stand-in names and statements only; none is a real brand.

export const at = "2026-11-18T03:04:05.000Z";
export const NEWEST = "intake-b";
export const OLDER = "intake-a";
export const GIVEN_INTAKE = { idea: "i", value: "v" };
export const AXES = { playful: 75, expressive: 75, structured: 75, warm: 75, premium: 75 };
export const STATEMENT = "คั่วสดส่งถึงบ้าน";
export const PERSON = "สุขุม แม่นยำ อบอุ่น";
export const IDEA_TEXT = "ทำให้ง่ายที่สุด";
export const REMEMBER = "ง่ายและอบอุ่น";

export const choice = (kind: "written" | "skipped", intakeId: string): StoredChoice =>
  kind === "skipped"
    ? { id: "c", intakeId, createdAt: at, kind, statement: null, draftId: null, option: null }
    : { id: "c", intakeId, createdAt: at, kind, statement: STATEMENT, draftId: null, option: null };

export const POSITIONING = {
  agreed: choice("written", NEWEST),
  skipped: choice("skipped", NEWEST),
  open: null,
  stale: choice("written", OLDER),
} as const;

export const entry = (e: Record<string, unknown>): StoredEntry => storedEntrySchema.parse(e);
export const PERSONALITY = (person: string | undefined = PERSON): StoredEntry =>
  entry({
    id: "p-given",
    node: "identity-frame",
    kind: "given",
    payload: { axes: AXES, ...(person === undefined ? {} : { person }) },
    createdAt: "2026-11-19T04:00:00.000Z",
  });
export const PERSONALITY_SKIPPED = (): StoredEntry =>
  entry({
    id: "p-skip",
    node: "identity-frame",
    kind: "skipped",
    payload: {},
    createdAt: "2026-11-19T04:00:00.000Z",
  });
export const ARCHITECTURE = (subBrands: boolean): StoredEntry =>
  entry({
    id: `a-${subBrands}`,
    node: "architecture",
    kind: "answered",
    payload: { subBrands },
    createdAt: "2026-11-19T05:00:00.000Z",
  });
export const NAME = (name = "ORIVILO"): StoredEntry =>
  entry({
    id: "n1",
    node: "name",
    kind: "given",
    payload: { name },
    createdAt: "2026-11-19T06:00:00.000Z",
  });
export const IDEA = (kind: "written" | "skipped"): StoredEntry =>
  entry({
    id: `i-${kind}`,
    node: "core-idea",
    kind,
    payload: kind === "written" ? { statement: IDEA_TEXT, remember: REMEMBER } : {},
    createdAt: "2026-11-19T07:00:00.000Z",
  });
export const LINEUP = (lineup = STAND_IN_LINEUP): StoredEntry =>
  entry({
    id: "l1",
    node: "competitive-frame",
    kind: "lineup",
    payload: { lineup },
    createdAt: "2026-11-19T07:30:00.000Z",
  });
export const TYPOGRAPHY = (scripts: "thai-latin" | "thai" | "latin" = "thai-latin"): StoredEntry =>
  entry({
    id: `t-${scripts}`,
    node: "typography",
    kind: "answered",
    payload: { scripts },
    createdAt: "2026-11-19T08:00:00.000Z",
  });
export const LOGO_TYPE = (appIcon: boolean): StoredEntry =>
  entry({
    id: `g-${appIcon}`,
    node: "logo-type",
    kind: "answered",
    payload: { appIcon },
    createdAt: "2026-11-19T09:00:00.000Z",
  });

export const project = (
  positioning: keyof typeof POSITIONING,
  foundation: StoredEntry[],
  intake: Record<string, string> = GIVEN_INTAKE,
): SavedBusiness => ({
  project: { id: "p1", name: "คลินิกฟัน", createdAt: at },
  intake: storedIntakeSchema.parse({ version: "intake-1", ...intake }),
  positioning: { intakeId: NEWEST, choice: POSITIONING[positioning] },
  foundation,
});

/** W2 case A's entries with the three visual answers: the foundation half and D's visual half. */
export const FOUNDATION_A = [PERSONALITY(), ARCHITECTURE(false), NAME(), IDEA("written")];
export const VISUAL = [LINEUP(), TYPOGRAPHY(), LOGO_TYPE(false)];

/**
 * A project whose logo has no colour: no colour of the person, no draft, and with no lineup no
 * signature from the rules (`colour-carry-2`). The personality is skipped too.
 */
export const NO_COLOUR = project("agreed", [
  PERSONALITY_SKIPPED(),
  ARCHITECTURE(false),
  NAME(),
  IDEA("written"),
  TYPOGRAPHY(),
  LOGO_TYPE(false),
]);

/** The done project of the spec: derived logo type, colour and typography. */
export const DONE = project("agreed", [...FOUNDATION_A, ...VISUAL]);
/** Row 4: a positioning answer and no choice; then the same with the architecture and the name. */
export const OPEN_FIRST = project("open", []);
export const OPEN_SECOND = project("open", [ARCHITECTURE(false), NAME()]);
/** Row 5 and W2 case D: the done project with the positioning choice skipped. */
export const SKIPPED = project("skipped", [...FOUNDATION_A, ...VISUAL]);
/** W2 case A, the foundation half of D. */
export const SKIPPED_FOUNDATION = project("skipped", FOUNDATION_A);
/** Row 6 and W2 case B. */
export const SKIPPED_STEPS = project("skipped", [
  PERSONALITY_SKIPPED(),
  ARCHITECTURE(false),
  NAME(),
  IDEA("skipped"),
]);
/** Row 7 and W2 case C: agreed on an older intake. */
export const STALE = project("stale", [...FOUNDATION_A, ...VISUAL]);
/** Row 18: no lineup, no typography entry, no logo type entry and no working name. */
export const WAITING_VISUAL = project("agreed", [
  PERSONALITY(),
  ARCHITECTURE(false),
  IDEA("written"),
]);
/** Open question 11: an empty value answer and no choice. */
export const EMPTY_VALUE = project("open", [], { idea: "i" });
/** A skipped positioning with no lineup: the colour is partly decided and rests on the skip. */
export const SKIPPED_PARTLY = project("skipped", [
  PERSONALITY(),
  ARCHITECTURE(false),
  NAME(),
  IDEA("written"),
  TYPOGRAPHY(),
  LOGO_TYPE(false),
]);

export const LOGO_MODEL = "stand-in/logo-model";

/** The ready frame of a saved project; throws while it waits. */
export const readyFrameOf = (saved: SavedBusiness): LogoFrameReady => {
  const frame = logoFrameOf(toBusinessView(saved));
  if (frame.status !== "ready") throw new Error("the fixture frame is waiting");
  return frame;
};

/** A stored round of a frame: `returned` drafts of the four asked for, the first ones by variation. */
export const logoRound = (
  frame: LogoFrameReady,
  returned: 0 | 1 | 2 | 3 | 4 = 4,
  id = "round-1",
): StoredLogoRound => ({
  id,
  createdAt: at,
  modelId: LOGO_MODEL,
  promptVersion: "logo-image-1",
  frame,
  requested: 4,
  returned,
  estimateMicroUsd: 134_400,
  drafts: ([0, 1, 2, 3] as const).slice(0, returned).map((variation) => ({
    id: `${id}-draft-${variation}`,
    variation,
    mediaType: "image/png" as const,
  })),
});

/** The pick of one draft of a stored round. */
export const logoPick = (
  round: StoredLogoRound,
  variation: LogoDraftVariation = 1,
): StoredLogoPick => {
  const draft = round.drafts.find((d) => d.variation === variation);
  if (draft === undefined) throw new Error("the fixture round holds no such draft");
  return {
    draftId: draft.id,
    roundId: round.id,
    createdAt: at,
    variation,
    mediaType: draft.mediaType,
    modelId: round.modelId,
    promptVersion: round.promptVersion,
    frame: round.frame,
    against: null,
  };
};

export const withLogo = (
  saved: SavedBusiness,
  logo: NonNullable<SavedBusiness["logo"]>,
): SavedBusiness => ({ ...saved, logo });
