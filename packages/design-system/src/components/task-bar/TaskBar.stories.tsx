import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { DEFAULT_LOCALE, isLocale } from "../../i18n/locale";
import { LocaleProvider } from "../../i18n/LocaleProvider";
import { messagesFor } from "../../i18n/messages/index";
import { Button } from "../button/Button";
import {
  emptyStateFixtures,
  fixtureJobs,
  fixtureManyJobs,
  fixtureTaskJobs,
  fixtureTaskJobsEn,
} from "../fixtures";
import { BOARD } from "../canvas-board/fixtures";
import { Stateful } from "../canvas-board/story-shell";
import { Matrix, Narrow as NarrowFrame } from "../matrix";
import {
  expectFrameCutsNoInk,
  expectGlass,
  expectGround,
  expectLabelInkWhole,
  expectRimAtRest,
  expectRowTile,
  expectScrollMarkClear,
  glassShare,
  inVitest,
  lastShadowColor,
  lengthToken,
  numberToken,
  parseCssColor,
  resolvedColor,
  rimOf,
  tabToRegion,
} from "../../testing/visual-asserts";
import { atWindow, withMedia } from "../../testing/window";
import { TaskBar, type TaskJob } from "./TaskBar";

const meta = {
  title: "Application/Task bar",
  component: TaskBar,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "The jobs strip at the foot of the board (E4-5 part 2): a one-line summary, a toggle and a list of job rows with progress, the reason a job failed and a retry. Every job says where its result comes from, by rules or mock data; nothing here claims AI. Every story's jobs are mock data or worked out by rules, not live generation. Inside a board, a job whose node is on the board has a Go to node button.",
      },
    },
  },
  args: { jobs: fixtureTaskJobs, defaultExpanded: true },
  decorators: [(Story) => <div className="max-w-2xl">{Story()}</div>],
} satisfies Meta<typeof TaskBar>;

export default meta;
type Story = StoryObj<typeof meta>;

const intersects = (a: DOMRect, b: DOMRect) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
const bar = (root: HTMLElement) => root.querySelector<HTMLElement>(".ds-taskbar") as HTMLElement;
/** The bar's own announcer; Progress and Button keep status regions of their own. */
const announcer = (root: HTMLElement) =>
  bar(root).querySelector<HTMLElement>(":scope > [role='status']") as HTMLElement;
/** The board's zoom, read from the viewport transform. */
const viewportScale = (root: HTMLElement) => {
  const el = root.querySelector<HTMLElement>(".react-flow__viewport") as HTMLElement;
  return new DOMMatrixReadOnly(getComputedStyle(el).transform).a;
};
const viewportTransform = (root: HTMLElement) =>
  getComputedStyle(root.querySelector(".react-flow__viewport") as HTMLElement).transform;
/**
 * How long a jump may take to settle. The glide is 200 ms; a loaded CI runner runs a play 3.4 to 8
 * times slower than a Mac (about 450 ms there), so 4000 ms is about 8 times the local glide.
 */
const SETTLE_LIMIT_MS = 4000;
const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
/**
 * Waits, in one `waitFor`, until the viewport has left the transform it had before the jump and
 * stood still over two animation frames, then returns what `read` gives at that moment. A read made
 * while the glide runs shows a node still on its way, not where it lands (ORV-325 C1), and a read
 * made before the settle is not repeated by a later assertion.
 */
const settledRead = <T,>(root: HTMLElement, before: string, read: () => T): Promise<T> =>
  waitFor(
    async () => {
      const at = viewportTransform(root);
      expect(at).not.toBe(before);
      await nextFrame();
      await nextFrame();
      expect(viewportTransform(root)).toBe(at);
      return read();
    },
    { timeout: SETTLE_LIMIT_MS },
  );
const rowOf = (root: HTMLElement, id: string) =>
  root.querySelector<HTMLElement>(`[data-job-id="${id}"]`) as HTMLElement;

/**
 * Row 23 (R3-B.4): each job row is a tile on the bar's card ground, a compact gap apart and no
 * divider; the running row is the current row, the ink plane with no rim and its own ink.
 */
async function expectJobTiles(scope: HTMLElement) {
  const rows = Array.from(scope.querySelectorAll<HTMLElement>(".ds-taskbar__row"));
  await expect(rows.length).toBeGreaterThan(1);
  const gap = lengthToken(rows[0] as HTMLElement, "--cmp-row-gap-compact");
  for (const [i, row] of rows.entries()) {
    if (row.dataset["state"] === "running") {
      expectGround(row, "--cmp-row-bg-current");
      await expect(getComputedStyle(row).color).toBe(resolvedColor(row, "--cmp-row-fg-current"));
      await expect(rimOf(row), "the current row draws no rim").toBeNull();
    } else {
      expectRowTile(row, "--cmp-row-bg-on-card");
    }
    const next = rows[i + 1];
    if (next) {
      await expect(
        Math.abs(next.getBoundingClientRect().top - row.getBoundingClientRect().bottom - gap),
      ).toBeLessThanOrEqual(0.5);
    }
  }
}

/**
 * ORV-329 P5: where the list overflows and the scroll bar is drawn, the row tiles end as far from
 * the thumb's lane (the bar, whose own 1 px padding sits inside it) as they start from the
 * viewport's edge, so the thumb never runs on a tile's corner.
 */
