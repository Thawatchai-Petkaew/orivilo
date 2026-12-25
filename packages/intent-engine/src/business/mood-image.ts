/**
 * The `mood-image` job of ORV-370 (ADR 0018 addition of 2026-12-25): the frame of a picture, the
 * three prompts, the round runner, what stands for each shot and what is out of date. Rule-based,
 * not AI: only deterministic code writes a prompt, from the frame only. Pure: `fetch`, the key and
 * the deadline are passed in.
 */

import { z } from "zod";
import { AI_IMAGE_PROVIDERS, AI_MODELS, type FetchLike } from "../openrouter";
import { requestImages, type ImageClause, type ImageMediaType } from "../openrouter-image";
import type { StoredBrandDraft } from "./brand-draft";
import { CORE_IDEA_MAX, type LookEntryWord, type NewestByNode } from "./foundation";
import type { StoredIntake } from "./intake";
import { linkedTextsSchema, type LinkedText } from "./linked-texts";
import { cutAt } from "./logo-image";
import {
  LOOK_OWN_MAX,
  LOOK_WORD_IDS,
  LOOK_WORDS_MAX,
  lookWordsOf,
  type LookAxes,
  type LookWordId,
} from "./look-words";
import { moodPromptTextOf } from "./mood-prompt";
import { withoutNames } from "./without-names";

export const MOOD_PROMPT_VERSION = "mood-image-1";
export const MOOD_IMAGE_ADAPTER = { id: "openrouter-image", version: "1" } as const;
export const MOOD_SHOTS = ["place", "making", "light"] as const;
export type MoodShot = (typeof MOOD_SHOTS)[number];
/**
 * Asked for in 3:2, the nearest ratio the pinned endpoint takes, and shown cut to 16:10 from the
 * middle (tech notes section 4). One pair for the request, the node and the pages.
 */
export const MOOD_RATIO = { asked: "3:2", shown: "16:10" } as const;
/**
 * The abort of a round's requests: twice the slowest picture of `mood-eval-1` (38,100 ms of 15,
 * three in parallel, ORV-370 tech notes section 11), by the rule of ADR 0018 (ORV-342).
 */
export const MOOD_ROUND_ABORT_MS = 76_200;

/** The bounds, in UTF-16 units. */
const OFFER_MAX = 300;
const TEXTS_MAX = 3;

export type MoodDraft = "identity-frame" | "core-idea";

export type MoodFrameReady = {
  status: "ready";
  offer: string;
  coreIdea: string | null;
  /** Words of the table, in its order. */
  words: LookWordId[];
  /** The person's typed words. */
  own: string[];
  texts?: LinkedText[];
  /** The nodes whose value was still a draft; absent when none was. */
  drafts?: MoodDraft[];
};
export type MoodWaiting = "business-core" | MoodDraft;
export type MoodFrame = MoodFrameReady | { status: "waiting"; waitingFor: MoodWaiting[] };

const within = (max: number) =>
  z
    .string()
    .min(1)
    .refine((s) => s.length <= max);

/** Strict: parses every frame before a prompt is built and every frame read back from storage. */
export const moodFrameSchema: z.ZodType<MoodFrameReady> = z
  .object({
    status: z.literal("ready"),
    offer: within(OFFER_MAX),
    coreIdea: within(CORE_IDEA_MAX).nullable(),
    words: z.array(z.enum(LOOK_WORD_IDS)),
    own: z.array(within(LOOK_OWN_MAX)),
    texts: linkedTextsSchema
      .refine((texts) => texts.length <= TEXTS_MAX)
      .refine((texts) => texts.every((t) => t.from !== "look-feel"))
      .optional(),
    drafts: z.array(z.enum(["identity-frame", "core-idea"])).optional(),
  })
  .strict()
  .refine((f) => f.words.length + f.own.length <= LOOK_WORDS_MAX)
  .refine((f) => new Set(f.words).size === f.words.length) as z.ZodType<MoodFrameReady>; // `optional` widens its keys to include undefined

/** The plain values a frame is made from. The caller works them out from the stored rows. */
export type MoodFacts = {
  /** The person's answer to what they sell. */
  offer: string | null;
  /** The names on the list of competitors the person gave; taken out of every value. */
  competitors: readonly string[];
  /** Null while it is neither given, skipped nor drafted. */
  personality: { state: "given" | "drafted"; axes: LookAxes } | { state: "skipped" } | null;
  coreIdea: { state: "written" | "drafted"; statement: string } | { state: "skipped" } | null;
  /** The words the person saved, in place of the words of the rules; null while they saved none. */
  look: ReadonlyArray<LookEntryWord> | null;
  /** Texts from other nodes, linked by hand (ORV-372). */
  texts?: readonly LinkedText[];
};

