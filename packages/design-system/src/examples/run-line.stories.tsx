import type { RunStepId } from "@orivilo/intent-engine";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { useLocale } from "../i18n/LocaleProvider";
import { atWindow } from "../testing/window";
import { en, expectFitsAt360, FixtureNote, inEnglish, th } from "./business-story-helpers";
import { nextStepOf } from "./next-step";
import type { RunHeld } from "./node-mark";
import { runFixture, type RunMoment } from "./run-fixtures";
import { RunFailures, RunLine, RunOffer, RunRegion } from "./run-line";

interface SampleProps {
  moment: RunMoment;
  held?: RunHeld | undefined;
  part?: "region" | "line" | "offer" | "today" | undefined;
  /** Stop and go on move the sample on, as the hook would. */
  drive?: boolean | undefined;
  onStop?: (() => void) | undefined;
  onGo?: (() => void) | undefined;
  onOpen?: ((node: string) => void) | undefined;
  onRetry?: ((step: RunStepId) => void) | undefined;
  onFocusLost?: (() => void) | undefined;
}

const FREE: RunHeld = { halted: null, pending: null };

/** One piece on a sample run: typed sample data, no model wrote a draft. */
function Sample({
  moment,
  held = FREE,
  part = "region",
  drive = false,
  onStop = () => {},
  onGo = () => {},
  onOpen = () => {},
  onRetry = () => {},
  onFocusLost,
}: SampleProps) {
  const locale = useLocale();
  const [now, setNow] = useState(moment);
  const view = runFixture(locale, now);
  const step = nextStepOf(view, { drafts: true });
  const stop = () => {
    onStop();
    if (drive) setNow("stopped");
  };
  const go = () => {
    onGo();
    if (drive) setNow("done");
  };
  const shared = { view, step, held, onStop: stop, onGo: go, onRetry, onFocusLost };
  return (
    <div className="flex min-w-0 flex-col gap-4 p-4">
      <FixtureNote drafts />
      {part === "line" ? (
        <div className="flex min-w-0 justify-center">
          <RunLine {...shared} />
        </div>
      ) : (
        <div className="flex w-full max-w-[22rem] min-w-0 flex-col gap-4">
          {part === "region" ? <RunRegion {...shared} onOpen={onOpen} /> : null}
          {part === "offer" ? <RunOffer view={view} held={held} onGo={go} /> : null}
          {part === "today" ? <RunFailures view={view} onRetry={onRetry} /> : null}
        </div>
      )}
    </div>
  );
}

const meta = {
  title: "Examples/Application: Run line",
  component: Sample,
  args: { moment: "brand", onStop: fn(), onGo: fn(), onOpen: fn(), onRetry: fn() },
  parameters: {
    docs: {
      description: {
        component:
          "What the board says of the run after the form (ORV-374, ORV-368 design sections 5 and 8): the region that takes the place of the next step, the alerts under it, the floating line and the offer on an old board. Every state comes from the engine's own view of a sample project. The drafts are typed sample data: no model wrote them.",
      },
    },
  },
} satisfies Meta<typeof Sample>;

export default meta;
type Story = StoryObj<typeof meta>;

const planeOf = (el: HTMLElement) => el.querySelector('[data-variant="emphasis"]') as HTMLElement;

export const On: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("status")).toHaveTextContent(th.business.run.title);
    await expect(planeOf(canvasElement)).toHaveTextContent("เติมแล้ว 4 จาก 9 ขั้น");
    await expect(canvas.queryByText(th.business.next.title)).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: th.business.run.stop }));
    await expect(args.onStop).toHaveBeenCalledTimes(1);
  },
};

export const OnEnglish: Story = {
  decorators: [inEnglish],
  play: async ({ canvasElement }) => {
    await expect(planeOf(canvasElement)).toHaveTextContent("4 of 9 steps filled");
  },
};

export const Start: Story = { args: { moment: "start" } };
export const Drawing: Story = { args: { moment: "logo" } };

/** Stop and go on are one button in one place: focus stays, also when the run ends. */
export const StopThenGoKeepsFocus: Story = {
  args: { drive: true },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const button = canvas.getByRole("button", { name: th.business.run.stop });
    button.focus();
    await userEvent.keyboard("{Enter}");
    await expect(button).toHaveTextContent(th.business.run.go);
    await expect(button).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(button).toHaveTextContent("ไปที่จุดยืน"));
    await expect(button).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onOpen).toHaveBeenCalledWith("positioning");
  },
};

