import { z } from "zod";
import { fetchWithRetry, type RetryDeps } from "./retry";

/**
 * The files a person put on the board, until the server holds them (ORV-383 tech notes section 7). One
 * is sent at a time. A file that is not stored yet is in no save of the board, so this also says what
 * the board has to save for it afterwards. Nothing here outlives the tab: after a reload a file that
 * was not stored is gone.
 */

/** Whole board pixels inside the board's range, as every place on the board. */
export interface Place {
  x: number;
  y: number;
}

/** Why a file is not stored. `too-large` and `unreadable` are about the file: it gets them every time. */
export type UploadProblem =
  | "signed-out"
  | "forbidden"
  | "not-found"
  | "full"
  | "too-large"
  | "unreadable"
  | "rate-limited"
  | "network"
  | "failed";

type UploadState =
  | { state: "waiting" }
  | { state: "sending" }
  | { state: "stored"; width: number; height: number; bytes: number }
  // `retryAfter` comes with `rate-limited`, in seconds, when the server names a wait.
  | { state: "failed"; reason: UploadProblem; retryAfter?: number };

/** One file as the page draws it. `name` is the file's own, for the page alone: it is never sent. */
export type PictureUpload = Readonly<{ id: string; name: string; at: Place } & UploadState>;

/** What the board saves for a file that the server has seen. */
export type PictureChange =
  | { do: "set"; id: string; at: Place }
  | { do: "remove"; id: string }
  | { do: "restore"; id: string; at: Place; picture: true };

/**
 * What the page can do with its files. Each press answers false when the id is none of them: then it is
 * a picture that came with the board, and the board's own save has it.
 */
export interface PictureUploads {
  /** The files on the board in the order they came. The same list for as long as nothing changes. */
  list(): readonly PictureUpload[];
  /** Puts a file on the board and sends it when its turn comes. Answers with its id. */
  add(file: File, at: Place): string;
  move(id: string, at: Place): boolean;
  /** Off the board, also by undo. A request on its way is not stopped: the server may finish it. */
  takeAway(id: string): boolean;
  /** Back on the board, by undo or redo. */
  putBack(id: string): boolean;
  tryAgain(id: string): boolean;
}

const PROBLEMS: Readonly<Record<number, UploadProblem>> = {
  401: "signed-out",
  403: "forbidden",
  404: "not-found",
  409: "full",
  413: "too-large",
  422: "unreadable",
  429: "rate-limited",
};

const count = z.number().int().positive();
const answerSchema = z.object({ width: count, height: count, bytes: count });

/** What an answer of the server means for the file. */
async function stateOf(response: Response): Promise<UploadState> {
  if (response.ok) {
    const made = answerSchema.safeParse(await response.json().catch(() => null));
    return made.success ? { state: "stored", ...made.data } : { state: "failed", reason: "failed" };
  }
  const reason = PROBLEMS[response.status] ?? "failed";
  const wait = response.headers.get("retry-after") ?? "";
  return reason === "rate-limited" && /^\d+$/.test(wait)
    ? { state: "failed", reason, retryAfter: Number(wait) }
    : { state: "failed", reason };
}

interface Entry {
  file: File;
  /** What the page sees. Replaced at every change, never changed. */
  upload: PictureUpload;
  /** Ids it had before. The page may still know it by one of them. */
  former: string[];
  /** It got a new id since the last press: a second 404 is the answer. */
  renamed: boolean;
  /** Taken off the board. */
  away: boolean;
  /** It was sent under its id, so the server may hold a picture, whatever it answered. */
  sent: boolean;
  /** It was moved since, so that picture may stand somewhere else. */
  moved: boolean;
  /** The board was told to remove that picture. */
  removed: boolean;
}

export function pictureUploads(
  options: {
    projectId: string;
    /** Gets the new list after every change. */
    changed: (uploads: readonly PictureUpload[]) => void;
    /** Gets what the board has to save now. */
    save: (change: PictureChange) => void;
    newId?: () => string;
  } & Partial<RetryDeps>,
): PictureUploads {
  const { projectId, changed, save, newId = () => crypto.randomUUID(), ...deps } = options;
  const entries: Entry[] = [];
  let list: readonly PictureUpload[] = [];
  let busy = false;

  const tell = () => {
    list = entries.filter((one) => !one.away).map((one) => one.upload);
    changed(list);
  };

  /** Brings the server's picture in line with the board, once no request for it is on its way. */
  const settle = (entry: Entry) => {
    const { id, at, state } = entry.upload;
    if (!entry.sent || state === "sending") return;
    if (entry.away) {
      if (!entry.removed) save({ do: "remove", id });
      entry.removed = true;
    } else if (state === "stored") {
      if (entry.removed) save({ do: "restore", id, at, picture: true });
      else if (entry.moved) save({ do: "set", id, at });
      entry.removed = false;
      entry.moved = false;
    }
  };

  const send = async (entry: Entry) => {
    const { id, name, at } = entry.upload;
    entry.sent = true;
    entry.upload = { id, name, at, state: "sending" };
    tell();
    // The id is the key as well: the server does the same for the same id, however often it comes.
    const response = await fetchWithRetry(
      `/api/board-pictures/${projectId}/${id}?x=${at.x}&y=${at.y}`,
      { method: "PUT", headers: { "idempotency-key": id }, body: entry.file },
      deps,
    ).catch(() => null);
    if (response?.status === 404 && !entry.renamed) {
      // The server is deleting what it held under this id. The file goes once more, as a new one.
      entry.former.push(id);
      entry.renamed = true;
      entry.sent = entry.moved = entry.removed = false;
      entry.upload = { id: newId(), name, at: entry.upload.at, state: "waiting" };
      tell();
      return;
    }
    const state: UploadState = response
      ? await stateOf(response)
      : { state: "failed", reason: "network" };
    entry.upload = { id, name, at: entry.upload.at, ...state };
    tell();
    settle(entry);
  };

  const run = async () => {
    if (busy) return;
    busy = true;
    const next = () => entries.find((one) => !one.away && one.upload.state === "waiting");
    for (let entry = next(); entry; entry = next()) await send(entry);
    busy = false;
  };

  const press = (id: string, act: (entry: Entry) => void): boolean => {
    const entry = entries.find((one) => one.upload.id === id || one.former.includes(id));
    if (!entry) return false;
    act(entry);
    tell();
    settle(entry);
    void run();
    return true;
  };

  return {
    list: () => list,
    add(file, at) {
      const id = newId();
      entries.push({
        file,
        upload: { id, name: file.name, at, state: "waiting" },
        former: [],
        renamed: false,
        away: false,
        sent: false,
        moved: false,
        removed: false,
      });
      tell();
      void run();
      return id;
    },
    move: (id, at) =>
      press(id, (entry) => {
        entry.upload = { ...entry.upload, at };
        entry.moved = entry.sent;
      }),
    takeAway: (id) =>
      press(id, (entry) => {
        entry.away = true;
      }),
    putBack: (id) =>
      press(id, (entry) => {
        entry.away = false;
      }),
    tryAgain: (id) =>
      press(id, (entry) => {
        if (entry.upload.state !== "failed") return;
        const { id, name, at } = entry.upload;
        entry.upload = { id, name, at, state: "waiting" };
        entry.renamed = false;
      }),
  };
}
