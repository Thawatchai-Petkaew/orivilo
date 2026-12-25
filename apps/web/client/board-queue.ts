import {
  BOARD_CHANGES_MAX,
  BOARD_PLACE_MAX,
  boardAnswerSchema,
  linkEnds,
  linkId,
  noteFits,
  noteText,
  type BoardAnswer,
  type BoardChange,
  type BoardItem,
  type BoardLink,
  type BoardLinkId,
  type BoardPlace,
  type BoardRefusal,
} from "@orivilo/intent-engine";
import { fetchWithRetry, type RetryDeps } from "./retry";

/**
 * The board of one project as this tab holds it, and the queue that saves it (ORV-382 tech notes
 * section 6). It takes the stored board once, so nothing that a refresh brings later moves a card or
 * replaces a text. A change stands on the board at once and waits here, one for each id, until
 * `POST /api/board` has stored it. The links a person draws are held and saved the same way (ORV-372
 * tech notes section 3). The clock and `fetch` are passed in; it knows no React and no DOM.
 */

/** Writing is sent this long after the last key. */
const WRITE_PAUSE_MS = 1_000;
/** Between the starts of two lists: 300 in 10 minutes, which is the `board-save` limit (B7). */
const LIST_GAP_MS = 2_000;
/** A list with no answer by then, its repeats included, has failed. The route may take 15 seconds. */
const LIST_TIME_MS = 20_000;
/** The most bytes of a list: a browser holds 64 KiB of `keepalive` bodies at a time. */
export const LIST_MAX_BYTES = 48 * 1024;

/** Why a thing on the board is not stored as it stands. The status speaks for everything else. */
export type Unsaved = "too-long" | "gone" | "full" | "invalid";

export type HeldItem =
  | { kind: "node"; id: string; at: BoardPlace; unsaved: Unsaved | null }
  | { kind: "note"; id: string; at: BoardPlace; text: string; unsaved: Unsaved | null };

export interface HeldBoard {
  /** The brand's nodes that have a place of their own, and the notes. */
  items: readonly HeldItem[];
  /** The links that the person drew. */
  links: readonly BoardLink[];
  /**
   * `saving`: something waits or is on its way. `failed`: the last list failed, and everything waits
   * for the next change, "Save again" or `online`; `retrying` while that is on its way. `reload`: a
   * list was malformed and is dropped.
   */
  status: "saved" | "saving" | "failed" | "retrying" | "reload";
}

/** A note that the server does not have. It `stays` when it holds words that are not saved. */
export interface LostNote {
  id: string;
  /** The change that was refused. */
  do: Exclude<BoardChange["do"], "link" | "unlink">;
  why: "gone" | "full";
  stays: boolean;
}

/** A link that the server refused. It has left the board. */
export interface LostLink {
  id: BoardLinkId;
  do: "link";
  why: BoardRefusal;
  stays: false;
}

/** The page that shows the board. */
export interface BoardPage {
  /** Where each of the brand's nodes stands now; empty until every card has been measured. */
  places: () => Readonly<Record<string, BoardPlace>>;
  /** Told once the board has followed, so that the history can follow too. */
  lost: (things: readonly (LostNote | LostLink)[]) => void;
}

export interface BoardQueue {
  /** What to draw. The same object until something changes, as `useSyncExternalStore` asks. */
  snapshot: () => HeldBoard;
  /** Calls back after each change, until the function it gives is called. */
  subscribe: (listener: () => void) => () => void;
  /** The page to ask and to tell, until the function it gives is called. */
  attach: (page: BoardPage) => () => void;
  /** A drop, a nudge, tidy up, a note or a link added or removed, undo, redo, "Put it back". */
  apply: (changes: readonly BoardChange[]) => void;
  /** Each key in the field of a note. */
  write: (id: string, text: string) => void;
  /** The field loses focus, "Save again", the browser is `online`: what waits goes out now. */
  send: () => void;
  /** `visibilitychange` says hidden: this may be the last moment. */
  hide: () => void;
}

