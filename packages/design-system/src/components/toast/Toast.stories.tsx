import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState, type ReactNode } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { DesignProfileBoundary, useDesignProfile } from "../../boundary/DesignProfileBoundary";
import { useMessages } from "../../i18n/LocaleProvider";
import { Button } from "../button/Button";
import { fixtures } from "../fixtures";
import { Matrix } from "../matrix";
import {
  expectFocusElevationForm,
  expectLinesClear,
  expectTitleOverText,
  inVitest,
  numberToken,
  parseCssColor,
  resolvedColor,
} from "../../testing/visual-asserts";
import { type ToastEntry, type ToastOptions, Toaster, ToastRegion, toast } from "./Toast";

/**
 * ORV-192 row 17: in every toast with a description, the text is 4 px under the title in the
 * inverse ground's secondary ink.
 */
function expectDescriptionPair(item: Element) {
  const title = item.querySelector(".ds-toast__title");
  const text = item.querySelector(".ds-toast__description");
  if (!title) throw new Error("the toast has no title");
  if (!text) return;
  expectTitleOverText(title, text, { gap: 4 });
  expect(getComputedStyle(text).color).toBe(resolvedColor(item, "--ds-text-on-inverse-secondary"));
  // An action keeps 8 px above it: the content gap of 4 plus its 4 px margin.
  const action = item.querySelector(".ds-toast__action");
  if (action) {
    const gap = action.getBoundingClientRect().top - text.getBoundingClientRect().bottom;
    expect(
      Math.abs(gap - 8),
      `the action is ${gap} px under the text, not 8 px`,
    ).toBeLessThanOrEqual(0.5);
  }
}

/**
 * ORV-192 row 11: the title's first line and the status icon centre on the close button's centre
 * line, within 0.5 px, whether the toast has a description, an action or only a title.
 */
function expectCentredOnClose(item: Element) {
  const close = item.querySelector(".ds-toast__close");
  const title = item.querySelector<HTMLElement>(".ds-toast__title");
  if (!close || !title) throw new Error("the toast has no close button or title");
  const centre = close.getBoundingClientRect().top + close.getBoundingClientRect().height / 2;
  const lineHeight = parseFloat(getComputedStyle(title).lineHeight);
  const first = title.getBoundingClientRect().top + lineHeight / 2;
  expect(
    Math.abs(first - centre),
    `the title's first line is ${first - centre} px off`,
  ).toBeLessThanOrEqual(0.5);
  const icon = item.querySelector(".ds-toast__icon");
  if (icon) {
    const box = icon.getBoundingClientRect();
    const off = box.top + box.height / 2 - centre;
    expect(
      Math.abs(off),
      `the icon is ${off} px off the close button's centre`,
    ).toBeLessThanOrEqual(0.5);
  }
}

const body = () => within(document.body);
const toastsOpen = () => document.querySelectorAll('.ds-toast[data-state="open"]');

/** Mounts the region and clears whatever a story left in the store when it unmounts. */
function Harness({
  label,
  options,
  container,
  children,
}: {
  label: string;
  options: ToastOptions;
  container?: HTMLElement | null;
  children?: ReactNode;
}) {
  useEffect(() => () => toast.dismiss(), []);
  return (
    <div className="flex flex-col items-start gap-3">
      <Toaster container={container} />
      <Button variant="secondary" onClick={() => toast(options)}>
        {label}
      </Button>
      {children}
    </div>
  );
}

const meta = {
  title: "Base/Toast",
  component: Toaster,
  parameters: {
    layout: "centered",
    docs: {
      description: {
        component:
          "A short notice that does not block (E4-5), called with toast() and shown by one Toaster at the bottom end corner. Failure is assertive and stays until dismissed. The stories fire mock notices; nothing here is saved or generated.",
      },
    },
  },
} satisfies Meta<typeof Toaster>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Row 37 (design C7): the toast's action is a soft pill on a fill of the toast's own ink at
 * `toast.action-fill-opacity` (or the hover share), with no outline: its border is transparent and
 * its ground is the toast's ink at that share. Read from the tokens in the toast, never typed.
 */
