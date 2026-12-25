/**
 * `draft-values-1`, `logo-carry-1` and `node-standing-1` (ORV-368 tech notes sections 5, 6 and 8;
 * ORV-362 tech notes section 6). The first fills what a person has not answered with stand-ins and
 * reads the same rules a second time; the last says what each of the ten nodes holds. Pure: nothing
 * here is stored, and no stand-in is ever read as an answer.
 */

import type { StoredBrandDraft } from "./brand-draft";
import type { ColorBasis, StoredColorDraft } from "./color-draft";
import {
  brandDraftRestsOn,
  coreIdeaNow,
  newestByNode,
  personalityNow,
  samePersonality,
  standInPersonality,
  type NewestByNode,
  type StoredEntry,
  type TypographyScripts,
  WORKING_NAME_MAX,
} from "./foundation";
import { logoTypeOf } from "./expression";
import {
  blockCause,
  foundationState,
  positioningNow,
  type FoundationState,
} from "./foundation-marks";
import type { IntakeAnswers } from "./intake";
import type { LogoFrame, LogoFrameReady } from "./logo-image";
import type { GateState, StoredChoice, StoredDraft } from "./positioning";
import { BUSINESS_ANSWER_KEYS } from "./reading";
import { type NodeStanding, RUN_STEPS, type RunGate, type RunNodeId, type RunStepId } from "./run";
import type { VerbalPartState } from "./verbal";
import type { BusinessView, LogoMarkPick, StoredLogoPick, StoredLogoRound } from "./view";

export type Standing = {
  is: NodeStanding;
  by: "ai" | "rules" | "form" | "person" | null;
  /** The gates before the node that are not agreed. A skipped gate is not listed. */
  waitsFor: RunGate[];
  /** The step that makes the node again, when what it rests on has changed. */
  again: Extract<RunStepId, "brand" | "verbal" | "color" | "logo"> | null;
};

type Gate = { state: GateState; skipped: boolean; stale: boolean };

const agreed = (gate: Gate) => gate.state === "given" || gate.state === "confirmed";

// A Thai letter or mark that is a letter: the baht sign and Thai digits do not count.
const THAI_LETTER = /(?=\p{L})\p{Script=Thai}/u;

/** `scripts-draft-1`: Thai and Latin when a name or any answer holds a Thai letter, else Latin. */
export function scriptsDraftOf(names: readonly string[], intake: IntakeAnswers): TypographyScripts {
  const texts = [...names, ...BUSINESS_ANSWER_KEYS.map((key) => intake[key] ?? "")];
  return texts.some((text) => THAI_LETTER.test(text)) ? "thai-latin" : "latin";
}

export type DraftValuesInput = {
  gate: Gate;
  choice: StoredChoice | null;
  /** The drafts of the newest intake. */
  positioningDraft: StoredDraft | null;
  brandDraft: StoredBrandDraft | null;
  intake: IntakeAnswers;
  projectName: string;
  entries: readonly StoredEntry[];
};

/**
 * `draft-values-1`: the board's state with a stand-in in every slot the person left empty. A skip by
 * the person is an entry, so no stand-in replaces it. `name` is the form's name standing in for a
 * working name, once the nodes before it hold something.
 */
