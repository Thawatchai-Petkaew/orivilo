import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { DesignProfileBoundary } from "../boundary/DesignProfileBoundary";
import { atWindow } from "../testing/window";
import { BusinessBoardScreen } from "./business-board";
import { THAI_VIEW } from "./business-fixtures";
import { FixtureNote, ScreenBox, textOf, th } from "./business-story-helpers";
import { nodeTitle } from "./business-text";
import { nextStepView } from "./next-step-fixtures";
import { runFixture, type RunMoment } from "./run-fixtures";

/**
 * ORV-379 design sections 3, 5, 9, 10 and 12 on the whole screen: no part meets another, one Escape
 * closes one thing, what a hand does to the board, and the theme with typed text. Sample data.
 */

const LONG_BRAND = "บริษัทพัฒนาซอฟต์แวร์เพื่อการออกแบบอัตลักษณ์แบรนด์และผลิตภัณฑ์"
  .repeat(2)
  .slice(0, 120);

function Host({ long = false, moment }: { long?: boolean; moment?: RunMoment }) {
  const [mode, setMode] = useState<"dark" | "light">("dark");
  const view = moment ? runFixture("th", moment) : nextStepView("N4", "th");
  return (
    <DesignProfileBoundary mode={mode} profile="neutral">
      <div data-page="" className="bg-surface-canvas font-body text-text-primary">
        <BusinessBoardScreen
          access="ready"
          view={long ? { ...THAI_VIEW, projectName: LONG_BRAND } : view}
          signInHref="/account"
          listHref="/business"
          guidebookHref="/business/fixture/guidebook"
          theme={{ mode, onToggle: () => setMode(mode === "dark" ? "light" : "dark") }}
          foundation={{ pending: null, onEnter: () => {} }}
          positioning={{ pending: null, onChoose: () => {}, onDraft: () => {} }}
          run={
            moment === undefined
              ? undefined
              : {
                  held: { halted: null, pending: null },
                  onStop: () => {},
                  onGo: () => {},
                  onOffer: () => {},
                  onStep: () => {},
                }
          }
        />
      </div>
    </DesignProfileBoundary>
  );
}

const meta = {
  title: "Examples/Application: Business screen",
  component: Host,
  parameters: { layout: "fullscreen" },
  beforeEach: () => {
    window.localStorage.setItem("orv-board-steps", "closed");
    return () => window.localStorage.clear();
  },
  decorators: [
    (Story) => (
      <ScreenBox note={<FixtureNote />}>
        <Story />
      </ScreenBox>
    ),
  ],
} satisfies Meta<typeof Host>;

export default meta;
type Story = StoryObj<typeof meta>;

const one = (root: ParentNode, selector: string) =>
  root.querySelector<HTMLElement>(selector) as HTMLElement;
const card = (root: ParentNode, id: string) => one(root, `.react-flow__node[data-id="${id}"]`);
const view = (root: ParentNode) => one(root, ".react-flow__viewport").style.transform;
const listButton = (root: ParentNode) => one(root, "[data-board-parts] [aria-expanded]");
const panel = (root: ParentNode) => root.querySelector<HTMLElement>("[data-step-panel]");

async function ready(root: HTMLElement) {
  await waitFor(() => {
    expect(root.querySelectorAll(".react-flow__node")).toHaveLength(13);
    for (const n of root.querySelectorAll<HTMLElement>(".react-flow__node"))
      expect(n.style.visibility).not.toBe("hidden");
  });
  await rest(root);
}

/** The same view over longer than a move takes. */
async function rest(root: HTMLElement) {
  await waitFor(
    async () => {
      const before = view(root);
      await new Promise((done) => setTimeout(done, 300));
      expect(view(root)).toBe(before);
    },
    { timeout: 5_000 },
  );
}

const PARTS = [
  "[data-board-brand]",
  "[data-board-parts]",
  "[data-board-theme]",
  "[data-board-book]",
  "[data-board-line] .ds-card",
  "[data-board-list]",
  "[data-step-panel]",
  ".ds-controls",
  ".react-flow__minimap",
  ".react-flow__attribution",
];

