import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { LocaleProvider } from "../../i18n/LocaleProvider";
import { fixtures, nodeBodyFixtures } from "../fixtures";
import { Matrix, Narrow } from "../matrix";
import { NodeQuotes, type NodeQuotesProps } from "./NodeQuotes";

type Lang = keyof typeof nodeBodyFixtures;

const fieldsOf = (
  lang: Lang,
  offer: string | null,
  why: string | null,
): NodeQuotesProps["fields"] => [
  { id: "offer", label: nodeBodyFixtures[lang].offer, text: offer },
  { id: "why", label: nodeBodyFixtures[lang].why, text: why },
];

/** A body as a node's tray holds it: 302 px wide inside a card of 320. */
function Tray({ lang, ...props }: { lang: Lang } & Omit<NodeQuotesProps, "missing">) {
  return (
    <div className="ds-node__tray w-[302px] max-w-full">
      <NodeQuotes missing={nodeBodyFixtures[lang].missing} {...props} />
    </div>
  );
}

const meta = {
  title: "Application/Node quotes",
  component: NodeQuotes,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "A node body of the person's own answers, field by field (ORV-380). Not a control. The words in these stories are mock data.",
      },
    },
  },
  args: { fields: [], missing: nodeBodyFixtures.th.missing },
} satisfies Meta<typeof NodeQuotes>;

export default meta;
type Story = StoryObj<typeof meta>;

const inEnglish: NonNullable<Story["decorators"]> = [
  (Story) => <LocaleProvider locale="en">{Story()}</LocaleProvider>,
];

const answers = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>("dd")];
const bar = (dd: HTMLElement) => getComputedStyle(dd).borderInlineStartStyle;

/** Every answered field is quoted under its name behind a solid bar. */
function answered(lang: Lang): Story {
  const t = nodeBodyFixtures[lang];
  return {
    render: () => <Tray lang={lang} fields={fieldsOf(lang, t.offerAnswer, t.longAnswer)} />,
    play: async ({ canvasElement }) => {
      const terms = [...canvasElement.querySelectorAll("dl dt")];
      await expect(terms.map((dt) => dt.textContent)).toEqual([t.offer, t.why]);
      for (const dd of answers(canvasElement)) await expect(bar(dd)).toBe("solid");
      await expect(answers(canvasElement)[0]).toHaveTextContent(t.offerAnswer);
      // Room over the first line for a stacked Thai mark, which the box would cut.
      const text = canvasElement.querySelector(".ds-node-quotes__text") as HTMLElement;
      await expect(getComputedStyle(text).paddingTop).toBe("4px");
    },
  };
}

export const Default: Story = answered("th");
export const DefaultEnglish: Story = { ...answered("en"), decorators: inEnglish };

/** A missing answer keeps its field's name, with a dashed bar, a mark and words. */
function missingOne(lang: Lang): Story {
  const t = nodeBodyFixtures[lang];
  return {
    render: () => <Tray lang={lang} fields={fieldsOf(lang, t.offerAnswer, null)} />,
    play: async ({ canvasElement }) => {
      const [, empty] = answers(canvasElement) as [HTMLElement, HTMLElement];
      await expect(empty).toHaveTextContent(t.missing);
      await expect(bar(empty)).toBe("dashed");
      await expect(empty.querySelector("svg")).not.toBeNull();
      await expect(canvasElement.querySelectorAll("dt")).toHaveLength(2);
    },
  };
}

export const Missing: Story = missingOne("th");
export const MissingEnglish: Story = { ...missingOne("en"), decorators: inEnglish };

const loadingPlay: Story["play"] = async ({ canvasElement }) => {
  await expect(canvasElement.querySelectorAll(".ds-skeleton")).toHaveLength(3);
  await expect(canvasElement.querySelector("dl")).toBeNull();
  // The node says it is being drafted; the body adds no second status.
  await expect(canvasElement.querySelector('[role="status"]')).toBeNull();
};

