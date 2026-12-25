import { z } from "zod";
import { COLOR_DECISIONS } from "../rules";
import {
  AI_IMAGE_PRICES,
  AI_IMAGE_PROVIDERS,
  AI_MODELS,
  type AiJob,
  type FetchLike,
} from "../openrouter";
import {
  requestImage,
  type ImageAnswer,
  type ImageClause,
  type ImageMediaType,
} from "../openrouter-image";
import type { Face, SignatureFamily } from "./expression";
import { CORE_IDEA_MAX, WORKING_NAME_MAX } from "./foundation";
import { FOUNDATION_NODES, MARK_NUMBERS, ROOT_IDS, type MarkRef } from "./foundation-marks";
import { linkedTextsSchema, type LinkedText } from "./linked-texts";
import { logoPromptTextsOf } from "./logo-prompt";
import type { BusinessView, FoundationNode } from "./view";

/**
 * The logo image job of ORV-339 (ADR 0018): the frame of a round, the four prompts, the estimate
 * and the round runner. Rule-based, not AI: only deterministic code writes a prompt, from the frame
 * only, and no model chooses the frame, the prompt or another model. Pure: `fetch`, the key and the
 * deadline are passed in.
 */

export const LOGO_PROMPT_VERSION = "logo-image-2";
export const LOGO_IMAGE_ADAPTER = { id: "openrouter-image", version: "1" } as const;
export const LOGO_ROUND_REQUESTS = 4;
/**
 * The abort of a round's four requests: twice the slowest request measured with four in parallel,
 * 2 x 33,733 ms (`logo-round-1` step 9; the rule of ADR 0018 addition of 2026-12-07 (ORV-342),
 * decision 2, section 4, on the run of `logo-eval-2`, `logo-eval/results.json`). Measured once,
 * from a developer machine.
 */
export const LOGO_ROUND_ABORT_MS = 67_466;

type Variation = 0 | 1 | 2 | 3;

export type LogoFrameReady = {
  status: "ready";
  logoType: "wordmark" | "symbol-plus-name";
  name: string;
  coreIdea: { skipped: false; statement: string } | { skipped: true };
  signature: SignatureFamily | null;
  displayStyle: Face["style"] | null;
  madeWithout: Array<"color" | "typography">;
  provisionalOn: MarkRef[];
  /** The nodes whose value was still a draft, in node number order; absent when none was. */
  drafts?: LogoFrameDraft[];
  /** The brand's colour, `#RRGGBB` in upper case; absent with no colour and in older rounds. */
  colour?: string;
  /** What the person said they sell, held only after a skipped core idea. */
  offer?: string;
  /** Texts from other nodes. Nothing in the app fills it yet. */
  texts?: LinkedText[];
};
/** The nodes whose value enters a frame, in node number order. */
export const LOGO_FRAME_DRAFTS = ["name", "core-idea", "logo-type", "color", "typography"] as const;
export type LogoFrameDraft = (typeof LOGO_FRAME_DRAFTS)[number];
export type LogoFrame =
  LogoFrameReady | { status: "waiting"; waitingFor: Array<"logo-type" | "core-idea"> };

const MARKS = [...ROOT_IDS, ...FOUNDATION_NODES] as const;
const longer = (max: number) => (s: string) => s.length <= max;
/** The bound of the offer, in UTF-16 units. */
const OFFER_MAX = 300;

/**
 * Strict: no key beyond the type. Parses every frame before a prompt is built and every frame read
 * back from storage. Lengths count UTF-16 units, as the stored entries do.
 */
