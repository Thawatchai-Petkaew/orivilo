import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { DesignProfileBoundary } from "../boundary/DesignProfileBoundary";
import { LocaleProvider } from "../i18n/LocaleProvider";
import type { Locale } from "../i18n/locale";
import { inVitest } from "../testing/visual-asserts";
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

const OTHER_BRANDS = [1, 2, 3, 4, 5].map((n) => ({
  id: `other-${n}`,
  name: `แบรนด์ตัวอย่าง ${n}`,
  href: `/business/other-${n}`,
}));

/** A play sends this to make the server stop taking the run's calls. */
const REFUSE = "orv-story-refuse";

function Host({
  long = false,
  moment,
  locale = "th",
}: {
  long?: boolean;
  moment?: RunMoment;
  locale?: Locale;
}) {
  const [mode, setMode] = useState<"dark" | "light">("dark");
  const [halted, setHalted] = useState<"refused" | null>(null);
  useEffect(() => {
    const abort = new AbortController();
    window.addEventListener(REFUSE, () => setHalted("refused"), { signal: abort.signal });
    return () => abort.abort();
  }, []);
  const view = moment ? runFixture(locale, moment) : nextStepView("N4", locale);
  const screen = (
    <DesignProfileBoundary mode={mode} profile="neutral">
      <div data-page="" className="bg-surface-canvas font-body text-text-primary">
        <BusinessBoardScreen
          access="ready"
          view={long ? { ...THAI_VIEW, projectName: LONG_BRAND } : view}
          signInHref="/account"
          listHref="/business"
          brands={long ? OTHER_BRANDS : undefined}
          onLanguage={long ? () => {} : undefined}
          guidebookHref="/business/fixture/guidebook"
          theme={{ mode, onToggle: () => setMode(mode === "dark" ? "light" : "dark") }}
          foundation={{ pending: null, onEnter: () => {} }}
          positioning={{ pending: null, onChoose: () => {}, onDraft: () => {} }}
          run={
            moment === undefined
              ? undefined
              : {
                  held: { halted, pending: null },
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
  return <LocaleProvider locale={locale}>{screen}</LocaleProvider>;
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
    expect(root.querySelectorAll(".react-flow__node")).toHaveLength(14);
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
  "[data-board-line] .ds-card:not([data-line-empty])",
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
        expect(
          canvasElement.querySelector("[data-board-line] .ds-card:not([data-line-empty])"),
        ).not.toBeNull(),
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

/** The brand's menu keeps 12 px from a phone's foot, like every floating part, and scrolls. */
export const ALongMenuStaysInTheWindow: Story = {
  args: { long: true },
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await atWindow(360, 640, async () => {
      const heading = within(canvasElement).getByRole("heading", { level: 1 });
      await userEvent.click(within(heading).getByRole("button"));
      const menu = await within(document.body).findByRole("menu");
      await waitFor(() => {
        expect(menu.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight - 12);
        expect(menu.scrollHeight).toBeGreaterThan(menu.clientHeight);
      });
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
      // A part's name is first brought to where the list will stand: the list opening reads it again.
      const second = () => one(canvasElement, '[data-stage="strategy"] [data-stage-name]');
      const from = second().getBoundingClientRect();
      scroll(canvasElement, 150 - from.x, 300 - from.y);
      await waitFor(() => expect(second().getBoundingClientRect().x).toBeLessThan(200));
      await rest(canvasElement);
      await expect(second().style.visibility).toBe("");
      await userEvent.click(listButton(canvasElement));
      await rest(canvasElement);
      await waitFor(() => expect(second().style.visibility).toBe("hidden"));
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

const scroll = (root: ParentNode, x: number, y: number) =>
  one(root, ".react-flow__pane").dispatchEvent(
    // A scroll pans by half its delta.
    new WheelEvent("wheel", { deltaX: -2 * x, deltaY: -2 * y, bubbles: true, cancelable: true }),
  );

async function openFromCard(root: HTMLElement, id: string) {
  await userEvent.click(card(root, id));
  await waitFor(() => expect(panel(root)).not.toBeNull());
  await rest(root);
}

/** V3 and V4: the list that closes and the panel made narrower leave the view where it was. */
export const ClosingAndNarrowingMoveNothing: Story = {
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await atWindow(1280, 800, async () => {
      await userEvent.click(listButton(canvasElement));
      await openFromCard(canvasElement, "positioning");
      const handle = one(canvasElement, '[role="separator"]');
      handle.focus();
      // Wider first, so that there is something to make narrower.
      await userEvent.keyboard("{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}");
      await rest(canvasElement);
      const at = view(canvasElement);
      scroll(canvasElement, -600, 0);
      await waitFor(() => expect(view(canvasElement)).not.toBe(at));
      await rest(canvasElement);
      const away = view(canvasElement);
      await userEvent.click(
        within(one(canvasElement, "[data-board-list]")).getByRole("button", {
          name: th.business.frame.closeSteps,
        }),
      );
      await rest(canvasElement);
      await expect(view(canvasElement)).toBe(away);
      handle.focus();
      const width = () => panel(canvasElement)?.offsetWidth ?? 0;
      const wide = width();
      await userEvent.keyboard("{ArrowRight}{ArrowRight}");
      await waitFor(() => expect(width()).toBeLessThan(wide));
      await rest(canvasElement);
      await expect(view(canvasElement)).toBe(away);
    });
  },
};

/** V3 with a wide panel: the panel that grows back as the list closes moves nothing either. */
export const ClosingTheListOverAWidePanelMovesNothing: Story = {
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await atWindow(1280, 800, async () => {
      await openFromCard(canvasElement, "positioning");
      const handle = one(canvasElement, '[role="separator"]');
      const width = () => panel(canvasElement)?.offsetWidth ?? 0;
      handle.focus();
      await userEvent.keyboard("{End}");
      await rest(canvasElement);
      const wide = width();
      await userEvent.click(listButton(canvasElement));
      await waitFor(() => expect(width()).toBeLessThan(wide));
      await rest(canvasElement);
      const at = view(canvasElement);
      scroll(canvasElement, -600, 0);
      await waitFor(() => expect(view(canvasElement)).not.toBe(at));
      await rest(canvasElement);
      const away = view(canvasElement);
      await userEvent.click(
        within(one(canvasElement, "[data-board-list]")).getByRole("button", {
          name: th.business.frame.closeSteps,
        }),
      );
      await waitFor(() => expect(width()).toBe(wide));
      await rest(canvasElement);
      await expect(view(canvasElement)).toBe(away);
      // The person's own next move of the handle is answered again.
      handle.focus();
      await userEvent.keyboard("{ArrowRight}{ArrowRight}");
      await waitFor(() => expect(width()).toBeLessThan(wide));
      await rest(canvasElement);
      await userEvent.keyboard("{End}");
      await waitFor(() => expect(view(canvasElement)).not.toBe(away));
    });
  },
};

/** Section 12: the live status is one element, in the page before it has words. */
export const TheStatusIsThereBeforeItsWords: Story = {
  args: { moment: "done" },
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await atWindow(1280, 800, async () => {
      await openFromCard(canvasElement, "positioning");
      const status = () => canvasElement.querySelector('[data-board-line] [role="status"]');
      const before = status();
      await expect(before).not.toBeNull();
      await expect(textOf(before as HTMLElement)).toBe("");
      window.dispatchEvent(new Event(REFUSE));
      await waitFor(() => expect(textOf(before as HTMLElement)).toContain(th.business.run.refused));
      await expect(status()).toBe(before);
    });
  },
};

/** A card wholly under the open list is out of sight: closing its node puts focus on the canvas. */
export const ACardUnderTheListTakesNoFocus: Story = {
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await atWindow(1280, 800, async () => {
      await userEvent.click(listButton(canvasElement));
      await openFromCard(canvasElement, "positioning");
      const node = card(canvasElement, "positioning");
      const list = one(canvasElement, "[data-board-list]").getBoundingClientRect();
      const box = node.getBoundingClientRect();
      await expect(box.width).toBeLessThan(list.width);
      scroll(canvasElement, list.x + (list.width - box.width) / 2 - box.x, list.y + 8 - box.y);
      await waitFor(() =>
        expect(node.getBoundingClientRect().right).toBeLessThanOrEqual(list.right),
      );
      await rest(canvasElement);
      await userEvent.click(
        one(canvasElement, `[data-step-panel] [aria-label="${th.business.panel.back}"]`),
      );
      await waitFor(() => expect(panel(canvasElement)).toBeNull());
      await waitFor(() =>
        expect(document.activeElement).toBe(one(canvasElement, "[data-board-box] .ds-board")),
      );
    });
  },
};

/** V5 and the move to an opened card: a wheel that cuts the move ends it, so the card is read again. */
export const AWheelCutsTheMoveToACard: Story = {
  args: { moment: "done" },
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await atWindow(1280, 800, async () => {
      await userEvent.click(listButton(canvasElement));
      await rest(canvasElement);
      const before = view(canvasElement);
      await userEvent.click(one(canvasElement, '[data-path-node="logo-mark"]'));
      // The first frame of the glide, then the person's own wheel.
      await new Promise<void>((done) => {
        const look = () => (view(canvasElement) === before ? requestAnimationFrame(look) : done());
        requestAnimationFrame(look);
      });
      scroll(canvasElement, -3000, -3000);
      await rest(canvasElement);
      await userEvent.click(
        one(canvasElement, `[data-step-panel] [aria-label="${th.business.panel.back}"]`),
      );
      await waitFor(() =>
        expect(document.activeElement).toBe(one(canvasElement, "[data-board-box] .ds-board")),
      );
    });
  },
};

/** V8: a window that only gets lower moves the open card back into the free part. */
export const ALowerWindowKeepsTheOpenCard: Story = {
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    // One `atWindow` only: its lock is not taken twice. The window goes lower inside it.
    await atWindow(1280, 900, async () => {
      await openFromCard(canvasElement, "positioning");
      const node = card(canvasElement, "positioning");
      // To the foot of the free part, where a lower window cannot hold it.
      const foot = () => one(canvasElement, '[data-board-place="chat"]').getBoundingClientRect().y;
      // With a little sideways, as two fingers scroll: a long straight turn is a mouse wheel's, and
      // that zooms.
      scroll(canvasElement, 1, foot() - 12 - node.getBoundingClientRect().bottom);
      await rest(canvasElement);
      if (!inVitest) return;
      const { page } = await import("vitest/browser");
      await page.viewport(1280, 640);
      await waitFor(() =>
        expect(node.getBoundingClientRect().bottom).toBeLessThanOrEqual(foot() - 11),
      );
    });
  },
};

/** V8 after the list closed, with no press in between: a lower window is answered all the same. */
export const ALowerWindowAfterTheListClosed: Story = {
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await atWindow(1280, 900, async () => {
      await userEvent.click(listButton(canvasElement));
      await openFromCard(canvasElement, "positioning");
      await userEvent.click(
        within(one(canvasElement, "[data-board-list]")).getByRole("button", {
          name: th.business.frame.closeSteps,
        }),
      );
      await rest(canvasElement);
      const node = card(canvasElement, "positioning");
      const foot = () => one(canvasElement, '[data-board-place="chat"]').getBoundingClientRect().y;
      // With a little sideways, or a long straight turn is read as a mouse wheel and zooms.
      scroll(canvasElement, 1, foot() - 12 - node.getBoundingClientRect().bottom);
      await rest(canvasElement);
      if (!inVitest) return;
      const { page } = await import("vitest/browser");
      await page.viewport(1280, 640);
      await waitFor(() =>
        expect(node.getBoundingClientRect().bottom).toBeLessThanOrEqual(foot() - 11),
      );
    });
  },
};

