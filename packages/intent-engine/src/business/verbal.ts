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
import {
  VERBAL_PARTS,
  verbalDraftSchema,
  type StoredVerbalDraft,
  type VerbalPartId,
} from "./verbal-draft";
import { nameSpans, withoutName } from "./verbal-name";
import { verbalSpelled } from "./verbal-spelling";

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
  const answers = givenAnswers(intake);
  return {
    answers: fingerprintOf(answers),
    name: verbalNameNow(newest, projectName)?.text ?? null,
    ...colourBasisNow(positioning, newest, brandDraft),
  };
}

/**
 * Whether words that rested on `on` are out of date. The answers and the colour's three sources
 * count as they are; the name counts only where the old name stands in one of the texts (a Latin one
 * as a whole word), so a name saved for the first time never marks words it is not in. A new name
 * that holds the old one is taken out first, so words that already hold it are not marked.
 */
export function verbalMoved(on: VerbalOn, now: VerbalOn, texts: readonly string[]): boolean {
  const { name } = on;
  const next = now.name;
  const holdsOld = (text: string) => {
    const newHoldsOld = next !== null && verbalSpelled(next).includes(verbalSpelled(name ?? ""));
    return nameSpans(newHoldsOld ? withoutName(text, next) : text, name ?? "").length > 0;
  };
  return (
    on.answers !== now.answers ||
    colourMoved(on, now) ||
    (name !== null && name !== next && texts.some(holdsOld))
  );
}

export function verbalDraftMoved(draft: StoredVerbalDraft, now: VerbalOn): boolean {
  return verbalMoved(draft.brand.on, now, draft.options.flatMap(verbalTextsOf));
}

const readable = verbalDraftSchema.pick({ options: true, brand: true });

/**
 * Whether a stored row rests on what holds now. Asked of the raw columns, so a row that no longer
 * parses as a draft still counts. Such a row holds no text to search, and the name is part of the
 * key it holds, so any other name moves it.
 */
export function verbalRowRestsOn(brand: unknown, options: unknown, now: VerbalOn): boolean {
  const draft = readable.safeParse({ brand, options });
  if (draft.success) {
    return !verbalMoved(draft.data.brand.on, now, draft.data.options.flatMap(verbalTextsOf));
  }
  // A record may hold the texts of other nodes beside the basis; they move nothing.
  const on = verbalOnSchema.loose().safeParse((brand as { on?: unknown } | null)?.on);
  return on.success && on.data.name === now.name && !verbalMoved(on.data, now, []);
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

/**
 * What a person's words rest on. Words written with no draft rest only on the sources that were
 * there when they were saved: one that was missing or skipped then never marks them.
 */
function restedOn({ on, draft }: { on: VerbalOn; draft?: unknown }, now: VerbalOn): VerbalOn {
  if (draft !== undefined) return on;
  return {
    ...on,
    positioning: on.positioning ?? now.positioning,
    personality: on.personality ?? now.personality,
    coreIdea: on.coreIdea ?? now.coreIdea,
  };
}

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
    // The draft's words are out of date by what that draft rested on.
    const stale =
      draft !== null && offered !== null
        ? verbalMoved(draft.brand.on, now, verbalTextsOf(offered))
        : false;
    if (entry !== null) {
      const words = verbalWordsOf(entry.payload, "draft", "on");
      return {
        id,
        is: verbalMoved(restedOn(entry.payload, now), now, verbalTextsOf(words))
          ? "changed"
          : "person",
        by: "person",
        words,
        drafted: offered !== null && !stale && !sameVerbalWords(words, offered) ? offered : null,
      };
    }
    if (offered === null || draft === null) {
      return { id, is: "none", by: null, words: null, drafted: null };
    }
    return {
      id,
      is: stale ? "changed" : "draft",
      by: "ai",
      words: offered,
      drafted: null,
    };
  });
}
