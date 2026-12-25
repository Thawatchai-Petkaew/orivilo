import type { StoredBrandDraft } from "./brand-draft";
import {
  newestByNode,
  type PersonalityOn,
  personalityNow,
  storedPayloadOf,
  type StoredEntry,
} from "./foundation";
import { positioningNow } from "./foundation-marks";
import * as fx from "./guidebook-fixtures";
import { positioningGate, type StoredChoice, type StoredDraft } from "./positioning";
import type { SavedBusiness } from "./view";

// The fixtures of the tests of what the chat can change (ORV-388): a board right after its run, with
// a draft on every node, and one that a person has answered. `answered` saves as the app does, so a
// test can compare a preview with the board after a real save. Stand-in words only.

const made = {
  intakeId: fx.NEWEST,
  modelId: "stand-in/model",
  adapter: { id: "a", version: "1" },
  promptVersion: "p",
};

export const POSITIONING_DRAFT: StoredDraft = {
  ...made,
  id: "00000000-0000-4000-8000-0000000000a1",
  job: "positioning-draft",
  options: [
    { statement: "A", quotes: [] },
    { statement: "B", quotes: [] },
  ],
};

export const DRAFT_AXES = { playful: 25, expressive: 25, structured: 75, warm: 75, premium: 50 };
export const DRAFT_PERSONALITY = {
  axes: DRAFT_AXES,
  person: "calm, clear, warm",
  never: "loud",
} as PersonalityOn;

export const BRAND_DRAFT: StoredBrandDraft = {
  ...made,
  id: "00000000-0000-4000-8000-0000000000a2",
  job: "brand-draft",
  options: ["one", "two", "three"].map((statement) => ({ statement, quotes: [] })),
  brand: {
    personality: {
      words: ["calm", "clear", "warm"],
      never: "loud",
      axes: DRAFT_PERSONALITY.axes,
    },
    on: { positioning: "A", personality: null },
  },
};

/** The texts are drafted, no picture is drawn and nobody has answered. */
export const TEXTS: SavedBusiness = {
  ...fx.project("open", []),
  positioning: { intakeId: fx.NEWEST, choice: null, draft: POSITIONING_DRAFT },
  brandDraft: BRAND_DRAFT,
};

/** The pictures of a board, drawn from what it says now; `picked` takes one of them. */
export function drawn(saved: SavedBusiness, picked = false): SavedBusiness {
  const round = fx.logoRound(fx.readyFrameOf(saved));
  return fx.withLogo(saved, { newest: round, picked: picked ? fx.logoPick(round) : null });
}

/** Right after the run: a draft on every node. */
export const AFTER_RUN = drawn(TEXTS);

const LATER = "2026-12-01T00:00:00.000Z";

export const chosen = (
  saved: SavedBusiness,
  statement: string,
  intakeId = fx.NEWEST,
): SavedBusiness => {
  const choice: StoredChoice = {
    id: `c-${statement}`,
    intakeId,
    createdAt: LATER,
    kind: "written",
    statement,
    draftId: null,
    option: null,
  };
  return { ...saved, positioning: { intakeId: fx.NEWEST, ...saved.positioning, choice } };
};

/** The board after a person's entry, stored with what it rested on, as the server stores it. */
export function answered(
  saved: SavedBusiness,
  entry: { node: StoredEntry["node"]; kind: string; payload: object },
): SavedBusiness {
  const entries = saved.foundation ?? [];
  const newest = newestByNode(entries);
  const draft = saved.brandDraft ?? null;
  const choice = saved.positioning?.choice ?? null;
  const positioningDraft = saved.positioning?.draft ?? null;
  const gate = positioningGate({
    newestIntakeId: fx.NEWEST,
    choice,
    draftOfNewest: positioningDraft !== null,
  });
  const payload = storedPayloadOf({ projectId: "p1", ...entry } as never, {
    draft,
    positioning: positioningNow(gate, choice, positioningDraft),
    personality: personalityNow(newest, draft),
    newest,
  });
  // Each later than the one before, so the newest of a node is the last one given.
  const createdAt = new Date(Date.parse(LATER) + entries.length).toISOString();
  return {
    ...saved,
    foundation: [...entries, fx.entry({ id: `e${entries.length}`, createdAt, ...entry, payload })],
  };
}

export const withPersonality = (saved: SavedBusiness, payload: PersonalityOn) =>
  answered(saved, { node: "identity-frame", kind: "given", payload });
export const withIdea = (saved: SavedBusiness, statement: string) =>
  answered(saved, { node: "core-idea", kind: "written", payload: { statement } });
export const skippedNode = (saved: SavedBusiness, node: "identity-frame" | "core-idea") =>
  answered(saved, { node, kind: "skipped", payload: {} });
export const skippedPositioning = (saved: SavedBusiness): SavedBusiness => ({
  ...saved,
  positioning: {
    intakeId: fx.NEWEST,
    ...saved.positioning,
    choice: fx.choice("skipped", fx.NEWEST),
  },
});

/** Every node answered by the person, and a logo picked. */
export const ALL_ANSWERED = (() => {
  const texts = withIdea(withPersonality(chosen(TEXTS, "A"), DRAFT_PERSONALITY), "one");
  const rest = [fx.ARCHITECTURE(false), fx.NAME(), ...fx.VISUAL];
  return drawn({ ...texts, foundation: [...(texts.foundation ?? []), ...rest] }, true);
})();