async function expectTileClearOfThumb(cell: HTMLElement) {
  const scroll = cell.querySelector<HTMLElement>(".ds-taskbar__scroll") as HTMLElement;
  const viewport = scroll.querySelector<HTMLElement>(".ds-scroll__viewport") as HTMLElement;
  await expect(viewport.scrollHeight, "the matrix list overflows").toBeGreaterThan(
    viewport.clientHeight,
  );
  const lane = await waitFor(() => {
    const found = scroll.querySelector<HTMLElement>('.ds-scroll__bar[data-orientation="vertical"]');
    expect(found).not.toBeNull();
    return found as HTMLElement;
  });
  const tile = cell.querySelector<HTMLElement>(".ds-taskbar__row") as HTMLElement;
  const startGap = tile.getBoundingClientRect().left - viewport.getBoundingClientRect().left;
  await expect(startGap).toBeGreaterThan(0);
  await expect(
    Math.abs(lane.getBoundingClientRect().left - tile.getBoundingClientRect().right - startGap),
  ).toBeLessThanOrEqual(0.5);
}

/** The panel the toggle controls. */
const panelOf = (root: HTMLElement) =>
  root.querySelector<HTMLElement>(".ds-taskbar__panel") as HTMLElement;

/** The empty form's mock action: counts presses, starts nothing (no command starts a job yet). */
const startJob = fn();
const emptyAction = (label: string) => (
  <Button variant="secondary" size="sm" onClick={startJob}>
    {label}
  </Button>
);

/**
 * Collapsed with no jobs: the summary says so; opening shows the empty form, a tile, a title over
 * the words and no action. The bar's own status stays empty. Mock: no jobs.
 */
export const Empty: Story = {
  args: { jobs: [], defaultExpanded: false },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("region", { name: "งาน" })).toBeVisible();
    await expect(canvas.getByText("ยังไม่มีงาน")).toBeVisible();
    const toggle = canvas.getByRole("button", { name: "แสดงงาน" });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(toggle);
    await expect(canvas.getByRole("button", { name: "ซ่อนงาน" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    // The list fades in over a short time after a press.
    await waitFor(() =>
      expect(
        canvas.getByRole("heading", { level: 3, name: "ยังไม่มีงานบนบอร์ดนี้" }),
      ).toBeVisible(),
    );
    await expect(canvas.getByText("งานที่เริ่มบนบอร์ดจะแสดงที่นี่")).toBeVisible();
    await expect(announcer(canvasElement)).toHaveTextContent("");
    await expect(within(panelOf(canvasElement)).queryAllByRole("button")).toHaveLength(0);
  },
};

/** With `emptyAction` the host's own button shows under the words once the panel is open. Mock action. */
export const EmptyWithAction: Story = {
  args: { jobs: [], defaultExpanded: false, emptyAction: emptyAction("เริ่มงานแรก") },
  play: async ({ canvasElement }) => {
    startJob.mockClear();
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "แสดงงาน" }));
    const action = await canvas.findByRole("button", { name: "เริ่มงานแรก" });
    await expect(canvas.getByRole("heading", { level: 3 })).toHaveTextContent(
      "ยังไม่มีงานบนบอร์ดนี้",
    );
    await userEvent.click(action);
    await expect(startJob).toHaveBeenCalledTimes(1);
  },
};

function TurnsEmptyHost() {
  const [jobs, setJobs] = useState<readonly TaskJob[]>([fixtureJobs.failed]);
  return <TaskBar jobs={jobs} defaultExpanded onRetry={() => setJobs([])} />;
}

/**
 * The last job leaves while the person holds its retry button: the form takes the row's place, the
 * bar's own status says so and the toggle takes the keyboard. Mock job.
 */
export const TurnsEmpty: Story = {
  render: () => <TurnsEmptyHost />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const retry = canvas.getByRole("button", { name: `ลองอีกครั้ง ${fixtureJobs.failed.name}` });
    retry.focus();
    await expect(retry).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(announcer(canvasElement)).toHaveTextContent("ยังไม่มีงาน"));
    await expect(canvas.getByRole("heading", { level: 3 })).toHaveTextContent(
      "ยังไม่มีงานบนบอร์ดนี้",
    );
    await waitFor(() => expect(canvas.getByRole("button", { name: "ซ่อนงาน" })).toHaveFocus());
    await expect(
      canvasElement.querySelector(".ds-taskbar__summary"),
      "the summary reads the empty words",
    ).toHaveTextContent("ยังไม่มีงาน");
  },
};

/** The empty form in English, opened, with the host's action. Mock action. */
export const EmptyInEnglish: Story = {
  args: { jobs: [], defaultExpanded: false, emptyAction: emptyAction("Start the first job") },
  decorators: [(Story) => <LocaleProvider locale="en">{Story()}</LocaleProvider>],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("No jobs yet")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Show jobs" }));
    await waitFor(() =>
      expect(
        canvas.getByRole("heading", { level: 3, name: "No jobs on this board yet" }),
      ).toBeVisible(),
    );
    await expect(canvas.getByText("Jobs you start on the board show up here")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Start the first job" })).toBeVisible();
  },
};

/**
 * The empty form opened in a 360 px frame: the tile, the wrapped words and the action stay inside
 * the bar. The bar's root is the one clip in the frame (`recipes.css`), so every part from the
 * title up to the panel must show its overflow and the title must lie inside the bar's padding box.
 */
export const EmptyAt360: Story = {
  args: {
    jobs: [],
    defaultExpanded: true,
    emptyAction: emptyAction(emptyStateFixtures.th.barAction),
  },
  decorators: [(Story) => <NarrowFrame>{Story()}</NarrowFrame>],
  play: async ({ canvasElement }) => {
    const root = bar(canvasElement);
    const frame = root.parentElement as HTMLElement;
    await expect(frame.scrollWidth).toBeLessThanOrEqual(360);
    const title = canvasElement.querySelector<HTMLElement>(".ds-empty-state__title") as HTMLElement;
    for (let el: HTMLElement | null = title; el && el !== root; el = el.parentElement) {
      const style = getComputedStyle(el);
      await expect(style.overflowX, `${el.className} clips on x`).toBe("visible");
      await expect(style.overflowY, `${el.className} clips on y`).toBe("visible");
    }
    const rootStyle = getComputedStyle(root);
    const inner = root.getBoundingClientRect();
    const box = title.getBoundingClientRect();
    await expect(box.left).toBeGreaterThanOrEqual(
      inner.left + parseFloat(rootStyle.borderLeftWidth),
    );
    await expect(box.right).toBeLessThanOrEqual(
      inner.right - parseFloat(rootStyle.borderRightWidth),
    );
    const action = within(canvasElement).getByRole("button", {
      name: emptyStateFixtures.th.barAction,
    });
    await expect(action.getBoundingClientRect().right).toBeLessThanOrEqual(inner.right);
    if (inVitest) {
      await expectLabelInkWhole(title);
      await expectFrameCutsNoInk(title, root);
    }
  },
};

