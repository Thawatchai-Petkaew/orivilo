/**
 * The links between the knowledge pages (ORV-317 `knowledge-page-links-1`, design E9), shared by
 * page 1 (palettes), page 2 (entries) and page 3 (node map).
 *
 * A link from one page to another is an `a` that opens the target story in the Storybook manager,
 * in the top window. The address starts with `./`: a story renders in `iframe.html`, so a bare
 * `?path=` would reload the frame itself, while `./?path=` resolves to the manager beside it.
 */

/**
 * The link form of every knowledge page: a plain `a`, never the Button. The 4 px inside the box and
 * the 4 px pulled back outside keep the text on the column's edge and give the global focus line
 * room. A row adds its wrap mode (`wrap-break-word` for ids, `wrap-anywhere` for a URL).
 */
export const KNOWLEDGE_LINK =
  "-mx-1 inline-block rounded-check px-1 py-1 text-text-link underline-offset-4 hover:text-text-link-hover hover:underline";

/** Page 1's `Default` story: the target of every link to the palettes, in every build. */
export const PALETTES_STORY_ID = "examples-knowledge-colour-palettes--default";

/** Page 2's `Default` story: the story a link from page 1 opens, with the entry as its arg. */
export const ENTRIES_STORY_ID = "examples-knowledge-knowledge-entries--default";

/** The address of a story in the manager, with the story's args when it has any. */
export function storyAddress(storyId: string, args?: Record<string, string>): string {
  const pairs = Object.entries(args ?? {}).map(([key, value]) => `${key}:${value}`);
  return `./?path=/story/${storyId}${pairs.length === 0 ? "" : `&args=${pairs.join(";")}`}`;
}

/**
 * An entry id in the form Storybook accepts in the address. Storybook refuses any arg value that
 * holds a character other than a letter, a digit, a space, `_` or `-` (`parseArgsParam`), and an
 * id holds a dot (`color.audit-the-category`). A knowledge id never holds `_` (its slug pattern is
 * lowercase letters, digits, `.` and `-`), so each dot becomes `_` and the form is reversible.
 */
export const entryArg = (id: string): string => id.replaceAll(".", "_");

/** Page 1's `Default` story: the target of the where-used links of page 2 and of page 3's link. */
export const palettesAddress = (): string => storyAddress(PALETTES_STORY_ID);

/** Page 2's `Default` story with `entry` set to the entry's id in the form of `entryArg`. */
export const entryAddress = (id: string): string =>
  storyAddress(ENTRIES_STORY_ID, { entry: entryArg(id) });