/** Every floating part that meets another or leaves the screen, by the drawn boxes. */
function clashes(root: HTMLElement): string[] {
  const screen = one(root, "[data-board-screen]").getBoundingClientRect();
  const parts = PARTS.flatMap((selector) =>
    [...root.querySelectorAll(selector)].map(
      (el) => [selector, el.getBoundingClientRect()] as const,
    ),
  );
  const found: string[] = [];
  for (const [i, [name, a]] of parts.entries()) {
    // The library's name has its own patch at the window's end, 12 px in like the rest.
    if (
      a.left < screen.left + 11.5 ||
      a.right > screen.right - 11.5 ||
      a.top < screen.top + 11.5 ||
      a.bottom > screen.bottom - 11.5
    )
      found.push(`${name} is nearer than 12 px to the edge`);
    for (const [other, b] of parts.slice(i + 1))
      if (
        a.left < b.right - 0.5 &&
        b.left < a.right - 0.5 &&
        a.top < b.bottom - 0.5 &&
        b.top < a.bottom - 0.5
      )
        found.push(`${name} meets ${other}`);
  }
  return found;
}

const SIZES = [
  [360, 780],
  [640, 900],
  [768, 1024],
  [1023, 768],
  [1024, 768],
  [1180, 800],
  [1240, 800],
  [1280, 800],
  [1440, 900],
  [1920, 1080],
] as const;

async function apartAt(
  root: HTMLElement,
  sizes: readonly (readonly [number, number])[],
  arrange: (width: number) => Promise<void>,
) {
  for (const [width, height] of sizes) {
    await atWindow(width, height, async () => {
      await arrange(width);
      await waitFor(() => expect(clashes(root), `${width} x ${height}`).toEqual([]));
    });
  }
}

export const NothingOpenNothingMeets: Story = {
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await apartAt(canvasElement, SIZES, async () => {});
  },
};

export const ListOpenNothingMeets: Story = {
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await apartAt(canvasElement, SIZES.slice(4), async () => {
      if (!canvasElement.querySelector("[data-board-list]"))
        await userEvent.click(listButton(canvasElement));
      await waitFor(() => expect(canvasElement.querySelector("[data-board-list]")).not.toBeNull());
    });
  },
};

export const NodeOpenNothingMeets: Story = {
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await atWindow(1280, 800, async () => {
      await userEvent.click(card(canvasElement, "positioning"));
      await waitFor(() => expect(panel(canvasElement)).not.toBeNull());
    });
    await apartAt(canvasElement, SIZES.slice(4), async () => {
      await waitFor(() => expect(panel(canvasElement)).not.toBeNull());
    });
  },
};

export const ListAndNodeNothingMeets: Story = {
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await atWindow(1440, 900, async () => {
      await userEvent.click(listButton(canvasElement));
      await userEvent.click(card(canvasElement, "positioning"));
      await waitFor(() => expect(panel(canvasElement)).not.toBeNull());
    });
    await apartAt(canvasElement, SIZES.slice(6), async () => {
      await waitFor(() => expect(canvasElement.querySelector("[data-board-list]")).not.toBeNull());
    });
  },
};

/** The run on, a step that failed (two lines) and the offer: the lines meet nothing. */
const linesStory = (moment: RunMoment): Story => ({
  args: { moment },
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await apartAt(canvasElement, SIZES, async () => {
      await waitFor(() =>
        expect(canvasElement.querySelector("[data-board-line] .ds-card")).not.toBeNull(),
      );
    });
  },
});
export const RunOnNothingMeets: Story = linesStory("brand");
export const AFailedStepNothingMeets: Story = linesStory("limit");
export const TheOfferNothingMeets: Story = linesStory("offer");

