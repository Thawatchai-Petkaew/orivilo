import {
  COLOR_KNOWLEDGE,
  COLOR_RULES,
  PALETTE_ROLES,
  type KnowledgeEntry,
} from "@orivilo/intent-engine";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";
import type { Locale } from "../i18n/locale";
import { messagesFor } from "../i18n/messages/index";
import { expectGround, expectNoGlyphClip } from "../testing/visual-asserts";
import { expectFitsAt360, textOf } from "./business-story-helpers";
import { KnowledgeEntries } from "./knowledge-entries";
import { expectHaloClearOfInk } from "./knowledge-halo";
import { entryArg, PALETTES_STORY_ID } from "./knowledge-links";
import { oriviloPalette } from "./knowledge-palettes.data";

/**
 * The knowledge entries page (ORV-317 page 2). Every value on it is read from the colour node's
 * `COLOR_KNOWLEDGE` when the story renders, so each play compares what the page shows with what the
 * engine gives, never with a value typed here. A play asserts a few named elements; the unit test
 * `knowledge-entries.test.ts` covers every entry in both languages.
 */
const meta = {
  title: "Examples/Knowledge: Knowledge entries",
  component: KnowledgeEntries,
  // `entry` is set from the address of a link on page 1, so the story must declare it, and with its
  // type: the docgen types the prop as a union, and Storybook drops a URL arg whose type is a union
  // (it keeps `string`, `number`, `boolean`, `enum`), so the address would open page 2 at its top.
  argTypes: { entry: { control: "text", type: { name: "string", required: false } } },
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "The colour node's knowledge entries as the engine's code holds them, and where each is used: the rules and the palette roles of ORIVILO's palette that cite it. The page is computed from that code by fixed rules; no AI model is called, and nothing on it is a recommendation for any brand.",
      },
    },
  },
} satisfies Meta<typeof KnowledgeEntries>;

export default meta;
type Story = StoryObj<typeof meta>;

// ----- helpers -----

const FIRST = COLOR_KNOWLEDGE[0] as KnowledgeEntry;
const LAST = COLOR_KNOWLEDGE[COLOR_KNOWLEDGE.length - 1] as KnowledgeEntry;

const tileOf = (root: ParentNode, id: string) =>
  root.querySelector<HTMLElement>(`[data-entry="${id}"]`) as HTMLElement;
const part = (root: ParentNode, selector: string) =>
  root.querySelector<HTMLElement>(selector) as HTMLElement;

/** The title, the note, and the first and the last entry's id, kind word and statement. */
async function expectFirstView(canvasElement: HTMLElement, locale: Locale) {
  const t = messagesFor(locale).knowledgeEntries;
  const title = within(canvasElement).getByRole("heading", { level: 1 });
  await expect(textOf(title)).toBe(t.title);
  await expect(textOf(part(title.parentElement as HTMLElement, "p"))).toBe(t.note);
  const tiles = [...canvasElement.querySelectorAll<HTMLElement>("[data-entry]")];
  await expect(tiles[0]).toBe(tileOf(canvasElement, FIRST.id));
  await expect(tiles[tiles.length - 1]).toBe(tileOf(canvasElement, LAST.id));
  for (const entry of [FIRST, LAST]) {
    const tile = tileOf(canvasElement, entry.id);
    await expect(textOf(part(tile, "h2"))).toBe(entry.id);
    await expect(textOf(part(tile, "dd"))).toBe(t.kindWords[entry.kind]);
    await expect(textOf(part(tile, "[data-statement]"))).toBe(entry.statement[locale]);
  }
}

/** The entries whose where-used lists a play reads, found from the engine's lists. */
function citedBy(id: string) {
  const palette = oriviloPalette();
  return {
    rules: COLOR_RULES.filter((rule) => rule.because.includes(id)).map((rule) => rule.id),
    roles: [
      ...PALETTE_ROLES.filter((path) => palette.roles[path]?.because.includes(id) === true),
      ...Object.keys(palette.contractRoles).filter((path) =>
        palette.contractRoles[path]?.because.includes(id),
      ),
    ],
  };
}

/**
 * Design E9 (the ink rule) on this page: the first where-used id of an entry stands 12 px under its
 * term, and a source's URL link 12 px under the meta line above it (a margin or padding of 8 px
 * above the link's own 4 px), both lines that can hold Thai; the last rule id stands 16 px over the
 * roles term, and a source link 16 px over the next source's title (places 9 and 11); with keyboard
 * focus on each, the halo stays clear of the ink of that line.
 */
