import type { RunStepId } from "@orivilo/intent-engine";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { useLocale, useMessages } from "../i18n/LocaleProvider";
import { fill, type Messages } from "../i18n/messages/index";
import { atWindow } from "../testing/window";
import { en, expectFitsAt360, FixtureNote, inEnglish, th } from "./business-story-helpers";
import { nextStepOf } from "./next-step";
import type { RunHeld } from "./node-mark";
import { runFixture, type RunMoment } from "./run-fixtures";
import { BoardLine, boardLineOf, OfferLine, SecondLine, useSecondLine } from "./run-line";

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
  /** The limit's time is this many ms from the story's start. */
  soon?: number | undefined;
}

const FREE: RunHeld = { halted: null, pending: null };
/** The brand step's try, with what the press costs (D33). */
const RETRY_BRAND = fill(th.business.run.retryCost, { amount: "US$0.02" });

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
  soon,
}: SampleProps) {
  const locale = useLocale();
  const [now, setNow] = useState(moment);
  const [retryAt] = useState(() => (soon === undefined ? null : Date.now() + soon));
  const sample = runFixture(locale, now);
  const view =
    retryAt === null || sample.run === undefined
      ? sample
      : {
          ...sample,
          run: {
            ...sample.run,
            steps: sample.run.steps.map((s) => (s.state === "failed" ? { ...s, retryAt } : s)),
          },
        };
  const step = nextStepOf(view, { drafts: true });
  const stop = () => {
    onStop();
    if (drive) setNow("stopped");
  };
  const go = () => {
    onGo();
    if (drive) setNow("done");
  };
  const m = useMessages();
  const props = { view, step, held, openNode: part === "line" ? "situation" : undefined };
  const first = boardLineOf(m, locale, props);
  const second = useSecondLine({ ...props, said: first, onRetry, onOffer: go });
  return (
    <div className="flex min-w-0 flex-col gap-4 p-4">
      <FixtureNote drafts />
      <div className="@container flex w-full min-w-0 flex-col items-center gap-2">
        {part !== undefined ? <SecondLine said={second} onFocusLost={onFocusLost} /> : null}
        {part === "region" || part === "line" ? (
          <BoardLine {...props} onStop={stop} onGo={go} onOpen={onOpen} onFocusLost={onFocusLost} />
        ) : null}
        {part !== undefined ? <OfferLine said={second} onFocusLost={onFocusLost} /> : null}
      </div>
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
          "What the board says of where the work stands (ORV-374, ORV-379 design section 6): one line for the run or the next step, and the second line for a step that failed or the offer on an old board. Every state comes from the engine's own view of a sample project. The drafts are typed sample data: no model wrote them.",
      },
    },
  },
} satisfies Meta<typeof Sample>;

export default meta;
type Story = StoryObj<typeof meta>;

const planeOf = (el: HTMLElement) => el.querySelector("[data-run-region]") as HTMLElement;

export const On: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("status")).toHaveTextContent("AI กำลังร่าง");
    await expect(planeOf(canvasElement)).toHaveTextContent("เติมแล้ว 4 จาก 10");
    await expect(canvas.queryByText(th.business.next.title)).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: th.business.run.stop }));
    await expect(args.onStop).toHaveBeenCalledTimes(1);
  },
};

export const OnEnglish: Story = {
  decorators: [inEnglish],
  play: async ({ canvasElement }) => {
    await expect(planeOf(canvasElement)).toHaveTextContent("4 of 10 filled");
  },
};

export const Start: Story = { args: { moment: "start" } };
export const Drawing: Story = { args: { moment: "logo" } };

/** The button takes no press for 600 ms after its meaning changed. */
const changedAWhileAgo = () => new Promise((done) => setTimeout(done, 650));

/** A second press right after the first does nothing. The line is as wide as its words, centred. */
async function doublePress(canvasElement: HTMLElement, m: Messages, args: SampleProps) {
  await document.fonts.ready;
  const button = within(canvasElement).getByRole("button", { name: m.business.run.stop });
  await userEvent.click(button);
  await userEvent.click(button);
  await expect(args.onStop).toHaveBeenCalledTimes(1);
  await expect(args.onGo).not.toHaveBeenCalled();
  await expect(button).toHaveTextContent(m.business.run.go);
  await changedAWhileAgo();
  await userEvent.click(button);
  await expect(args.onGo).toHaveBeenCalledTimes(1);
}

export const DoublePressOnStop: Story = {
  args: { drive: true },
  play: async ({ canvasElement, args }) => {
    await atWindow(360, 800, () => doublePress(canvasElement, th, args));
  },
};

export const DoublePressOnStopEnglish: Story = {
  args: { drive: true },
  decorators: [inEnglish],
  play: async ({ canvasElement, args }) => {
    await doublePress(canvasElement, en, args);
  },
};

export const DoublePressOnTheLine: Story = {
  args: { drive: true, part: "line" },
  play: async ({ canvasElement, args }) => {
    const line = within(canvasElement);
    await userEvent.click(line.getByRole("button", { name: th.business.run.stop }));
    await userEvent.click(line.getByRole("button", { name: th.business.run.go }));
    await expect(args.onGo).not.toHaveBeenCalled();
    await changedAWhileAgo();
    await userEvent.click(line.getByRole("button", { name: th.business.run.go }));
    await expect(args.onGo).toHaveBeenCalledTimes(1);
  },
};

/** At a limit "try again" comes once the time has passed, with no reload. */
export const RetryComesAfterTheTime: Story = {
  args: { moment: "limit", part: "today", soon: 1_500 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("button", { name: RETRY_BRAND })).toBeNull();
    await waitFor(() => expect(canvas.getByRole("button", { name: RETRY_BRAND })).toBeVisible(), {
      timeout: 4_000,
    });
  },
};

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
    await changedAWhileAgo();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(button).toHaveTextContent("ไปที่จุดยืน"));
    await expect(button).toHaveFocus();
    await changedAWhileAgo();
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
    // One line says it.
    await expect(canvas.getAllByText(th.business.run.offline)).toHaveLength(1);
    await expect(canvas.getAllByRole("status")).toHaveLength(1);
  },
};
export const Refused: Story = {
  args: { held: { halted: "refused", pending: null } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByText(th.business.run.refused)).toHaveLength(1);
    await expect(canvasElement).toHaveTextContent(th.business.run.refusedLine);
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
      "What is drafted stays. Load this page again, then try again.",
    );
  },
};
export const Done: Story = { args: { moment: "done" } };
export const DoneEnglish: Story = { args: { moment: "done" }, decorators: [inEnglish] };
export const PartDone: Story = { args: { moment: "part" } };
export const Failed: Story = {
  args: { moment: "failed" },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: RETRY_BRAND }));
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
    await expect(canvasElement).toHaveTextContent("US$0.29");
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
    await expect(canvasElement).toHaveTextContent(th.business.run.refusedLine);
  },
};

/** The line is a bar: at least 44 px high, with the float shadow, inside the window. */
const expectFloating = async (canvasElement: HTMLElement) => {
  const card = canvasElement.querySelector("[data-run-float]") as HTMLElement;
  await expect(card.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
  await expect(card.getBoundingClientRect().height).toBeLessThanOrEqual(80);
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