export const Loading: Story = {
  render: () => <Tray lang="th" fields={[]} loading />,
  play: loadingPlay,
};
export const LoadingEnglish: Story = {
  decorators: inEnglish,
  render: () => <Tray lang="en" fields={[]} loading />,
  play: loadingPlay,
};

/** The lines a person broke their answer into stay. */
function lineBreaks(lang: Lang): Story {
  const t = nodeBodyFixtures[lang];
  return {
    render: () => <Tray lang={lang} fields={fieldsOf(lang, t.lines, null)} />,
    play: async ({ canvasElement }) => {
      const text = canvasElement.querySelector(".ds-node-quotes__text") as HTMLElement;
      const style = getComputedStyle(text);
      await expect(
        Math.round(
          (text.clientHeight - parseFloat(style.paddingTop)) / parseFloat(style.lineHeight),
        ),
      ).toBe(3);
    },
  };
}

export const LineBreaks: Story = lineBreaks("th");
export const LineBreaksEnglish: Story = { ...lineBreaks("en"), decorators: inEnglish };

/** Three lines an answer, then an ellipsis; a name with no space wraps and stays inside. */
function longest(lang: Lang): Story {
  const t = nodeBodyFixtures[lang];
  const unbroken = lang === "th" ? fixtures.longThai.repeat(3) : fixtures.longLatin.repeat(3);
  return {
    render: () => <Tray lang={lang} fields={fieldsOf(lang, t.longAnswer.repeat(6), unbroken)} />,
    play: async ({ canvasElement }) => {
      const texts = [...canvasElement.querySelectorAll<HTMLElement>(".ds-node-quotes__text")];
      await expect(texts).toHaveLength(2);
      for (const text of texts) {
        const line = parseFloat(getComputedStyle(text).lineHeight);
        const room = parseFloat(getComputedStyle(text).paddingTop);
        await expect(text.clientHeight - room).toBeLessThanOrEqual(Math.ceil(3 * line));
        await expect(text.scrollHeight).toBeGreaterThan(text.clientHeight);
        await expect(text.scrollWidth).toBeLessThanOrEqual(text.clientWidth);
        await expect(getComputedStyle(text).webkitLineClamp).toBe("3");
      }
    },
  };
}

export const Longest: Story = longest("th");
export const LongestEnglish: Story = { ...longest("en"), decorators: inEnglish };

/** One field with a short answer: the tray shrinks to it. */
function shortest(lang: Lang): Story {
  const t = nodeBodyFixtures[lang];
  return {
    render: () => <Tray lang={lang} fields={[{ id: "offer", label: t.offer, text: t.short }]} />,
    play: async ({ canvasElement }) => {
      const text = canvasElement.querySelector(".ds-node-quotes__text") as HTMLElement;
      const style = getComputedStyle(text);
      await expect(text.clientHeight - parseFloat(style.paddingTop)).toBeLessThanOrEqual(
        Math.ceil(parseFloat(style.lineHeight)),
      );
    },
  };
}

export const Shortest: Story = shortest("th");
export const ShortestEnglish: Story = { ...shortest("en"), decorators: inEnglish };

const HOSTILE = '<img src="x" onerror="alert(1)"> **bold** \u202Eabc';

/** What a person wrote is text, never markup, and its direction stays its own. */
export const HostileText: Story = {
  render: () => <Tray lang="th" fields={fieldsOf("th", HOSTILE, null)} />,
  play: async ({ canvasElement }) => {
    const text = canvasElement.querySelector(".ds-node-quotes__text > bdi") as HTMLElement;
    await expect(text.textContent).toBe(HOSTILE);
    await expect(canvasElement.querySelector("img")).toBeNull();
  },
};

export const At360: Story = {
  render: () => (
    <Narrow>
      <Tray lang="th" fields={fieldsOf("th", nodeBodyFixtures.th.offerAnswer, null)} />
    </Narrow>
  ),
};

export const RecipesAndModes: Story = {
  render: () => (
    <Matrix>
      <Tray lang="th" fields={fieldsOf("th", nodeBodyFixtures.th.offerAnswer, null)} />
    </Matrix>
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll("dl")).toHaveLength(6);
  },
};
