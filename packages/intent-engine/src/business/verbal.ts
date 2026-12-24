import { fingerprintOf } from "../resolver";
import {
  draftedWords,
  sameVerbalWords,
  verbalOnSchema,
  verbalTextsOf,
  verbalWordsOf,
  WORKING_NAME_MAX,
  type NewestByNode,
  type VerbalOn,
  type VerbalWords,
} from "./foundation";
import type { IntakeAnswers } from "./intake";
import { givenAnswers } from "./reading";
import { colourBasisNow, colourMoved } from "./standing";
import type { StoredBrandDraft } from "./brand-draft";
import type { SourceStatus } from "./color-draft";
import { VERBAL_PARTS, type StoredVerbalDraft, type VerbalPartId } from "./verbal-draft";

/**
 * What the brand words rest on, when they are out of date and the four parts with their state
 * (ORV-376 tech notes sections 6 and 7). One function, `verbalMoved`, answers for the read, the
 * door and the marks. Pure, no AI.
 */

/** The brand's name now: the saved one, else the project's from the form when it fits. */
export function verbalNameNow(
  newest: NewestByNode,
  projectName: string,
): { status: SourceStatus; text: string } | null {
  if (newest.name !== null) return { status: "agreed", text: newest.name.payload.name };
  const fits = projectName.length >= 1 && projectName.length <= WORKING_NAME_MAX;
  return fits ? { status: "draft", text: projectName } : null;
}

/** What a draft and an entry made now record: the values alone, without their status. */
export function verbalBasisNow(
  intake: IntakeAnswers,
  projectName: string,
  positioning: string | null,
  newest: NewestByNode,
  brandDraft: StoredBrandDraft | null,
): VerbalOn {
  return {
    answers: fingerprintOf(givenAnswers(intake)),
    name: verbalNameNow(newest, projectName)?.text ?? null,
    ...colourBasisNow(positioning, newest, brandDraft),
  };
}

/**
 * Whether words that rested on `on` are out of date. The answers and the colour's three sources
 * count as they are; the name counts only where the old name stands in one of the texts, so a name
 * saved for the first time never marks words it is not in.
 */
export function verbalMoved(on: VerbalOn, now: VerbalOn, texts: readonly string[]): boolean {
  const { name } = on;
  return (
    on.answers !== now.answers ||
    colourMoved(on, now) ||
    (name !== null && name !== now.name && texts.some((text) => text.includes(name)))
  );
}

export function verbalDraftMoved(draft: StoredVerbalDraft, now: VerbalOn): boolean {
  return verbalMoved(draft.brand.on, now, draft.options.flatMap(verbalTextsOf));
}

/** Every text of a stored `options` value, whatever its shape, but for the owner's quoted words. */
function rawTexts(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, held]) => (key === "quotes" ? [] : rawTexts(held)));
}

/**
 * Whether a stored row rests on what holds now. Asked of the raw columns, so a row that no longer
 * parses as a draft still counts.
 */
export function verbalRowRestsOn(brand: unknown, options: unknown, now: VerbalOn): boolean {
  // A record may hold the texts of other nodes beside the basis; they move nothing.
  const on = verbalOnSchema.loose().safeParse((brand as { on?: unknown } | null)?.on);
  return on.success && !verbalMoved(on.data, now, rawTexts(options));
}

export type VerbalPartState = {
  id: VerbalPartId;
  is: "person" | "changed" | "draft" | "none";
  by: "person" | "ai" | null;
  /** The person's words, else the draft's, else null. */
  words: VerbalWords | null;
  /** The words of the draft at hand, only where the person holds others: to pick or to leave. */
  drafted: VerbalWords | null;
};

/** The four parts, always, in page order. */
export function verbalPartsOf(
  newest: NewestByNode,
  draft: StoredVerbalDraft | null,
  now: VerbalOn,
): VerbalPartState[] {
  return VERBAL_PARTS.map((id) => {
    const node = `verbal-${id}` as const;
    const offered = draftedWords(draft, node) ?? null;
    const entry = newest[node];
    if (entry !== null) {
      const { on } = entry.payload;
      const words = verbalWordsOf(entry.payload, "draft", "on");
      return {
        id,
        is: verbalMoved(on, now, verbalTextsOf(words)) ? "changed" : "person",
        by: "person",
        words,
        drafted: offered !== null && !sameVerbalWords(words, offered) ? offered : null,
      };
    }
    if (offered === null || draft === null) {
      return { id, is: "none", by: null, words: null, drafted: null };
    }
    return {
      id,
      is: verbalMoved(draft.brand.on, now, verbalTextsOf(offered)) ? "changed" : "draft",
      by: "ai",
      words: offered,
      drafted: null,
    };
  });
}