/** Design section 3: under a finger the sums take the zoom bar as large as it is drawn then. */
export const TheSumsKnowTheFingersBar: Story = {
  play: async ({ canvasElement }) => {
    if (!inVitest) return;
    await ready(canvasElement);
    const { cdp } = await import("vitest/browser");
    const finger = (enabled: boolean) =>
      cdp().send("Emulation.setTouchEmulationEnabled", { enabled, maxTouchPoints: 1 });
    await atWindow(360, 640, async () => {
      await finger(true);
      try {
        await waitFor(() => {
          const chat = one(canvasElement, '[data-board-place="chat"]').getBoundingClientRect();
          const bar = one(canvasElement, ".ds-controls").getBoundingClientRect();
          expect(Math.round(bar.height)).toBe(46);
          expect(Math.round(bar.y - chat.bottom)).toBe(8);
        });
      } finally {
        await finger(false);
      }
    });
  },
};

/** Design section 6: a failure stands over the run's line, also in the page's order. */
export const AFailureStandsOverTheLine: Story = {
  args: { moment: "limit" },
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await atWindow(1280, 800, async () => {
      await waitFor(() => {
        const failure = one(canvasElement, "[data-run-second]");
        const first = one(canvasElement, "[data-board-line] [data-run-float]");
        expect(failure.getBoundingClientRect().bottom).toBeLessThanOrEqual(
          first.getBoundingClientRect().top,
        );
        expect(failure.compareDocumentPosition(first)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      });
    });
  },
};