async function expectEntryHalos(canvasElement: HTMLElement) {
  const idList = part(canvasElement, "[data-where-used] [data-rules]");
  const term = idList.previousElementSibling as HTMLElement;
  const first = part(idList, "a");
  await expect(getComputedStyle(part(idList, "ul")).paddingTop).toBe("8px");
  const idTop = first.getBoundingClientRect().top + parseFloat(getComputedStyle(first).paddingTop);
  await expect(idTop - term.getBoundingClientRect().bottom).toBeCloseTo(12, 0);
  await expectHaloClearOfInk(
    first,
    { over: { line: term, holds: "thai" } },
    "where-used id under its term",
  );
  const sourceLink = part(canvasElement, "[data-source-link]");
  const meta = sourceLink.previousElementSibling as HTMLElement;
  await expect(getComputedStyle(sourceLink).marginTop).toBe("8px");
  const linkTop =
    sourceLink.getBoundingClientRect().top + parseFloat(getComputedStyle(sourceLink).paddingTop);
  await expect(linkTop - meta.getBoundingClientRect().bottom).toBeCloseTo(12, 0);
  await expectHaloClearOfInk(
    sourceLink,
    { over: { line: meta, holds: "thai" } },
    "source link under its meta line",
  );
  // (9) The last rule id of a list stands 16 px over the roles term (a line that can hold Thai):
  // the list's last link, under the next pair's term, the term being the next pair's first child.
  const lastRule = [...idList.querySelectorAll<HTMLElement>("a")].pop() as HTMLElement;
  const rolesTerm = idList.parentElement?.nextElementSibling?.firstElementChild as HTMLElement;
  await expect(rolesTerm.tagName, "the pair after the rules is led by a term").toBe("DT");
  await expectHaloClearOfInk(
    lastRule,
    { under: { line: rolesTerm, holds: "thai" } },
    "last rule id over the roles term",
  );
  // (11) A source's URL link that has a next source stands 16 px over that source's title (a line
  // that can hold Thai): the first such link on the page, over the title of the li after its own.
  const linkWithNext = [...canvasElement.querySelectorAll<HTMLElement>("[data-source-link]")].find(
    (link) => link.closest("li")?.nextElementSibling,
  ) as HTMLElement;
  await expect(linkWithNext, "an entry holds a source link with a source after it").toBeDefined();
  const nextTitle = linkWithNext.closest("li")?.nextElementSibling
    ?.firstElementChild as HTMLElement;
  await expectHaloClearOfInk(
    linkWithNext,
    { under: { line: nextTitle, holds: "thai" } },
    "source link over the next source's title",
  );
}

/**
 * Design E9 (8): an id that wraps onto a second row of its list stands 8 px under the id before it,
 * two id lines, so the halo of each keeps its 2 px clear of the other's worst ink: the first
 * wrapped pair of any where-used list on the page.
 */
async function expectWrappedIdHalos(canvasElement: HTMLElement) {
  const lists = [...canvasElement.querySelectorAll<HTMLElement>("[data-where-used] ul")];
  const pair = lists.flatMap((list) => {
    const links = [...list.querySelectorAll<HTMLElement>("a")];
    const at = links.findIndex(
      (link, i) =>
        i > 0 &&
        link.getBoundingClientRect().top >
          (links[i - 1] as HTMLElement).getBoundingClientRect().top + 1,
    );
    return at < 1 ? [] : [[links[at - 1], links[at]] as [HTMLElement, HTMLElement]];
  })[0];
  await expect(pair, "a where-used list wraps onto a second row").toBeDefined();
  const [above, below] = pair as [HTMLElement, HTMLElement];
  await expectHaloClearOfInk(
    above,
    { under: { line: below, holds: "id" } },
    "wrapped id over the next row",
  );
  await expectHaloClearOfInk(
    below,
    { over: { line: above, holds: "id" } },
    "wrapped id under the row before",
  );
}

// ----- stories -----

/** The entries in the engine's order, in English: the title, the note, and each entry's values. */
export const Default: Story = {
  globals: { locale: "en" },
  play: async ({ canvasElement, argTypes }) => {
    // The address of a link on page 1 opens this story with `entry` in the URL. Storybook's
    // mapping of a URL arg keeps a `string`, `number`, `boolean` or `enum` and drops any other
    // type, and the docgen alone types the prop as a union, so `entry` must resolve to a string
    // type (PR 292, sign-off F1). This story holds no `entry` arg, so nothing infers the type.
    await expect(argTypes["entry"]?.type).toMatchObject({ name: "string" });
    await expectFirstView(canvasElement, "en");
  },
};

/** The same page in Thai: ids, paths, titles and URLs stay as they are. */
export const InThai: Story = {
  globals: { locale: "th" },
  play: async ({ canvasElement }) => {
    await expectFirstView(canvasElement, "th");
    await expectEntryHalos(canvasElement);
  },
};