/**
 * The values of a frame from the stored rows (tech notes section 6), once for the door, the read and
 * the view: the person's answer or skip first, else the brand draft's, else not known. A skip stays
 * a skip over a draft.
 */
export function moodFactsOf(
  intake: StoredIntake,
  newest: NewestByNode,
  brandDraft: StoredBrandDraft | null,
): MoodFacts {
  const personality = newest["identity-frame"];
  const coreIdea = newest["core-idea"];
  const drafted = brandDraft?.options[0]?.statement;
  return {
    offer: intake.idea,
    competitors: newest["competitive-frame"]?.payload.lineup.map((row) => row.name) ?? [],
    personality:
      personality === null
        ? brandDraft === null
          ? null
          : { state: "drafted", axes: brandDraft.brand.personality.axes }
        : personality.kind === "skipped"
          ? { state: "skipped" }
          : { state: "given", axes: personality.payload.axes },
    coreIdea:
      coreIdea === null
        ? drafted === undefined
          ? null
          : { state: "drafted", statement: drafted }
        : coreIdea.kind === "skipped"
          ? { state: "skipped" }
          : { state: "written", statement: coreIdea.payload.statement },
    look: newest["look-feel"]?.payload.words ?? null,
  };
}

/**
 * Unseen characters evened out and names out, runs of spaces to one space, cut at a whole
 * character. `whole` is for the offer and the core idea (`withoutNames`).
 */
function cleaned(text: string, names: readonly string[], max: number, whole = false): string {
  const plain = withoutNames(text, names, { whole }).replace(/\s+/gu, " ").trim();
  return plain === "" ? "" : cutAt(plain, max).trim();
}

/**
 * The frame of the pictures. It waits while the offer, the personality or the core idea is not
 * known; a skip goes on, with no words or a null idea. It holds the texts as they are sent, so
 * "Drawn from" shows what went out. No name, colour, logo, person or project enters it.
 */
export function moodFrameOf(facts: MoodFacts): MoodFrame {
  const { personality, coreIdea, competitors } = facts;
  const offer = cleaned(facts.offer ?? "", competitors, OFFER_MAX, true);
  const waitingFor: MoodWaiting[] = [
    ...(offer === "" ? (["business-core"] as const) : []),
    ...(personality === null ? (["identity-frame"] as const) : []),
    ...(coreIdea === null ? (["core-idea"] as const) : []),
  ];
  if (personality === null || coreIdea === null || offer === "") {
    return { status: "waiting", waitingFor };
  }
  const idea =
    coreIdea.state === "skipped"
      ? ""
      : cleaned(coreIdea.statement, competitors, CORE_IDEA_MAX, true);
  const look = facts.look;
  const picked = new Set(look?.flatMap((w) => ("id" in w ? [w.id] : [])));
  const words =
    look !== null
      ? LOOK_WORD_IDS.filter((id) => picked.has(id))
      : personality.state === "skipped"
        ? []
        : lookWordsOf(personality.axes);
  // One fixed order: the same typed words in another order are the same look.
  const own = (look ?? [])
    .flatMap((w) => ("text" in w ? [cleaned(w.text, competitors, LOOK_OWN_MAX)] : []))
    .filter((text) => text !== "")
    .sort();
  const texts = (facts.texts ?? [])
    .filter((t) => t.from !== "look-feel")
    .map((t) => ({ from: t.from, text: cleaned(t.text, competitors, OFFER_MAX) }))
    .filter((t) => t.text !== "")
    .slice(0, TEXTS_MAX);
  const drafts: MoodDraft[] = [
    ...(personality.state === "drafted" ? (["identity-frame"] as const) : []),
    ...(coreIdea.state === "drafted" ? (["core-idea"] as const) : []),
  ];
  return {
    status: "ready",
    offer,
    coreIdea: idea === "" ? null : idea,
    words,
    own,
    ...(texts.length > 0 ? { texts } : {}),
    ...(drafts.length > 0 ? { drafts } : {}),
  };
}

export type MoodPrompt = {
  shot: MoodShot;
  prompt: string;
  promptVersion: typeof MOOD_PROMPT_VERSION;
};

const shotsSchema = z
  .array(z.enum(MOOD_SHOTS))
  .min(1)
  .refine((shots) => new Set(shots).size === shots.length);

/**
 * The only way to a picture's prompt: parses the frame and the shots first. Throws on a waiting
 * frame, on a frame the schema refuses, on no shot, on a shot twice and on an unknown shot.
 */
