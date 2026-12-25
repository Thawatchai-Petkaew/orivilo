import { z } from "zod";
import type { PersonalityAxis } from "../knowledge";
import { cleanText, type ChatNodeId } from "./chat-board";
import { type AxisValue, CORE_IDEA_MAX, type PersonalityOn, storedPersonality } from "./foundation";
import { axisValueOf } from "./foundation-marks";
import { POSITIONING_STATEMENT_MAX } from "./positioning";
import { RUN_STEPS, type RunNodeId, type RunStepId } from "./run";
import { stepOffered } from "./standing";
import type { BusinessView, FoundationNode } from "./view";

/**
 * What the chat can change (ORV-388 tech notes section 3): which nodes AI writes or draws, what a
 * node says now, why a new set of pictures cannot be drawn, and the person's own words for one. Pure
 * code, no AI: every rule here is asked again on the server before a call or a save.
 */

/** The nodes AI can change, and how. ORV-363, 370 and 376 add theirs. */
export const CHANGE_NODES = {
  positioning: "text",
  "identity-frame": "text",
  "core-idea": "text",
  "logo-mark": "pictures",
} as const satisfies Partial<Record<ChatNodeId, "text" | "pictures">>;

type ChangeNode = keyof typeof CHANGE_NODES;
type NodesOf<K> = { [N in ChangeNode]: (typeof CHANGE_NODES)[N] extends K ? N : never }[ChangeNode];
export type ChangeTextNode = NodesOf<"text">;
export type ChangePictureNode = NodesOf<"pictures">;

export const CHANGE_TEXT_NODES = [
  "positioning",
  "identity-frame",
  "core-idea",
] as const satisfies readonly ChangeTextNode[];

/** The step that draws the pictures of a node. */
const PICTURE_STEP = { "logo-mark": "logo" } as const satisfies Record<
  ChangePictureNode,
  RunStepId
>;

/** What a node says, in the form a proposal has: that of an answer, with the stored scale values. */
export type ChangeValue =
  | { node: "positioning" | "core-idea"; statement: string }
  | ({ node: "identity-frame" } & PersonalityOn);

/** A value read back from storage: exact bounds, no transform and no key beyond the type. */
export const changeValueSchema: z.ZodType<ChangeValue> = z.discriminatedUnion("node", [
  z
    .object({
      node: z.literal("positioning"),
      // A saved choice is counted in code points, as zod's `max` does.
      statement: z.string().min(1).max(POSITIONING_STATEMENT_MAX),
    })
    .strict(),
  z
    .object({
      node: z.literal("core-idea"),
      // A saved core idea is counted in UTF-16 units.
      statement: z
        .string()
        .min(1)
        .refine((s) => s.length <= CORE_IDEA_MAX),
    })
    .strict(),
  storedPersonality.extend({ node: z.literal("identity-frame") }),
]) as z.ZodType<ChangeValue>; // `optional` widens `person` and `never` to include undefined

/**
 * What proposing one change costs, for display (tech notes section 9). Inferred, not measured, until
 * the recorded run has a mean.
 */
export const CHANGE_ESTIMATE = {
  job: "node-change",
  model: "anthropic/claude-sonnet-5.5",
  microUsd: 12_000,
} as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Over the 400 characters of the line in an answer, because names stand in the place of markers. */
export const CHANGE_WISH_MAX = 600;

/** What the browser sends for a proposal: ids and the wish, never a value of the board. */
export const changeInputSchema = z
  .object({
    projectId: z.string().regex(UUID),
    node: z.enum(CHANGE_TEXT_NODES),
    wish: z
      .string()
      // Called and not passed on: `chat-board.ts` will read this module too, so it may load later.
      .transform((s) => cleanText(s).trim())
      .pipe(
        z
          .string()
          .min(1)
          .refine((s) => s.length <= CHANGE_WISH_MAX),
      ),
    /** The open proposal for the same node that the request goes on from. */
    from: z.string().regex(UUID).nullable(),
  })
  .strict();

export type ChangeInput = z.infer<typeof changeInputSchema>;

function nodeOf<I extends FoundationNode["id"]>(
  view: BusinessView,
  id: I,
): Extract<FoundationNode, { id: I }> | undefined {
  return view.foundation.find((n): n is Extract<FoundationNode, { id: I }> => n.id === id);
}

/**
 * What the node says now: the person's value, else the draft that stands on it. `null` when it holds
 * nothing, and for a skip, also while a stored draft could still be picked: the person chose to go on
 * without one. The only place that says what "now" is.
 */
