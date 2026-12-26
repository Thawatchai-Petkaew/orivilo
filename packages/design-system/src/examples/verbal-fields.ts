import {
  checkEntry,
  type EntryProblem,
  type EntryRequest,
  type FoundationNode,
  VERBAL_KEPT,
  VERBAL_SAMPLE_KEYS,
} from "@orivilo/intent-engine";
import { editorDone, NO_PROJECT } from "./foundation-parts";

/**
 * What a part of the brand words holds as fields (ORV-376 design 3.3), and the entry they become.
 * Pure: the view draws them and the board holds them, so typed text outlives the step.
 */

export type VerbalNode = Extract<FoundationNode, { id: "verbal" }>;
export type VerbalPart = VerbalNode["parts"][number];
export type VerbalPartId = VerbalPart["id"];
type ViewWords = NonNullable<VerbalPart["words"]>;
export type SampleKey = (typeof VERBAL_SAMPLE_KEYS)[number];

export type ValueRow = { key: number; title: string; line: string };
export type MessageRow = { key: number; text: string };
export type VoiceLine = { word: string; sounds: string; avoid: string };

export type VerbalFields =
  | { part: "vision"; vision: string; mission: string }
  | { part: "values"; rows: ValueRow[] }
  | { part: "voice"; samples: Record<SampleKey, string>; lines: VoiceLine[] }
  | { part: "messages"; rows: MessageRow[] };

/** The typed text of one part. `from` and `sent` tell a save that landed (`verbalHeld`). */
export type VerbalPartEditor = {
  fields: VerbalFields;
  /** The draft that filled the fields, sent with the save. */
  draft?: string | undefined;
  from?: string | undefined;
  sent?: boolean | undefined;
};

/** The words of the view by part; the view's own type says nothing of which part holds which. */
export const wordsOf = (words: ViewWords) => ({
  sentences: "vision" in words || "mission" in words ? words : {},
  values: "values" in words ? words.values : [],
  voice: "samples" in words ? words : null,
  messages: "messages" in words ? words.messages : [],
});

/** The person's stored words of a part: only a save of the part changes them. */
export const savedSignature = (part: VerbalPart): string | undefined =>
  part.by === "person" ? JSON.stringify([part.label?.label, part.words]) : undefined;

/** A part as one string: it changes when anything the screen shows of it does. */
export const partSignature = (part: VerbalPart): string =>
  JSON.stringify([part.by, part.is, part.label?.label, part.words]);

/** The editor of the brand words as the board holds it. */
export type VerbalEditor = {
  node: "verbal";
  parts: Partial<Record<VerbalPartId, VerbalPartEditor>>;
  active: VerbalPartId | null;
};

/**
 * Whether the save of the part that was asked came back refused: as a failure, or as problems of its
 * fields.
 */
export const saveRefused = (
  outcome: { failure?: unknown; problems?: readonly EntryProblem[] | null | undefined } | undefined,
  asked: VerbalPartId | null,
  part: VerbalPartId,
): boolean =>
  asked === part && (outcome?.failure !== undefined || (outcome?.problems?.length ?? 0) > 0);

/**
 * The editor without the parts whose typed text was saved, and null when none is left. A save
 * landed when the person's stored words changed, or when the part is theirs and holds what was
 * typed ("still right"). A source or a draft that changes drops nothing: a refused save may stand
 * behind it (design 3.3). A refused save is no longer on its way (`sent` is cleared), so words stored
 * later from elsewhere are not read as it landing.
 */
export function verbalHeld(
  node: VerbalNode,
  editor: VerbalEditor,
  refused: (part: VerbalPartId) => boolean,
): VerbalEditor | null {
  const done = node.parts
    .filter((part) => {
      const entry = editor.parts[part.id];
      if (entry === undefined) return false;
      const failed = refused(part.id);
      if (editorDone(entry, savedSignature(part) ?? null, failed)) return true;
      return (
        entry.sent === true &&
        !failed &&
        part.is === "person" &&
        sentWords(entry.fields) === sentWords(fieldsOf(part.id, part.words, []))
      );
    })
    .map((part) => part.id);
  const back = node.parts.filter((part) => editor.parts[part.id]?.sent && refused(part.id));
  if (done.length === 0 && back.length === 0) return editor;
  const parts: VerbalEditor["parts"] = Object.fromEntries(
    Object.entries(editor.parts).filter(([id]) => !(done as string[]).includes(id)),
  );
  for (const { id } of back) {
    const entry = parts[id];
    if (entry) parts[id] = { ...entry, sent: false };
  }
  const active = editor.active !== null && done.includes(editor.active) ? null : editor.active;
  return Object.keys(parts).length === 0 ? null : { node: "verbal", parts, active };
}

