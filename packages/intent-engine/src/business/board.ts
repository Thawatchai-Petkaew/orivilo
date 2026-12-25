import { z } from "zod";
import { FOUNDATION_NODES } from "./foundation-marks";
import { IMAGE_MAX_BYTES } from "../openrouter-image";
import { BUSINESS_NODES } from "./place";

/**
 * The board as a person arranges it (ORV-382 tech notes sections 2 to 4): what one row holds, what
 * the page sends to `POST /api/board`, and the bounds both sides check. A change says how things
 * end, never a step, so the same list sent twice gives the same board. Pure code, no AI: a note is
 * for people, and no draft and no chat reads this module.
 */

/** The most letters of a note, as its field counts them (graphemes). */
export const NOTE_MAX_LETTERS = 500;
/** The most UTF-16 units of a note, which is what a row holds: one letter can take many. */
export const NOTE_MAX_CHARS = 1_500;
/** The most notes on the board of one brand. */
export const BOARD_NOTES_MAX = 50;
/** The most reference pictures on the board of one brand, and the most bytes they may hold together. */
export const BOARD_PICTURES_MAX = 20;
export const BOARD_PICTURES_MAX_BYTES = 40_000_000;
/** The longest side of a stored picture, in pixels: the server draws a larger one down to it. */
export const BOARD_PICTURE_MAX_SIDE = 2_048;
/** A place is a whole number of board pixels, from minus this to this. */
export const BOARD_PLACE_MAX = 20_000;
/** The most changes of one save. */
export const BOARD_CHANGES_MAX = 40;

/**
 * The cards of the board that are in neither list below. The card that adds one adds its id here in
 * the same PR: `board-nodes.test.ts` of the design system is red until it does.
 */
const OTHER_CARDS = [] as const;

/** Every node the board of a brand can draw. */
export const BOARD_NODES = [...BUSINESS_NODES, ...FOUNDATION_NODES, ...OTHER_CARDS] as const;
export type BoardNodeId = (typeof BOARD_NODES)[number];

export const isBoardNode = (id: string): id is BoardNodeId =>
  (BOARD_NODES as readonly string[]).includes(id);

/** The form of a node's id. The database holds the form and not the list, as a save does in step 1. */
const NODE_ID = /^[a-z][a-z-]{0,39}$/;
/** The form of a note's id and a picture's: a UUID v4 the page makes, in `randomUUID`'s lower case. */
const NOTE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const nodeId = z.enum(BOARD_NODES);
const noteId = z.string().regex(NOTE_ID);
const coordinate = z.number().int().min(-BOARD_PLACE_MAX).max(BOARD_PLACE_MAX);
const at = z.object({ x: coordinate, y: coordinate }).strict();
export type BoardPlace = z.infer<typeof at>;
/** A place by itself, for the door that takes a picture (ORV-383). */
export const boardPlaceSchema = at;
/** The form of a picture's id, for the same door. */
export const isPictureId = (id: string): boolean => NOTE_ID.test(id);

/**
 * The one way a note's text is cleaned, as it enters the field and again on the server: a tab becomes
 * a space, every other control character but a line break goes, and nothing is trimmed.
 */
export const noteText = (text: string): string =>
  text
    .replace(/\r\n?/g, "\n")
    .replaceAll("\t", " ")
    .replace(/(?!\n)\p{Cc}/gu, "");

// The rules of a grapheme do not depend on the locale, so the count is the one of the note's field.
const letters = new Intl.Segmenter("en", { granularity: "grapheme" });

/** Whether a cleaned text is inside both bounds. The units first, so a long paste is not split. */
export const noteFits = (text: string): boolean =>
  text.length <= NOTE_MAX_CHARS && [...letters.segment(text)].length <= NOTE_MAX_LETTERS;

const text = z.string().transform(noteText).refine(noteFits);

/**
 * Step 1 of a save: a list of 1 to 40 changes, each with a `do` and an `id`, each id once. What is no
 * such list is refused whole. Nothing else of a change is looked at here, so that one bad change
 * never costs the others (`checkBoardChange`).
 */