export function draftValuesOf(input: DraftValuesInput): {
  state: FoundationState;
  name: string | null;
} {
  const { gate, choice, positioningDraft, brandDraft, intake, projectName, entries } = input;
  const newest = newestByNode(entries);
  const statement = positioningNow(gate, choice, positioningDraft);
  const second: Pick<Gate, "state" | "skipped"> =
    agreed(gate) || gate.skipped
      ? gate
      : statement !== null
        ? { state: "given", skipped: false }
        : // With no "value" answer no positioning can be drafted: what follows goes on as after a skip.
          intake.value === undefined
          ? { state: "open", skipped: true }
          : gate;

  const at = new Date(0).toISOString();
  const id = "stand-in";
  const idea = brandDraft?.options[0];
  const formName = projectName.length <= WORKING_NAME_MAX ? projectName : null;
  const standIns: StoredEntry[] = [];
  if (brandDraft !== null) standIns.push(standInPersonality(brandDraft));
  if (idea !== undefined) {
    const payload = { statement: idea.statement };
    standIns.push({ id, createdAt: at, node: "core-idea", kind: "written", payload });
  }
  if (formName !== null) {
    standIns.push({ id, createdAt: at, node: "name", kind: "given", payload: { name: formName } });
  }
  const scripts = scriptsDraftOf([projectName, newest.name?.payload.name ?? ""], intake);
  standIns.push(
    { id, createdAt: at, node: "architecture", kind: "answered", payload: { subBrands: false } },
    // The entry makes the node derived; no stored answer says "book", so it is decided below.
    { id, createdAt: at, node: "logo-type", kind: "answered", payload: { appIcon: true } },
    { id, createdAt: at, node: "typography", kind: "answered", payload: { scripts } },
  );
  // A stand-in is dated at the epoch, so any entry of the person's on its node is the newer one:
  // no answer and no skip is ever replaced.
  const read = foundationState(second, [...entries, ...standIns]);
  const state =
    newest["logo-type"] === null
      ? {
          ...read,
          expression: {
            ...read.expression,
            logoType: logoTypeOf(read.newest.name?.payload.name ?? null, "book"),
          },
        }
      : read;
  // A given name is never blocked, so the arrows are asked here. An answered architecture holds
  // something, whatever its answer.
  const causes = blockCause("name", state.roots, state.own).filter(
    (cause) => !(cause === "architecture" && newest.architecture !== null),
  );
  return { state, name: newest.name === null && causes.length === 0 ? formName : null };
}

/**
 * `logo-carry-1`: with no pick, the picture with the lowest variation number of the newest round
 * that has one. Worked out on each read and never saved: a pick is the person's act.
 */
export function carriedLogoOf(
  round: StoredLogoRound | null,
  pick: StoredLogoPick | null,
): LogoMarkPick | null {
  if (pick !== null || round === null) return null;
  const first = [...round.drafts].sort((a, b) => a.variation - b.variation)[0];
  if (first === undefined) return null;
  return {
    draftId: first.id,
    roundId: round.id,
    variation: first.variation,
    mediaType: first.mediaType,
    modelId: round.modelId,
    promptVersion: round.promptVersion,
    frame: round.frame,
    against: null,
  };
}

/** The value of a rule-made node: from the answers alone, from stand-ins, or neither. */
export type NodeValue = {
  fromAnswers: boolean;
  fromStandIns: boolean;
  /** The person answered and no value comes of it, which the node still holds. */
  answered?: boolean;
};

export type StandingFacts = {
  gate: Gate;
  /** The positioning now (`positioningNow`). */
  positioning: string | null;
  positioningDrafted: boolean;
  newest: NewestByNode;
  brandDraft: StoredBrandDraft | null;
  /** The colour draft at hand of the newest intake. */
  colorDraft: StoredColorDraft | null;
  /** The four parts of the brand words (`verbalPartsOf`). */
  verbalParts: ReadonlyArray<Pick<VerbalPartState, "is" | "by">>;
  /** A verbal draft of what holds now is stored, so a new one would pay for the same answer. */
  verbalCurrent: boolean;
  nameSaved: boolean;
  nameDrafted: boolean;
  architecture: NodeValue;
  logoType: NodeValue;
  color: NodeValue;
  typography: NodeValue;
};

/** The gates still to agree before a node: Positioning is before every one, Core idea before the logo. */
function waitsOf(node: RunNodeId, gate: Gate, newest: NewestByNode): RunGate[] {
  if (node === "positioning") return [];
  const waits: RunGate[] = agreed(gate) || gate.skipped ? [] : ["positioning"];
  if ((node === "logo-mark" || node === "verbal") && newest["core-idea"] === null) {
    waits.push("core-idea");
  }
  return waits;
}

const NONE = { is: "none", by: null, again: null } as const;
type Held = Omit<Standing, "waitsFor">;

const held = (is: Held["is"], by: Held["by"], again: Held["again"] = null): Held => ({
  is,
  by,
  again,
});

function positioningStanding(facts: StandingFacts, chosen: boolean): Held {
  if (facts.gate.stale) return held("changed", "person");
  if (chosen) return held("person", "person");
  return facts.positioningDrafted ? held("draft", "ai") : NONE;
}

