import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fireEvent, userEvent, waitFor, within } from "storybook/test";
import { useDesignProfile } from "../../boundary/DesignProfileBoundary";
import { resolvedColor } from "../../testing/visual-asserts";
import { Button } from "../button/Button";
import { Card } from "../card/Card";
import { Matrix } from "../matrix";
import { RESIZE_STEP, Resizable } from "./Resizable";

const content = (
  <div className="flex flex-col gap-2 p-4 text-body-md">
    <p className="m-0 text-label-md">บล็อกป้อนข้อมูล</p>
    <p className="m-0 text-text-secondary">บรีฟ, กลุ่มผู้ใช้, ความรู้สึกที่ต้องการ</p>
  </div>
);

/** A side panel beside a stand-in board, as the Studio lays them out. */
function Layout({
  side,
  storageKey,
  label = side === "start" ? "แผงบล็อก" : "แผงรายละเอียด",
}: {
  side: "start" | "end";
  storageKey?: string;
  label?: string;
}) {
  const panel = (
    <Resizable side={side} label={label} {...(storageKey ? { storageKey } : {})}>
      {content}
    </Resizable>
  );
  return (
    <div className="flex h-72 overflow-hidden rounded-container border border-border-card bg-surface-card">
      {side === "start" ? panel : null}
      <div className="flex-1 bg-surface-board" />
      {side === "end" ? panel : null}
    </div>
  );
}

const meta = {
  title: "Base/Resizable",
  component: Resizable,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "A side panel the user widens (E4-4). The handle is a window splitter: arrows resize, Page keys by ten steps, Home and End jump to the bounds, Enter hides the panel and its reopen control stays visible.",
      },
    },
  },
  args: { side: "start", label: "แผงบล็อก", children: content },
  render: (args) => <Layout side={args.side} />,
} satisfies Meta<typeof Resizable>;

export default meta;
type Story = StoryObj<typeof meta>;

const handleOf = (el: HTMLElement) => within(el).getByRole("separator");

/** Default 320 px from the token; arrows, Page and Home/End move within 240 to 480. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const handle = handleOf(canvasElement);
    await waitFor(() => expect(handle).toHaveAttribute("aria-valuenow", "320"));
    await expect(handle).toHaveAttribute("aria-valuemin", "240");
    await expect(handle).toHaveAttribute("aria-valuemax", "480");
    handle.focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(handle).toHaveAttribute("aria-valuenow", String(320 + RESIZE_STEP));
    await userEvent.keyboard("{PageDown}");
    await expect(handle).toHaveAttribute("aria-valuenow", "480");
    await userEvent.keyboard("{Home}");
    await expect(handle).toHaveAttribute("aria-valuenow", "240");
    const panel = within(canvasElement).getByRole("region", { name: "แผงบล็อก" });
    await expect(Math.round(panel.getBoundingClientRect().width)).toBeLessThanOrEqual(240);
  },
};

/** On the end side, moving the handle left widens the panel. */
export const EndSide: Story = {
  args: { side: "end", label: "แผงรายละเอียด" },
  play: async ({ canvasElement }) => {
    const handle = handleOf(canvasElement);
    await waitFor(() => expect(handle).toHaveAttribute("aria-valuenow", "320"));
    handle.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(handle).toHaveAttribute("aria-valuenow", String(320 + RESIZE_STEP));
  },
};

/** Dragging the handle with a pointer (dragging state), then past half the minimum hides the panel. */
export const Dragging: Story = {
  play: async ({ canvasElement }) => {
    const handle = handleOf(canvasElement);
    await waitFor(() => expect(handle).toHaveAttribute("aria-valuenow", "320"));
    const x = handle.getBoundingClientRect().left;
    fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: x });
    await expect(canvasElement.querySelector(".ds-resizable")).toHaveAttribute("data-dragging");
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: x + 40 });
    await expect(handle).toHaveAttribute("aria-valuenow", "360");
    fireEvent.pointerUp(handle, { pointerId: 1, clientX: x + 40 });
    await expect(canvasElement.querySelector(".ds-resizable")).not.toHaveAttribute("data-dragging");
  },
};

/** Enter hides the panel; the reopen control stays on the edge and brings focus back to the handle. */
export const Collapsed: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const handle = handleOf(canvasElement);
    handle.focus();
    await userEvent.keyboard("{Enter}");
    const reopen = await canvas.findByRole("button", { name: "เปิดแผงบล็อก" });
    await expect(reopen).toHaveAttribute("aria-expanded", "false");
    await expect(canvas.queryByRole("separator")).toBeNull();
    await userEvent.click(reopen);
    await waitFor(() => expect(canvas.getByRole("separator")).toHaveFocus());
  },
};

/** Width and collapsed state survive a remount under the same key (catalog rule). */
export const Persisted: Story = {
  render: () => <Layout side="start" storageKey="story-persisted" />,
  play: async ({ canvasElement }) => {
    window.localStorage.setItem(
      "ds-resizable:story-persisted",
      JSON.stringify({ size: 400, collapsed: false }),
    );
    // The story mounted before the write; the saved width is read on the next mount.
    const handle = handleOf(canvasElement);
    handle.focus();
    await userEvent.keyboard("{End}");
    const saved = JSON.parse(window.localStorage.getItem("ds-resizable:story-persisted") ?? "{}");
    await expect(saved).toEqual({ size: 480, collapsed: false });
    window.localStorage.removeItem("ds-resizable:story-persisted");
  },
};

const SQUEEZED_KEY = "ds-resizable:story-squeezed";