/**
 * The empty form opened under the three profiles in both modes. Six bars share one document, so
 * axe's landmark-unique rule is off here, as in `RecipesAndModes`. Mock action.
 */
export const EmptyRecipesAndModes: Story = {
  parameters: { a11y: { config: { rules: [{ id: "landmark-unique", enabled: false }] } } },
  args: { jobs: [], defaultExpanded: true, emptyAction: emptyAction("เริ่มงานแรก") },
  render: (args) => (
    <Matrix>
      <TaskBar {...args} />
    </Matrix>
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll("[data-matrix-cell]")).toHaveLength(6);
    await expect(within(canvasElement).getAllByRole("heading", { level: 3 })).toHaveLength(6);
  },
};

/** One line: only non-zero counts, in the order queued, running, failed, done. Mock jobs. */
export const Collapsed: Story = {
  args: {
    jobs: [fixtureJobs.failed, fixtureJobs.running, fixtureJobs.done, fixtureJobs.longName],
    defaultExpanded: false,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("กำลังทำ 1 งาน, ไม่สำเร็จ 1 งาน, เสร็จแล้ว 2 งาน")).toBeVisible();
    const toggle = canvas.getByRole("button", { name: "แสดงงาน" });
    const panel = canvasElement.querySelector(
      `[id="${toggle.getAttribute("aria-controls") ?? ""}"]`,
    );
    await expect(panel).not.toBeVisible();
  },
};

/** Queued rows from rules and from mock data: a mark, the word, the basis, no progress bar. */
export const Queued: Story = {
  args: {
    jobs: [fixtureJobs.queued, { ...fixtureJobs.queued, id: "job-queued-2", basis: "mock" }],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByText("รอคิว").length).toBeGreaterThan(0);
    await expect(canvas.getByText("ตามกฎ")).toBeVisible();
    await expect(canvas.getByText("ข้อมูลจำลอง")).toBeVisible();
    await expect(canvas.queryByRole("progressbar")).toBeNull();
  },
};

/** Known length, a value past the maximum (clamped) and an unknown length. Mock jobs. */
export const Running: Story = {
  args: {
    jobs: [
      fixtureJobs.running,
      { ...fixtureJobs.running, id: "job-over", name: "เกินช่วง", value: 140 },
      fixtureJobs.runningUnknown,
    ],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const known = canvas.getByRole("progressbar", { name: fixtureJobs.running.name });
    await expect(known).toHaveAttribute("aria-valuenow", "40");
    await expect(canvas.getByText("40%")).toBeVisible();
    await expect(canvas.getByRole("progressbar", { name: "เกินช่วง" })).toHaveAttribute(
      "aria-valuenow",
      "100",
    );
    const unknown = canvas.getByRole("progressbar", { name: fixtureJobs.runningUnknown.name });
    await expect(unknown).not.toHaveAttribute("aria-valuenow");
    await expect(canvas.getByText("กำลังทำงาน")).toBeVisible();
    // ORV-194 row 7: the one-line job title shows the whole stack of ฟื้ ปั้ ปี๊.
    const title = canvasElement.querySelector<HTMLElement>(
      ".ds-taskbar__progress .ds-progress__label",
    );
    if (!title) throw new Error("the running job has no progress label");
    if (inVitest) await expectLabelInkWhole(title);
  },
};

/** Under reduced motion the sweep and the retry spinner are switched off by the recipe. Mock jobs. */
export const RunningReducedMotion: Story = {
  args: { jobs: [fixtureJobs.runningUnknown] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("กำลังทำงาน")).toBeVisible();
    const fillEl = canvasElement.querySelector<HTMLElement>(".ds-progress__fill");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    await expect(getComputedStyle(fillEl as HTMLElement).animationName === "none").toBe(reduce);
    const noneFor = (part: string) => {
      for (const sheet of Array.from(document.styleSheets)) {
        for (const rule of Array.from(sheet.cssRules)) {
          if (
            rule instanceof CSSMediaRule &&
            rule.conditionText.includes("prefers-reduced-motion")
          ) {
            for (const inner of Array.from(rule.cssRules)) {
              if (
                inner instanceof CSSStyleRule &&
                inner.selectorText.includes(part) &&
                inner.style.animationName === "none"
              ) {
                return true;
              }
            }
          }
        }
      }
      return false;
    };
    await expect(noneFor(".ds-progress")).toBe(true);
    // The retry spinner is essential motion: no reduced-motion rule stops it.
    await expect(noneFor(".ds-spin")).toBe(false);
  },
};

/** A done job shows a check and the word; no jump appears off the board. Mock job. */
export const Done: Story = {
  args: { jobs: [fixtureJobs.done] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("เสร็จแล้ว")).toBeVisible();
    await expect(canvasElement.querySelector(".ds-taskbar__row svg")).not.toBeNull();
    await expect(canvas.queryByRole("button", { name: /ไปที่โหนด/ })).toBeNull();
  },
};