export const boardSaveSchema = z
  .object({
    projectId: z.string().regex(UUID),
    changes: z
      .array(z.looseObject({ do: z.string(), id: z.union([z.string().regex(NODE_ID), noteId]) }))
      .min(1)
      .max(BOARD_CHANGES_MAX)
      .refine((changes) => new Set(changes.map((c) => c.id)).size === changes.length),
  })
  .strict();
export type BoardSave = z.infer<typeof boardSaveSchema>;

/** Step 2: one change against its row of the table in section 3 of the tech notes. */
export const boardChangeSchema = z.union([
  z.object({ do: z.literal("set"), id: nodeId, at }).strict(),
  z
    .object({ do: z.literal("set"), id: noteId, at: at.optional(), text: text.optional() })
    .strict()
    .refine((change) => change.at !== undefined || change.text !== undefined),
  // A place another tab saved stands, so a page opened earlier never moves a node back.
  z.object({ do: z.literal("keep"), id: nodeId, at }).strict(),
  z.object({ do: z.literal("add"), id: noteId, at, text }).strict(),
  z.object({ do: z.literal("remove"), id: noteId }).strict(),
  z.object({ do: z.literal("restore"), id: noteId, at, text }).strict(),
  // A picture has the same form of id as a note, so its `restore` says that it is one (ORV-383).
  z.object({ do: z.literal("restore"), id: noteId, at, picture: z.literal(true) }).strict(),
]);
export type BoardChange = z.infer<typeof boardChangeSchema>;

/**
 * Why a change is refused alone while the rest of its save is stored: the note was removed or the
 * picture is gone for good, the brand has its most notes or pictures, this app does not know the
 * node, or the change breaks its own bounds.
 */
export const BOARD_REFUSALS = ["gone", "full", "unknown", "invalid"] as const;
export type BoardRefusal = (typeof BOARD_REFUSALS)[number];

/** One change of a list by itself: what to store, or why it is refused alone. */
export function checkBoardChange(
  change: BoardSave["changes"][number],
): { ok: true; change: BoardChange } | { ok: false; why: "unknown" | "invalid" } {
  const parsed = boardChangeSchema.safeParse(change);
  if (parsed.success) return { ok: true, change: parsed.data };
  const unknown = NODE_ID.test(change.id) && !isBoardNode(change.id);
  return { ok: false, why: unknown ? "unknown" : "invalid" };
}

const side = z.number().int().min(1).max(BOARD_PICTURE_MAX_SIDE);

/**
 * What stands on the board, as its row is read back and handed to the page. The letters of a stored
 * text are not counted again: a newer Unicode may count more of them, and the note would vanish.
 */
export const boardItemSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("node"), id: nodeId, at }).strict(),
  z
    .object({
      kind: z.literal("note"),
      id: noteId,
      at,
      text: z.string().refine((s) => s.length <= NOTE_MAX_CHARS),
    })
    .strict(),
  // What the server made of the file, and when it came: a picture's name counts them in that order.
  z
    .object({
      kind: z.literal("picture"),
      id: noteId,
      at,
      width: side,
      height: side,
      bytes: z.number().int().min(1).max(IMAGE_MAX_BYTES),
      addedAt: z.iso.datetime(),
    })
    .strict(),
]);
export type BoardItem = z.infer<typeof boardItemSchema>;

/**
 * The answer to a save: the changes that were not applied; everything else in the list is stored.
 * Read again by the page, which may be older than the server: an answer may hold more, and a reason
 * that the page does not know is read as `invalid`, so the list of reasons may grow. The server sends
 * only reasons of its own list.
 */
export const boardAnswerSchema = z.object({
  refused: z.array(z.object({ id: z.string(), why: z.enum(BOARD_REFUSALS).catch("invalid") })),
});
export type BoardAnswer = z.infer<typeof boardAnswerSchema>;
