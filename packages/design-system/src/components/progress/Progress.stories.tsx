import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentType } from "react";
import { expect, within } from "storybook/test";
import { expectGround, groundOf } from "../../testing/visual-asserts";
import { Card } from "../card/Card";
import { fixtures } from "../fixtures";
import { Matrix, Narrow } from "../matrix";
import { Panel } from "../panel/Panel";
import { Row, RowList } from "../row-list/RowList";
import { Progress } from "./Progress";

/** A width cap around the story. Storybook adds a meta decorator to every story (a story's
 * `decorators: []` does not drop it), so each story that wants it names it. */
const inWidth = (Story: ComponentType) => (
  <div className="max-w-sm">
    <Story />
  </div>
);

const meta = {
  title: "Base/Progress",
  component: Progress,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "How far a job has got (E4-5). A known length shows the bar and the value as text; an unknown length shows a moving bar and the word Working, static under reduced motion. Done and failed say so in words with an icon. The stories are mock jobs, not live generation.",
      },
    },
  },
  args: { label: "สร้างโลโก้", value: 40 },
} satisfies Meta<typeof Progress>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A bar with its range, a visible label and the value as text. */
export const Determinate: Story = {
  decorators: [inWidth],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const bar = canvas.getByRole("progressbar", { name: "สร้างโลโก้" });
    await expect(bar).toHaveAttribute("aria-valuenow", "40");
    await expect(bar).toHaveAttribute("aria-valuemin", "0");
    await expect(bar).toHaveAttribute("aria-valuemax", "100");
    await expect(bar).toHaveAttribute("aria-valuetext", "40%");
    await expect(canvas.getByText("40%")).toBeVisible();
    await expect(canvas.getByText("สร้างโลโก้")).toBeVisible();
  },
};

/** The value is clamped to 0 to max; `max` other than 100 scales the text. */
export const Clamped: Story = {
  decorators: [inWidth],
  render: () => (
    <div className="flex flex-col gap-4">
      <Progress label="เกินช่วง" value={140} />
      <Progress label="ต่ำกว่าช่วง" value={-5} />
      <Progress label="ครึ่งหนึ่ง" value={3} max={6} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("progressbar", { name: "เกินช่วง" })).toHaveAttribute(
      "aria-valuenow",
      "100",
    );
    await expect(canvas.getByRole("progressbar", { name: "ต่ำกว่าช่วง" })).toHaveAttribute(
      "aria-valuenow",
      "0",
    );
    const half = canvas.getByRole("progressbar", { name: "ครึ่งหนึ่ง" });
    await expect(half).toHaveAttribute("aria-valuemax", "6");
    await expect(half).toHaveAttribute("aria-valuetext", "50%");
  },
};

/** No `aria-valuenow`, `aria-busy` set, and the text says Working. */
export const Indeterminate: Story = {
  decorators: [inWidth],
  args: { value: undefined },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const bar = canvas.getByRole("progressbar", { name: "สร้างโลโก้" });
    await expect(bar).not.toHaveAttribute("aria-valuenow");
    await expect(bar).toHaveAttribute("aria-busy", "true");
    await expect(canvas.getByText("กำลังทำงาน")).toBeVisible();
  },
};

/** Under reduced motion the sweep is switched off by the recipe; the text still says Working. */
export const ReducedMotion: Story = {
  decorators: [inWidth],
  args: { value: undefined },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("กำลังทำงาน")).toBeVisible();
    const fill = canvasElement.querySelector<HTMLElement>(".ds-progress__fill");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // The browser applies the media rule when the user asks for less motion; no sweep then.
    await expect(getComputedStyle(fill as HTMLElement).animationName === "none").toBe(reduce);
    // And the rule exists: inside the reduced-motion media query the fill's animation is none.
    const rules: CSSStyleRule[] = [];
    for (const sheet of Array.from(document.styleSheets)) {
      for (const rule of Array.from(sheet.cssRules)) {
        if (rule instanceof CSSMediaRule && rule.conditionText.includes("prefers-reduced-motion")) {
          for (const inner of Array.from(rule.cssRules)) {
            if (inner instanceof CSSStyleRule && inner.selectorText.includes("ds-progress")) {
              rules.push(inner);
            }
          }
        }
      }
    }
    await expect(rules.some((r) => r.style.animationName === "none")).toBe(true);
  },
};

/** A finished job says so in words with an icon, in a status region; the bar is full. */
export const Done: Story = {
  decorators: [inWidth],
  args: { status: "done", value: undefined },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("status")).toHaveTextContent("เสร็จแล้ว");
    const bar = canvas.getByRole("progressbar", { name: "สร้างโลโก้" });
    await expect(bar).toHaveAttribute("aria-valuenow", "100");
    await expect(bar).toHaveAttribute("aria-valuetext", "เสร็จแล้ว");
  },
};

/** A failed job keeps where it stopped and says Failed in words with an icon. */
export const Failed: Story = {
  decorators: [inWidth],
  args: { status: "failed" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("status")).toHaveTextContent("ไม่สำเร็จ");
    const bar = canvas.getByRole("progressbar", { name: "สร้างโลโก้" });
    await expect(bar).toHaveAttribute("aria-valuenow", "40");
    await expect(bar).toHaveAttribute("aria-valuetext", "ไม่สำเร็จ");
  },
};

export const Sizes: Story = {
  decorators: [inWidth],
  render: () => (
    <div className="flex flex-col gap-4">
      <Progress label="เล็ก" value={60} size="sm" />
      <Progress label="กลาง" value={60} size="md" />
    </div>
  ),
};

