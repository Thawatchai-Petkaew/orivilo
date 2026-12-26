import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { LocaleProvider } from "../../i18n/LocaleProvider";
import { fixtures, nodeBodyFixtures, runsOf } from "../fixtures";
import { Matrix, Narrow } from "../matrix";
import { NodeStatement, type NodeStatementProps } from "./NodeStatement";

type Lang = keyof typeof nodeBodyFixtures;

/** A body as a node's tray holds it: 302 px wide inside a card of 320. */
function Tray(props: NodeStatementProps) {
  return (
    <div className="ds-node__tray w-[302px] max-w-full">
      <NodeStatement {...props} />
    </div>
  );
}

const marked = (lang: Lang, text: string, words: readonly string[]): NodeStatementProps => ({
  text,
  own: runsOf(text, words),
  ownLabel: nodeBodyFixtures[lang].fromAnswers,
});

const meta = {
  title: "Application/Node statement",
  component: NodeStatement,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "A node body of one large sentence, sized by its length, with the person's own words marked (ORV-380). Not a control. The sentences and the marks in these stories are mock data.",
      },
    },
  },
  args: { text: nodeBodyFixtures.th.mid },
} satisfies Meta<typeof NodeStatement>;

export default meta;
type Story = StoryObj<typeof meta>;

const inEnglish: NonNullable<Story["decorators"]> = [
  (Story) => <LocaleProvider locale="en">{Story()}</LocaleProvider>,
];

const body = (root: HTMLElement) => root.querySelector(".ds-node-statement") as HTMLElement;
const sentence = (root: HTMLElement) =>
  root.querySelector(".ds-node-statement__text") as HTMLElement;
const marks = (root: HTMLElement) =>
  [...sentence(root).querySelectorAll("mark")].map((mark) => mark.textContent);
const lineCount = (el: HTMLElement) =>
  Math.round(
    (el.clientHeight - parseFloat(getComputedStyle(el).paddingTop)) /
      parseFloat(getComputedStyle(el).lineHeight),
  );

