import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { LocaleProvider } from "../../i18n/LocaleProvider";
import { nodeBodyFixtures, nodeScaleRows } from "../fixtures";
import { Matrix, Narrow } from "../matrix";
import { NodeScales, type NodeScalesProps } from "./NodeScales";

type Lang = keyof typeof nodeBodyFixtures;

/** A body as a node's tray holds it: 302 px wide inside a card of 320. */
function Tray(props: NodeScalesProps) {
  return (
    <div className="ds-node__tray w-[302px] max-w-full">
      <NodeScales {...props} />
    </div>
  );
}

function args(lang: Lang, extra: Partial<NodeScalesProps> = {}): NodeScalesProps {
  const t = nodeBodyFixtures[lang];
  return {
    traits: t.traits,
    wordsLabel: t.wordsLabel,
    missing: t.missing,
    avoid: { label: t.avoidLabel, text: t.avoid },
    scales: nodeScaleRows(lang),
    ...extra,
  };
}

const meta = {
  title: "Application/Node scales",
  component: NodeScales,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "A node body of a personality: words, the feeling to avoid and scales one reads and does not move (ORV-380). Not a control. The words and points in these stories are mock data.",
      },
    },
  },
  args: {
    traits: [],
    scales: null,
    wordsLabel: nodeBodyFixtures.th.wordsLabel,
    missing: nodeBodyFixtures.th.missing,
    avoid: { label: nodeBodyFixtures.th.avoidLabel, text: null },
  },
} satisfies Meta<typeof NodeScales>;

export default meta;
type Story = StoryObj<typeof meta>;

const inEnglish: NonNullable<Story["decorators"]> = [
  (Story) => <LocaleProvider locale="en">{Story()}</LocaleProvider>,
];

const all = (root: HTMLElement, selector: string) => [
  ...root.querySelectorAll<HTMLElement>(selector),
];

/** Each end stands on one line, whole. */
async function expectEndsWhole(root: HTMLElement) {
  for (const end of all(root, "li > span[aria-hidden]")) {
    await expect(end.scrollWidth).toBeLessThanOrEqual(end.clientWidth);
    await expect(end.clientHeight).toBeLessThanOrEqual(
      Math.ceil(parseFloat(getComputedStyle(end).lineHeight)),
    );
  }
}

function full(lang: Lang): Story {
  const t = nodeBodyFixtures[lang];
  return {
    render: () => <Tray {...args(lang)} />,
    play: async ({ canvasElement }) => {
      await expect(all(canvasElement, ".ds-tag").map((tag) => tag.textContent)).toEqual([
        ...t.traits,
      ]);
      await expect(canvasElement.querySelector(".ds-node-scales__avoid")).toHaveTextContent(
        t.avoidLabel + t.avoid,
      );
      const rows = all(canvasElement, "li");
      await expect(rows).toHaveLength(5);
      // The label over the feeling is in the same face as the scales' ends.
      const lead = canvasElement.querySelector(".ds-node-scales__avoid-label") as Element;
      await expect(getComputedStyle(lead).fontFamily).toBe(
        getComputedStyle(rows[0] as Element).fontFamily,
      );
      // The point stands at its stop, and the side it leans to is the heavier one.
      const points = rows.map((row) =>
        all(row, "b").findIndex((stop) => stop.hasAttribute("data-on")),
      );
      await expect(points).toEqual([3, 1, 2, 4, 0]);
      const leans = rows.map((row) =>
        all(row, "span[aria-hidden]").map((end) => end.hasAttribute("data-on")),
      );
      await expect(leans).toEqual([
        [false, true],
        [true, false],
        [false, false],
        [false, true],
        [true, false],
      ]);
      // A row is its label to a screen reader and its picture to the eye.
      for (const [index, row] of rows.entries()) {
        const spoken = [...row.children].filter((c) => !c.hasAttribute("aria-hidden"));
        await expect(spoken.map((c) => c.textContent)).toEqual([nodeScaleRows(lang)[index]?.label]);
      }
      await expectEndsWhole(canvasElement);
    },
  };
}

export const Default: Story = full("th");
export const DefaultEnglish: Story = { ...full("en"), decorators: inEnglish };

/** A whole answer is quoted in the place of the words, behind a bar when the person wrote it. */
function quoted(lang: Lang, own: boolean): Story {
  const t = nodeBodyFixtures[lang];
  return {
    render: () => <Tray {...args(lang, { traits: [], said: { text: t.said, own } })} />,
    play: async ({ canvasElement }) => {
      const said = canvasElement.querySelector(".ds-node-scales__said") as HTMLElement;
      await expect(said).toHaveTextContent(t.said);
      await expect(getComputedStyle(said).borderInlineStartWidth).toBe(own ? "2px" : "0px");
      const text = said.firstElementChild as HTMLElement;
      await expect(getComputedStyle(text).webkitLineClamp).toBe("3");
      await expect(canvasElement.querySelector(".ds-tag")).toBeNull();
    },
  };
}

export const Said: Story = quoted("th", true);
export const SaidEnglish: Story = { ...quoted("en", true), decorators: inEnglish };
/** A draft quoted whole is nobody's own words: it has no bar. */
export const SaidDraft: Story = quoted("th", false);
export const SaidDraftEnglish: Story = { ...quoted("en", false), decorators: inEnglish };