/** A host that lowers the most the panel may take, as the screen does when the list opens. */
function Squeezed() {
  const [max, setMax] = useState(640);
  return (
    <div className="flex h-64 items-start gap-2">
      <Resizable side="start" label="แผงบล็อก" storageKey="story-squeezed" maxSize={max}>
        {content}
      </Resizable>
      <Button onClick={() => setMax(max === 640 ? 500 : 640)}>เปิดหรือปิดรายการ</Button>
    </div>
  );
}

/** A small window cuts what is drawn and never what was saved. */
export const KeepsThePersonsWidth: Story = {
  render: () => <Squeezed />,
  loaders: [
    () => {
      window.localStorage.setItem(SQUEEZED_KEY, JSON.stringify({ size: 600, collapsed: false }));
      return {};
    },
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const handle = canvas.getByRole("separator");
    const saved = () =>
      (JSON.parse(window.localStorage.getItem(SQUEEZED_KEY) ?? "{}") as { size?: number }).size;
    const toggle = canvas.getByRole("button", { name: "เปิดหรือปิดรายการ" });
    await waitFor(() => expect(handle).toHaveAttribute("aria-valuenow", "600"));
    await userEvent.click(toggle);
    await waitFor(() => expect(handle).toHaveAttribute("aria-valuenow", "500"));
    await expect(saved()).toBe(600);
    await userEvent.click(toggle);
    await waitFor(() => expect(handle).toHaveAttribute("aria-valuenow", "600"));
    // What the person sets is saved, from the width on screen.
    await userEvent.click(toggle);
    handle.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(saved()).toBe(500 - RESIZE_STEP));
    window.localStorage.removeItem(SQUEEZED_KEY);
  },
};

/** Named after its cell so the six panel landmarks stay distinguishable. */
function Cell() {
  const scope = useDesignProfile();
  return <Layout side="start" label={`แผงบล็อก ${String(scope?.profile)} ${scope?.mode}`} />;
}

export const RecipesAndModes: Story = {
  render: () => (
    <Matrix>
      <Cell />
    </Matrix>
  ),
};

/* Floating (ORV-379 design 8): the panel beside a canvas, its handle in the 12 px beside it. ----- */

function Floating({ side, label, body }: { side: "start" | "end"; label: string; body: string }) {
  return (
    <div
      className="flex h-80 bg-surface-board p-3"
      style={{ justifyContent: side === "end" ? "flex-end" : "flex-start" }}
    >
      <Resizable side={side} label={label} floating collapsible={false} defaultSize={420}>
        <Card variant="float" className="h-full">
          <p className="m-0">{body}</p>
        </Card>
      </Resizable>
    </div>
  );
}

async function playFloating(root: HTMLElement) {
  const handle = handleOf(root);
  const panel = root.querySelector(".ds-resizable__panel") as HTMLElement;
  const resizable = root.querySelector(".ds-resizable") as HTMLElement;
  await expect(resizable).toHaveAttribute("data-floating", "");
  // The handle takes none of the panel's width and stands in the 12 px beside it.
  await waitFor(() => expect(panel.getBoundingClientRect().width).toBeCloseTo(420, 0));
  const box = panel.getBoundingClientRect();
  const grip = handle.getBoundingClientRect();
  await expect(grip.width).toBeCloseTo(12, 0);
  const atEnd = resizable.getAttribute("data-side") === "end";
  if (atEnd) await expect(grip.right).toBeCloseTo(box.left, 0);
  else await expect(grip.left).toBeCloseTo(box.right, 0);
  // Its line stops 24 px short of both ends, clear of the round corners.
  await expect(grip.top - box.top).toBeCloseTo(24, 0);
  await expect(box.bottom - grip.bottom).toBeCloseTo(24, 0);
  // No line at rest; a line on keyboard focus; the keys still resize.
  await expect(getComputedStyle(handle).backgroundColor).toBe("rgba(0, 0, 0, 0)");
  await userEvent.tab();
  if (document.activeElement !== handle) handle.focus();
  // Read once, outside `waitFor`: the helper adds a probe element, which would call the wait again.
  const active = resolvedColor(handle, "--cmp-resizable-handle-active");
  await waitFor(() => expect(getComputedStyle(handle).backgroundColor).toBe(active));
  await userEvent.keyboard(atEnd ? "{ArrowLeft}" : "{ArrowRight}");
  await waitFor(() =>
    expect(panel.getBoundingClientRect().width).toBeCloseTo(420 + RESIZE_STEP, 0),
  );
}

/** The floating panel at the end side, Thai, dark. */
export const FloatingAtEnd: Story = {
  globals: { mode: "dark" },
  render: () => <Floating side="end" label="แผงของขั้นตอน" body="ขั้นที่ 7 จาก 9" />,
  play: async ({ canvasElement }) => playFloating(canvasElement),
};

/** The floating panel at the start side, English, light. */
export const FloatingAtStartInEnglish: Story = {
  globals: { locale: "en", mode: "light" },
  render: () => <Floating side="start" label="The step's panel" body="Step 7 of 9" />,
  play: async ({ canvasElement }) => playFloating(canvasElement),
};

/** One panel per matrix cell, each named by its cell so the six regions stay distinct. */
function FloatingCell() {
  const scope = useDesignProfile();
  const id = typeof scope?.profile === "string" ? scope.profile : scope?.profile.id;
  return (
    <Floating
      side="end"
      label={`แผงของขั้นตอน, ${id ?? "neutral"} ${scope?.mode ?? ""}`}
      body="ขั้นที่ 7 จาก 9"
    />
  );
}

/** The floating panel under every profile in both modes. */
export const FloatingRecipesAndModes: Story = {
  render: () => (
    <Matrix>
      <FloatingCell />
    </Matrix>
  ),
};
