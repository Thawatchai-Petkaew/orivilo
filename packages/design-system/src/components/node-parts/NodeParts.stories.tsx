import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, waitFor } from "storybook/test";
import { useDesignProfile } from "../../boundary/DesignProfileBoundary";
import { LocaleProvider } from "../../i18n/LocaleProvider";
import { lengthToken, resolvedColor } from "../../testing/visual-asserts";
import { CanvasBoard } from "../canvas-board/CanvasBoard";
import type { Graph } from "../canvas-board/graph";
import { fillHeight, Matrix, Narrow } from "../matrix";
import { nodePartsFixtures } from "./fixtures";
import { type NodePart, NodeParts, type NodePartState } from "./NodeParts";

type Lang = keyof typeof nodePartsFixtures;
type Words = (typeof nodePartsFixtures)[Lang];

/** The room of the node on the board (ORV-376 design 2.4). */
const ROOM = 704;

function partsOf(
  t: Words,
  {
    values = t.values.slice(0, 2),
    messages = t.messages.slice(0, 2),
    vision = t.vision,
    mission = t.mission,
    voice = t.voice,
  }: {
    values?: readonly string[];
    messages?: readonly string[];
    vision?: string;
    mission?: string;
    voice?: string;
  } = {},
): NodePart[] {
  const { labels } = t;
  return [
    { id: "vision", label: labels.lead, look: "lead", content: [vision, mission] },
    { id: "values", label: labels.lines, look: "lines", content: values },
    { id: "voice", label: labels.text, look: "text", content: voice },
    { id: "messages", label: labels.numbered, look: "numbered", content: messages },
  ];
}

/** Every text at more than its limit: four values, five messages. */
const longest = (t: Words) =>
  partsOf(t, {
    vision: `${t.vision} `.repeat(6),
    mission: `${t.mission} `.repeat(4),
    voice: `${t.voice} `.repeat(6),
    values: t.values.map((value) => `${value} `.repeat(5)),
    messages: t.messages.map((message) => `${message} `.repeat(5)),
  });

const STATES: readonly NodePartState[] = ["done", "done", "waiting", "changed"];
const marked = (t: Words, parts: NodePart[]): NodePart[] =>
  parts.map((part, at) => ({
    ...part,
    mark: { state: STATES[at] as NodePartState, word: t.marks[STATES[at] as NodePartState] },
  }));

/** The body as a node's tray holds it: 302 px wide inside a card of 320. */
function Tray({ lang, parts, loading }: { lang: Lang; parts: NodePart[]; loading?: boolean }) {
  const t = nodePartsFixtures[lang];
  return (
    <div className="ds-node__tray w-[302px] max-w-full">
      <NodeParts parts={parts} missing={t.missing} more={t.more} loading={loading} />
    </div>
  );
}

const meta = {
  title: "Application/Node parts",
  component: NodeParts,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "A node body of named parts under each other (ORV-376). Not a control. The words in these stories are mock data.",
      },
    },
  },
  args: { parts: [], missing: nodePartsFixtures.th.missing, more: nodePartsFixtures.th.more },
} satisfies Meta<typeof NodeParts>;

export default meta;
type Story = StoryObj<typeof meta>;

const inEnglish: NonNullable<Story["decorators"]> = [
  (Story) => <LocaleProvider locale="en">{Story()}</LocaleProvider>,
];

const all = (root: ParentNode, selector: string) => [
  ...root.querySelectorAll<HTMLElement>(selector),
];
const textsOf = (root: ParentNode, look: string) =>
  all(root, `[data-look="${look}"] .ds-node-parts__text`);

/** The lines a clamped text shows, its room for a Thai mark apart. */
function linesOf(text: HTMLElement): number {
  const style = getComputedStyle(text);
  return Math.round(
    (text.clientHeight - parseFloat(style.paddingTop)) / parseFloat(style.lineHeight),
  );
}
const isCut = (text: HTMLElement) => text.scrollHeight > text.clientHeight + 1;

function basic(lang: Lang): Story {
  const t = nodePartsFixtures[lang];
  return {
    render: () => <Tray lang={lang} parts={partsOf(t)} />,
    play: async ({ canvasElement }) => {
      await document.fonts.ready;
      await expect(all(canvasElement, "dl > div > dt").map((dt) => dt.textContent)).toEqual(
        Object.values(t.labels),
      );
      // Named parts 12 apart, and no control among them.
      const list = canvasElement.querySelector("dl") as HTMLElement;
      await expect(getComputedStyle(list).rowGap).toBe("12px");
      await expect(canvasElement.querySelector("button, a, [tabindex]")).toBeNull();
      const [lead, second] = textsOf(canvasElement, "lead") as [HTMLElement, HTMLElement];
      await expect(getComputedStyle(lead).fontSize).toBe("16px");
      await expect(getComputedStyle(second).fontSize).toBe("14px");
      await expect(canvasElement.querySelectorAll("ul > li")).toHaveLength(2);
      await expect(canvasElement.querySelectorAll("ol > li")).toHaveLength(2);
    },
  };
}