/** `node-standing-1` for the two nodes the brand draft fills. */
function brandStandings(facts: StandingFacts): { identity: Held; coreIdea: Held } {
  const { newest, brandDraft: draft, positioning } = facts;
  const personality = personalityNow(newest, draft);
  const same = (on: Parameters<typeof samePersonality>[0] | null) =>
    on === null || personality === null ? on === personality : samePersonality(on, personality);
  const positioningMoved = draft !== null && draft.brand.on?.positioning !== positioning;
  const ideasMoved =
    draft !== null &&
    !brandDraftRestsOn(draft, { positioning, personality: personalityNow(newest, null) });
  // A new call is worth offering only when the draft at hand does not already rest on what is now.
  const again = (stale: boolean) => (draft === null || stale ? "brand" : null);

  const identity = ((): Held => {
    const entry = newest["identity-frame"];
    if (entry === null) {
      if (draft === null) return NONE;
      return positioningMoved ? held("changed", "ai", "brand") : held("draft", "ai");
    }
    const on = entry.kind === "given" ? entry.payload.on : undefined;
    return on !== undefined && on.positioning !== positioning
      ? // Never drafted again for money: the job takes the person's personality as settled (D28).
        held("changed", "person")
      : held("person", "person");
  })();

  const coreIdea = ((): Held => {
    const entry = newest["core-idea"];
    if (entry === null) {
      if (draft === null) return NONE;
      return ideasMoved ? held("changed", "ai", "brand") : held("draft", "ai");
    }
    const on = entry.kind === "written" ? entry.payload.on : undefined;
    return on !== undefined && (on.positioning !== positioning || !same(on.personality))
      ? held("changed", "person", again(ideasMoved))
      : held("person", "person");
  })();

  return { identity, coreIdea };
}

/**
 * Whether what a draft or a pick of colours rested on differs from what holds now (ORV-363 tech notes
 * section 6). The texts from other nodes are left out: nothing fills them yet.
 */
export function colourMoved(
  on: Omit<ColorBasis, "texts">,
  now: Omit<ColorBasis, "texts">,
): boolean {
  const personality =
    on.personality === null || now.personality === null
      ? on.personality === now.personality
      : samePersonality(on.personality, now.personality);
  return !personality || on.positioning !== now.positioning || on.coreIdea !== now.coreIdea;
}

/** The colour now, as a draft and a pick record what they rest on. */
export function colourBasisNow(
  positioning: string | null,
  newest: NewestByNode,
  brandDraft: StoredBrandDraft | null,
): Omit<ColorBasis, "texts"> {
  return {
    positioning,
    personality: personalityNow(newest, brandDraft),
    coreIdea: coreIdeaNow(newest, brandDraft),
  };
}

/**
 * The colour node where an offer or the person's colour is at play (ORV-363 tech notes section 8).
 * Null otherwise: the rules' one stands as a rule-made node does. An own colour rested on nothing,
 * so it is never out of date.
 */
function offeredStanding(facts: StandingFacts): Held | null {
  const entry = facts.newest.color;
  const draft = facts.colorDraft;
  const now = colourBasisNow(facts.positioning, facts.newest, facts.brandDraft);
  const current = draft !== null && !colourMoved(draft.brand.on, now);
  if (entry !== null) {
    if (!("on" in entry.payload)) return held("person", "person");
    if (!colourMoved(entry.payload.on, now)) return held("person", "person");
    return held("changed", "person", current ? null : "color");
  }
  if (draft === null) return null;
  return current ? held("draft", "ai") : held("changed", "ai", "color");
}

/** A rule-made node: a draft while any value it was worked out from is a stand-in. */
function ruleStanding(value: NodeValue, restsOnDraft: boolean): Held {
  if (value.fromStandIns) return held("draft", "rules");
  if (value.fromAnswers) return held(restsOnDraft ? "draft" : "person", "rules");
  return value.answered === true ? held("person", "person") : NONE;
}

/**
 * The words' node takes the first of `changed`, `draft`, `person` and `none` that a part has
 * (ORV-376 tech notes section 7). It is offered again while a part is out of date and no draft for
 * what holds now is stored.
 */
function verbalStanding({ verbalParts, verbalCurrent }: StandingFacts): Held {
  for (const is of ["changed", "draft", "person"] as const) {
    const part = verbalParts.find((one) => one.is === is);
    if (part !== undefined) {
      return held(is, part.by, is === "changed" && !verbalCurrent ? "verbal" : null);
    }
  }
  return NONE;
}

