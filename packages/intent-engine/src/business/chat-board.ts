import { FOUNDATION_NODES, type MarkRef } from "./foundation-marks";
import type { LogoFrameDraft } from "./logo-image";
import { BUSINESS_FIELDS, BUSINESS_NODES } from "./place";
import { RUN_STEP_IDS, RUN_STEPS, type RunNodeId } from "./run";
import type { Standing } from "./standing";
import type { BusinessView, FoundationNode } from "./view";

/**
 * `chat-board-1` (ORV-369 tech notes section 3): what the chat knows of one project, read from the
 * view the screen shows. One entry per node in fill order. It holds the node's values, and no id,
 * person, date, quote, confidence, model id or rule id. Pure code, no AI.
 */

export const CHAT_BOARD_VERSION = "chat-board-1";
/** The most characters the board may take as JSON. */
export const CHAT_BOARD_MAX_CHARS = 24_000;

/** The closed list of the nodes a question may be about and an answer may name, in fill order. */
export const CHAT_NODE_IDS = [...BUSINESS_NODES, ...FOUNDATION_NODES] as const;
export type ChatNodeId = (typeof CHAT_NODE_IDS)[number];

export const CHAT_STATUSES = [
  "person",
  "rule",
  "ai-draft",
  "rule-draft",
  "form-draft",
  "changed",
  "making",
  "failed",
  "skipped",
  "empty",
  "waiting",
] as const;
export type ChatStatus = (typeof CHAT_STATUSES)[number];

export type ChatBoardValue = string | number | boolean;

export type ChatBoardNode = {
  id: ChatNodeId;
  status: ChatStatus;
  /**
   * Fixed English keys. A key that starts with `aiDraft` holds what AI wrote and nobody agreed, one
   * that starts with `ruleDraft` what rules worked out and nobody agreed.
   */
  values: Record<string, ChatBoardValue>;
  /** The fields with no answer. */
  missing: string[];
  waitsFor: MarkRef[];
  /** A long answer of this node was shortened to fit the bound. */
  cut?: boolean;
};

export type ChatBoard = ChatBoardNode[];

const AI_READING_MAX = 300;
const CUT_MAX = 500;

/**
 * Control characters but a line break, and halves of a letter, are dropped: each takes six characters
 * in JSON, past what the bound allows for.
 */
export const cleanText = (s: string) => s.replace(/(?![\n\r])[\p{Cc}\p{Cs}]/gu, "");

type Raw = Record<string, ChatBoardValue | null | undefined>;

/** The values that are there, each text cleaned. */
function given(raw: Raw): Record<string, ChatBoardValue> {
  const values: Record<string, ChatBoardValue> = {};
  for (const [key, value] of Object.entries(raw)) {
    const v = typeof value === "string" ? cleanText(value) : value;
    if (v !== null && v !== undefined && v !== "") values[key] = v;
  }
  return values;
}

const without = (values: Raw, keys: string[]) =>
  keys.filter((key) => values[key] === null || values[key] === undefined);

const aiKey = (name: string) => `aiDraft${name.charAt(0).toUpperCase()}${name.slice(1)}`;

function businessNode(view: BusinessView, node: BusinessView["nodes"][number]): ChatBoardNode {
  const raw: Raw = {};
  const missing: string[] = [];
  let answered = false;
  let read = false;
  for (const field of node.fields) {
    const name = field.field.slice(field.field.indexOf(".") + 1);
    if (field.answer !== null) {
      answered = true;
      raw[name] = field.answer.text;
      continue;
    }
    // A field that only a reading fills has no question, so nobody can be asked to fill it.
    if (BUSINESS_FIELDS.find((f) => f.id === field.field)?.source !== "reading") missing.push(name);
    if (field.readings.length > 0) {
      read = true;
      const text = field.readings.map((r) => r.value).join("; ");
      raw[aiKey(name)] = cleanText(text).slice(0, AI_READING_MAX);
    }
  }
  if (node.id === "positioning") {
    const { statement, options } = view.positioning;
    const current = statement !== null && statement.label !== "business.positioning.stale";
    if (statement !== null) raw[current ? "statement" : "earlierStatement"] = statement.text;
    if (!current) missing.push("statement");
    options?.items.forEach((item) => (raw[`aiDraftStatement${item.n}`] = item.statement));
  }

  const today: ChatStatus =
    node.state === "agreed"
      ? "person"
      : node.state === "awaitingChoice"
        ? "ai-draft"
        : node.id === "positioning" && view.positioning.skipped
          ? "skipped"
          : answered
            ? "person"
            : read
              ? "ai-draft"
              : node.state === "skipped"
                ? "skipped"
                : "empty";
  const marked =
    node.id === "positioning"
      ? markOf(view, node.id, view.positioning.standing, node.state === "skipped")
      : null;
  if (marked?.failedBecause !== undefined) raw.failedBecause = marked.failedBecause;
  return {
    id: node.id,
    status: marked?.status ?? today,
    values: given(raw),
    missing,
    waitsFor: [],
  };
}