/** Section 12: from the list Escape closes the list, from elsewhere the node, then nothing. */
export const EscapeClosesOneThing: Story = {
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await atWindow(1280, 800, async () => {
      await userEvent.click(listButton(canvasElement));
      await userEvent.click(one(canvasElement, '[data-path-node="positioning"]'));
      await waitFor(() => expect(panel(canvasElement)).not.toBeNull());
      one(canvasElement, '[data-path-node="positioning"]').focus();
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(canvasElement.querySelector("[data-board-list]")).toBeNull());
      await expect(panel(canvasElement)).not.toBeNull();
      await waitFor(() => expect(document.activeElement).toBe(listButton(canvasElement)));
      await rest(canvasElement);
      const before = view(canvasElement);
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(panel(canvasElement)).toBeNull());
      // V3: closing moves nothing.
      await rest(canvasElement);
      await expect(view(canvasElement)).toBe(before);
      card(canvasElement, "positioning").focus({ preventScroll: true });
      await userEvent.keyboard("{Escape}");
      await expect(view(canvasElement)).toBe(before);
    });
  },
};

/** V5: a card that takes focus from the keyboard does not stay under the list. */
export const AFocusedCardComesOutFromUnderTheList: Story = {
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await atWindow(1280, 800, async () => {
      await userEvent.click(listButton(canvasElement));
      await rest(canvasElement);
      await userEvent.keyboard("a");
      card(canvasElement, "situation").focus({ preventScroll: true });
      const list = one(canvasElement, "[data-board-list]").getBoundingClientRect();
      await waitFor(() =>
        expect(
          card(canvasElement, "situation").getBoundingClientRect().left,
        ).toBeGreaterThanOrEqual(list.right),
      );
    });
  },
};

/** A press that slips 3 px opens a card; a drag of the empty board and a two-finger scroll move it. */
export const TheHandMovesTheBoard: Story = {
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await atWindow(1280, 800, async () => {
      await rest(canvasElement);
      const pane = one(canvasElement, ".react-flow__pane");
      const first = view(canvasElement);
      pane.dispatchEvent(
        new WheelEvent("wheel", { deltaX: 40, deltaY: 24, bubbles: true, cancelable: true }),
      );
      await waitFor(() => expect(view(canvasElement)).not.toBe(first));
      await rest(canvasElement);
      const scale = () => /scale\(([\d.]+)\)/.exec(view(canvasElement))?.[1];
      await expect(scale()).toBe(/scale\(([\d.]+)\)/.exec(first)?.[1]);
      const scrolled = view(canvasElement);
      const at = { clientX: 700, clientY: 400, bubbles: true, button: 0, view: window };
      pane.dispatchEvent(new MouseEvent("mousedown", { ...at, buttons: 1 }));
      window.dispatchEvent(new MouseEvent("mousemove", { ...at, clientX: 640, buttons: 1 }));
      window.dispatchEvent(new MouseEvent("mouseup", { ...at, clientX: 640 }));
      await waitFor(() => expect(view(canvasElement)).not.toBe(scrolled));
      await expect(panel(canvasElement)).toBeNull();
    });
  },
};

/** T6: the theme's press changes the mode only: typed text, the panel and the view stay. */
export const TheThemeKeepsTypedText: Story = {
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await atWindow(1280, 800, async () => {
      await userEvent.click(card(canvasElement, "identity-frame"));
      const open = await waitFor(() => {
        expect(panel(canvasElement)).not.toBeNull();
        return panel(canvasElement) as HTMLElement;
      });
      await userEvent.click(
        within(open).getByRole("button", { name: th.business.identity.describe }),
      );
      const box = open.querySelector("textarea") as HTMLTextAreaElement;
      await userEvent.click(box);
      await userEvent.paste("ร้านเงียบ ๆ");
      await rest(canvasElement);
      const before = view(canvasElement);
      const button = within(canvasElement).getByRole("button", {
        name: th.business.frame.toLight,
      });
      await userEvent.click(button);
      await expect(canvasElement.querySelector('[data-mode="light"]')).not.toBeNull();
      await expect(box.value).toBe("ร้านเงียบ ๆ");
      await expect(document.activeElement).toBe(button);
      await expect(view(canvasElement)).toBe(before);
      await expect(textOf(one(open, "h2"))).toBe(nodeTitle(th, "identity-frame"));
    });
  },
};

