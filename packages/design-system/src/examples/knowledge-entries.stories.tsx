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
  },
};

/** Where an entry is used: the rules and the palette roles that cite it, each a link to page 1. */
export const WhereUsed: Story = {
  globals: { locale: "en" },
  play: async ({ canvasElement }) => {
    const t = messagesFor("en").knowledgeEntries;
    // Design E9: a source's URL link stands 8 px under the meta line above it.
    const sourceLink = part(canvasElement, "[data-source-link]");
    const meta = sourceLink.previousElementSibling as HTMLElement;
    const linkTop =
      sourceLink.getBoundingClientRect().top + parseFloat(getComputedStyle(sourceLink).paddingTop);
    await expect(linkTop - meta.getBoundingClientRect().bottom).toBeCloseTo(8, 0);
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
    // Design E9: the first id's line box (its border box less its padding) stands 8 px under the term.
    const term = part(section, "[data-rules]").previousElementSibling as HTMLElement;
    const first = part(section, "[data-rules] a");
    const lineTop =
      first.getBoundingClientRect().top + parseFloat(getComputedStyle(first).paddingTop);
    await expect(lineTop - term.getBoundingClientRect().bottom).toBeCloseTo(8, 0);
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
  },
};