function expectActionFill(item: Element, action: HTMLElement, hover = false) {
  // The ink is resolved here, outside any `waitFor`: `resolvedColor` adds a probe node and a
  // `waitFor` re-runs on every added node. Callers that wait pass the reader this returns.
  return actionFillReader(parseCssColor(resolvedColor(item, "--cmp-toast-fg")), action, hover)();
}

function actionFillReader(
  ink: ReturnType<typeof parseCssColor>,
  action: HTMLElement,
  hover: boolean,
) {
  return () => {
    const own = parseCssColor(getComputedStyle(action).backgroundColor);
    const share = numberToken(
      action,
      hover ? "--cmp-toast-action-fill-opacity-hover" : "--cmp-toast-action-fill-opacity",
    );
    expect(
      [own[0], own[1], own[2]].map(Math.round),
      "the action's fill is the toast's ink",
    ).toEqual([ink[0], ink[1], ink[2]].map(Math.round));
    expect(
      own[3],
      `the action's fill is at the ${hover ? "hover " : ""}share ${share}`,
    ).toBeCloseTo(share, 2);
  };
}

/** Row 37: the action and the close button have no outline of their own: a transparent border. */
const expectNoOutline = (el: Element) =>
  expect(getComputedStyle(el).borderTopColor, "a transparent border, no outline").toBe(
    "rgba(0, 0, 0, 0)",
  );

const savedOptions: ToastOptions = {
  title: "บันทึกร่างแล้ว",
  description: "ข้อมูลตัวอย่างจากชุดทดสอบ",
  action: { label: "เลิกทำ", onClick: fn() },
};

/** Title, description and action; focus stays where it was; the close button and Escape dismiss it. */
export const Default: Story = {
  // Matches nothing: it asks the addon to rewrite `:hover`, and the play forces the class, since a
  // synthetic pointer sets no `:hover` (as in TopNavigation.stories.tsx).
  parameters: { pseudo: { rootSelector: "body", hover: ["[data-force-hover]"] } },
  render: () => <Harness label="แสดงการแจ้งเตือน" options={savedOptions} />,
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", { name: "แสดงการแจ้งเตือน" });
    await userEvent.click(trigger);
    const title = await body().findByText("บันทึกร่างแล้ว");
    // The toast fades in; wait until it has.
    await waitFor(() => expect(body().getByText("ข้อมูลตัวอย่างจากชุดทดสอบ")).toBeVisible());
    const undo = body().getByRole("button", { name: "เลิกทำ" });
    await expect(undo).toBeVisible();
    // Row 37: a soft pill on the toast's ink, no outline; on hover the fill deepens; the close
    // button's hover takes the same fill in place of a line.
    const item = undo.closest<HTMLElement>(".ds-toast") as HTMLElement;
    expectNoOutline(undo);
    expectActionFill(item, undo);
    const ink = parseCssColor(resolvedColor(item, "--cmp-toast-fg"));
    undo.classList.add("pseudo-hover");
    await waitFor(actionFillReader(ink, undo, true));
    undo.classList.toggle("pseudo-hover", false);
    const close = body().getByRole("button", { name: "ปิดการแจ้งเตือน" });
    close.classList.add("pseudo-hover");
    await waitFor(actionFillReader(ink, close, true));
    expectNoOutline(close);
    close.classList.toggle("pseudo-hover", false);
    // Focus does not jump to the toast when it appears.
    await expect(trigger).toHaveFocus();
    // Elevation form (ORV-192 rows 9 and 19): the toast keeps its shadow and gains a 1 px line and
    // halo in the profile's brand, on the page
    const toast = title.closest<HTMLElement>(".ds-toast") as HTMLElement;
    await expectFocusElevationForm(toast);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(title).not.toBeInTheDocument());
  },
};

/** The close button is named "ปิดการแจ้งเตือน" and removes the toast. */
export const Dismiss: Story = {
  render: () => <Harness label="แสดงการแจ้งเตือน" options={{ title: "ส่งออกแล้ว" }} />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "แสดงการแจ้งเตือน" }));
    const title = await body().findByText("ส่งออกแล้ว");
    await userEvent.click(body().getByRole("button", { name: "ปิดการแจ้งเตือน" }));
    await waitFor(() => expect(title).not.toBeInTheDocument());
  },
};