/** Section 9: a 120 letter Thai name is cut in the bar and whole in its menu, which stays narrow. */
export const ALongThaiNameInTheMenu: Story = {
  args: { long: true },
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await atWindow(1280, 800, async () => {
      const heading = within(canvasElement).getByRole("heading", { level: 1 });
      await expect(heading.getBoundingClientRect().width).toBeLessThanOrEqual(232);
      await userEvent.click(within(heading).getByRole("button"));
      const menu = await within(document.body).findByRole("menu");
      await expect(textOf(menu)).toContain(LONG_BRAND);
      await expect(menu.getBoundingClientRect().width).toBeLessThanOrEqual(420);
      await userEvent.keyboard("{Escape}");
    });
  },
};

const zoomOf = (root: ParentNode) => Number(/scale\(([\d.]+)\)/.exec(view(root))?.[1]);

/** V2: from far, a row brings its card to a size it is read at, and nothing cuts that move short. */
export const ARowOpensItsCardAtReadingSize: Story = {
  args: { moment: "done" },
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await atWindow(1280, 800, async () => {
      await userEvent.click(listButton(canvasElement));
      await rest(canvasElement);
      await expect(zoomOf(canvasElement)).toBeLessThan(0.8);
      await userEvent.click(one(canvasElement, '[data-path-node="logo-mark"]'));
      await rest(canvasElement);
      await expect(zoomOf(canvasElement)).toBeGreaterThanOrEqual(0.8);
    });
  },
};

/** F7 of ORV-380: a part's name is drawn whole and under no part, or not at all. */
export const APartsNameIsWholeOrNotDrawn: Story = {
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await atWindow(1280, 800, async () => {
      await userEvent.click(listButton(canvasElement));
      await rest(canvasElement);
      await waitFor(() => {
        const screen = one(canvasElement, "[data-board-screen]").getBoundingClientRect();
        const floating = PARTS.flatMap((s) => [...canvasElement.querySelectorAll(s)]).map((el) =>
          el.getBoundingClientRect(),
        );
        const names = [...canvasElement.querySelectorAll<HTMLElement>("[data-stage-name]")];
        expect(names).toHaveLength(3);
        const drawn = names.filter((n) => getComputedStyle(n).visibility !== "hidden");
        const cut = drawn.filter((n) => {
          const a = n.getBoundingClientRect();
          return (
            a.left < screen.left ||
            a.right > screen.right ||
            a.top < screen.top ||
            a.bottom > screen.bottom ||
            floating.some(
              (b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom,
            )
          );
        });
        expect(cut.map(textOf)).toEqual([]);
        // Some name is out of the way on this view, or the rule was never asked.
        expect(drawn.length).toBeLessThan(3);
      });
    });
  },
};

/** F7 of ORV-380: a port's name moves in from the window's edge. */
export const APortsNameStaysInTheWindow: Story = {
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await atWindow(1280, 800, async () => {
      await rest(canvasElement);
      const node = card(canvasElement, "positioning");
      // A scroll pans by half its delta.
      const by = 2 * (node.getBoundingClientRect().left - 8);
      one(canvasElement, ".react-flow__pane").dispatchEvent(
        new WheelEvent("wheel", { deltaX: by, deltaY: 1, bubbles: true, cancelable: true }),
      );
      await waitFor(() => expect(node.getBoundingClientRect().left).toBeLessThan(20));
      await rest(canvasElement);
      await userEvent.hover(node.querySelector(".ds-node") as HTMLElement);
      await waitFor(() => {
        const names = [...node.querySelectorAll<HTMLElement>(".ds-port__label")];
        expect(names.length).toBeGreaterThan(0);
        for (const name of names)
          expect(name.getBoundingClientRect().left, textOf(name)).toBeGreaterThanOrEqual(-0.5);
      });
    });
  },
};
