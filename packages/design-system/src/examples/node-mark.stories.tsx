import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { Card, NodeStateMark, Row, RowList } from "../components/index";
import { useLocale, useMessages } from "../i18n/LocaleProvider";
import { expectNoGlyphClip } from "../testing/visual-asserts";
import { CardBody } from "./board-card";
import { FixtureNote, inEnglish, th } from "./business-story-helpers";
import { nodeTitle } from "./business-text";
import { sourcesOf } from "./logo-mark-fixtures";
import { PATH_NODES, type PathNodeId } from "./next-step";
import { nodeFrameFor, NodeSlot, railMarkOf, type RunHeld } from "./node-mark";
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
              const rail = railMarkOf(m, nodeFrameFor(m, locale, view, node, { held: FREE }));
              return (
                <Row
                  key={node}
                  data-rail={node}
                  lead={rail.Glyph ? <rail.Glyph /> : null}
                  title={nodeTitle(m, node)}
                  end={
                    <span
                      className={
                        rail.ink === "primary"
                          ? "text-body-sm text-text-primary"
                          : "text-body-sm text-text-secondary"
                      }
                    >
                      {rail.word}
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
            const frame = nodeFrameFor(m, locale, view, node, { held: FREE });
            return (
              // 320 px is the board's card: 288 px inside its padding.
              <Card key={node} className="w-80 max-w-full" data-card={node}>
                <p className="text-label-md">{nodeTitle(m, node)}</p>
                <div data-card-line="">
                  <NodeStateMark state={frame.state} word={frame.word} />
                </div>
                <CardBody id={node} view={view} held={FREE} sources={sources} />
                {frame.made ? <p className="text-body-sm">{frame.made.word}</p> : null}
                {frame.action ? <p className="text-body-sm">{frame.action.label}</p> : null}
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
          "How a node stands while the run is on and after it (ORV-374, ORV-368 design sections 6 and 7): the card's state, body, maker and action, the mark and word of the list, and the slot of the step's panel. Every state comes from the engine's own view of a sample project. The drafts are typed sample data and the pictures are fixtures: no model made them.",
      },
    },
  },
} satisfies Meta<typeof Sample>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Drafted: Story = {
  play: async ({ canvasElement }) => {
    const card = (id: string) => canvasElement.querySelector(`[data-card="${id}"]`) as HTMLElement;
    await expect(card("positioning")).toHaveTextContent(th.business.mark.choose);
    await expect(card("positioning")).toHaveTextContent(th.business.mark.openPick);
    await expectNoGlyphClip(card("name"));
    const logo = card("logo-mark");
    const large = logo.querySelector("[data-carried]") as HTMLElement;
    const beside = large.nextElementSibling as HTMLElement;
    const grid = (large.parentElement as HTMLElement).getBoundingClientRect();
    const big = large.getBoundingClientRect();
    const column = beside.getBoundingClientRect();
    // 107 to 33, with 8 between.
    await expect(Math.abs(big.width / column.width - 214 / 66)).toBeLessThan(0.05);
    await expect(column.left - big.right).toBeCloseTo(8, 0);
    await expect(column.right).toBeLessThanOrEqual(grid.right + 0.5);
    await expect(column.bottom).toBeLessThanOrEqual(grid.bottom + 0.5);
  },
};
export const DraftedEnglish: Story = {
  decorators: [inEnglish],
};
export const BeingMadeFirst: Story = { args: { moment: "start" } };
export const BeingMadeBrand: Story = { args: { moment: "brand" } };
export const BeingMadeLogo: Story = { args: { moment: "logo" } };
export const Settled: Story = { args: { moment: "chosen" } };
export const OutOfDate: Story = { args: { moment: "logoChanged" } };
export const NotMade: Story = { args: { moment: "limit" } };
/** AI not set up: the card says to open, since no retry is offered (D2). */
export const NotSetUpCards: Story = {
  args: { moment: "notSetUp" },
  play: async ({ canvasElement }) => {
    const card = canvasElement.querySelector('[data-card="core-idea"]') as HTMLElement;
    await expect(card).toHaveTextContent(th.business.mark.open);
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
      within(canvasElement).getByRole("button", { name: "วาดใหม่ ราว US$0.23" }),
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
