import {
  BUSINESS_NODES,
  COLOR_KNOWLEDGE_IDS,
  COLOR_RULES,
  FOUNDATION_NODES,
  FOUNDATION_REQUIRES,
  GUIDEBOOK_FOUNDATION,
  GUIDEBOOK_LEAD,
  GUIDEBOOK_NOT_HELD,
  GUIDEBOOK_VISUAL,
  MARK_NUMBERS,
} from "@orivilo/intent-engine";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import type { Locale } from "../i18n/locale";
import { fill, messagesFor } from "../i18n/messages/index";
import { expectGround, expectNoGlyphClip } from "../testing/visual-asserts";
import { expectFitsAt360, textOf } from "./business-story-helpers";
import { listOfNodes } from "./business-text";
import { expectHaloClearOfInk } from "./knowledge-halo";
import { PALETTES_STORY_ID } from "./knowledge-links";
import { KnowledgeNodeMap } from "./knowledge-node-map";

/**
 * The node map page (ORV-317 page 3). Every value on it is read from the engine's lists when the
 * story renders, so each play compares what the page shows with what the engine gives, never with a
 * value typed here. A play asserts a few named elements; the unit test `knowledge-node-map.test.ts`
 * covers every node in both languages.
 */
const meta = {
  title: "Examples/Knowledge: Node map",
  component: KnowledgeNodeMap,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "The nodes of the engine's code as a list, each with what it requires, its number and whether the board has a view of it; then the steps the brand guidebook names that are no node yet. The page is computed from that code by fixed rules; no AI model is called, and nothing on it is a recommendation for any brand. It draws no board and no line between nodes.",
      },
    },
  },
} satisfies Meta<typeof KnowledgeNodeMap>;

export default meta;
type Story = StoryObj<typeof meta>;

// ----- helpers -----

const NODES = [...BUSINESS_NODES, ...FOUNDATION_NODES];
/** The guidebook ids that are no node, each once, found here from the engine's lists. */
const APART = [
  ...new Set([
    ...GUIDEBOOK_LEAD,
    ...GUIDEBOOK_FOUNDATION,
    ...GUIDEBOOK_VISUAL,
    ...GUIDEBOOK_NOT_HELD,
  ]),
].filter((id) => !(NODES as string[]).includes(id));

const part = (root: ParentNode, selector: string) =>
  root.querySelector<HTMLElement>(selector) as HTMLElement;
const nodeOf = (root: ParentNode, id: string) => part(root, `[data-node="${id}"]`);

/** The title, the note, the count of nodes and apart ids, and the colour node's number and requires. */
async function expectView(canvasElement: HTMLElement, locale: Locale) {
  const m = messagesFor(locale);
  const t = m.knowledgeNodeMap;
  const title = within(canvasElement).getByRole("heading", { level: 1 });
  await expect(textOf(title)).toBe(t.title);
  await expect(textOf(part(title.parentElement as HTMLElement, "p"))).toBe(t.note);
  await expect(canvasElement.querySelectorAll("[data-node]")).toHaveLength(NODES.length);
  await expect(canvasElement.querySelectorAll("[data-apart-id]")).toHaveLength(APART.length);
  const colour = nodeOf(canvasElement, "color");
  await expect(textOf(part(colour, "[data-number]"))).toBe(
    fill(t.number, { number: String(MARK_NUMBERS.color) }),
  );
  await expect(textOf(part(colour, "[data-requires] dd"))).toBe(
    listOfNodes(m, locale, FOUNDATION_REQUIRES.color),
  );
  await expect(canvasElement.querySelector(".react-flow")).toBeNull();
}

/**
 * Design E9 (the ink rule) on this page: the colour node's link stands 16 px under the last id line
 * of its knowledge list (an id line), and with keyboard focus its halo stays clear of that ink.
 */
async function expectLinkHalo(canvasElement: HTMLElement) {
  const colour = nodeOf(canvasElement, "color");
  const last = part(colour, '[data-node-list="knowledge"] li:last-child');
  await expectHaloClearOfInk(
    part(canvasElement, "[data-open-palettes]"),
    { over: { line: last, holds: "id" } },
    "colour node link under its last id line",
  );
}

// ----- stories -----

/** The nodes in the code's order, in English, then the steps named apart. */
export const Default: Story = {
  globals: { locale: "en" },
  play: async ({ canvasElement }) => {
    await expectView(canvasElement, "en");
    const apart = part(canvasElement, "[data-apart]");
    await expect(apart.querySelectorAll("a")).toHaveLength(0);
    // The well sits after the last tile with the page's 48 px gap (gap-12), never over it.
    const last = nodeOf(canvasElement, NODES[NODES.length - 1] as string);
    await expect(
      Math.abs(apart.getBoundingClientRect().top - last.getBoundingClientRect().bottom - 48),
    ).toBeLessThanOrEqual(0.5);
  },
};

/** The same page in Thai: ids stay as they are. */
export const InThai: Story = {
  globals: { locale: "th" },
  play: async ({ canvasElement }) => {
    await expectView(canvasElement, "th");
    await expectLinkHalo(canvasElement);
  },
};

/** The colour node: its rules, its knowledge entries and the page's one link. */
export const ColourNode: Story = {
  globals: { locale: "en" },
  play: async ({ canvasElement }) => {
    const t = messagesFor("en").knowledgeNodeMap;
    const colour = nodeOf(canvasElement, "color");
    const ids = (kind: string) =>
      [...colour.querySelectorAll<HTMLElement>(`[data-node-list="${kind}"] li`)].map(textOf);
    await expect(ids("rules")).toEqual(COLOR_RULES.map((rule) => rule.id));
    await expect(ids("knowledge")).toEqual([...COLOR_KNOWLEDGE_IDS]);
    const link = part(canvasElement, "[data-open-palettes]");
    await expect(textOf(link)).toBe(t.open);
    await expect(colour.contains(link)).toBe(true);
    await expect(link.getAttribute("href")).toContain(`?path=/story/${PALETTES_STORY_ID}`);
    await expect(link.getAttribute("target")).toBe("_top");
    // The rules and entries start on the requires column's edge, below it; the link is under them.
    const extra = part(colour, "[data-node-extra]").getBoundingClientRect();
    const requires = part(colour, "[data-requires]").getBoundingClientRect();
    await expect(Math.abs(extra.left - requires.left)).toBeLessThanOrEqual(0.5);
    await expect(extra.top).toBeGreaterThanOrEqual(requires.bottom);
    await expect(link.getBoundingClientRect().bottom).toBeLessThanOrEqual(extra.bottom + 0.5);
    await expect(extra.bottom).toBeLessThanOrEqual(colour.getBoundingClientRect().bottom);
    // The link is the page's only control: Tab reaches it, with the focus line.
    await userEvent.tab();
    await expect(document.activeElement).toBe(link);
    await expect(link.matches(":focus-visible")).toBe(true);
    await expect(canvasElement.querySelectorAll("a")).toHaveLength(1);
    await expectLinkHalo(canvasElement);
  },
};

/** The dark stage: the tiles' ground follows it. */
export const Dark: Story = {
  globals: { locale: "en", mode: "dark" },
  play: async ({ canvasElement }) => {
    expectGround(nodeOf(canvasElement, BUSINESS_NODES[0]), "--ds-surface-card");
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
    expectNoGlyphClip(part(nodeOf(canvasElement, "color"), "[data-requires] dd"), frame);
  },
};