/** A failed job gives the reason in full and a retry that names the job. Mock job. */
export const Failed: Story = {
  args: { jobs: [fixtureJobs.longReason], onRetry: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("ไม่สำเร็จ")).toBeVisible();
    const reason = canvas.getByText(fixtureJobs.longReason.reason);
    await expect(reason).toBeVisible();
    // Wrapped in full: no ellipsis, no sideways overflow.
    await expect(getComputedStyle(reason).textOverflow).not.toBe("ellipsis");
    await expect(reason.scrollWidth <= reason.clientWidth).toBe(true);
    const retry = canvas.getByRole("button", {
      name: `ลองอีกครั้ง ${fixtureJobs.longReason.name}`,
    });
    await expect(retry).toHaveTextContent("ลองอีกครั้ง");
    await userEvent.click(retry);
    await expect(args.onRetry).toHaveBeenCalledTimes(1);
    await expect(args.onRetry).toHaveBeenCalledWith(fixtureJobs.longReason.id);
  },
};

/** Without `onRetry` a failed job gives the reason and no button. Mock job. */
export const FailedWithoutRetry: Story = {
  args: { jobs: [fixtureJobs.failed] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(fixtureJobs.failed.reason)).toBeVisible();
    await expect(canvas.queryByRole("button", { name: /ลองอีกครั้ง/ })).toBeNull();
  },
};

function SlowHost({ onRetry }: { onRetry: (id: string) => void }) {
  const [jobs, setJobs] = useState<readonly TaskJob[]>([fixtureJobs.failed]);
  return (
    <TaskBar
      jobs={jobs}
      defaultExpanded
      onRetry={(id) => {
        onRetry(id);
        // The host is slow: it moves the job to the queue a moment later.
        setTimeout(() => setJobs([{ ...fixtureJobs.failed, state: "queued" }]), 300);
      }}
    />
  );
}

/** Retry waits for the host: a second press does nothing, then focus lands on the row. Mock job. */
export const RetryPending: Story = {
  args: { onRetry: fn() },
  render: (args) => <SlowHost onRetry={args.onRetry as (id: string) => void} />,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const retry = canvas.getByRole("button", { name: `ลองอีกครั้ง ${fixtureJobs.failed.name}` });
    await userEvent.click(retry);
    await userEvent.click(retry);
    await expect(args.onRetry).toHaveBeenCalledTimes(1);
    await expect(retry).toHaveAttribute("aria-disabled", "true");
    await waitFor(() => expect(canvas.queryByRole("button", { name: /ลองอีกครั้ง/ })).toBeNull());
    await waitFor(() => expect(rowOf(canvasElement, fixtureJobs.failed.id)).toHaveFocus());
  },
};

function AgainHost({ onRetry }: { onRetry: (id: string) => void }) {
  const [state, setState] = useState<"failed" | "queued">("failed");
  const job = { ...fixtureJobs.failed, state } as TaskJob;
  return (
    <div className="flex flex-col gap-3">
      <TaskBar jobs={[job]} defaultExpanded onRetry={onRetry} />
      <button type="button" onClick={() => setState((s) => (s === "failed" ? "queued" : "failed"))}>
        สลับสถานะ
      </button>
    </div>
  );
}

/** The job fails again with the same reason after a retry: Retry is enabled and works again. Mock job. */
export const RetryAgain: Story = {
  args: { onRetry: fn() },
  render: (args) => <AgainHost onRetry={args.onRetry as (id: string) => void} />,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const name = `ลองอีกครั้ง ${fixtureJobs.failed.name}`;
    await userEvent.click(canvas.getByRole("button", { name }));
    await expect(args.onRetry).toHaveBeenCalledTimes(1);
    await userEvent.click(canvas.getByRole("button", { name: "สลับสถานะ" }));
    await waitFor(() => expect(canvas.queryByRole("button", { name })).toBeNull());
    await userEvent.click(canvas.getByRole("button", { name: "สลับสถานะ" }));
    const again = await canvas.findByRole("button", { name });
    await expect(again).not.toHaveAttribute("aria-disabled", "true");
    await userEvent.click(again);
    await expect(args.onRetry).toHaveBeenCalledTimes(2);
  },
};

function AnnounceHost() {
  const [step, setStep] = useState(0);
  const jobs: TaskJob[] = [
    { ...fixtureJobs.queued, state: step > 0 ? "running" : "queued" } as TaskJob,
    { ...fixtureJobs.running, value: 40 + step * 10 },
  ];
  return (
    <div className="flex flex-col gap-3">
      <TaskBar jobs={jobs} />
      <button type="button" onClick={() => setStep((s) => s + 1)}>
        ขั้นต่อไป
      </button>
    </div>
  );
}

/** The live region is empty at first; a state change is announced, a percent change is not. Mock jobs. */
export const Announce: Story = {
  render: () => <AnnounceHost />,
  play: async ({ canvasElement }) => {
    const live = announcer(canvasElement);
    await expect(live).toHaveTextContent("");
    await userEvent.click(within(canvasElement).getByRole("button", { name: "ขั้นต่อไป" }));
    await waitFor(() => expect(live).toHaveTextContent(`${fixtureJobs.queued.name}: กำลังทำงาน`));
    await expect(live).not.toHaveTextContent(fixtureJobs.running.name);
    await userEvent.click(within(canvasElement).getByRole("button", { name: "ขั้นต่อไป" }));
    await waitFor(() => expect(live).toHaveTextContent(""));
  },
};

/** A controlled `expanded` wins over a press; the change is reported. Mock jobs. */
export const Controlled: Story = {
  args: { expanded: false, onExpandedChange: fn() },
  play: async ({ canvasElement, args }) => {
    const toggle = within(canvasElement).getByRole("button", { name: "แสดงงาน" });
    await userEvent.click(toggle);
    await expect(args.onExpandedChange).toHaveBeenCalledWith(true);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(toggle).toHaveFocus();
  },
};