/** Neutral and success leave after their duration (shortened here so the test does not wait 5 s). */
export const LeavesAfterDuration: Story = {
  render: () => (
    <Harness
      label="แสดงการแจ้งเตือน"
      options={{ title: "คัดลอกลิงก์แล้ว", variant: "success", duration: 300 }}
    />
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "แสดงการแจ้งเตือน" }));
    const title = await body().findByText("คัดลอกลิงก์แล้ว");
    await waitFor(() => expect(title).not.toBeInTheDocument(), { timeout: 3000 });
  },
};

/** While the pointer is over the region the timer is paused, so the toast stays past its duration. */
export const StaysWhileHovered: Story = {
  render: () => (
    <Harness label="แสดงการแจ้งเตือน" options={{ title: "กำลังอ่านอยู่", duration: 300 }} />
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "แสดงการแจ้งเตือน" }));
    const title = await body().findByText("กำลังอ่านอยู่");
    await userEvent.hover(title);
    // A negative claim needs time to pass: three durations.
    await new Promise((resolve) => setTimeout(resolve, 900));
    await expect(title).toBeVisible();
    await userEvent.unhover(title);
    await waitFor(() => expect(title).not.toBeInTheDocument(), { timeout: 3000 });
  },
};

const failure: ToastOptions = {
  title: "สร้างโลโก้ไม่สำเร็จ",
  description: "โควตาเต็มแล้ว รอรอบถัดไปหรือลดจำนวนตัวเลือก แล้วลองอีกครั้ง",
  variant: "danger",
  duration: 100,
};

/** Announced assertively, says what failed and how to fix it, and does not leave on its own. */
export const Failure: Story = {
  render: () => <Harness label="แสดงข้อผิดพลาด" options={failure} />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "แสดงข้อผิดพลาด" }));
    const title = await body().findByText("สร้างโลโก้ไม่สำเร็จ");
    await waitFor(() => {
      const live = document.querySelector('[aria-live="assertive"]');
      expect(live?.textContent ?? "").toContain("สร้างโลโก้ไม่สำเร็จ");
    });
    // The duration above is ignored for a failure: it is still here well after it.
    await new Promise((resolve) => setTimeout(resolve, 600));
    await expect(title).toBeVisible();
    await userEvent.click(body().getByRole("button", { name: "ปิดการแจ้งเตือน" }));
    await waitFor(() => expect(title).not.toBeInTheDocument());
  },
};

/** A polite notice is announced politely, not assertively. */
export const Polite: Story = {
  render: () => <Harness label="แสดงการแจ้งเตือน" options={{ title: "ซิงก์เสร็จแล้ว" }} />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "แสดงการแจ้งเตือน" }));
    await body().findByText("ซิงก์เสร็จแล้ว");
    await waitFor(() => {
      const live = document.querySelector('[aria-live="polite"]');
      expect(live?.textContent ?? "").toContain("ซิงก์เสร็จแล้ว");
    });
    await expect(document.querySelector('[aria-live="assertive"]')).toBeNull();
  },
};

function Burst() {
  const [n, setN] = useState(0);
  return (
    <Harness label="ยิงสี่ครั้ง" options={{ title: "ครั้งที่ 1" }}>
      <Button
        variant="secondary"
        onClick={() => {
          for (let i = 1; i <= 4; i += 1) toast({ title: `ครั้งที่ ${n + i}`, duration: 60000 });
          setN(n + 4);
        }}
      >
        ยิงรัว
      </Button>
    </Harness>
  );
}

/** Four calls leave three on screen; the oldest leaves first. */
export const AtMostThree: Story = {
  render: () => <Burst />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "ยิงรัว" }));
    await waitFor(() => expect(toastsOpen()).toHaveLength(3));
    await waitFor(() => expect(body().getByText("ครั้งที่ 4")).toBeVisible());
    await waitFor(() => expect(body().queryByText("ครั้งที่ 1")).toBeNull());
  },
};

