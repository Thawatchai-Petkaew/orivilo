import { changeKindOf } from "./change";
import { FOUNDATION_NODES, type MarkRef } from "./foundation-marks";
import { BUSINESS_FIELDS, BUSINESS_NODES } from "./place";
import type { BusinessView, FoundationNode } from "./view";

/**
 * `chat-board-2` (ORV-369 and ORV-388 tech notes, section 3 of both): what the chat knows of one
 * project, read from the view the screen shows. One entry per node in fill order, with what AI can
 * change of it now. It holds the node's values, and no id,
 * person, date, quote, confidence, model id or rule id. Pure code, no AI.
 */

export const CHAT_BOARD_VERSION = "chat-board-2";
/** The most characters the board may take as JSON. */
export const CHAT_BOARD_MAX_CHARS = 24_000;

/** The closed list of the nodes a question may be about and an answer may name, in fill order. */
export const CHAT_NODE_IDS = [...BUSINESS_NODES, ...FOUNDATION_NODES] as const;
export type ChatNodeId = (typeof CHAT_NODE_IDS)[number];

export const CHAT_STATUSES = ["person", "rule", "ai-draft", "skipped", "empty", "waiting"] as const;
export type ChatStatus = (typeof CHAT_STATUSES)[number];

export type ChatBoardValue = string | number | boolean;

export type ChatBoardNode = {
  id: ChatNodeId;
  status: ChatStatus;
  /** Fixed English keys. A key that starts with `aiDraft` holds what AI wrote and nobody agreed. */
  values: Record<string, ChatBoardValue>;
  /** The fields with no answer. */
  missing: string[];
  waitsFor: MarkRef[];
  /** How AI can change the node now: its words, or a new set of pictures. Left out when it cannot. */
  change?: "text" | "pictures";
  /** Something the node rests on has changed since. */
  outOfDate?: true;
  /** A long answer of this node was shortened to fit the bound. */
  cut?: boolean;
};

export type ChatBoard = ChatBoardNode[];

/** The words prompt 2 explains for the two types of logo. */
const LOGO_TYPE_WORD = { wordmark: "wordmark", "symbol-plus-name": "symbolPlusName" } as const;

const AI_READING_MAX = 300;
const CUT_MAX = 500;

/**
 * A tab becomes a space, so that cells pasted from a sheet stay apart. Other control characters but a
 * line break, and halves of a letter, are dropped: each takes six characters in JSON, past what the
 * bound allows for.
 */
export const cleanText = (s: string) =>
  s.replaceAll("\t", " ").replace(/(?![\n\r])[\p{Cc}\p{Cs}]/gu, "");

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

  const status: ChatStatus =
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
  return { id: node.id, status, values: given(raw), missing, waitsFor: [] };
}

/** `node-standing-1` in the words prompt 2 knows. Null: the node holds nothing, and its state says why. */
function statusOf(node: FoundationNode): ChatStatus | null {
  const { is, by } = node.standing;
  if (is === "none" || node.state === "skipped") return null;
  if (by === "ai") return "ai-draft";
  return by === "rules" ? "rule" : "person";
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

/** A foundation node's values, a draft's where nobody answered, and the fields it is missing. */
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
        architecture: (node.value ?? node.drafted) === null ? null : "single",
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
      const options = node.statement === null ? node.options : null;
      options?.items.forEach((item) => (raw[`aiDraftIdea${item.n}`] = item.statement));
      return { raw, missing };
    }
    case "logo-type": {
      const type = (node.decision ?? node.drafted)?.type;
      const raw: Raw = { appIcon: node.appIcon, logoType: type && LOGO_TYPE_WORD[type] };
      return { raw, missing: without(raw, ["appIcon", "logoType"]) };
    }
    case "logo-mark": {
      const raw: Raw = { drafts: node.round?.drafts.length ?? 0, picked: node.pick !== null };
      const frame = node.frame;
      if (frame.status === "ready") {
        // Words that nobody agreed to stand on their own nodes, as drafts.
        const agreed = (part: string) =>
          !(frame.drafts as readonly string[] | undefined)?.includes(part);
        if (agreed("logo-type")) raw.logoType = LOGO_TYPE_WORD[frame.logoType];
        if (agreed("name")) raw.workingName = frame.name;
        if (frame.coreIdea.skipped) raw.coreIdeaSkipped = true;
        else if (agreed("core-idea")) raw.coreIdea = frame.coreIdea.statement;
        if (agreed("color")) raw.signature = frame.signature;
        if (agreed("typography")) raw.displayStyle = frame.displayStyle;
      }
      return { raw, missing: node.pick === null ? ["pick"] : [] };
    }
    case "color": {
      const shown = node.decisions ?? node.drafted;
      const raw: Raw = {
        signature: shown?.signature?.value ?? node.carried?.family,
        neutral: shown?.neutral?.value,
        canvas: shown?.canvas?.value,
        ownColour: node.own?.hex,
        lineup: node.lineup?.map((c) => `${c.name} ${c.hex}`).join("; "),
        crowded: node.crowded?.join(", "),
      };
      return { raw, missing: without(raw, ["signature", "neutral", "canvas", "lineup"]) };
    }
    case "typography": {
      const faces = node.faces ?? node.drafted;
      const raw: Raw = {
        scripts: node.scripts,
        readingFace: faces?.reading.map((f) => f.family).join(", "),
        displayFace: faces?.display.map((f) => f.family).join(", "),
      };
      return { raw, missing: without(raw, ["scripts", "readingFace", "displayFace"]) };
    }
  }
}

function foundationNode(node: FoundationNode): ChatBoardNode {
  const { raw, missing } = partsOf(node);
  return {
    id: node.id,
    status: statusOf(node) ?? STATUS_OF[node.state],
    values: given(raw),
    missing,
    waitsFor: node.standing.is === "none" ? [...node.waitingFor] : [...node.standing.waitsFor],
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
  const outOfDate = new Set<ChatNodeId>(
    view.foundation.filter((node) => node.standing.is === "changed").map((node) => node.id),
  );
  if (view.positioning.standing.is === "changed") outOfDate.add("positioning");
  let board = [
    ...view.nodes.map((node) => businessNode(view, node)),
    ...view.foundation.map(foundationNode),
  ].map((node): ChatBoardNode => {
    const change = changeKindOf(view, node.id);
    return {
      ...node,
      ...(change === null ? {} : { change }),
      ...(outOfDate.has(node.id) ? { outOfDate: true } : {}),
    };
  });
  const over = () => JSON.stringify(board).length > CHAT_BOARD_MAX_CHARS;
  if (over()) board = board.map((node) => (node.id === scope ? node : shortened(node)));
  if (over()) board = board.map((node) => (node.id === scope ? shortened(node) : node));
  return board;
}