/** Where the clip of the sentence ends, and the foot of the underline on its last line. */
function underlineFoot(el: HTMLElement) {
  const style = getComputedStyle(el);
  const inset = /inset\([^ ]+ [^ ]+ ([\d.]+)px/.exec(style.clipPath)?.[1];
  const mark = [...el.querySelectorAll("mark")].at(-1) as HTMLElement;
  // An empty inline block stands with its foot on the baseline.
  const probe = el.ownerDocument.createElement("span");
  probe.style.display = "inline-block";
  mark.append(probe);
  const baseline = probe.getBoundingClientRect().bottom;
  probe.remove();
  return {
    clip: el.getBoundingClientRect().bottom - Number(inset ?? 0),
    underline:
      baseline +
      0.36 * parseFloat(style.fontSize) +
      parseFloat(getComputedStyle(mark).textDecorationThickness),
  };
}

function sized(lang: Lang, key: "mid" | "short" | "long" | "idea", fit: string): Story {
  const t = nodeBodyFixtures[lang];
  const words: readonly string[] = {
    mid: t.midOwn,
    long: t.longOwn,
    idea: t.ideaOwn,
    short: [],
  }[key];
  const text = t[key];
  return {
    render: () => <Tray {...(words.length ? marked(lang, text, words) : { text })} />,
    play: async ({ canvasElement }) => {
      await expect(body(canvasElement)).toHaveAttribute("data-fit", fit);
      await expect(sentence(canvasElement)).toHaveTextContent(text);
      // Room over the first line for a stacked Thai mark, which the box would cut.
      await expect(getComputedStyle(sentence(canvasElement)).paddingTop).toBe("4px");
      await expect(marks(canvasElement)).toEqual([...words]);
      const legend = canvasElement.querySelector(".ds-node-statement__legend");
      if (words.length === 0) {
        await expect(legend).toBeNull();
        return;
      }
      await expect(legend).toHaveTextContent(t.fromAnswers);
      await expect(legend).toHaveAttribute("aria-hidden", "true");
      await expect(canvasElement.querySelector(".sr-only")).toHaveTextContent(
        `${t.fromAnswers}: ${words.join(", ")}`,
      );
      const style = getComputedStyle(sentence(canvasElement).querySelector("mark") as Element);
      await expect(style.textDecorationStyle).toBe("dotted");
    },
  };
}

export const Default: Story = sized("th", "mid", "mid");
export const DefaultEnglish: Story = { ...sized("en", "mid", "mid"), decorators: inEnglish };
/** A name: large, and with no marks. */
export const Short: Story = sized("th", "short", "short");
export const ShortEnglish: Story = { ...sized("en", "short", "short"), decorators: inEnglish };
/** 23 graphemes of Thai are a short idea; 25 letters of English are not. */
export const CoreIdea: Story = sized("th", "idea", "short");
export const CoreIdeaEnglish: Story = { ...sized("en", "idea", "mid"), decorators: inEnglish };
export const Long: Story = sized("th", "long", "long");
export const LongEnglish: Story = { ...sized("en", "long", "long"), decorators: inEnglish };

/** Past its lines a sentence ends with an ellipsis: 7, or 5 where the caller says so. */
function longest(lang: Lang, lines: 5 | 7): Story {
  const text = `${nodeBodyFixtures[lang].long} `.repeat(4).trim();
  return {
    render: () => <Tray text={text} lines={lines} />,
    play: async ({ canvasElement }) => {
      const el = sentence(canvasElement);
      await expect(lineCount(el)).toBe(lines);
      await expect(el.scrollHeight).toBeGreaterThan(el.clientHeight);
      await expect(getComputedStyle(el).webkitLineClamp).toBe(String(lines));
    },
  };
}

export const Longest: Story = longest("th", 7);
export const LongestEnglish: Story = { ...longest("en", 7), decorators: inEnglish };
export const LongestFiveLines: Story = longest("th", 5);
export const LongestFiveLinesEnglish: Story = { ...longest("en", 5), decorators: inEnglish };

/** A name with no space wraps inside the tray. */
export const Unbroken: Story = {
  render: () => <Tray text={fixtures.longThai.repeat(3)} />,
  play: async ({ canvasElement }) => {
    const el = sentence(canvasElement);
    await expect(el.scrollWidth).toBeLessThanOrEqual(el.clientWidth);
  },
};

const FOURTEEN = "a".repeat(14);
const FOURTEEN_MARKED = "ที่".repeat(14);
const FIFTEEN = "b".repeat(15);

/** A run of 14 graphemes or less stays on one line; a longer one may break. */
export const WholeRuns: Story = {
  render: () => (
    <Tray
      {...marked("th", `${FOURTEEN} ${FOURTEEN_MARKED} ${FIFTEEN}`, [
        FOURTEEN,
        FOURTEEN_MARKED,
        FIFTEEN,
      ])}
    />
  ),
  play: async ({ canvasElement }) => {
    const all = [...sentence(canvasElement).querySelectorAll("mark")];
    await expect(all.map((mark) => mark.hasAttribute("data-whole"))).toEqual([true, true, false]);
    for (const mark of all.slice(0, 2)) await expect(mark.getClientRects()).toHaveLength(1);
    await expect(getComputedStyle(all[0] as Element).whiteSpace).toBe("pre");
  },
};

/** The dotted line under the person's words is whole on the last line too. */
function lastLine(lang: Lang, key: "mid" | "long"): Story {
  const text = nodeBodyFixtures[lang][key];
  const tail = text.slice(-12);
  return {
    render: () => <Tray {...marked(lang, text, [tail])} />,
    play: async ({ canvasElement }) => {
      await document.fonts.ready;
      const { clip, underline } = underlineFoot(sentence(canvasElement));
      await expect(clip).toBeGreaterThanOrEqual(underline - 0.05);
    },
  };
}

export const LastLineMarked: Story = lastLine("th", "long");
export const LastLineMarkedEnglish: Story = { ...lastLine("en", "long"), decorators: inEnglish };
export const LastLineMarkedMid: Story = lastLine("th", "mid");
export const LastLineMarkedMidEnglish: Story = {
  ...lastLine("en", "mid"),
  decorators: inEnglish,
};

/** The lines a person broke their sentence into stay. */
export const LineBreaks: Story = {
  render: () => <Tray text={nodeBodyFixtures.th.lines} />,
  play: async ({ canvasElement }) => {
    await expect(lineCount(sentence(canvasElement))).toBe(3);
  },
};

/** Two runs that share words are one mark: no word is printed twice. */
export const SharedWords: Story = {
  render: () => (
    <Tray {...marked("en", "a quiet seat by the canal", ["quiet seat by", "seat by the"])} />
  ),
  play: async ({ canvasElement }) => {
    await expect(sentence(canvasElement).textContent).toBe("a quiet seat by the canal");
    await expect(marks(canvasElement)).toEqual(["quiet seat by the"]);
  },
};

const loadingPlay: Story["play"] = async ({ canvasElement }) => {
  await expect(canvasElement.querySelectorAll(".ds-skeleton")).toHaveLength(3);
  await expect(canvasElement.querySelector("p")).toBeNull();
  // The node says it is being drafted; the body adds no second status.
  await expect(canvasElement.querySelector('[role="status"]')).toBeNull();
};

export const Loading: Story = {
  render: () => <Tray text="" loading />,
  play: loadingPlay,
};
export const LoadingEnglish: Story = {
  decorators: inEnglish,
  render: () => <Tray text="" loading />,
  play: loadingPlay,
};

const HOSTILE = '<img src="x" onerror="alert(1)"> **bold** \u202Eabc';

/** What a person or a model wrote is text, never markup, marked or not. */
export const HostileText: Story = {
  render: () => <Tray {...marked("th", HOSTILE, ["<img", "**bold**"])} />,
  play: async ({ canvasElement }) => {
    await expect(sentence(canvasElement).textContent).toBe(HOSTILE);
    await expect(marks(canvasElement)).toEqual(["<img", "**bold**"]);
    await expect(canvasElement.querySelector("img")).toBeNull();
  },
};

export const At360: Story = {
  render: () => (
    <Narrow>
      <Tray {...marked("th", nodeBodyFixtures.th.mid, nodeBodyFixtures.th.midOwn)} />
    </Narrow>
  ),
};

export const RecipesAndModes: Story = {
  render: () => (
    <Matrix>
      <Tray {...marked("th", nodeBodyFixtures.th.mid, nodeBodyFixtures.th.midOwn)} />
    </Matrix>
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll(".ds-node-statement")).toHaveLength(6);
  },
};