/** Tab reaches the toggle, then the list region, then each row's buttons in order. Mock jobs. */
export const Keyboard: Story = {
  args: {
    jobs: [fixtureJobs.failed, fixtureJobs.done, fixtureJobs.longReason],
    onRetry: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.tab();
    const toggle = canvas.getByRole("button", { name: "ซ่อนงาน" });
    await expect(toggle).toHaveFocus();
    await expect(getComputedStyle(toggle).outlineStyle).not.toBe("none");
    await userEvent.tab();
    await expect(canvas.getByRole("region", { name: "รายการงาน" })).toHaveFocus();
    await userEvent.tab();
    await expect(
      canvas.getByRole("button", { name: `ลองอีกครั้ง ${fixtureJobs.failed.name}` }),
    ).toHaveFocus();
    await userEvent.tab();
    await expect(
      canvas.getByRole("button", { name: `ลองอีกครั้ง ${fixtureJobs.longReason.name}` }),
    ).toHaveFocus();
    await userEvent.tab({ shift: true });
    await userEvent.tab({ shift: true });
    await userEvent.tab({ shift: true });
    await expect(toggle).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(toggle).toHaveFocus();
  },
};

/** Twelve jobs: the list scrolls inside the bar and the bar stays at its cap. Mock jobs. */
export const Overflow: Story = {
  args: { jobs: fixtureManyJobs },
  play: async ({ canvasElement }) => {
    const viewport = within(canvasElement).getByRole("region", { name: "รายการงาน" });
    await expect(viewport.scrollHeight > viewport.clientHeight).toBe(true);
    await expect(viewport.clientHeight <= 320).toBe(true);
    // R1 (ORV-336): the list's focus mark is clear of the tiles and the text.
    await tabToRegion(viewport);
    expectScrollMarkClear(viewport);
  },
};

const mixedJobs: readonly TaskJob[] = [
  fixtureJobs.longReason,
  fixtureJobs.failed,
  fixtureJobs.running,
  fixtureJobs.runningUnknown,
  fixtureJobs.queued,
  fixtureJobs.done,
  fixtureJobs.longName,
];

/** Every state at once with a long Thai name and a long reason. Mock jobs. */
export const Mixed: Story = {
  args: { jobs: mixedJobs, onRetry: fn() },
  play: async ({ canvasElement, globals }) => {
    // The words come from the catalog of the locale the toolbar set, not from Thai literals.
    const m = messagesFor(isLocale(globals["locale"]) ? globals["locale"] : DEFAULT_LOCALE);
    const canvas = within(canvasElement);
    await expect(canvas.getAllByText(m.progress.failed).length).toBeGreaterThan(0);
    await expect(
      canvas.getByText(m.taskBar.queued, { selector: ".ds-taskbar__word" }),
    ).toBeVisible();
    await expect(canvas.getAllByRole("progressbar")).toHaveLength(2);
    await expectJobTiles(canvasElement);
  },
};

/** The mixed list at 360 px: names truncate with a title, nothing overflows sideways. Mock jobs. */
export const Narrow: Story = {
  args: { jobs: mixedJobs, onRetry: fn() },
  decorators: [(Story) => <NarrowFrame>{Story()}</NarrowFrame>],
  play: async ({ canvasElement }) => {
    const root = bar(canvasElement);
    await expect(root.scrollWidth <= root.clientWidth).toBe(true);
    const viewport = within(canvasElement).getByRole("region", { name: "รายการงาน" });
    await expect(viewport.scrollWidth <= viewport.clientWidth).toBe(true);
    const name = within(canvasElement).getByText(fixtureJobs.longName.name, {
      selector: ".ds-taskbar__name",
    });
    await expect(name).toHaveAttribute("title", fixtureJobs.longName.name);
    await expect(name.scrollWidth > name.clientWidth).toBe(true);
  },
};

/** The same list in English, every string from the English catalog. Mock jobs. */
export const English: Story = {
  args: { jobs: fixtureTaskJobsEn, onRetry: fn() },
  decorators: [(Story) => <LocaleProvider locale="en">{Story()}</LocaleProvider>],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("region", { name: "Jobs" })).toBeVisible();
    await expect(canvas.getByText("1 queued, 1 running, 1 failed, 1 done")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Hide jobs" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Retry Build the home page" })).toBeVisible();
    await expect(canvas.getAllByText("Mock data").length).toBeGreaterThan(0);
    await expect(
      canvas.getAllByText("By rules", { selector: ".ds-taskbar__basis" }).length,
    ).toBeGreaterThan(0);
  },
};

/**
 * Six bars in one document: the region names come from the catalog ("งาน", "รายการงาน") and the
 * public API has no label prop, so axe's landmark-unique rule is off for this story only. Each
 * bar sits inside a matrix cell that is named by its profile and mode. Mock jobs.
 */
export const RecipesAndModes: Story = {
  parameters: { a11y: { config: { rules: [{ id: "landmark-unique", enabled: false }] } } },
  args: { onRetry: fn() },
  render: (args) => (
    <Matrix>
      <TaskBar {...args} />
    </Matrix>
  ),
  decorators: [],
  // Row 18: the bar is glass in light (0.93, the dock share) and opaque in dark (1, the dock share
  // is 1 there), blurred and saturated by its tokens, its rim under a transparent border; under
  // reduced transparency it is solid and blurs nothing, the rim kept.
  play: async ({ canvasElement }) => {
    const cells = canvasElement.querySelectorAll<HTMLElement>("[data-matrix-cell]");
    await expect(cells).toHaveLength(6);
    for (const cell of cells) {
      const share = expectGlass(bar(cell), "--cmp-taskbar", "--cmp-taskbar-bg");
      await expect(share, cell.ariaLabel as string).toBe(glassShare(cell, true));
      expectRimAtRest(bar(cell), "--cmp-taskbar-border");
      await expectJobTiles(cell);
      await expectTileClearOfThumb(cell);
    }
    await withMedia("prefers-reduced-transparency", "reduce", async () => {
      for (const cell of cells) {
        expectGlass(bar(cell), "--cmp-taskbar", "--cmp-taskbar-bg", true);
        expectRimAtRest(bar(cell), "--cmp-taskbar-border");
      }
    });
  },
};

