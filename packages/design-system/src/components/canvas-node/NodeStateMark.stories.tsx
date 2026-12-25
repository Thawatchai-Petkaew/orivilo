import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { LocaleProvider } from "../../i18n/LocaleProvider";
import type { NodeFrameState } from "../canvas-board/graph";
import { Matrix, Narrow } from "../matrix";
import { NodeStateMark } from "./NodeStateMark";

/** Mock words, one a state. */
const WORDS: Record<"th" | "en", Record<NodeFrameState, string>> = {
  th: {
    empty: "ยังไม่มีข้อมูล",
    drafting: "กำลังร่าง",
    waiting: "รอให้คุณเลือก",
    done: "เสร็จแล้ว",
    changed: "ต้องดูใหม่",
    failed: "ร่างไม่สำเร็จ",
    locked: "ล็อกแล้ว",
  },
  en: {
    empty: "Nothing given yet",
    drafting: "Drafting",
    waiting: "Waits for your pick",
    done: "Done",
    changed: "Out of date",
    failed: "Not drafted",
    locked: "Locked",
  },
};

/** Every mark with its word, then alone, as a list of steps or a panel holds them. */
function Marks({ lang }: { lang: "th" | "en" }) {
  const states = Object.keys(WORDS[lang]) as NodeFrameState[];
  return (
    <div className="flex flex-col items-start gap-2">
      {states.map((state) => (
        <NodeStateMark key={state} state={state} word={WORDS[lang][state]} />
      ))}
      <div className="flex gap-2" data-alone="">
        {states.map((state) => (
          <NodeStateMark key={state} state={state} />
        ))}
      </div>
    </div>
  );
}

const meta = {
  title: "Application/Node state mark",
  component: NodeStateMark,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "The mark and word of a node's state, the same on the card, in a list of steps and in a panel (ORV-380). Not a control. The words in these stories are mock data.",
      },
    },
  },
  args: { state: "done" },
} satisfies Meta<typeof NodeStateMark>;

export default meta;
type Story = StoryObj<typeof meta>;

function marks(lang: "th" | "en"): Story {
  return {
    render: () => <Marks lang={lang} />,
    play: async ({ canvasElement }) => {
      const all = [...canvasElement.querySelectorAll<HTMLElement>(".ds-node__state")];
      await expect(all).toHaveLength(14);
      await expect(all.slice(0, 7).map((mark) => mark.textContent)).toEqual(
        Object.values(WORDS[lang]),
      );
      const shapes = new Set(all.map((mark) => mark.querySelector("svg")?.innerHTML));
      await expect(shapes.size).toBe(7);
      // With no board in the page the spinner still has its ink.
      const spinner = all[1]?.querySelector("svg") as SVGElement;
      await expect(getComputedStyle(spinner).stroke).toMatch(/url\(.*\) rgb|url\(.*\) color/);
    },
  };
}

export const Default: Story = marks("th");
export const DefaultEnglish: Story = {
  ...marks("en"),
  decorators: [(Story) => <LocaleProvider locale="en">{Story()}</LocaleProvider>],
};

export const At360: Story = {
  render: () => (
    <Narrow>
      <Marks lang="th" />
    </Narrow>
  ),
};

export const RecipesAndModes: Story = {
  render: () => (
    <Matrix>
      <Marks lang="th" />
    </Matrix>
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll(".ds-node__state")).toHaveLength(84);
  },
};