/** The person's line breaks stay, in their sentence and in the feeling to avoid. */
export const LineBreaks: Story = {
  render: () => {
    const t = nodeBodyFixtures.th;
    return (
      <Tray
        {...args("th", {
          traits: [],
          said: { text: t.lines, own: true },
          avoid: { label: t.avoidLabel, text: "เร่งรีบ\nวุ่นวาย" },
        })}
      />
    );
  },
  play: async ({ canvasElement }) => {
    const lines = (selector: string) => {
      const el = canvasElement.querySelector(selector) as HTMLElement;
      const style = getComputedStyle(el);
      return Math.round(
        (el.clientHeight - parseFloat(style.paddingTop)) / parseFloat(style.lineHeight),
      );
    };
    await expect(lines(".ds-node-scales__said-text")).toBe(3);
    await expect(lines(".ds-node-scales__feel")).toBe(2);
  },
};

/** Words and a feeling not given keep their field's name, with the dashed circle and words. */
function missingBoth(lang: Lang): Story {
  const t = nodeBodyFixtures[lang];
  return {
    render: () => (
      <Tray {...args(lang, { traits: [], avoid: { label: t.avoidLabel, text: null } })} />
    ),
    play: async ({ canvasElement }) => {
      const gaps = all(canvasElement, ".ds-node-scales__none");
      await expect(gaps.map((gap) => gap.textContent)).toEqual([
        t.wordsLabel + t.missing,
        t.avoidLabel + t.missing,
      ]);
      for (const gap of gaps) await expect(gap.querySelector("svg")).not.toBeNull();
      await expect(canvasElement.querySelector(".ds-tag")).toBeNull();
      await expect(all(canvasElement, "li")).toHaveLength(5);
    },
  };
}

export const Missing: Story = missingBoth("th");
export const MissingEnglish: Story = { ...missingBoth("en"), decorators: inEnglish };

/** With no scales the words and the feeling stand alone: no empty track. */
function noScales(lang: Lang): Story {
  return {
    render: () => <Tray {...args(lang, { scales: null })} />,
    play: async ({ canvasElement }) => {
      await expect(canvasElement.querySelector("ul")).toBeNull();
      await expect(all(canvasElement, ".ds-tag")).toHaveLength(3);
    },
  };
}

export const NoScales: Story = noScales("th");
export const NoScalesEnglish: Story = { ...noScales("en"), decorators: inEnglish };

/** The least a personality draws: one word, no feeling, no scales. */
function shortest(lang: Lang): Story {
  const t = nodeBodyFixtures[lang];
  return {
    render: () => (
      <Tray
        {...args(lang, {
          traits: [t.traits[0]],
          avoid: { label: t.avoidLabel, text: null },
          scales: null,
        })}
      />
    ),
    play: async ({ canvasElement }) => {
      await expect(all(canvasElement, ".ds-tag")).toHaveLength(1);
      await expect(canvasElement.querySelector(".ds-node-scales__avoid")).toBeNull();
      await expect(all(canvasElement, ".ds-node-scales__none")).toHaveLength(1);
    },
  };
}

export const Shortest: Story = shortest("th");
export const ShortestEnglish: Story = { ...shortest("en"), decorators: inEnglish };

/** Long words take two rows or more; a long feeling is cut at two lines. */
function longest(lang: Lang): Story {
  const t = nodeBodyFixtures[lang];
  return {
    render: () => (
      <Tray
        {...args(lang, {
          traits: t.longTraits,
          avoid: { label: t.avoidLabel, text: t.longAvoid.repeat(2) },
        })}
      />
    ),
    play: async ({ canvasElement }) => {
      const tray = canvasElement.querySelector(".ds-node__tray") as HTMLElement;
      await expect(tray.scrollWidth).toBeLessThanOrEqual(tray.clientWidth);
      const tops = new Set(
        all(canvasElement, ".ds-tag").map((tag) => tag.getBoundingClientRect().top),
      );
      await expect(tops.size).toBeGreaterThan(1);
      const feel = canvasElement.querySelector(".ds-node-scales__feel") as HTMLElement;
      await expect(getComputedStyle(feel).webkitLineClamp).toBe("2");
      await expect(feel.scrollHeight).toBeGreaterThan(feel.clientHeight);
      await expectEndsWhole(canvasElement);
    },
  };
}

export const Longest: Story = longest("th");
export const LongestEnglish: Story = { ...longest("en"), decorators: inEnglish };

const loadingPlay: Story["play"] = async ({ canvasElement }) => {
  await expect(all(canvasElement, '.ds-skeleton[data-shape="block"]')).toHaveLength(3);
  await expect(all(canvasElement, '.ds-skeleton[data-shape="text"]')).toHaveLength(5);
  // The node says it is being drafted; the body adds no second status.
  await expect(canvasElement.querySelector('[role="status"]')).toBeNull();
};

export const Loading: Story = {
  render: () => <Tray {...args("th", { loading: true })} />,
  play: loadingPlay,
};
export const LoadingEnglish: Story = {
  decorators: inEnglish,
  render: () => <Tray {...args("en", { loading: true })} />,
  play: loadingPlay,
};

const HOSTILE = '<img src="x" onerror="alert(1)">';

/** Words of a person or a model are text, never markup. */
export const HostileText: Story = {
  render: () => (
    <Tray {...args("th", { traits: [HOSTILE], avoid: { label: "-", text: HOSTILE } })} />
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector(".ds-tag")?.textContent).toBe(HOSTILE);
    await expect(canvasElement.querySelector(".ds-node-scales__feel")?.textContent).toBe(HOSTILE);
    await expect(canvasElement.querySelector("img")).toBeNull();
  },
};

export const At360: Story = {
  render: () => (
    <Narrow>
      <Tray {...args("th")} />
    </Narrow>
  ),
};

export const RecipesAndModes: Story = {
  render: () => (
    <Matrix>
      <Tray {...args("th")} />
    </Matrix>
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll(".ds-node-scales")).toHaveLength(6);
  },
};