export const logoFrameSchema: z.ZodType<LogoFrameReady> = z
  .object({
    status: z.literal("ready"),
    logoType: z.enum(["wordmark", "symbol-plus-name"]),
    name: z.string().min(1).refine(longer(WORKING_NAME_MAX)),
    coreIdea: z.union([
      z
        .object({
          skipped: z.literal(false),
          statement: z.string().min(1).refine(longer(CORE_IDEA_MAX)),
        })
        .strict(),
      z.object({ skipped: z.literal(true) }).strict(),
    ]),
    signature: z.enum(COLOR_DECISIONS.signature).nullable(),
    displayStyle: z.enum(["looped", "loopless", "latinSans"]).nullable(),
    madeWithout: z.array(z.enum(["color", "typography"])),
    provisionalOn: z.array(z.enum(MARKS)),
    drafts: z.array(z.enum(LOGO_FRAME_DRAFTS)).optional(),
    colour: z
      .string()
      .regex(/^#[0-9A-F]{6}$/)
      .optional(),
    offer: z.string().min(1).refine(longer(OFFER_MAX)).optional(),
    texts: linkedTextsSchema.optional(),
  })
  .strict() as z.ZodType<LogoFrameReady>; // `optional` widens its keys to include undefined

function nodeOf<I extends FoundationNode["id"]>(
  view: BusinessView,
  id: I,
): Extract<FoundationNode, { id: I }> | undefined {
  return view.foundation.find((n): n is Extract<FoundationNode, { id: I }> => n.id === id);
}

const graphemes = new Intl.Segmenter("th", { granularity: "grapheme" });

/** At most `max` units of `text`, cut between characters as a reader sees them. */
function cutAt(text: string, max: number): string {
  let out = "";
  for (const { segment } of graphemes.segment(text)) {
    if (out.length + segment.length > max) break;
    out += segment;
  }
  // One character longer than the bound is cut between code points, so something is left to send.
  return out !== "" ? out : [...text].slice(0, max / 2).join("");
}

/** The person's answer to what they sell, which the form requires. */
function offerOf(view: BusinessView): string | undefined {
  const node = view.nodes.find((n) => n.id === "business-core");
  const answer = node?.fields.find((f) => f.field === "business-core.offer")?.answer;
  return answer === null || answer === undefined ? undefined : cutAt(answer.text, OFFER_MAX);
}

/**
 * `logo-frame-1` with `draft-values-1`: the frame of a round, read from the board's view only. It
 * takes a person's value first and a drafted one where there is none, and names in `drafts` the
 * nodes still a draft. Ready when the logo type has a value and the core idea has one or was
 * skipped; else waiting, naming in node number order what is missing. The colour is the hex the
 * Colour node carries forward, whatever its source (ORV-364). Of the business answers only the offer
 * enters, and only after a skipped core idea; no project, person or workspace.
 */
export function logoFrameOf(view: BusinessView): LogoFrame {
  const logoType = nodeOf(view, "logo-type");
  const coreIdea = nodeOf(view, "core-idea");
  const decision = logoType?.decision ?? logoType?.drafted ?? null;
  const written = coreIdea?.statement?.text ?? null;
  // An idea of the draft stands in only while the person has no answer, a skip included.
  const drafted =
    coreIdea?.standing.by === "ai" ? (coreIdea.options?.items[0]?.statement ?? null) : null;
  const statement = written ?? drafted;
  // A person's node with no statement was skipped, also while a drafted node before it waits.
  const idea: LogoFrameReady["coreIdea"] | null =
    statement !== null
      ? { skipped: false, statement }
      : coreIdea?.standing.by === "person"
        ? { skipped: true }
        : null;
  const waitingFor: Array<"logo-type" | "core-idea"> = [
    ...(idea === null ? (["core-idea"] as const) : []),
    ...(decision === null ? (["logo-type"] as const) : []),
  ];
  if (decision === null || idea === null) return { status: "waiting", waitingFor };
  const color = nodeOf(view, "color");
  const typography = nodeOf(view, "typography");
  const carried = color?.carried ?? null;
  // Null while a failed palette check keeps the value back: the logo is drawn with no colour.
  const colour = carried?.hex?.toUpperCase() ?? null;
  // The person's own colour belongs to none of the three families.
  const signature =
    colour !== null && carried !== null && carried.from !== "own" ? carried.family : null;
  const faces = typography?.faces ?? typography?.drafted ?? null;
  const displayStyle = faces?.display[0]?.style ?? null;
  const provisional = new Set<MarkRef>(logoType?.restsOn ?? []);
  // A drafted logo type has no marks of its own, so a positioning gone past is named here.
  if (logoType?.decision === null && (view.positioning.skipped || view.positioning.needsValue)) {
    provisional.add("positioning");
  }
  if (idea.skipped) provisional.add("core-idea");
  const isDraft: Record<LogoFrameDraft, boolean> = {
    name: nodeOf(view, "name")?.standing.is === "draft",
    "core-idea": written === null && drafted !== null,
    "logo-type": logoType?.standing.is === "draft",
    // The picture is drawn in the colour the brand carries, the person's own one too, so the line
    // names it while that colour is a draft or was compared with none (ORV-364). Nor may any line
    // say the colour is decided while the rules have not decided the signature, with an own colour
    // beside it or not (ORV-368 review R2). Black on white holds no colour to mark, and
    // `madeWithout` says why.
    color:
      colour !== null &&
      (color?.standing.is === "draft" ||
        carried?.compared === false ||
        (color?.decisions?.signature ?? null) === null),
    typography: displayStyle !== null && typography?.standing.is === "draft",
  };
  const drafts = LOGO_FRAME_DRAFTS.filter((node) => isDraft[node]);
  const offer = offerOf(view);
  return {
    status: "ready",
    logoType: decision.type,
    name: decision.name,
    coreIdea: idea,
    signature,
    displayStyle,
    madeWithout: [
      ...(colour === null ? (["color"] as const) : []),
      ...(displayStyle === null ? (["typography"] as const) : []),
    ],
    provisionalOn: [...provisional].sort((a, b) => MARK_NUMBERS[a] - MARK_NUMBERS[b]),
    ...(drafts.length > 0 ? { drafts } : {}),
    ...(colour === null ? {} : { colour }),
    ...(idea.skipped && offer !== undefined ? { offer } : {}),
  };
}

export type LogoPrompt = {
  variation: Variation;
  prompt: string;
  promptVersion: typeof LOGO_PROMPT_VERSION;
};

/**
 * The only way to a picture's prompt: parses the frame with `logoFrameSchema` first, then writes the
 * four prompts of `logo-image-2`, request i holding idea i of `logoIdeasOf`. Throws on a waiting
 * frame, on a frame the schema refuses and on a skipped core idea with no offer.
 */
export function logoPromptsOf(frame: LogoFrame): LogoPrompt[] {
  if (frame.status !== "ready") throw new Error("A waiting frame has no prompt.");
  return logoPromptTextsOf(logoFrameSchema.parse(frame)).map((prompt, at) => ({
    variation: at as Variation,
    prompt,
    promptVersion: LOGO_PROMPT_VERSION,
  }));
}

type PriceTable = Partial<
  Record<AiJob, { model: string; outputMicroUsdPerToken: number; tokensPerImage: number }>
>;

/**
 * `logo-estimate-1`: requests x output tokens per image x the output price per token, in
 * millionths of a US dollar, integers only. `no-price` when the job has no price or its price names
 * another model than the pin, so a model change without a price cannot run (fail closed).
 */
export function estimateRound(
  job: AiJob,
  requests: number,
  prices: PriceTable = AI_IMAGE_PRICES,
): { ok: true; microUsd: number } | { ok: false; reason: "no-price" } {
  if (!Number.isSafeInteger(requests) || requests < 0) {
    throw new RangeError("A round has a whole number of requests.");
  }
  const price = prices[job];
  if (price === undefined || price.model !== AI_MODELS[job]) {
    return { ok: false, reason: "no-price" };
  }
  return { ok: true, microUsd: requests * price.tokensPerImage * price.outputMicroUsdPerToken };
}

export interface LogoRoundDeps {
  apiKey: string;
  fetch: FetchLike;
  /** The round's one deadline: `signal` goes to every request; `reached` settles when it fires. */
  deadline: { signal: unknown; reached: Promise<void> };
  /** Exactly once per request sent, at its answer or at the deadline, whichever is first. Must not throw. */
  onCall: (call: { variation: Variation; costMicroUsd: number | null }) => void;
}

export type LogoRound = {
  drafts: Array<{
    variation: Variation;
    bytes: Uint8Array;
    mediaType: ImageMediaType;
    costMicroUsd: number | null;
  }>;
  failed: Array<{ variation: Variation; clause: ImageClause }>;
};

const TIMED_OUT: ImageAnswer = { ok: false, clause: "timeout", costMicroUsd: null };

/**
 * `logo-round-1` steps 9 and 10 (the checks): builds the four prompts of the frame itself with
 * `logoPromptsOf`, in variation order, then the four requests start together, none is retried, and
 * only the pinned model and its one provider are used. A request that has not answered when the
 * deadline is reached counts as timed out. Rejects before any request, and calls no `onCall`,
 * unless `frame` parses with `logoFrameSchema` (a ready frame and no other key): a waiting frame, a
 * prompt list and an object literal such as `{ type: "wordmark", name }` are refused, so no caller
 * can hand the round a prompt.
 */
export async function runLogoRound(frame: LogoFrameReady, deps: LogoRoundDeps): Promise<LogoRound> {
  // Throws on anything but a ready frame with no other key, before the first request.
  const prompts = logoPromptsOf(frame);
  const wanted: Variation[] = [0, 1, 2, 3];
  const sent = await Promise.all(
    wanted.map(async (variation) => {
      const prompt = prompts.find((p) => p.variation === variation)?.prompt ?? "";
      const answer = await Promise.race([
        requestImage(
          {
            apiKey: deps.apiKey,
            model: AI_MODELS["logo-image"],
            provider: AI_IMAGE_PROVIDERS["logo-image"],
            fetch: deps.fetch,
            signal: deps.deadline.signal,
          },
          prompt,
        ),
        deps.deadline.reached.then(() => TIMED_OUT),
      ]);
      deps.onCall({ variation, costMicroUsd: answer.costMicroUsd });
      return { variation, answer };
    }),
  );
  const round: LogoRound = { drafts: [], failed: [] };
  for (const { variation, answer } of sent) {
    if (answer.ok) {
      round.drafts.push({
        variation,
        bytes: answer.bytes,
        mediaType: answer.mediaType,
        costMicroUsd: answer.costMicroUsd,
      });
    } else {
      round.failed.push({ variation, clause: answer.clause });
    }
  }
  return round;
}