/** The region renders through a portal that re-opens the trigger's profile boundary. */
export const InsideProfile: Story = {
  render: () => (
    <DesignProfileBoundary profile="professional" mode="light">
      <div className="rounded-container bg-surface-canvas p-4 font-body text-text-primary">
        <Harness label="แสดงการแจ้งเตือน" options={{ title: "บันทึกร่างแล้ว" }} />
      </div>
    </DesignProfileBoundary>
  ),
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole("button", { name: "แสดงการแจ้งเตือน" });
    await userEvent.click(button);
    const title = await body().findByText("บันทึกร่างแล้ว");
    const scope = title.closest<HTMLElement>("[data-design-profile]");
    await expect(scope?.dataset["designProfile"]).toBe("professional");
    const read = (el: Element) =>
      getComputedStyle(el).getPropertyValue("--ds-action-primary").trim();
    await expect(read(title)).toBe(read(button));
  },
};

/** At the bottom end corner of a 360 px frame, inside its edges. */
export const At360: Story = {
  render: () => <Frame360 />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "แสดงการแจ้งเตือน" }));
    const title = await within(canvasElement).findByText(fixtures.longThai);
    const frame = canvasElement.querySelector<HTMLElement>("[data-frame]") as HTMLElement;
    const item = title.closest<HTMLElement>(".ds-toast") as HTMLElement;
    await waitFor(() => expect(item.getAnimations()).toHaveLength(0));
    const f = frame.getBoundingClientRect();
    const t = item.getBoundingClientRect();
    await expect(Math.round(f.right - t.right)).toBeGreaterThan(0);
    await expect(t.left).toBeGreaterThanOrEqual(f.left);
    await expect(t.bottom).toBeLessThanOrEqual(f.bottom);
    expectCentredOnClose(item);
    expectDescriptionPair(item);
    // ORV-194 row 6: the title's wrapped Thai lines keep 1.5 px of ground between them.
    if (inVitest) await expectLinesClear(title);
  },
};

function Frame360() {
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  return (
    <div
      ref={setNode}
      data-frame=""
      className="relative isolate h-96 w-[360px] max-w-full overflow-hidden rounded-container bg-surface-canvas [contain:layout]"
    >
      {node ? (
        <Harness
          label="แสดงการแจ้งเตือน"
          container={node}
          options={{ title: fixtures.longThai, description: fixtures.longLatin }}
        />
      ) : null}
    </div>
  );
}

const sample = (id: string, options: ToastOptions): ToastEntry => ({
  ...options,
  id,
  open: true,
  duration: Infinity,
});

function Cell() {
  const m = useMessages();
  const scope = useDesignProfile();
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  return (
    <div
      ref={setNode}
      className="relative isolate h-80 overflow-hidden rounded-container bg-surface-canvas [contain:layout]"
    >
      {node ? (
        <ToastRegion
          container={node}
          label={`${m.toast.region}, ${String(scope?.profile)}, ${scope?.mode}`}
          entries={[
            sample("a", {
              title: "บันทึกร่างแล้ว",
              description: "ข้อมูลตัวอย่าง",
              action: { label: "เลิกทำ", onClick: fn() },
            }),
            sample("b", { title: "ส่งออกแล้ว", variant: "success" }),
            sample("c", {
              title: "สร้างโลโก้ไม่สำเร็จ",
              description: "โควตาเต็ม รอรอบถัดไปแล้วลองอีกครั้ง",
              variant: "danger",
            }),
          ]}
        />
      ) : null}
    </div>
  );
}

/** Every variant under three profiles in both modes; each cell mounts its own region (mock data). */
export const RecipesAndModes: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <Matrix>
      <Cell />
    </Matrix>
  ),
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelectorAll(".ds-toast")).toHaveLength(18));
    for (const item of canvasElement.querySelectorAll(".ds-toast")) {
      expectCentredOnClose(item);
      expectDescriptionPair(item);
    }
    // Row 37 in every set and both modes: the action is a soft pill with no outline.
    const actions = canvasElement.querySelectorAll<HTMLElement>(".ds-toast__action");
    await expect(actions).toHaveLength(6);
    for (const action of actions) {
      expectNoOutline(action);
      expectActionFill(action.closest(".ds-toast") as Element, action);
    }
  },
};