export const LongLabelAt360: Story = {
  decorators: [inWidth],
  render: () => (
    <Narrow>
      <Progress label={fixtures.longThai} value={72} />
    </Narrow>
  ),
  play: async ({ canvasElement }) => {
    const root = canvasElement.querySelector<HTMLElement>(".ds-progress");
    await expect((root?.scrollWidth ?? 0) <= (root?.clientWidth ?? 0)).toBe(true);
  },
};

/**
 * Row 23 (R3-B.6): a bar is not a list, but it sits on a tile. On the card's sunken tile its track
 * takes the card value, on a nested panel's white tile the sunken value, so the track keeps its step.
 */
export const OnTile: Story = {
  render: () => (
    <div className="flex max-w-sm flex-col gap-4">
      <Card as="article">
        <RowList>
          <Row title={<Progress label="สร้างโลโก้" value={40} />} />
        </RowList>
      </Card>
      <Panel>
        <RowList>
          <Row title={<Progress label="สร้างชุดสี" value={40} />} />
        </RowList>
      </Panel>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const [onCard, onPanel] = Array.from(
      canvasElement.querySelectorAll<HTMLElement>(".ds-progress__bar"),
    ) as [HTMLElement, HTMLElement];
    expectGround(onCard, "--cmp-row-control-fill-on-card");
    expectGround(onPanel, "--cmp-row-control-fill");
    // The track is a different step from the tile under it.
    const [cardTile, panelTile] = Array.from(
      canvasElement.querySelectorAll<HTMLElement>(".ds-row"),
    ) as [HTMLElement, HTMLElement];
    await expect(groundOf(onCard)).not.toEqual(groundOf(cardTile));
    await expect(groundOf(onPanel)).not.toEqual(groundOf(panelTile));
  },
};

export const RecipesAndModes: Story = {
  render: () => (
    <Matrix>
      <Progress label="กำลังสร้าง" value={40} />
      <Progress label="ไม่ทราบความยาว" />
      <Progress label="เสร็จ" status="done" size="sm" />
      <Progress label="พลาด" value={25} status="failed" size="sm" />
    </Matrix>
  ),
  play: async ({ canvasElement }) => {
    // No Field nested in a Field: a meta decorator wrapping this story would break its labels.
    await expect(canvasElement.querySelectorAll(".ds-field .ds-field")).toHaveLength(0);
    // The matrix is not inside the width cap: a meta decorator wrapping this story would narrow it.
    await expect(canvasElement.querySelector(".max-w-sm")).toBeNull();
    // Row 14: the track is a filled bar in its own token (`progress.track`, the fill tone since
    // ORV-322) with no outline, and the fill takes the whole bar height (ORV-192).
    const bars = canvasElement.querySelectorAll<HTMLElement>(".ds-progress__bar");
    await expect(bars).toHaveLength(6 * 4);
    for (const bar of bars) {
      const cell = bar.closest<HTMLElement>("[data-matrix-cell]");
      if (!cell) throw new Error("a bar sits outside its matrix cell");
      const probe = cell.appendChild(document.createElement("span"));
      probe.style.background = "var(--cmp-progress-track)";
      const track = getComputedStyle(probe).backgroundColor;
      probe.remove();
      const style = getComputedStyle(bar);
      for (const side of ["Top", "Right", "Bottom", "Left"] as const) {
        await expect(style[`border${side}Width`]).toBe("0px");
      }
      await expect(style.backgroundColor).toBe(track);
      const fill = bar.querySelector<HTMLElement>(".ds-progress__fill");
      await expect(fill?.getBoundingClientRect().height).toBe(bar.getBoundingClientRect().height);
    }
  },
};

/* labelHidden (ORV-379): the bar alone, for a meter beside words that already say the number. ---- */

async function playHidden(root: HTMLElement, name: string) {
  const bar = within(root).getByRole("progressbar", { name });
  await expect(bar).toHaveAttribute("aria-valuetext", "44%");
  const header = root.querySelector(".ds-progress__header") as HTMLElement;
  await expect(header.getBoundingClientRect().width).toBeLessThanOrEqual(1);
  await expect(header.getBoundingClientRect().height).toBeLessThanOrEqual(1);
  // The bar is all that takes room, and the label stays in the tree with its status region.
  const all = root.querySelector(".ds-progress") as HTMLElement;
  await expect(all.getBoundingClientRect().height).toBe(bar.getBoundingClientRect().height);
  await expect(within(header).getByText(name)).toBeInTheDocument();
  await expect(header.querySelector('[role="status"]')).not.toBeNull();
}

/** The bar alone, Thai, dark. */
export const LabelHidden: Story = {
  decorators: [inWidth],
  globals: { mode: "dark" },
  render: () => <Progress label="เติมแล้ว" labelHidden value={4} max={9} size="sm" />,
  play: async ({ canvasElement }) => playHidden(canvasElement, "เติมแล้ว"),
};

/** The bar alone, English, light. */
export const LabelHiddenInEnglish: Story = {
  decorators: [inWidth],
  globals: { locale: "en", mode: "light" },
  render: () => <Progress label="Filled" labelHidden value={4} max={9} size="sm" />,
  play: async ({ canvasElement }) => playHidden(canvasElement, "Filled"),
};

/** The bar alone under every profile in both modes. */
export const LabelHiddenRecipesAndModes: Story = {
  render: () => (
    <Matrix>
      <Progress label="เติมแล้ว" labelHidden value={4} max={9} size="sm" />
    </Matrix>
  ),
};