export function changeValueOf(view: BusinessView, node: ChangeTextNode): ChangeValue | null {
  switch (node) {
    case "positioning": {
      const { statement, options, skipped, stale } = view.positioning;
      if (statement !== null && !stale) return { node, statement: statement.text };
      const drafted = skipped ? undefined : options?.items[0];
      return drafted === undefined ? null : { node, statement: drafted.statement };
    }
    case "identity-frame": {
      const personality = nodeOf(view, node);
      if (personality === undefined) return null;
      const { axes, person, never, draft, standing } = personality;
      if (axes !== null) {
        return {
          node,
          axes: axesOf(axes, (a) => a.value),
          ...(person === null ? {} : { person }),
          ...(never === null ? {} : { never }),
        };
      }
      // With no answer, a node by a person was skipped.
      if (draft === null || standing.by !== "ai") return null;
      return {
        node,
        axes: axesOf(draft.points, (a) => axisValueOf(a.point)),
        person: draft.words.join(", "),
        never: draft.never,
      };
    }
    case "core-idea": {
      const idea = nodeOf(view, node);
      if (idea === undefined) return null;
      if (idea.statement !== null) return { node, statement: idea.statement.text };
      const drafted = idea.standing.by === "ai" ? idea.options?.items[0] : undefined;
      return drafted === undefined ? null : { node, statement: drafted.statement };
    }
  }
}

function axesOf<A extends { axis: PersonalityAxis }>(
  list: readonly A[],
  value: (at: A) => AxisValue,
): PersonalityOn["axes"] {
  // `fromEntries` widens the keys; the view lists every one of the five axes.
  return Object.fromEntries(list.map((at) => [at.axis, value(at)])) as PersonalityOn["axes"];
}

/** Whether AI can change the node now. A skipped, an empty and a waiting node cannot be changed. */
export function changeKindOf(view: BusinessView, node: ChatNodeId): "text" | "pictures" | null {
  if (!Object.hasOwn(CHANGE_NODES, node)) return null;
  const id = node as ChangeNode;
  if (id === "logo-mark") {
    const logo = nodeOf(view, id);
    const drawn = logo !== undefined && (logo.pick !== null || logo.drafted !== null);
    return drawn ? "pictures" : null;
  }
  return changeValueOf(view, id) === null ? null : "text";
}

/**
 * Why a new set of pictures cannot be drawn at this moment; null exactly when a press on the node's
 * step is taken (`stepOffered`). `first` names the first node the pictures rest on that is empty, or
 * out of date and not the person's own answer.
 */
export function pictureHoldOf(
  view: BusinessView,
  node: ChangePictureNode,
): { why: "running" } | { why: "first"; node: RunNodeId } | null {
  const id = PICTURE_STEP[node];
  if (stepOffered(view, id)) return null;
  if (view.run?.steps.find((s) => s.id === id)?.state === "running") return { why: "running" };
  const { restsOn } = RUN_STEPS[id];
  const missing = restsOn.find((on) => {
    const standing = nodeOf(view, on)?.standing;
    return standing?.is === "none" || (standing?.is === "changed" && standing.by !== "person");
  });
  // A step that is not offered and not running always has such a node (`change.test.ts`).
  return { why: "first", node: missing ?? restsOn[0] };
}

/** The most characters of a person's words that go to a picture model. */
export const PICTURE_WISH_MAX = 300;

/**
 * Takes other brands' names out of a text, as the target of the pictures does with a linked text
 * (`without-names-1`), and says whether it found one.
 */
export type TakeNamesOut = (text: string) => { text: string; found: boolean };

export type PictureWish =
  /** `words` as they are sent. `namesOut`: another brand's name was taken out. */
  { words: string; namesOut: boolean } | { problem: "long" | "empty" };

/** Runs of spaces are joined last, so that a second pass changes nothing. */
const oneLine = (text: string) => cleanText(text.replace(/\s/gu, " ")).replace(/ +/gu, " ").trim();

/**
 * The person's own question as the words a picture is drawn with (tech notes section 10): on one
 * line, with other brands' names out. Asked again of its own answer, it gives the same words, so the
 * press and the door can both check them.
 */
export function pictureWishOf(question: string, takeNamesOut: TakeNamesOut): PictureWish {
  const asked = oneLine(question);
  const { text, found } = takeNamesOut(asked);
  const words = oneLine(text);
  if (words === "") return { problem: "empty" };
  // A word for a name can be longer than the name, so what is sent is measured too.
  if (Math.max(asked.length, words.length) > PICTURE_WISH_MAX) return { problem: "long" };
  return { words, namesOut: found };
}