/** A part's name keeps 12 px from every floating part, and its number 0.4 of a letter from it. */
export const APartsNameKeepsItsDistance: Story = {
  args: { moment: "brand" },
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await atWindow(1280, 800, async () => {
      await userEvent.click(listButton(canvasElement));
      await rest(canvasElement);
      await waitFor(() => {
        const floating = PARTS.flatMap((s) => [...canvasElement.querySelectorAll(s)]).map((el) =>
          el.getBoundingClientRect(),
        );
        for (const name of canvasElement.querySelectorAll<HTMLElement>("[data-stage-name]")) {
          if (getComputedStyle(name).visibility === "hidden") continue;
          const a = name.getBoundingClientRect();
          const near = floating.filter(
            (b) =>
              a.left < b.right + 11.5 &&
              b.left < a.right + 11.5 &&
              a.top < b.bottom + 11.5 &&
              b.top < a.bottom + 11.5,
          );
          expect(near, textOf(name)).toEqual([]);
          const style = getComputedStyle(name);
          expect(parseFloat(style.columnGap)).toBeCloseTo(0.4 * parseFloat(style.fontSize), 1);
        }
      });
    });
  },
};

/** F1: every glyph of the list, the turning one too, is as large as its place. */
export const EveryGlyphFillsItsPlace: Story = {
  args: { moment: "brand" },
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await atWindow(1280, 800, async () => {
      await userEvent.click(listButton(canvasElement));
      await waitFor(() => {
        const places = [...canvasElement.querySelectorAll("[data-board-list] .ds-row__lead > *")];
        expect(places).toHaveLength(14);
        expect(canvasElement.querySelector("[data-board-list] .ds-spin")).not.toBeNull();
        for (const place of places) {
          const at = place.getBoundingClientRect();
          // By its style, not its drawn box: a turning ring's box is wider than the ring.
          const ring = getComputedStyle(place.querySelector("svg") as SVGSVGElement);
          expect([ring.width, ring.height]).toEqual([`${at.width}px`, `${at.height}px`]);
        }
      });
    });
  },
};