/** Where an entry is used: the rules and the palette roles that cite it, each a link to page 1. */
export const WhereUsed: Story = {
  globals: { locale: "en" },
  play: async ({ canvasElement }) => {
    const t = messagesFor("en").knowledgeEntries;
    // Design E9: a source's URL link stands 12 px under the meta line above it, and the first id
    // of a where-used list 12 px under its term; the halo stays clear of the ink of both.
    await expectEntryHalos(canvasElement);
    const cited = COLOR_KNOWLEDGE.find(
      (entry) => citedBy(entry.id).rules.length > 0,
    ) as KnowledgeEntry;
    const alone = COLOR_KNOWLEDGE.find((entry) => {
      const used = citedBy(entry.id);
      return used.rules.length === 0 && used.roles.length === 0;
    }) as KnowledgeEntry;
    const expected = citedBy(cited.id);
    const section = part(tileOf(canvasElement, cited.id), "[data-where-used]");
    const ids = (selector: string) =>
      [...section.querySelectorAll<HTMLElement>(`${selector} a`)].map(textOf);
    await expect(ids("[data-rules]")).toEqual(expected.rules);
    await expect(ids("[data-roles]")).toEqual(expected.roles);
    await expect(textOf(section)).toContain(t.openPalettes);
    // One id's link opens page 1's `Default` story, in the top window.
    const link = part(section, "[data-where-link]");
    await expect(link.getAttribute("href")).toContain(`?path=/story/${PALETTES_STORY_ID}`);
    await expect(link.getAttribute("target")).toBe("_top");
    // An entry nothing cites shows the one sentence in place of both lists and the line.
    const none = part(tileOf(canvasElement, alone.id), "[data-where-used]");
    await expect(textOf(part(none, "h3"))).toBe(t.whereUsed);
    await expect(textOf(part(none, "p"))).toBe(t.nobody);
    await expect(none.children).toHaveLength(2);
    await expect(none.querySelectorAll("a")).toHaveLength(0);
  },
};

/** The entry asked for (from a link on page 1): marked, and scrolled into view. */
export const AtEntry: Story = {
  args: { entry: entryArg(LAST.id) },
  globals: { locale: "en" },
  play: async ({ canvasElement }) => {
    const tile = tileOf(canvasElement, LAST.id);
    await expect(tile).toHaveAttribute("aria-current", "true");
    await expect(canvasElement.querySelectorAll("[aria-current]")).toHaveLength(1);
    await expect(tile.querySelectorAll("[data-asked-mark]")).toHaveLength(1);
    await waitFor(() => {
      const { top, bottom } = tile.getBoundingClientRect();
      expect(top).toBeGreaterThanOrEqual(0);
      // The last entry ends the page, so once the fonts have settled its tile is whole in view.
      expect(bottom).toBeLessThanOrEqual(window.innerHeight);
    });
    // The bar sits on the tile's start edge, 4 px wide, 16 px short of the tile's top and bottom,
    // measured inside the tile's own border.
    const box = tile.getBoundingClientRect();
    const bar = part(tile, "[data-asked-mark]").getBoundingClientRect();
    const border = (side: "Left" | "Top" | "Bottom") =>
      parseFloat(getComputedStyle(tile)[`border${side}Width`]);
    await expect(Math.abs(bar.left - box.left - border("Left") - 4)).toBeLessThanOrEqual(0.5);
    await expect(Math.abs(bar.width - 4)).toBeLessThanOrEqual(0.5);
    await expect(Math.abs(bar.top - box.top - border("Top") - 16)).toBeLessThanOrEqual(0.5);
    await expect(Math.abs(box.bottom - border("Bottom") - bar.bottom - 16)).toBeLessThanOrEqual(
      0.5,
    );
  },
};

/** The dark stage: the tiles' ground follows it. */
export const Dark: Story = {
  globals: { locale: "en", mode: "dark" },
  play: async ({ canvasElement }) => {
    expectGround(tileOf(canvasElement, FIRST.id), "--ds-surface-card");
  },
};

/** The page at the width a 360 px screen leaves it (360 less the stage's 16 px on each side), in Thai. */
export const Narrow: Story = {
  globals: { locale: "th" },
  decorators: [
    (Story) => (
      <div data-narrow className="w-[328px] max-w-full overflow-hidden">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    await expectFitsAt360(canvasElement);
    const frame = part(canvasElement, "[data-narrow]");
    expectNoGlyphClip(part(tileOf(canvasElement, FIRST.id), "[data-statement]"), frame);
    await expectWrappedIdHalos(canvasElement);
  },
};