/**
 * Waits until the board has drawn and fitted its nodes. xyflow keeps a node hidden until it has
 * measured it and runs its first fit in the update that shows it (`firstFit` in CanvasBoard), so a
 * jump made while a node is still hidden is overwritten by that fit and lands off the board on a
 * short one (ORV-205: On Short Board failed about 1 repeat in 3).
 */
const boardFitted = (canvasElement: HTMLElement) =>
  waitFor(() => {
    const nodes = Array.from(canvasElement.querySelectorAll(".react-flow__node"));
    expect(nodes.length).toBeGreaterThan(0);
    for (const node of nodes) expect(node).toBeVisible();
  });

/** Three done jobs: one with a node on the board, one with no node, one whose node is not there. */
const boardJobs: readonly TaskJob[] = [
  { ...fixtureJobs.done, id: "job-on-board", nodeId: "logo" },
  { ...fixtureJobs.done, id: "job-no-node", name: "สรุปแนวทางสี", nodeId: undefined },
  { ...fixtureJobs.done, id: "job-missing", name: "ร่างหน้าแรก", nodeId: "ghost" },
];

/**
 * The bar as a child of the board with its controls and shelf: Go to node shows only on the row
 * whose node is on the board, selects that node alone, pans and zooms to it, focuses it and the
 * board announces it. The node is not under the open list. Mock jobs on the fixture board.
 */
export const OnBoard: Story = {
  args: { jobs: boardJobs },
  render: (args) => (
    <Stateful initial={BOARD} height={560} label="กระดานแบรนด์ (ข้อมูลตัวอย่าง)" minimap={false}>
      <TaskBar {...args} />
    </Stateful>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await boardFitted(canvasElement);
    // Row 18: on the board the bar is glass at the dock share under the toolbar's own boundary, and
    // its rim is under the border. The share is read from the token in this boundary.
    expectGlass(bar(canvasElement), "--cmp-taskbar", "--cmp-taskbar-bg");
    expectRimAtRest(bar(canvasElement), "--cmp-taskbar-border");
    const jumps = canvas.getAllByRole("button", { name: /^ไปที่โหนดของ/ });
    await expect(jumps).toHaveLength(1);
    await expect(jumps[0]).toHaveAccessibleName(`ไปที่โหนดของ ${boardJobs[0]?.name}`);
    await expect(within(rowOf(canvasElement, "job-no-node")).queryByRole("button")).toBeNull();
    await expect(within(rowOf(canvasElement, "job-missing")).queryByRole("button")).toBeNull();
    const before = viewportTransform(canvasElement);
    await userEvent.click(jumps[0] as HTMLElement);
    const logo = canvasElement.querySelector<HTMLElement>('.react-flow__node[data-id="logo"]');
    await waitFor(() => expect(logo).toHaveClass("selected"));
    await expect(canvasElement.querySelectorAll(".react-flow__node.selected")).toHaveLength(1);
    await waitFor(() => expect(logo).toHaveFocus());
    await expect(canvasElement.querySelector(".ds-board__status")).toHaveTextContent("ไปที่ โลโก้");
    // The bar's own live region says nothing about the jump.
    await expect(announcer(canvasElement)).toHaveTextContent("");
    // The node settles inside the board, above the open list, at a zoom above the minimum. It is
    // read once the glide has ended, with the board and the bar in the same wait.
    const boardEl = canvasElement.querySelector<HTMLElement>(".ds-board") as HTMLElement;
    const settled = await settledRead(canvasElement, before, () => ({
      node: (logo as HTMLElement).getBoundingClientRect(),
      board: boardEl.getBoundingClientRect(),
      bar: bar(canvasElement).getBoundingClientRect(),
      scale: viewportScale(canvasElement),
    }));
    await expect(settled.node.top).toBeGreaterThanOrEqual(settled.board.top);
    await expect(settled.node.bottom).toBeLessThanOrEqual(settled.bar.top + 1);
    await expect(settled.scale).toBeGreaterThan(0.25);
    // The status line sits clear of the open bar.
    const pill = canvasElement.querySelector(".ds-board__status") as HTMLElement;
    const pillBox = pill.getBoundingClientRect();
    await expect(pillBox.bottom).toBeLessThanOrEqual(
      bar(canvasElement).getBoundingClientRect().top + 1,
    );
    // The node is clear of the toolbar, the status line and the bar.
    const nodeBox = logo?.getBoundingClientRect() as DOMRect;
    const controls = canvasElement.querySelector(".react-flow__panel.ds-controls") as HTMLElement;
    await expect(intersects(nodeBox, controls.getBoundingClientRect())).toBe(false);
    await expect(intersects(nodeBox, pillBox)).toBe(false);
    await expect(intersects(nodeBox, bar(canvasElement).getBoundingClientRect())).toBe(false);
    // ORV-329 P2: on a board with room the list stays open after the jump.
    await expect(panelOf(canvasElement)).toBeVisible();
    // At a 360 window the status line counts as a cover: the list folds and the node stands clear
    // of the line.
    await atWindow(360, 800, async () => {
      const settled = await jumpFromOpenList(canvasElement);
      await expect(intersects(settled.node, settled.pill)).toBe(false);
      // The line stands 4 px clear of the node it names and of that node's ports. Another card of
      // the board may lie under it: the fit centres one node and its neighbours stay in view.
      const logo = canvasElement.querySelector('.react-flow__node[data-id="logo"]') as HTMLElement;
      const near = [logo.querySelector(".ds-node"), ...logo.querySelectorAll(".ds-port__handle")];
      await expect(near.length).toBeGreaterThan(1);
      for (const el of near) {
        const box = (el as HTMLElement).getBoundingClientRect();
        const grown = new DOMRect(box.x - 4, box.y - 4, box.width + 8, box.height + 8);
        await expect(intersects(grown, settled.pill), "the line is 4 px from the node").toBe(false);
      }
    });
  },
};