const DRAFTED_BY = { ai: "ai-draft", rules: "rule-draft", form: "form-draft" } as const;

/**
 * How one of the nine nodes stands, as the screen marks it, first match: being made, skipped, failed,
 * out of date, a draft. Null leaves the node's own state.
 */
function markOf(
  view: BusinessView,
  id: RunNodeId,
  standing: Standing,
  skipped: boolean,
): { status: ChatStatus; failedBecause?: string } | null {
  const run = view.run;
  const step = RUN_STEP_IDS.find((s) => (RUN_STEPS[s].fills as readonly RunNodeId[]).includes(id));
  const at = run?.steps.find((s) => s.id === step);
  // A step drafts no node the person settled, and no personality of theirs, out of date or not.
  const drafts =
    standing.is !== "person" &&
    !(id === "identity-frame" && standing.is === "changed" && standing.by === "person");
  if (drafts && (at?.state === "running" || (run?.state === "on" && run.next === step && at))) {
    return { status: "making" };
  }
  if (skipped) return { status: "skipped" };
  if (at?.state === "failed" && standing.is === "none") {
    return { status: "failed", failedBecause: at.reason ?? "failed" };
  }
  if (standing.is === "changed") return { status: "changed" };
  if (standing.is === "draft" && standing.by !== null && standing.by !== "person") {
    return { status: DRAFTED_BY[standing.by] };
  }
  return null;
}

const STATUS_OF: Record<FoundationNode["state"], ChatStatus> = {
  given: "person",
  agreed: "person",
  picked: "person",
  notInVersion: "person",
  derived: "rule",
  partly: "rule",
  awaitingChoice: "ai-draft",
  waiting: "waiting",
  skipped: "skipped",
  empty: "empty",
  needsAnswer: "empty",
};