export interface BoardQueueDeps extends RetryDeps {
  now: () => number;
  /** Runs once after `ms`; gives the function that takes it back. */
  after: (ms: number, run: () => void) => () => void;
  /** The `Idempotency-Key` of a list. */
  key: () => string;
}

const defaults: Omit<BoardQueueDeps, keyof RetryDeps> = {
  now: () => Date.now(),
  after: (ms, run) => {
    const timer = setTimeout(run, ms);
    return () => clearTimeout(timer);
  },
  key: () => crypto.randomUUID(),
};

/** What is to be saved of one id. */
interface Waiting {
  do: BoardChange["do"];
  at?: BoardPlace;
  text?: string;
}

interface Note {
  /** False once it was removed. It is not forgotten: undo can bring it back. */
  on: boolean;
  at: BoardPlace;
  text: string;
  /** The last text inside both bounds, which is what is sent while `text` is too long. */
  fitted: string;
  /** The text its row is known to have; null until an `add` or a `restore` is known to be stored. */
  stored: string | null;
  lost: LostNote["why"] | null;
}

/** The removals make room for the rest, and the `keep`s, which nobody asked for, come last. */
const ORDER = { remove: 0, unlink: 0, add: 1, restore: 1, set: 1, link: 1, keep: 2 };

const clamp = (n: number) => Math.max(-BOARD_PLACE_MAX, Math.min(BOARD_PLACE_MAX, Math.round(n)));
const inside = ({ x, y }: BoardPlace): BoardPlace => ({ x: clamp(x), y: clamp(y) });
const bytesOf = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length;