export const Stopping: Story = { args: { moment: "stopping" } };
export const Stopped: Story = { args: { moment: "stopped" } };
export const StoppedEnglish: Story = { args: { moment: "stopped" }, decorators: [inEnglish] };
export const NoAnswer: Story = {
  args: { held: { halted: "unreachable", pending: null } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(th.business.run.offline)).toBeVisible();
    await expect(canvas.getAllByRole("status")).toHaveLength(1);
  },
};
export const Refused: Story = {
  args: { held: { halted: "refused", pending: null } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(th.business.run.refused)).toBeVisible();
    await expect(canvas.getByText(th.business.run.refusedLine)).toBeVisible();
    await expect(canvas.getByRole("button", { name: th.business.run.go })).toBeVisible();
    await expect(canvas.getAllByRole("status")).toHaveLength(1);
  },
};
export const RefusedEnglish: Story = {
  args: { held: { halted: "refused", pending: null } },
  decorators: [inEnglish],
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toHaveTextContent("Could not go on");
    await expect(canvasElement).toHaveTextContent(
      "What is drafted stays. Load this page again, then go on.",
    );
  },
};
export const Done: Story = { args: { moment: "done" } };
export const DoneEnglish: Story = { args: { moment: "done" }, decorators: [inEnglish] };
export const PartDone: Story = { args: { moment: "part" } };
export const Failed: Story = {
  args: { moment: "failed" },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: th.business.run.retry }),
    );
    await expect(args.onRetry).toHaveBeenCalledWith("brand");
  },
};
export const LimitReached: Story = { args: { moment: "limit" } };
export const BudgetUsedUp: Story = { args: { moment: "budget" }, decorators: [inEnglish] };
export const NotSetUp: Story = { args: { moment: "notSetUp", part: "today" } };
export const LogoFailed: Story = { args: { moment: "logoFailed", part: "today" } };

export const Offer: Story = {
  args: { moment: "offer", part: "offer" },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvasElement).toHaveTextContent("US$0.24");
    await userEvent.click(canvas.getByRole("button", { name: th.business.run.offer }));
    await expect(args.onGo).toHaveBeenCalledTimes(1);
  },
};
export const OfferEnglish: Story = {
  args: { moment: "offer", part: "offer" },
  decorators: [inEnglish],
};

export const OfferRefused: Story = {
  args: { moment: "offer", part: "offer", held: { halted: "refused", pending: null } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(th.business.run.refusedLine)).toBeVisible();
  },
};

/** The floating line is 50 px high, with 8 px of padding and the overlay shadow. */
const expectFloating = async (canvasElement: HTMLElement) => {
  const card = canvasElement.querySelector("[data-run-float]") as HTMLElement;
  await expect(card.getBoundingClientRect().height).toBe(50);
  await expect(getComputedStyle(card).paddingTop).toBe("8px");
  await expect(getComputedStyle(card).boxShadow).not.toBe("none");
  await expect(card.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth);
};

export const Line: Story = {
  args: { part: "line" },
  play: async ({ canvasElement }) => {
    await expectFloating(canvasElement);
  },
};
export const LineStopping: Story = { args: { part: "line", moment: "stopping" } };
export const LineStopped: Story = { args: { part: "line", moment: "stopped" } };
export const LineNoAnswer: Story = {
  args: { part: "line", held: { halted: "unreachable", pending: null } },
};
export const LineRefused: Story = {
  args: { part: "line", held: { halted: "refused", pending: null } },
  play: async ({ canvasElement }) => {
    await expectFloating(canvasElement);
    await expect(canvasElement).toHaveTextContent(th.business.run.refused);
  },
};
export const LineFailedEnglish: Story = {
  args: { part: "line", moment: "failed" },
  decorators: [inEnglish],
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toHaveTextContent(
      "Could not draft Brand personality and Core idea",
    );
  },
};

/** The line that had focus goes when the run ends well: the board is told, to move focus. */
export const LineEndsWithFocus: Story = {
  args: { part: "line", drive: true, moment: "stopped", onFocusLost: fn() },
  play: async ({ canvasElement, args }) => {
    within(canvasElement).getByRole("button", { name: th.business.run.go }).focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(canvasElement.querySelector("[data-run-float]")).toBeNull());
    await expect(args.onFocusLost).toHaveBeenCalled();
  },
};

const NARROW: NonNullable<Story["decorators"]> = (Story) => (
  <div data-narrow="" className="w-[360px] max-w-full overflow-hidden">
    <Story />
  </div>
);

export const At360: Story = {
  args: { moment: "stopped" },
  decorators: [NARROW],
  play: async ({ canvasElement }) => {
    await atWindow(360, 800, () => expectFitsAt360(canvasElement));
  },
};
export const LineAt360: Story = {
  args: { part: "line" },
  decorators: [NARROW, inEnglish],
  play: async ({ canvasElement }) => {
    await atWindow(360, 800, async () => {
      await expectFloating(canvasElement);
      await expectFitsAt360(canvasElement);
      await expect(
        within(canvasElement).getByRole("button", { name: en.business.run.stop }),
      ).toBeVisible();
    });
  },
};
