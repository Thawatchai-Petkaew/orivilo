import { linkId, type BoardChange, type BoardLink, type BoardPlace } from "@orivilo/intent-engine";
import type { LostLink, LostNote } from "./board-queue";

/**
 * Undo and redo on the board (ORV-382 tech notes section 7): pure, and only as long as the page
 * lives. A step is the changes that do it again and the changes that take it back, which go to the
 * board and its queue as any other change; nothing here waits for the server. Drafts, picks and
 * edited texts never enter it: they have their own way back.
 */

/** What a step did, for the words of the control: "Undo moving a node" and so on. */
export type StepWord = "move" | "tidy" | "add" | "write" | "remove" | "link" | "unlink";

export interface BoardStep {
  word: StepWord;
  forward: readonly BoardChange[];
  back: readonly BoardChange[];
  /** The time of the last arrow key of a move, so that the next key can join it. */
  keyAt?: number;
}

export interface BoardHistory {
  /** What undo takes back, the next one last. */
  done: readonly BoardStep[];
  /** What redo does again, the next one last. */
  undone: readonly BoardStep[];
}

export const NO_HISTORY: BoardHistory = { done: [], undone: [] };

const STEPS_MAX = 50;
/** The arrow keys are one step until this long without a key. */
const KEY_PAUSE_MS = 1_000;

type NoteAt = { id: string; at: BoardPlace; text: string };
const restore = ({ id, at, text }: NoteAt): BoardChange => ({ do: "restore", id, at, text });
const remove = ({ id }: NoteAt): BoardChange => ({ do: "remove", id });

/** A drag, an arrow key or tidy up; null when everything stands where it stood. */
export function moved(
  moves: readonly { id: string; from: BoardPlace; to: BoardPlace }[],
  word: "move" | "tidy" = "move",
): BoardStep | null {
  if (moves.every(({ from, to }) => from.x === to.x && from.y === to.y)) return null;
  return {
    word,
    forward: moves.map(({ id, to }) => ({ do: "set", id, at: to })),
    back: moves.map(({ id, from }) => ({ do: "set", id, at: from })),
  };
}

/** Doing it again is a `restore`, because by then the id is a removed note's. */
export function added(note: NoteAt): BoardStep {
  return { word: "add", forward: [restore(note)], back: [remove(note)] };
}

/** From focus to blur; null when the text is what it was. */
export function wrote(id: string, before: string, after: string): BoardStep | null {
  if (before === after) return null;
  return {
    word: "write",
    forward: [{ do: "set", id, text: after }],
    back: [{ do: "set", id, text: before }],
  };
}

/** With the place and the text that the page has: the server empties a removed note. */
export function removed(notes: readonly NoteAt[]): BoardStep | null {
  if (notes.length === 0) return null;
  return { word: "remove", forward: notes.map(remove), back: notes.map(restore) };
}

/** One link drawn (ORV-372). */
export function linked(link: BoardLink): BoardStep {
  const id = linkId(link);
  return { word: "link", forward: [{ do: "link", id }], back: [{ do: "unlink", id }] };
}

/** Links removed, one press. */
export function unlinked(links: readonly BoardLink[]): BoardStep | null {
  if (links.length === 0) return null;
  const ids = links.map(linkId);
  return {
    word: "unlink",
    forward: ids.map((id) => ({ do: "unlink", id })),
    back: ids.map((id) => ({ do: "link", id })),
  };
}

const about = (id: string) => (change: BoardChange) => change.id === id;
const sameThings = (a: BoardStep, b: BoardStep) =>
  a.forward.length === b.forward.length &&
  a.forward.every((change) => b.forward.some(about(change.id)));

/**
 * The history after a step, which empties the redo side. With the time of an arrow key, a move joins
 * the one before it when that was the arrow keys on the same selection less than 1 second ago.
 */
export function record(
  history: BoardHistory,
  step: BoardStep | null,
  keyAt?: number,
): BoardHistory {
  if (!step) return history;
  const { done, undone } = history;
  const next = keyAt === undefined ? step : { ...step, keyAt };
  const last = done.at(-1);
  const joins =
    keyAt !== undefined &&
    last?.keyAt !== undefined &&
    keyAt - last.keyAt < KEY_PAUSE_MS &&
    undone.length === 0 &&
    sameThings(last, step);
  return {
    done: joins
      ? [...done.slice(0, -1), { ...next, back: last.back }]
      : [...done, next].slice(-STEPS_MAX),
    undone: [],
  };
}

interface Turn {
  /** What to give to the board and its queue. */
  changes: readonly BoardChange[];
  history: BoardHistory;
}

export function undo({ done, undone }: BoardHistory): Turn | null {
  const step = done.at(-1);
  if (!step) return null;
  return { changes: step.back, history: { done: done.slice(0, -1), undone: [...undone, step] } };
}

export function redo({ done, undone }: BoardHistory): Turn | null {
  const step = undone.at(-1);
  if (!step) return null;
  return { changes: step.forward, history: { done: [...done, step], undone: undone.slice(0, -1) } };
}

/** The steps with only the changes that `keep` lets through, without those that are left empty. */
const only = (steps: readonly BoardStep[], keep: (change: BoardChange) => boolean) =>
  steps
    .map((step) => ({ ...step, forward: step.forward.filter(keep), back: step.back.filter(keep) }))
    .filter((step) => step.forward.length > 0);

/**
 * The history after the server refused a note or a link that has left the board. A note that is gone
 * leaves the history too, and so does a link, whatever the reason. One that a `restore` found no room for keeps its steps: what the undo or redo did for
 * it, and what came after that, goes back to the side it came from, so that it can be tried again.
 */
export function afterLoss(
  history: BoardHistory,
  { id, do: refused, stays }: LostNote | LostLink,
): BoardHistory {
  if (stays) return history;
  const its = about(id);
  const others = (change: BoardChange) => change.id !== id;

  /** `from` and `to` after that, or null when no step of `from` holds the `restore`. */
  function takenBack(
    from: readonly BoardStep[],
    to: readonly BoardStep[],
    side: "back" | "forward",
  ) {
    const holds = (step: BoardStep) => step[side].some((c) => c.do === "restore" && its(c));
    const start = from.map(holds).lastIndexOf(true);
    if (start < 0) return null;
    const later = from.slice(start);
    return {
      from: [...from.slice(0, start), ...only(later, others)],
      to: [...to, ...only(later, its).reverse()],
    };
  }

  if (refused === "restore") {
    const undid = takenBack(history.undone, history.done, "back");
    if (undid) return { done: undid.to, undone: undid.from };
    const redid = takenBack(history.done, history.undone, "forward");
    if (redid) return { done: redid.from, undone: redid.to };
  }
  return { done: only(history.done, others), undone: only(history.undone, others) };
}