export const Default: Story = basic("th");
export const DefaultEnglish: Story = { ...basic("en"), decorators: inEnglish };

/** Each look at its limit: three lines and three, one each, two, and three numbers of five. */
function limits(lang: Lang): Story {
  const t = nodePartsFixtures[lang];
  return {
    render: () => <Tray lang={lang} parts={longest(t)} />,
    play: async ({ canvasElement }) => {
      await document.fonts.ready;
      const tray = canvasElement.querySelector(".ds-node__tray") as HTMLElement;
      for (const text of textsOf(canvasElement, "lead")) {
        await expect([linesOf(text), isCut(text)]).toEqual([3, true]);
      }
      for (const text of textsOf(canvasElement, "text")) {
        await expect([linesOf(text), isCut(text)]).toEqual([2, true]);
      }
      const values = textsOf(canvasElement, "lines");
      const messages = textsOf(canvasElement, "numbered");
      await expect([values.length, messages.length]).toEqual([4, 3]);
      for (const text of [...values, ...messages]) await expect(linesOf(text)).toBe(1);
      await expect(canvasElement.querySelector(".ds-node-parts__more")).toHaveTextContent(
        t.more(2),
      );
      // Nothing leaves the tray at its side.
      await expect(tray.scrollWidth).toBeLessThanOrEqual(tray.clientWidth);
    },
  };
}

export const Longest: Story = limits("th");
export const LongestEnglish: Story = { ...limits("en"), decorators: inEnglish };

function fourMessages(lang: Lang): Story {
  const t = nodePartsFixtures[lang];
  return {
    render: () => <Tray lang={lang} parts={partsOf(t, { messages: t.messages.slice(0, 4) })} />,
    play: async ({ canvasElement }) => {
      await expect(canvasElement.querySelectorAll("ol > li")).toHaveLength(4);
      await expect(canvasElement.querySelector(".ds-node-parts__more")).toBeNull();
    },
  };
}

export const FourMessages: Story = fourMessages("th");
export const FourMessagesEnglish: Story = { ...fourMessages("en"), decorators: inEnglish };

/** A phrase of the card's letters or fewer stands on one line. */
export const Phrases: Story = {
  render: () => <Tray lang="th" parts={partsOf(nodePartsFixtures.th)} />,
  play: async ({ canvasElement }) => {
    await document.fonts.ready;
    const whole = all(canvasElement, ".ds-node-parts__text .whitespace-nowrap");
    await expect(whole.length).toBeGreaterThan(3);
    for (const phrase of whole) await expect(phrase.getClientRects()).toHaveLength(1);
  },
};

/** While the parts do not stand alike each wears its mark, a shape and a word. */
function marks(lang: Lang): Story {
  const t = nodePartsFixtures[lang];
  return {
    render: () => <Tray lang={lang} parts={marked(t, partsOf(t))} />,
    play: async ({ canvasElement }) => {
      const found = all(canvasElement, ".ds-node-parts__mark");
      await expect(found.map((mark) => mark.textContent)).toEqual(
        STATES.map((state) => t.marks[state]),
      );
      const shapes = new Set(found.map((mark) => mark.querySelector("svg")?.innerHTML));
      await expect(shapes.size).toBe(3);
      for (const mark of found) {
        const svg = mark.querySelector("svg") as SVGElement;
        await expect(svg.getBoundingClientRect().width).toBe(
          lengthToken(mark, "--ds-size-icon-xs"),
        );
        await expect(getComputedStyle(mark).color).toBe(
          resolvedColor(mark, `--cmp-node-parts-mark-${mark.dataset["state"]}`),
        );
        // At the end of its label.
        const dt = mark.closest("dt") as HTMLElement;
        await expect(mark.getBoundingClientRect().right).toBeCloseTo(
          dt.getBoundingClientRect().right,
          0,
        );
      }
    },
  };
}

export const Marks: Story = marks("th");
export const MarksEnglish: Story = { ...marks("en"), decorators: inEnglish };