/**
 * The most lines of the voice: one for each word of the personality as it stands, with what was
 * saved under it, then saved lines of other words while there is room.
 */
function linesOf(saved: readonly VoiceLine[], words: readonly string[]): VoiceLine[] {
  const standing = words.map(
    (word) => saved.find((line) => line.word === word) ?? { word, sounds: "", avoid: "" },
  );
  const others = saved.filter((line) => !words.includes(line.word));
  return [...standing, ...others].slice(0, VERBAL_KEPT.lines).map((line) => ({ ...line }));
}

/** The fields of a part, filled with what stood there; `voiceWords` are the personality's. */
export function fieldsOf(
  id: VerbalPartId,
  words: ViewWords | null,
  voiceWords: readonly string[],
): VerbalFields {
  const held = words === null ? null : wordsOf(words);
  switch (id) {
    case "vision": {
      const { vision, mission } = (held?.sentences ?? {}) as { vision?: string; mission?: string };
      return { part: id, vision: vision ?? "", mission: mission ?? "" };
    }
    case "values": {
      const rows = held?.values.map(({ title, line }, key) => ({ key, title, line })) ?? [];
      while (rows.length < VERBAL_KEPT.values.min)
        rows.push({ key: rows.length, title: "", line: "" });
      return { part: id, rows };
    }
    case "voice": {
      const samples = Object.fromEntries(
        VERBAL_SAMPLE_KEYS.map((key) => [key, held?.voice?.samples[key] ?? ""]),
      ) as Record<SampleKey, string>;
      return { part: id, samples, lines: linesOf(held?.voice?.lines ?? [], voiceWords) };
    }
    case "messages": {
      const rows = held?.messages.map(({ text }, key) => ({ key, text })) ?? [];
      while (rows.length < VERBAL_KEPT.messages.min) rows.push({ key: rows.length, text: "" });
      return { part: id, rows };
    }
  }
}

/** A word of the personality with nothing written under it is no line. */
const written = (lines: readonly VoiceLine[]) =>
  lines
    .map((line, at) => ({ line, at }))
    .filter(({ line }) => `${line.sounds}${line.avoid}`.trim());

/** The words as they are sent: a draft's quotes stay with the server. */
export function payloadOf(fields: VerbalFields, draft: string | undefined): EntryRequest {
  const ref = draft === undefined ? {} : { draft: { id: draft } };
  const request = (node: string, payload: object) =>
    ({
      node,
      kind: "given",
      payload: { ...payload, ...ref },
      // The four requests differ only in the node and the words, which `checkEntry` proves.
    }) as EntryRequest;
  switch (fields.part) {
    case "vision":
      return request("verbal-vision", { vision: fields.vision, mission: fields.mission });
    case "values":
      return request("verbal-values", {
        values: fields.rows.map(({ title, line }) => ({ title, line })),
      });
    case "voice":
      return request("verbal-voice", {
        samples: fields.samples,
        lines: written(fields.lines).map(({ line }) => line),
      });
    case "messages":
      return request("verbal-messages", { messages: fields.rows.map(({ text }) => ({ text })) });
  }
}

/** The words as the server reads them (trimmed), for comparing; null where it would refuse them. */
export function sentWords(fields: VerbalFields): string | null {
  const checked = checkEntry({ projectId: NO_PROJECT, ...payloadOf(fields, undefined) });
  return checked.ok ? JSON.stringify(checked.entry.payload) : null;
}

/**
 * The entry the fields make, or what is wrong with them, by the path of the field on screen: a line
 * of the voice by its own place, and a part with no sentence on its first field.
 */
export function checkFields(
  fields: VerbalFields,
  draft: string | undefined,
): { ok: true; request: EntryRequest } | { ok: false; problems: EntryProblem[] } {
  if (fields.part === "vision" && `${fields.vision}${fields.mission}`.trim() === "")
    return { ok: false, problems: [{ path: "payload.vision", kind: "required" }] };
  if (fields.part === "voice" && Object.values(fields.samples).join("").trim() === "")
    return { ok: false, problems: [{ path: "payload.samples.hello", kind: "required" }] };
  const request = payloadOf(fields, draft);
  const checked = checkEntry({ projectId: NO_PROJECT, ...request });
  if (checked.ok) return { ok: true, request };
  const lines = fields.part === "voice" ? written(fields.lines) : [];
  return {
    ok: false,
    problems: checked.problems.map((problem) => ({
      ...problem,
      path: problem.path.replace(
        /^payload\.lines\.(\d+)\./,
        (_, n: string) => `payload.lines.${lines[Number(n)]?.at ?? n}.`,
      ),
    })),
  };
}