export function moodPromptsOf(frame: MoodFrame, shots: readonly MoodShot[]): MoodPrompt[] {
  if (frame.status !== "ready") throw new Error("A waiting frame has no prompt.");
  const parsed = moodFrameSchema.parse(frame);
  return shotsSchema.parse(shots).map((shot) => ({
    shot,
    prompt: moodPromptTextOf(parsed, shot),
    promptVersion: MOOD_PROMPT_VERSION,
  }));
}

export interface MoodRoundDeps {
  apiKey: string;
  fetch: FetchLike;
  /** The round's one deadline: `signal` goes to every request; `reached` settles when it fires. */
  deadline: { signal: unknown; reached: Promise<void> };
  /** Exactly once per request sent, at its answer or at the deadline. Must not throw. */
  onCall: (call: { shot: MoodShot; costMicroUsd: number | null }) => void;
}

export type MoodRound = {
  pictures: Array<{
    shot: MoodShot;
    bytes: Uint8Array;
    mediaType: ImageMediaType;
    costMicroUsd: number | null;
  }>;
  failed: Array<{ shot: MoodShot; clause: ImageClause }>;
};

/**
 * One request for each shot named, all together, none retried, on the pinned model and its one
 * provider. It builds its own prompts with `moodPromptsOf`, so no caller can hand it one, and
 * rejects before any request on a frame or shots that refuse.
 */
export async function runMoodRound(
  frame: MoodFrameReady,
  shots: readonly MoodShot[],
  deps: MoodRoundDeps,
): Promise<MoodRound> {
  const prompts = moodPromptsOf(frame, shots);
  const answers = await requestImages(
    {
      apiKey: deps.apiKey,
      model: AI_MODELS["mood-image"],
      provider: AI_IMAGE_PROVIDERS["mood-image"],
      fetch: deps.fetch,
      ratio: MOOD_RATIO.asked,
    },
    deps.deadline,
    prompts.map((p) => p.prompt),
    (index, answer) => {
      const shot = prompts[index]?.shot;
      if (shot !== undefined) deps.onCall({ shot, costMicroUsd: answer.costMicroUsd });
    },
  );
  const round: MoodRound = { pictures: [], failed: [] };
  for (const [index, { shot }] of prompts.entries()) {
    const answer = answers[index];
    if (answer === undefined) continue;
    if (answer.ok) {
      const { bytes, mediaType, costMicroUsd } = answer;
      round.pictures.push({ shot, bytes, mediaType, costMicroUsd });
    } else {
      round.failed.push({ shot, clause: answer.clause });
    }
  }
  return round;
}

/** What went into a prompt, but for `drafts`: agreeing to the same words changes nothing. */
const sentOf = ({ offer, coreIdea, words, own, texts }: MoodFrameReady) =>
  JSON.stringify([offer, coreIdea, words, own, (texts ?? []).map((t) => [t.from, t.text])]);

/**
 * Whether a picture drawn from `drawn` is out of date against the frame now: the offer, the idea,
 * the words or the texts differ. A colour, a name, a logo type, the model and the prompt version
 * are not in a frame, so they never mark one. A waiting frame has nothing to compare with.
 */
export function moodOutOfDate(drawn: MoodFrameReady, now: MoodFrame): boolean {
  return now.status === "ready" && sentOf(drawn) !== sentOf(now);
}

export type MoodStored = {
  id: string;
  shot: MoodShot;
  /** The person asked for this one by itself. */
  alone: boolean;
  frame: MoodFrameReady;
  /** ISO 8601 in UTC, so the order of the text is the order in time. */
  createdAt: string;
};
export type MoodPick = { pictureId: string; createdAt: string };

const newest = <T extends { createdAt: string }>(rows: readonly T[]): T | null =>
  rows.reduce<T | null>(
    (best, row) => (!best || row.createdAt > best.createdAt ? row : best),
    null,
  );

/**
 * `mood-carry-1` (tech notes section 5), first match for each shot: the picture put back last, while
 * that shot has not been drawn again by itself since; the newest drawn from what holds now; the
 * newest.
 */
export function moodStandsOf<P extends MoodStored>(
  pictures: readonly P[],
  picks: readonly MoodPick[],
  now: MoodFrame,
): Record<MoodShot, P | null> {
  const standsFor = (shot: MoodShot): P | null => {
    const mine = pictures.filter((p) => p.shot === shot);
    const pick = newest(picks.filter((k) => mine.some((p) => p.id === k.pictureId)));
    if (pick && !mine.some((p) => p.alone && p.createdAt > pick.createdAt)) {
      return mine.find((p) => p.id === pick.pictureId) ?? null;
    }
    const current = mine.filter((p) => now.status === "ready" && !moodOutOfDate(p.frame, now));
    return newest(current) ?? newest(mine);
  };
  return { place: standsFor("place"), making: standsFor("making"), light: standsFor("light") };
}