/** One of vision and mission alone takes the first place; a part with no draft says so. */
function nothing(lang: Lang): Story {
  const t = nodePartsFixtures[lang];
  const [, , voice] = partsOf(t) as [NodePart, NodePart, NodePart];
  const parts: NodePart[] = [
    { id: "vision", label: t.labels.lead, look: "lead", content: [t.mission] },
    { id: "values", label: t.labels.lines, look: "lines", content: null },
    voice,
    { id: "messages", label: t.labels.numbered, look: "numbered", content: null },
  ];
  return {
    render: () => <Tray lang={lang} parts={parts} />,
    play: async ({ canvasElement }) => {
      await expect(textsOf(canvasElement, "lead")).toHaveLength(1);
      const none = all(canvasElement, ".ds-node-parts__none");
      await expect(none.map((el) => el.textContent)).toEqual([t.missing, t.missing]);
      for (const el of none) await expect(el.querySelector("svg")).not.toBeNull();
      await expect(all(canvasElement, "dt")).toHaveLength(4);
    },
  };
}

export const Missing: Story = nothing("th");
export const MissingEnglish: Story = { ...nothing("en"), decorators: inEnglish };

function loading(lang: Lang): Story {
  const t = nodePartsFixtures[lang];
  return {
    render: () => <Tray lang={lang} parts={marked(t, partsOf(t))} loading />,
    play: async ({ canvasElement }) => {
      // Each part keeps its name over grey lines, one for the voice and two for the rest.
      await expect(all(canvasElement, "dt").map((dt) => dt.textContent)).toEqual(
        Object.values(t.labels),
      );
      await expect(all(canvasElement, ".ds-skeleton")).toHaveLength(7);
      await expect(canvasElement.querySelector('[role="status"]')).toBeNull();
    },
  };
}

export const Loading: Story = loading("th");
export const LoadingEnglish: Story = { ...loading("en"), decorators: inEnglish };

/** The longest body in its node, out of date: the card stands inside the room the board gives it. */
function CardBoard({ lang }: { lang: Lang }) {
  const t = nodePartsFixtures[lang];
  const port = (id: string) => ({ id, kind: "text" as const, label: t.input });
  const [graph, setGraph] = useState<Graph>({
    nodes: [
      {
        id: "words",
        type: "orivilo",
        position: { x: 40, y: 40 },
        data: {
          title: t.title,
          kind: "direction",
          size: "md",
          open: {},
          inputs: [port("personality"), port("core-idea")],
          outputs: [],
          frame: {
            glyph: "quote",
            state: "changed",
            word: t.state,
            reason: t.reason,
            made: { by: "ai", word: t.made },
            action: { label: t.open },
          },
        },
      },
    ],
    edges: [],
  });
  const scope = useDesignProfile();
  return (
    <div style={{ height: fillHeight(ROOM + 80) }}>
      <CanvasBoard
        label={`${t.title} ${lang} ${scope?.mode ?? ""}`}
        variant="present"
        chrome={false}
        fitView={false}
        graph={graph}
        onChange={setGraph}
        renderBody={() => (
          <NodeParts parts={marked(t, longest(t))} missing={t.missing} more={t.more} />
        )}
      />
    </div>
  );
}

function inCard(lang: Lang): Story {
  return {
    parameters: { layout: "fullscreen" },
    render: () => <CardBoard lang={lang} />,
    play: async ({ canvasElement }) => {
      await document.fonts.ready;
      await waitFor(() => {
        const node = canvasElement.querySelector<HTMLElement>(".react-flow__node");
        expect(node?.style.visibility).not.toBe("hidden");
        expect(node?.querySelector(".ds-node-parts")).not.toBeNull();
      });
      const card = canvasElement.querySelector<HTMLElement>(".ds-node") as HTMLElement;
      const tray = card.querySelector<HTMLElement>(".ds-node__tray") as HTMLElement;
      await expect(card.offsetHeight).toBeLessThanOrEqual(ROOM);
      // The tray holds the whole body: nothing of it is scrolled away or cut off.
      await expect(tray.scrollHeight).toBeLessThanOrEqual(tray.clientHeight);
      await expect(tray.scrollWidth).toBeLessThanOrEqual(tray.clientWidth);
    },
  };
}

export const InCard: Story = inCard("th");
export const InCardEnglish: Story = { ...inCard("en"), decorators: inEnglish };

export const At360: Story = {
  render: () => (
    <Narrow>
      <Tray lang="th" parts={marked(nodePartsFixtures.th, partsOf(nodePartsFixtures.th))} />
    </Narrow>
  ),
};

export const RecipesAndModes: Story = {
  render: () => (
    <Matrix>
      <Tray lang="th" parts={marked(nodePartsFixtures.th, partsOf(nodePartsFixtures.th))} />
    </Matrix>
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll("dl")).toHaveLength(6);
  },
};