/**
 * ORV-329 P1: Go to node pressed with the list open on a board with no room for the node above it.
 * The list folds to its header, and then the node shows whole above the folded bar with its own
 * toolbar on the board and the status line clear of it. Opens the list first when it is folded
 * (the second jump of a play, at another window). Returns the boxes it read once the glide ended.
 */
async function jumpFromOpenList(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const panel = panelOf(canvasElement);
  if (panel.hidden) {
    await userEvent.click(canvas.getByRole("button", { name: "แสดงงาน" }));
    await waitFor(() => expect(panel).toBeVisible());
  }
  const before = viewportTransform(canvasElement);
  await userEvent.click(canvas.getByRole("button", { name: /^ไปที่โหนดของ/ }));
  const logo = canvasElement.querySelector<HTMLElement>('.react-flow__node[data-id="logo"]');
  await waitFor(() => expect(logo).toHaveClass("selected"));
  await waitFor(() => expect(panel).not.toBeVisible());
  // The bar's own live region stays silent; the board says where the jump went.
  await expect(announcer(canvasElement)).toHaveTextContent("");
  await waitFor(() =>
    expect(canvasElement.querySelector(".ds-board__status")).toHaveTextContent("ไปที่ โลโก้"),
  );
  const pill = canvasElement.querySelector(".ds-board__status") as HTMLElement;
  const controls = canvasElement.querySelector(".react-flow__panel.ds-controls") as HTMLElement;
  return settledRead(canvasElement, before, () => ({
    board: (canvasElement.querySelector(".ds-board") as HTMLElement).getBoundingClientRect(),
    node: (logo as HTMLElement).getBoundingClientRect(),
    pill: pill.getBoundingClientRect(),
    controls: controls.getBoundingClientRect(),
    bar: bar(canvasElement).getBoundingClientRect(),
    toolbar: (
      canvasElement.querySelector(".ds-node-toolbar") as HTMLElement
    ).getBoundingClientRect(),
    scale: viewportScale(canvasElement),
  }));
}

/** The boxes after a fold and jump: the node whole above the bar, its toolbar and the pill clear. */
async function expectJumpedWhole(canvasElement: HTMLElement) {
  const settled = await jumpFromOpenList(canvasElement);
  const inside = (box: DOMRect) =>
    box.top >= settled.board.top && box.bottom <= settled.board.bottom;
  await expect(inside(settled.node)).toBe(true);
  await expect(inside(settled.pill)).toBe(true);
  await expect(inside(settled.controls)).toBe(true);
  await expect(settled.node.bottom).toBeLessThanOrEqual(settled.bar.top + 1);
  await expect(intersects(settled.node, settled.pill)).toBe(false);
  await expect(settled.toolbar.top).toBeGreaterThanOrEqual(settled.board.top - 1);
  return settled;
}

/**
 * The jump on a 420 px board with the list open: the status line and the toolbar stay inside the
 * board and the node is visible in it. Mock jobs. The board keeps 420 px (`fill={false}`): the
 * story proves a bound on the board's height (spec ORV-189, `exempt-1`).
 */
export const OnShortBoard: Story = {
  args: { jobs: boardJobs },
  render: (args) => (
    <Stateful
      initial={BOARD}
      height={420}
      fill={false}
      label="กระดานแบรนด์ (ข้อมูลตัวอย่าง)"
      minimap={false}
    >
      <TaskBar {...args} />
    </Stateful>
  ),
  play: async ({ canvasElement }) => {
    await boardFitted(canvasElement);
    const settled = await expectJumpedWhole(canvasElement);
    // The fit used the folded bar (the two frames in `TaskBar.tsx` let it lay out first): at this
    // window the node lands large, 0.769 as built, where a fit that read the open list lands at the
    // zoom floor of 0.25. The bound leaves room for both renderers (ORV-329 review F1).
    await expect(settled.scale).toBeGreaterThan(0.5);
    // The same at a 360 window, with the list opened again.
    await atWindow(360, 800, async () => {
      await expectJumpedWhole(canvasElement);
    });
  },
};

/**
 * Under reduced motion the jump lands at once: the viewport is final on the next frame, where the
 * 200 ms glide would still be on its way. The preference is stubbed for this story. Mock jobs.
 */
export const OnBoardReducedMotion: Story = {
  args: { jobs: boardJobs },
  render: (args) => (
    <Stateful initial={BOARD} height={560} label="กระดานแบรนด์ (ข้อมูลตัวอย่าง)" minimap={false}>
      <TaskBar {...args} />
    </Stateful>
  ),
  play: async ({ canvasElement }) => {
    const original = window.matchMedia.bind(window);
    window.matchMedia = (query: string) =>
      query.includes("prefers-reduced-motion")
        ? ({ ...original(query), matches: true } as MediaQueryList)
        : original(query);
    try {
      await boardFitted(canvasElement);
      const before = viewportTransform(canvasElement);
      const jump = within(canvasElement).getByRole("button", { name: /^ไปที่โหนดของ/ });
      await userEvent.click(jump);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const next = viewportTransform(canvasElement);
      await expect(next).not.toBe(before);
      await new Promise((resolve) => setTimeout(resolve, 400));
      await expect(viewportTransform(canvasElement)).toBe(next);
    } finally {
      window.matchMedia = original;
    }
  },
};