/** A foundation node's values and the fields it is missing. */
function partsOf(node: FoundationNode): { raw: Raw; missing: string[] } {
  switch (node.id) {
    case "identity-frame": {
      const points = Object.fromEntries((node.axes ?? []).map((a) => [a.axis, a.point]));
      const raw: Raw = { person: node.person, never: node.never, ...points };
      const missing = without(raw, ["person", "never"]);
      if (node.axes === null) missing.push("personality");
      const draft = node.axes === null ? node.draft : null;
      if (draft !== null) {
        raw.aiDraftWords = draft.words.join(", ");
        raw.aiDraftNever = draft.never;
        for (const { axis, point } of draft.points) raw[aiKey(axis)] = point;
      }
      return { raw, missing };
    }
    case "architecture": {
      const raw: Raw = {
        subBrands: node.subBrands,
        architecture: node.value === null ? null : "single",
        ruleDraftArchitecture: node.value === null && node.drafted !== null ? "single" : null,
      };
      return { raw, missing: without(raw, ["subBrands"]) };
    }
    case "name": {
      const raw: Raw = { workingName: node.name ?? node.start };
      // The form's name is shown as a start and is not saved as the brand's name.
      if (node.name === null && node.start !== null) raw.saved = false;
      return { raw, missing: node.name === null ? ["workingName"] : [] };
    }
    case "core-idea": {
      const raw: Raw = { remember: node.remember, coreIdea: node.statement?.text };
      const missing = without(raw, ["remember", "coreIdea"]);
      // Also the new ideas offered under an out of date answer of the person's own.
      const options =
        node.statement === null || node.controls.includes("pick") ? node.options : null;
      options?.items.forEach((item) => (raw[`aiDraftIdea${item.n}`] = item.statement));
      return { raw, missing };
    }
    case "logo-type": {
      const raw: Raw = {
        appIcon: node.appIcon,
        logoType: node.decision?.type,
        ruleDraftLogoType: node.decision === null ? node.drafted?.type : null,
      };
      return { raw, missing: without(raw, ["appIcon", "logoType"]) };
    }
    case "logo-mark": {
      const raw: Raw = { drafts: node.round?.drafts.length ?? 0, picked: node.pick !== null };
      // The words of the picture in use; with no picture, those of the next round.
      const frame =
        node.pick?.frame ??
        node.round?.frame ??
        (node.frame.status === "ready" ? node.frame : null);
      if (frame !== null) {
        const drafted = (from: LogoFrameDraft) => frame.drafts?.includes(from) === true;
        raw[drafted("logo-type") ? "ruleDraftLogoType" : "logoType"] = frame.logoType;
        raw.workingName = frame.name;
        if (drafted("name")) raw.saved = false;
        if (frame.coreIdea.skipped) raw.coreIdeaSkipped = true;
        else raw[drafted("core-idea") ? "aiDraftCoreIdea" : "coreIdea"] = frame.coreIdea.statement;
        raw[drafted("color") ? "ruleDraftSignature" : "signature"] = frame.signature;
        raw[drafted("typography") ? "ruleDraftDisplayStyle" : "displayStyle"] = frame.displayStyle;
      }
      // With no pick the screen marks one draft of the round as used for now, by its place.
      const carried = node.drafted?.draftId;
      const place = node.round?.drafts.findIndex((d) => d.id === carried) ?? -1;
      if (place >= 0) raw.aiDraftUsedForNow = place + 1;
      return { raw, missing: node.pick === null ? ["pick"] : [] };
    }
    case "color": {
      const raw: Raw = {
        signature: node.decisions?.signature?.value,
        neutral: node.decisions?.neutral?.value,
        canvas: node.decisions?.canvas?.value,
        ownColour: node.own?.hex,
        lineup: node.lineup?.map((c) => `${c.name} ${c.hex}`).join("; "),
        crowded: node.crowded?.join(", "),
      };
      const missing = without(raw, ["signature", "neutral", "canvas", "lineup"]);
      const { decisions, drafted, carried } = node;
      if (!decisions?.signature) {
        // With no rule for it, the colour that goes on is the one the screen shows as drafted.
        const goesOn =
          node.standing.is === "draft" && carried?.from === "candidate" ? carried.family : null;
        raw.ruleDraftSignature = drafted?.signature?.value ?? goesOn;
        if (raw.ruleDraftSignature && carried?.compared === false) raw.signatureNotCompared = true;
      }
      if (!decisions?.neutral) raw.ruleDraftNeutral = drafted?.neutral?.value;
      if (!decisions?.canvas) raw.ruleDraftCanvas = drafted?.canvas?.value;
      return { raw, missing };
    }
    case "typography": {
      const families = (faces: ReadonlyArray<{ family: string }> | undefined) =>
        faces?.map((f) => f.family).join(", ");
      const raw: Raw = {
        scripts: node.scripts,
        readingFace: families(node.faces?.reading),
        displayFace: families(node.faces?.display),
      };
      const missing = without(raw, ["scripts", "readingFace", "displayFace"]);
      if (node.faces === null) {
        raw.ruleDraftReadingFace = families(node.drafted?.reading);
        raw.ruleDraftDisplayFace = families(node.drafted?.display);
      }
      return { raw, missing };
    }
  }
}

function foundationNode(view: BusinessView, node: FoundationNode): ChatBoardNode {
  const { raw, missing } = partsOf(node);
  const marked = markOf(view, node.id, node.standing, node.state === "skipped");
  if (marked?.failedBecause !== undefined) raw.failedBecause = marked.failedBecause;
  // A round that brought no picture holds nothing to pick.
  const nothing =
    node.id === "logo-mark" && node.standing.is === "none" && node.round?.drafts.length === 0;
  const status = marked?.status ?? (nothing ? "empty" : STATUS_OF[node.state]);
  const unsettled = status === "changed" || Object.values<string>(DRAFTED_BY).includes(status);
  return {
    id: node.id,
    status,
    values: given(raw),
    missing,
    waitsFor: [...(unsettled ? node.standing.waitsFor : node.waitingFor)],
  };
}

/** Every text over the cut length, shortened, on a node that holds one. */
function shortened(node: ChatBoardNode): ChatBoardNode {
  let cut = false;
  const values = Object.fromEntries(
    Object.entries(node.values).map(([key, value]) => {
      if (typeof value !== "string" || value.length <= CUT_MAX) return [key, value];
      cut = true;
      return [key, cleanText(value.slice(0, CUT_MAX))];
    }),
  );
  return cut ? { ...node, values, cut } : node;
}

/**
 * The board of a view. Over the bound, long answers outside the scope are shortened first, and then
 * the scope's too. The scope is the node the question is about, or null for the whole brand.
 */
export function chatBoardOf(view: BusinessView, scope: ChatNodeId | null): ChatBoard {
  let board = [
    ...view.nodes.map((node) => businessNode(view, node)),
    ...view.foundation.map((node) => foundationNode(view, node)),
  ];
  const over = () => JSON.stringify(board).length > CHAT_BOARD_MAX_CHARS;
  if (over()) board = board.map((node) => (node.id === scope ? node : shortened(node)));
  if (over()) board = board.map((node) => (node.id === scope ? shortened(node) : node));
  return board;
}
