import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { Card, Row, RowList } from "../components/index";
import { useLocale, useMessages } from "../i18n/LocaleProvider";
import { expectNoGlyphClip } from "../testing/visual-asserts";
import { FixtureNote, inEnglish, th } from "./business-story-helpers";
import { nodeTitle } from "./business-text";
import { sourcesOf } from "./logo-mark-fixtures";
import { PATH_NODES, type PathNodeId } from "./next-step";
import {
  NodeDraft,
  NodeFirstLine,
  nodeMarkOf,
  NodeSlot,
  railMarkOf,
  type RunHeld,
} from "./node-mark";
import { runFixture, type RunMoment } from "./run-fixtures";

const FREE: RunHeld = { halted: null, pending: null };

interface SampleProps {
  moment: RunMoment;
  part?: "cards" | "rail" | "slot" | undefined;
  id?: PathNodeId | undefined;
  onRun?: ((step: string) => void) | undefined;
}

/** The pieces on a sample run: typed sample drafts and fixture pictures, nothing a model made. */
function Sample({ moment, part = "cards", id = "positioning", onRun = () => {} }: SampleProps) {
  const locale = useLocale();
  const m = useMessages();
  const view = runFixture(locale, moment);
  const sources = sourcesOf(view);
  return (
    <div className="flex min-w-0 flex-col gap-4 p-4">
      <FixtureNote drafts />
      {part === "slot" ? (
        <div className="w-full max-w-[22rem] min-w-0">
          <NodeSlot view={view} id={id} held={FREE} onRun={(press) => onRun(press.step)} />
        </div>
      ) : part === "rail" ? (
        <div className="w-full max-w-[22rem] min-w-0">
          <RowList as="ol" density="compact" aria-label={m.business.next.path}>
            {PATH_NODES.map((node) => {
              const rail = railMarkOf(m, nodeMarkOf(view, node, FREE), node);
              return (
                <Row
                  key={node}
                  data-rail={node}
                  lead={rail === null ? null : <rail.Glyph />}
                  title={nodeTitle(m, node)}
                  end={
                    <span
                      className={
                        rail?.ink === "primary"
                          ? "text-body-sm text-text-primary"
                          : "text-body-sm text-text-secondary"
                      }
                    >
                      {rail?.word}
                    </span>
                  }
                />
              );
            })}
          </RowList>
        </div>
      ) : (
        <div className="flex min-w-0 flex-wrap items-start gap-4">
          {PATH_NODES.map((node) => {
            const mark = nodeMarkOf(view, node, FREE);
            return (
              // 320 px is the board's card: 288 px inside its padding.
              <Card key={node} className="w-80 max-w-full" data-card={node}>
                <p className="text-label-md">{nodeTitle(m, node)}</p>
                <NodeFirstLine view={view} id={node} mark={mark} />
                <NodeDraft view={view} id={node} mark={mark} sources={sources} />
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

const meta = {
  title: "Examples/Application: Node mark",
  component: Sample,
  args: { moment: "done", onRun: fn() },
  parameters: {
    docs: {
      description: {
        component:
          "How a node stands while the run is on and after it (ORV-374, ORV-368 design sections 6 and 7): the card's first line and the draft it holds, the glyph and word of the list, and the slot of the step's panel. Every state comes from the engine's own view of a sample project. The drafts are typed sample data and the pictures are fixtures: no model made them.",
      },
    },
  },
} satisfies Meta<typeof Sample>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Core idea's first line stays on one line: the pill and the words share it, inside 288 px. */
const expectOneLine = async (canvasElement: HTMLElement) => {
  const card = canvasElement.querySelector('[data-card="core-idea"]') as HTMLElement;
  const line = card.querySelector("[data-node-mark]") as HTMLElement;
  const [pill, words] = [...line.children] as [HTMLElement, HTMLElement];
  const a = pill.getBoundingClientRect();
  const b = words.getBoundingClientRect();
  await expect(b.left).toBeGreaterThan(a.right);
  await expect(b.top).toBeLessThan(a.bottom);
};

export const Drafted: Story = {
  play: async ({ canvasElement }) => {
    await expectOneLine(canvasElement);
    await expectNoGlyphClip(canvasElement.querySelector('[data-card="name"]') as HTMLElement);
    const logo = canvasElement.querySelector('[data-card="logo-mark"]') as HTMLElement;
    const large = logo.querySelector("[data-carried]") as HTMLElement;
    const beside = large.nextElementSibling as HTMLElement;
    const grid = (large.parentElement as HTMLElement).getBoundingClientRect();
    const big = large.getBoundingClientRect();
    const column = beside.getBoundingClientRect();
    // 214 and 66 of 288 px with 8 between: the card's inside is 286 to 288 px.
    await expect(Math.abs(big.width / column.width - 214 / 66)).toBeLessThan(0.05);
    await expect(column.left - big.right).toBeCloseTo(8, 0);
    await expect(column.right).toBeLessThanOrEqual(grid.right + 0.5);
    await expect(column.bottom).toBeLessThanOrEqual(grid.bottom + 0.5);
  },
};
export const DraftedEnglish: Story = {
  decorators: [inEnglish],
  play: async ({ canvasElement }) => {
    await expectOneLine(canvasElement);
  },
};
export const BeingMadeFirst: Story = { args: { moment: "start" } };
export const BeingMadeBrand: Story = { args: { moment: "brand" } };
export const BeingMadeLogo: Story = { args: { moment: "logo" } };
export const Settled: Story = { args: { moment: "chosen" } };
export const OutOfDate: Story = { args: { moment: "logoChanged" } };
export const NotMade: Story = { args: { moment: "limit" } };
/** AI not set up: the card says to open and check, since no retry is offered (D2). */
export const NotSetUpCards: Story = {
  args: { moment: "notSetUp" },
  play: async ({ canvasElement }) => {
    const card = canvasElement.querySelector('[data-card="core-idea"]') as HTMLElement;
    await expect(card).toHaveTextContent(th.business.mark.look);
    await expect(card).not.toHaveTextContent(th.business.mark.tryAgain);
  },
};

export const List: Story = {
  args: { moment: "brand", part: "rail" },
  play: async ({ canvasElement }) => {
    const row = canvasElement.querySelector('[data-rail="core-idea"]') as HTMLElement;
    await expect(row).toHaveTextContent(th.business.next.rail.drafting);
  },
};
export const ListEnglish: Story = {
  args: { moment: "done", part: "rail" },
  decorators: [inEnglish],
};
export const ListFailed: Story = { args: { moment: "failed", part: "rail" } };

export const SlotDraft: Story = { args: { part: "slot" } };
export const SlotMaking: Story = { args: { part: "slot", moment: "brand", id: "core-idea" } };
export const SlotSettled: Story = { args: { part: "slot", moment: "chosen" } };
export const SlotOutOfDate: Story = {
  args: { part: "slot", moment: "logoChanged", id: "logo-mark" },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "วาดใหม่ ราว US$0.22" }),
    );
    await expect(args.onRun).toHaveBeenCalledWith("logo");
  },
};
export const SlotOutOfDateEnglish: Story = {
  args: { part: "slot", moment: "logoChanged", id: "logo-mark" },
  decorators: [inEnglish],
};
export const SlotLimit: Story = {
  args: { part: "slot", moment: "limit", id: "identity-frame" },
  decorators: [inEnglish],
};
export const SlotNotSetUp: Story = {
  args: { part: "slot", moment: "notSetUp", id: "core-idea" },
};