/** A running job with a node on the board, then a queued one: the one current row has the action. */
const runningOnBoardJobs: readonly TaskJob[] = [
  { ...fixtureJobs.running, id: "job-running-on-board", nodeId: "logo" },
  fixtureJobs.queued,
];
const runningOnBoardJobsEn: readonly TaskJob[] = [
  { ...(fixtureTaskJobsEn[1] as TaskJob), id: "job-running-on-board", nodeId: "logo" },
  { ...(fixtureTaskJobsEn[2] as TaskJob) },
];

/** The running row's Go to node, named in either language. */
const runningJump = (root: HTMLElement, name: RegExp) =>
  within(rowOf(root, "job-running-on-board")).getByRole("button", { name });

/**
 * R3-B.4a: an action on the current row is the ghost Button on the ink plane. At rest its word and
 * icon take the current ink; under keyboard focus its line takes the same ink and its halo is that
 * ink at the halo share, a line with a halo and never a fill. The tokens are read in the row, never
 * typed, and no exact rendered ratio is asserted (the unit test of `recipes.test.ts` holds those).
 */
async function expectRunningActionAtRestAndFocus(canvasElement: HTMLElement, name: RegExp) {
  await boardFitted(canvasElement);
  const row = rowOf(canvasElement, "job-running-on-board");
  await expect(row.dataset["state"]).toBe("running");
  const jump = runningJump(canvasElement, name);
  const ink = resolvedColor(row, "--cmp-row-fg-current");
  await expect(getComputedStyle(jump).color, "the action's word is the current ink").toBe(ink);
  await expect(getComputedStyle(jump).backgroundColor, "a ghost: no fill at rest").toBe(
    "rgba(0, 0, 0, 0)",
  );
  jump.focus();
  await expect(jump.matches(":focus-visible")).toBe(true);
  await Promise.all(jump.getAnimations().map((a) => a.finished));
  const style = getComputedStyle(jump);
  for (const side of ["Top", "Right", "Bottom", "Left"] as const) {
    await expect(style[`border${side}Color`], `focus line, ${side}`).toBe(ink);
  }
  const halo = parseCssColor(lastShadowColor(style.boxShadow));
  const [r, g, b] = parseCssColor(ink);
  await expect([halo[0], halo[1], halo[2]].map(Math.round)).toEqual([r, g, b].map(Math.round));
  await expect(halo[3]).toBeCloseTo(numberToken(row, "--ds-focus-halo-opacity"), 2);
  await expect(style.boxShadow).toMatch(/ 0px 0px 0px 3px$/);
}

/**
 * R3-B.4a, Thai: the running job's Go to node on a board. Mock jobs. The hover fill is
 * `RunningOnBoardHover`'s, since the pseudo-states parameter holds a story's hover for all of it.
 */
export const RunningOnBoard: Story = {
  args: { jobs: runningOnBoardJobs },
  render: (args) => (
    <Stateful initial={BOARD} height={560} label="กระดานแบรนด์ (ข้อมูลตัวอย่าง)" minimap={false}>
      <TaskBar {...args} />
    </Stateful>
  ),
  play: ({ canvasElement }) => expectRunningActionAtRestAndFocus(canvasElement, /^ไปที่โหนดของ/),
};

/** R3-B.4a, English: the same running action with the English catalog. Mock jobs. */
export const RunningOnBoardInEnglish: Story = {
  args: { jobs: runningOnBoardJobsEn },
  decorators: [(Story) => <LocaleProvider locale="en">{Story()}</LocaleProvider>],
  render: (args) => (
    <Stateful initial={BOARD} height={560} label="Brand board (sample data)" minimap={false}>
      <TaskBar {...args} />
    </Stateful>
  ),
  play: ({ canvasElement }) => expectRunningActionAtRestAndFocus(canvasElement, /^Go to node of/),
};

/**
 * R3-B.4a, hover: the action's fill is the tone of `--cmp-row-action-tone-current` at the hover
 * share over the current ground, and its edge stays transparent so a set that restates
 * `border.subtle` draws no line on the plane. The hover is held by the pseudo-states parameter.
 */
export const RunningOnBoardHover: Story = {
  args: { jobs: runningOnBoardJobs },
  parameters: {
    pseudo: {
      rootSelector: "body",
      hover: ['.ds-taskbar__row[data-state="running"] .ds-button'],
    },
  },
  render: (args) => (
    <Stateful initial={BOARD} height={560} label="กระดานแบรนด์ (ข้อมูลตัวอย่าง)" minimap={false}>
      <TaskBar {...args} />
    </Stateful>
  ),
  play: async ({ canvasElement }) => {
    await boardFitted(canvasElement);
    const row = rowOf(canvasElement, "job-running-on-board");
    const jump = runningJump(canvasElement, /^ไปที่โหนดของ/);
    // Resolved outside the wait: a probe added inside `waitFor` makes it run again.
    const tone = parseCssColor(resolvedColor(row, "--cmp-row-action-tone-current"));
    const share = numberToken(jump, "--cmp-row-action-hover-current-opacity");
    await waitFor(() => {
      const fill = parseCssColor(getComputedStyle(jump).backgroundColor);
      expect([fill[0], fill[1], fill[2]].map(Math.round)).toEqual(
        [tone[0], tone[1], tone[2]].map(Math.round),
      );
      expect(fill[3]).toBeCloseTo(share, 2);
      expect(getComputedStyle(jump).borderTopColor).toBe("rgba(0, 0, 0, 0)");
    });
    await expect(getComputedStyle(jump).color).toBe(resolvedColor(row, "--cmp-row-fg-current"));
  },
};