/** `node-standing-1` of every node but the logo mark, whose frame rests on these. */
export function standingsOf(
  facts: StandingFacts,
  chosen: boolean,
): Record<Exclude<RunNodeId, "logo-mark">, Standing> {
  const { identity, coreIdea } = brandStandings(facts);
  const nodes: Record<Exclude<RunNodeId, "logo-mark">, Held> = {
    positioning: positioningStanding(facts, chosen),
    "identity-frame": identity,
    architecture: ruleStanding(facts.architecture, false),
    name: facts.nameSaved
      ? held("person", "person")
      : facts.nameDrafted
        ? held("draft", "form")
        : NONE,
    "core-idea": coreIdea,
    verbal: verbalStanding(facts),
    "logo-type": ruleStanding(facts.logoType, false),
    color: offeredStanding(facts) ?? ruleStanding(facts.color, false),
    typography: ruleStanding(facts.typography, false),
  };
  return Object.fromEntries(
    Object.entries(nodes).map(([node, value]) => [
      node,
      // `Object.entries` widens the keys; they are the keys of `nodes`.
      { ...value, waitsFor: waitsOf(node as RunNodeId, facts.gate, facts.newest) },
    ]),
  ) as Record<Exclude<RunNodeId, "logo-mark">, Standing>;
}

/**
 * Colour and letter style count only where the picture was drawn with one. A colour is the hex in
 * the frame, so a picture drawn before the frame held one is never marked for its colour.
 */
function drawnDiffers(drawn: LogoFrameReady, now: LogoFrameReady): boolean {
  const idea = (frame: LogoFrameReady) =>
    frame.coreIdea.skipped ? null : frame.coreIdea.statement;
  return (
    drawn.logoType !== now.logoType ||
    drawn.name !== now.name ||
    idea(drawn) !== idea(now) ||
    (drawn.colour !== undefined && drawn.colour !== now.colour) ||
    (drawn.displayStyle !== null && drawn.displayStyle !== now.displayStyle)
  );
}

/**
 * `keep-1` (ORV-381, ADR 0031): the frame of now that a pick is stored with, without what the
 * picture was drawn without and so is not held against it. Each comparison of `drawnDiffers` has its
 * line here: a kept picture never differs from the frame it was kept against.
 */
export function keptFrameOf(drawn: LogoFrameReady, now: LogoFrameReady): LogoFrameReady {
  const { colour, ...frame } = now;
  return {
    ...frame,
    displayStyle: drawn.displayStyle === null ? null : now.displayStyle,
    ...(drawn.colour === undefined || colour === undefined ? {} : { colour }),
  };
}

/**
 * The logo mark: the pick, or the carried picture, is compared with the frame of now. A waiting frame
 * compares nothing, so a logo already drawn stays. A pick made over another frame than its picture's
 * is compared with that one (`keep-1`).
 */
export function logoStandingOf(
  frame: LogoFrame,
  logo: { newest: StoredLogoRound | null; picked: StoredLogoPick | null },
  gate: Gate,
  newest: NewestByNode,
): Standing {
  const waitsFor = waitsOf("logo-mark", gate, newest);
  const shown = logo.picked ?? carriedLogoOf(logo.newest, null);
  if (shown === null) return { ...NONE, waitsFor };
  const by = logo.picked === null ? "ai" : "person";
  if (frame.status === "ready" && drawnDiffers(shown.against ?? shown.frame, frame)) {
    // Drawn again already: the way on is to pick one of those drafts (review R4).
    const drawn = logo.newest;
    const redrawn = drawn !== null && drawn.drafts.length > 0 && !drawnDiffers(drawn.frame, frame);
    return { is: "changed", by, waitsFor, again: redrawn ? null : "logo" };
  }
  return { is: logo.picked === null ? "draft" : "person", by, waitsFor, again: null };
}

/**
 * Whether the view offers to pay for the step now: the `draft`, `draftAgain` or `draw` control of a
 * node it fills, or its `again`. What a person's press may claim is exactly this (review R1, SEC-1).
 */
export function stepOffered(view: BusinessView, step: RunStepId): boolean {
  const paid: readonly string[] = step === "logo" ? ["draw"] : ["draft", "draftAgain"];
  return RUN_STEPS[step].fills.some((id) => {
    const node = id === "positioning" ? view.positioning : view.foundation.find((n) => n.id === id);
    return (
      node !== undefined &&
      (node.standing.again === step || node.controls.some((control) => paid.includes(control)))
    );
  });
}
