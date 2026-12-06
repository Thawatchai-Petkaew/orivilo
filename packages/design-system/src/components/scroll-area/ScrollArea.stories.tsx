import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { fixtures } from "../fixtures";
import { useDesignProfile } from "../../boundary/DesignProfileBoundary";
import { Matrix } from "../matrix";
import { expectScrollMarkClear } from "../../testing/visual-asserts";
import { atWindow } from "../../testing/window";
import { ScrollArea } from "./ScrollArea";

/**
 * The odd rows lay the long Thai name out by phrase: adjacent inline blocks with no space between
 * them (Thai has none at a phrase break), so the line breaks between words at every width instead
 * of inside "อัตลักษณ์" (ORV-329 R1-F2). Their text is `fixtures.longThai`.
 */
const rows = Array.from({ length: 24 }, (_, i) => (
  <p key={i} className="m-0 px-3 py-2 text-body-md" data-phrased={i % 2 ? "" : undefined}>
    {i % 2
      ? fixtures.longThaiParts.map((phrase) => (
          <span key={phrase} className="inline-block max-w-full">
            {phrase}
          </span>
        ))
      : fixtures.mixed}
  </p>
));

/** Every phrased row keeps its text and draws each phrase on one line: no word is cut. */
function expectPhrasesWhole(canvasElement: HTMLElement) {
  const phrased = [...canvasElement.querySelectorAll<HTMLElement>("p[data-phrased]")];
  expect(phrased.length).toBeGreaterThan(0);
  for (const row of phrased) {
    expect(row.textContent).toBe(fixtures.longThai);
    const lineHeight = parseFloat(getComputedStyle(row).lineHeight);
    for (const span of row.querySelectorAll<HTMLElement>("span")) {
      expect(span.getBoundingClientRect().height, `"${span.textContent}" on one line`).toBeLessThan(
        1.5 * lineHeight,
      );
    }
  }
}

const meta = {
  title: "Base/Scroll area",
  component: ScrollArea,
  parameters: {
    layout: "centered",
    docs: {
      description: {
        component:
          "A panel with its own scroll (E4-4): block library, inspector. The bar is drawn from tokens and shows whenever content overflows; the viewport is a labelled region the keyboard can reach.",
      },
    },
  },
  args: { label: "รายการบล็อก", children: rows, className: "h-64 max-w-sm" },
} satisfies Meta<typeof ScrollArea>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The region is a Tab stop with a name; the bar is visible while the content overflows. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const region = within(canvasElement).getByRole("region", { name: "รายการบล็อก" });
    await userEvent.tab();
    await expect(region).toHaveFocus();
    // ORV-329 P9: the region's own line draws inside its edge, where `.ds-scroll` cannot clip it,
    // with the halo inside it, and the first row's text starts clear of both.
    const style = getComputedStyle(region);
    await expect(style.outlineOffset).toBe("-1px");
    await expect(style.outlineStyle).toBe("solid");
    await expect(style.boxShadow).toMatch(/inset/);
    await expect(style.boxShadow).toContain("4px");
    // R1 (ORV-336): the mark is clear of every glyph and every painted box, by the shared bounds.
    expectScrollMarkClear(region);
    const text = document.createRange();
    text.selectNodeContents(region.querySelector("p") as HTMLElement);
    await expect(
      text.getBoundingClientRect().left - region.getBoundingClientRect().left,
    ).toBeGreaterThanOrEqual(8);
    // Radix measures the overflow after mount, then draws the bar.
    await waitFor(() => expect(canvasElement.querySelector(".ds-scroll__bar")).not.toBeNull());
    // R1-F2: the long name breaks between phrases, here and in a 360 window.
    expectPhrasesWhole(canvasElement);
    await atWindow(360, 800, async () => {
      await waitFor(() => expectPhrasesWhole(canvasElement));
    });
  },
};

/** Arrow keys scroll the focused region (scrolling state). */
export const Scrolling: Story = {
  play: async ({ canvasElement }) => {
    const region = within(canvasElement).getByRole("region", { name: "รายการบล็อก" });
    region.focus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
    region.scrollTop += 120;
    await waitFor(() => expect(region.scrollTop).toBeGreaterThan(0));
  },
};

/** One region per cell, named after its cell so the six landmarks stay distinguishable. */
function Cell() {
  const scope = useDesignProfile();
  return (
    <ScrollArea label={`รายการบล็อก ${String(scope?.profile)} ${scope?.mode}`} className="h-40">
      {rows}
    </ScrollArea>
  );
}

export const RecipesAndModes: Story = {
  parameters: { layout: "padded" },
  render: () => (
    <Matrix>
      <Cell />
    </Matrix>
  ),
};
