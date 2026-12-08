import {
  COLOR_KNOWLEDGE,
  COLOR_RULES,
  PALETTE_ROLES,
  type KnowledgeEntry,
} from "@orivilo/intent-engine";
import { oriviloPalette } from "./knowledge-palettes.data";

/**
 * What page 2 shows (ORV-317 `knowledge-page-source-1`): the entries of `COLOR_KNOWLEDGE` in their
 * order, and for each the rules and the palette roles that cite it. Nothing is typed here; the
 * engine has no helper for where an entry is used, so this module works it out when the page
 * renders, from `COLOR_RULES` and ORIVILO's palette (the palette page 1 shows first).
 */

/** One entry of the page: the entry as the code holds it and where it is used. */
export type EntryRow = {
  entry: KnowledgeEntry;
  /** The ids of the rules whose `because` holds the entry, in the order of `COLOR_RULES`. */
  rules: string[];
  /** The role paths of ORIVILO's palette that cite the entry: the roles in `PALETTE_ROLES` order, then the contract roles. */
  roles: string[];
};

/** The rules and the roles that cite one entry id. */
export function whereUsed(id: string): Pick<EntryRow, "rules" | "roles"> {
  const palette = oriviloPalette();
  return {
    rules: COLOR_RULES.filter((rule) => rule.because.includes(id)).map((rule) => rule.id),
    roles: [
      ...PALETTE_ROLES.filter((path) => palette.roles[path]?.because.includes(id) === true),
      ...Object.entries(palette.contractRoles)
        .filter(([, role]) => role.because.includes(id))
        .map(([path]) => path),
    ],
  };
}

/** One row per entry, in the given order; the follow-the-code test passes one more entry. */
export function entryRows(entries: readonly KnowledgeEntry[] = COLOR_KNOWLEDGE): EntryRow[] {
  return entries.map((entry) => ({ entry, ...whereUsed(entry.id) }));
}