export function createBoardQueue(
  projectId: string,
  board: readonly BoardItem[],
  drawn: readonly BoardLink[],
  deps?: Partial<BoardQueueDeps>,
): BoardQueue {
  const { now, after, key } = { ...defaults, ...deps };

  const nodes = new Map<string, BoardPlace>();
  const notes = new Map<string, Note>();
  for (const item of board) {
    if (item.kind === "node") nodes.set(item.id, item.at);
    else {
      const { at, text } = item;
      notes.set(item.id, { on: true, at, text, fitted: text, stored: text, lost: null });
    }
  }

  const links = new Set(drawn.map(linkId));

  let waiting = new Map<string, Waiting>();
  /** The notes whose `add` has gone out: they may have a row although no answer said so. */
  const tried = new Set<string>();
  /** Refused as `invalid`: not sent again by itself, but under the next change of the same id. */
  const aside = new Map<string, Waiting>();
  let underWay: { list: Map<string, Waiting>; stop: AbortController } | null = null;

  /** When the next list is asked for: 0 for as soon as it may go, `Infinity` for not at all. */
  let dueAt = Infinity;
  let startedAt = -Infinity;
  /** After too many saves, the time to try again. */
  let blockedUntil = 0;
  let cancel: (() => void) | undefined;
  /** From a list that failed to the next one that is stored. */
  let failed = false;
  let malformed = false;

  let page: BoardPage | undefined;
  const listeners = new Set<() => void>();
  let shown: HeldBoard | undefined;

  function changed() {
    shown = undefined;
    for (const listener of listeners) listener();
  }

  function draw(): HeldBoard {
    const refused = (id: string) => (aside.has(id) ? "invalid" : null);
    const items: HeldItem[] = [];
    for (const [id, at] of nodes) items.push({ kind: "node", id, at, unsaved: refused(id) });
    for (const [id, { on, at, text, fitted, lost }] of notes) {
      if (!on) continue;
      const unsaved = lost ?? (text === fitted ? refused(id) : "too-long");
      items.push({ kind: "note", id, at, text, unsaved });
    }
    const board = { items, links: [...links].map(linkEnds) };
    if (malformed) return { ...board, status: "reload" };
    if (failed) return { ...board, status: underWay ? "retrying" : "failed" };
    return { ...board, status: underWay || waiting.size > 0 ? "saving" : "saved" };
  }

  /** Lays a change over what waits for the same id: one change that does what both do. */
  function enqueue(id: string, newer: Waiting) {
    const older = waiting.get(id) ?? aside.get(id);
    aside.delete(id);
    if (newer.do === "remove" && older?.do === "add" && !tried.has(id)) {
      waiting.delete(id);
    } else if (newer.do === "set" && older && older.do !== "keep") {
      waiting.set(id, { ...older, ...newer, do: older.do });
    } else {
      waiting.set(id, newer);
    }
  }

  /** Puts a change on the board, and into the queue what can be saved of it. */
  function hold(change: BoardChange) {
    const { id } = change;
    const note = notes.get(id);
    switch (change.do) {
      case "add":
      case "restore": {
        const at = inside(change.at);
        const text = noteText(change.text);
        const fitted = noteFits(text) ? text : (note?.fitted ?? "");
        notes.set(id, { on: true, at, text, fitted, stored: null, lost: null });
        enqueue(id, { do: change.do, at, text: fitted });
        return;
      }
      case "remove":
        if (!note?.on) return;
        note.on = false;
        // A lost note is only on this page. If the server has it again, somebody else put it back.
        if (!note.lost) enqueue(id, { do: "remove" });
        return;
      case "set": {
        const at = change.at && inside(change.at);
        if (!note) {
          // Every note of this page is known, a removed one too, so this is one of the brand's nodes.
          if (!at) return;
          nodes.set(id, at);
          enqueue(id, { do: "set", at });
          return;
        }
        if (!note.on) return;
        const saved: Waiting = { do: "set" };
        if (at) saved.at = note.at = at;
        if ("text" in change && change.text !== undefined) {
          note.text = noteText(change.text);
          if (noteFits(note.text)) saved.text = note.fitted = note.text;
        }
        if (!note.lost && (saved.at || saved.text !== undefined)) enqueue(id, saved);
        return;
      }
      // Of the two, the later one takes the place of the one that waits.
      case "link":
        if (links.has(change.id)) return;
        links.add(change.id);
        enqueue(id, { do: "link" });
        return;
      case "unlink":
        if (links.delete(change.id)) enqueue(id, { do: "unlink" });
        return;
      // `keep` is the queue's own: see `capture`.
    }
  }

  /**
   * Every save carries the place of each of the brand's nodes that has no row yet (B6), so that a
   * missing row always means "joined later". From then on the node stands where this page saw it.
   */
  function capture() {
    if (waiting.size === 0) return;
    for (const [id, place] of Object.entries(page?.places() ?? {})) {
      if (nodes.has(id)) continue;
      nodes.set(id, inside(place));
      enqueue(id, { do: "keep", at: inside(place) });
    }
  }

  function schedule() {
    cancel?.();
    if (waiting.size === 0) dueAt = Infinity;
    if (underWay || dueAt === Infinity) return;
    const startAt = Math.max(dueAt, startedAt + LIST_GAP_MS, blockedUntil);
    cancel = after(Math.max(0, startAt - now()), () => void start());
  }

  /** Takes the next list out of what waits. */
  function take() {
    const list = new Map<string, Waiting>();
    let bytes = bytesOf({ projectId, changes: [] }) - 1; // each change but the first has a comma
    for (const [id, change] of [...waiting].sort(([, a], [, b]) => ORDER[a.do] - ORDER[b.do])) {
      bytes += bytesOf({ ...change, id }) + 1;
      if (list.size === BOARD_CHANGES_MAX || bytes > LIST_MAX_BYTES) break;
      list.set(id, change);
      waiting.delete(id);
      if (change.do === "add") tried.add(id);
    }
    return list;
  }

  /** Puts a list that did not arrive back under what waits. */
  function putBack(list: Map<string, Waiting>) {
    const newer = waiting;
    waiting = new Map(list);
    for (const [id, change] of newer) enqueue(id, change);
  }

  /** A list is stored, but for what was refused. Gives what the server does not have. */
  function settle(list: Map<string, Waiting>, refused: BoardAnswer["refused"]) {
    const reasons = new Map(refused.map(({ id, why }) => [id, why]));
    const lost: (LostNote | LostLink)[] = [];
    for (const [id, change] of list) {
      const why = reasons.get(id);
      const newer = waiting.get(id);
      const note = notes.get(id);
      if (change.do === "link" || change.do === "unlink") {
        // Whatever the reason, a refused link is off the board. With a newer change of it, the person
        // has taken it away meanwhile, or that one brings the answer.
        if (!why || newer || change.do === "unlink") continue;
        links.delete(id as BoardLinkId);
        lost.push({ id: id as BoardLinkId, do: "link", why, stays: false });
        continue;
      }
      if (why === "invalid") {
        waiting.delete(id);
        aside.set(id, change);
        if (newer) enqueue(id, newer);
        continue;
      }
      // A node that this app does not know stays where it is, and has its place on this page.
      if (!note || (why && why !== "gone" && why !== "full")) continue;
      if (!why) {
        note.stored = change.text ?? note.stored;
        continue;
      }
      // Removed or put back by the person meanwhile: that stands, and nobody has to be told.
      if (!note.on || newer?.do === "restore") continue;
      const stays = note.text.trim() !== "" && note.text !== note.stored;
      waiting.delete(id);
      note.on = stays;
      note.lost = why;
      lost.push({ id, do: change.do, why, stays });
    }
    return lost;
  }

  async function start(leaving = false) {
    cancel?.();
    capture();
    const list = take();
    if (list.size === 0) return;
    const rest = waiting.size > 0;
    const stop = new AbortController();
    const mine = (underWay = { list, stop });
    startedAt = now();
    dueAt = Infinity;
    changed();

    after(LIST_TIME_MS, () => stop.abort()); // does nothing once the list has its answer
    const response = await fetchWithRetry(
      "/api/board",
      {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": key() },
        body: JSON.stringify({
          projectId,
          changes: [...list].map(([id, change]) => ({ ...change, id })),
        }),
        signal: stop.signal,
        keepalive: leaving,
      },
      deps,
    ).catch(() => null);
    const answer = response?.ok
      ? boardAnswerSchema.safeParse(await response.json().catch(() => null))
      : null;
    if (underWay !== mine) return; // `hide` stopped it and has its changes

    underWay = null;
    failed = false;
    let lost: (LostNote | LostLink)[] = [];
    if (answer?.success) {
      lost = settle(list, answer.data.refused);
    } else if (response?.status === 422) {
      malformed = true;
    } else {
      failed = true;
      putBack(list);
      const wait = response?.status === 429 ? response.headers.get("retry-after") : null;
      if (wait !== null && /^\d+$/.test(wait)) {
        blockedUntil = now() + Number(wait) * 1_000;
        dueAt = 0;
      }
    }
    if (rest && !failed) dueAt = 0;
    schedule();
    changed();
    if (lost.length > 0) page?.lost(lost);
  }

  return {
    snapshot: () => (shown ??= draw()),
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    attach(next) {
      page = next;
      return () => {
        if (page === next) page = undefined;
      };
    },
    apply(changes) {
      for (const change of changes) hold(change);
      dueAt = 0;
      capture();
      schedule();
      changed();
    },
    write(id, text) {
      if (notes.get(id)?.text === noteText(text)) return;
      hold({ do: "set", id, text });
      if (dueAt !== 0) dueAt = now() + WRITE_PAUSE_MS;
      schedule();
      changed();
    },
    send() {
      blockedUntil = 0;
      dueAt = 0;
      schedule();
    },
    hide() {
      if (underWay) {
        underWay.stop.abort();
        putBack(underWay.list);
      }
      void start(true);
    },
  };
}

const queues = new Map<string, BoardQueue>();

/**
 * The queue of a project in this tab, for as long as the tab lives: neither a refresh nor the Back
 * button brings in an older board. On the server nothing is kept, as all people share one process.
 */
export function boardQueueOf(
  projectId: string,
  board: readonly BoardItem[],
  links: readonly BoardLink[],
): BoardQueue {
  if (typeof window === "undefined") return createBoardQueue(projectId, board, links);
  const queue = queues.get(projectId) ?? createBoardQueue(projectId, board, links);
  queues.set(projectId, queue);
  return queue;
}