/** F2: on a phone no line's words are squeezed by its button. */
async function phonePlay(canvasElement: HTMLElement) {
  await ready(canvasElement);
  await atWindow(360, 640, async () => {
    await waitFor(() => {
      const words = [...canvasElement.querySelectorAll("[data-board-line] [data-line-words]")];
      expect(words.length).toBeGreaterThan(0);
      for (const el of words)
        expect(
          (el.parentElement as HTMLElement).getBoundingClientRect().width,
          textOf(el as HTMLElement),
        ).toBeGreaterThanOrEqual(144);
    });
  });
}
const phone = (locale: Locale, moment?: RunMoment): Story => ({
  args: { locale, ...(moment ? { moment } : {}) },
  play: ({ canvasElement }) => phonePlay(canvasElement),
});
export const PhoneWordsFailed: Story = phone("en", "failed");
export const PhoneWordsLimit: Story = phone("th", "limit");
export const PhoneWordsDone: Story = phone("en", "done");
export const PhoneWordsStopped: Story = phone("en", "stopped");
export const PhoneWordsOn: Story = phone("en", "brand");
export const PhoneWordsOffer: Story = phone("en", "offer");
export const PhoneWordsNextStep: Story = phone("en");

/** F3: in English no row of the list breaks a word, so the rows are one height. */
export const TheEnglishRowsAreOneHeight: Story = {
  args: { moment: "brand", locale: "en" },
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await atWindow(1280, 800, async () => {
      await userEvent.click(listButton(canvasElement));
      await waitFor(() => {
        const rows = [...canvasElement.querySelectorAll<HTMLElement>("[data-path-node]")];
        expect(rows).toHaveLength(14);
        const first = rows[0]?.offsetHeight;
        expect(rows.map((r) => `${r.dataset["pathNode"]} ${r.offsetHeight}`)).toEqual(
          rows.map((r) => `${r.dataset["pathNode"]} ${first}`),
        );
      });
    });
  },
};
