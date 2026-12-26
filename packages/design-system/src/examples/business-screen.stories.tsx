import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { DesignProfileBoundary } from "../boundary/DesignProfileBoundary";
import { LocaleProvider } from "../i18n/LocaleProvider";
import type { Locale } from "../i18n/locale";
import { fill, messagesFor } from "../i18n/messages/index";
import type { BoardChatControls } from "./board-chat";
import { FAR_ZOOM } from "../components/canvas-board/CanvasBoard";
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

const MODEL = "Claude Sonnet 5.5";

/** A made-up answer that names two nodes. No model is asked. */
const madeUp = (locale: Locale): BoardChatControls => ({
  model: MODEL,
  onAsk: async function* () {
    const parts = [
      locale === "th" ? "คำตอบตัวอย่าง เริ่มจาก " : "A made-up answer. Start from ",
      { node: "audience" },
      " ",
      { node: "positioning" },
    ];
    yield { text: "", basis: "ai", nodeIds: ["audience", "positioning"], parts };
  },
});

/** A call that never gets through: the line is the host's. */
const failingChat: BoardChatControls = {
  model: MODEL,
  // eslint-disable-next-line require-yield
  onAsk: async function* () {
    throw new Error("down");
  },
  failureLine: () => messagesFor("th").business.chat.errors.down,
};

function Host({
  long = false,
  moment,
  locale = "th",
  chat,
}: {
  long?: boolean;
  moment?: RunMoment;
  locale?: Locale;
  /** The chat's answers: made up, or none at all. Absent, the screen has no box. */
  chat?: "answers" | "fails";
}) {
  const [asks] = useState(() =>
    chat === undefined ? undefined : chat === "fails" ? failingChat : madeUp(locale),
  );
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
          chat={asks}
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
  '[data-board-place="chat"] .ds-chat__card:not([hidden])',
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
    // Without the `chat` prop there is no box, and the place where it would stand is empty.
    await expect(canvasElement.querySelector(".ds-chat")).toBeNull();
    await expect(chatPlace(canvasElement)).toHaveAttribute("aria-hidden", "true");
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

// ----- the chat's box on the board (ORV-385 rows 1 to 12) -----

const chatPlace = (root: ParentNode) => one(root, '[data-board-place="chat"]');
const region = (root: HTMLElement, lang: Locale) =>
  within(root).getByRole("region", { name: messagesFor(lang).chat.title });
const field = (root: ParentNode) =>
  chatPlace(root).querySelector("textarea") as HTMLTextAreaElement;
const chip = (root: ParentNode) => textOf(one(chatPlace(root), ".ds-chat__subject .ds-tag__label"));
const talk = (root: ParentNode) => root.querySelector<HTMLElement>(".ds-chat__conversation");
const talkOpen = (root: ParentNode) => (talk(root)?.getClientRects().length ?? 0) > 0;
const drawn = (el: Element) => el.getBoundingClientRect();
const nameButton = (root: ParentNode, lang: Locale, id: "audience" | "positioning") =>
  within(one(root, ".ds-chat__named")).getByRole("button", {
    name: fill(messagesFor(lang).business.next.open, {
      node: nodeTitle(messagesFor(lang), id),
    }),
  });

async function openNodeCard(root: HTMLElement, id: string) {
  card(root, id).focus({ preventScroll: true });
  await userEvent.keyboard("{Enter}");
  await waitFor(() => expect(panel(root)).not.toBeNull());
}

async function ask(root: HTMLElement, words: string) {
  await userEvent.click(field(root));
  await userEvent.type(field(root), `${words}{Enter}`);
  await waitFor(() => expect(root.querySelector(".ds-chat__named")).not.toBeNull());
}

/** Row 1: one box at the foot, about the whole brand, with the model named; nothing meets it. */
async function atRest(root: HTMLElement, lang: Locale) {
  const m = messagesFor(lang);
  await ready(root);
  await atWindow(1280, 800, async () => {
    await rest(root);
    const box = one(region(root, lang), ".ds-chat__composer");
    await expect(chip(root)).toBe(m.chat.brand);
    await expect(textOf(one(root, ".ds-chat__notice"))).toBe(
      fill(m.chat.noticeModel, { model: MODEL }),
    );
    // Row 11: an empty box and no conversation.
    await expect(field(root).value).toBe("");
    await expect(talk(root)).toBeNull();
    const screen = drawn(one(root, "[data-board-screen]"));
    await expect(Math.abs(screen.bottom - drawn(box).bottom - 12)).toBeLessThanOrEqual(1);
    await waitFor(() => expect(clashes(root)).toEqual([]));
  });
}
const chatStory = (locale: Locale, play: (root: HTMLElement) => Promise<void>): Story => ({
  args: { chat: "answers", locale },
  play: ({ canvasElement }) => play(canvasElement),
});
export const TheBoxAtTheFoot: Story = chatStory("th", (root) => atRest(root, "th"));
export const TheBoxAtTheFootEnglish: Story = chatStory("en", (root) => atRest(root, "en"));

/** Row 2: the chip follows the open node; taking it off leaves the node open. */
async function followsTheNode(root: HTMLElement, lang: Locale) {
  const m = messagesFor(lang);
  await ready(root);
  await atWindow(1280, 800, async () => {
    await openNodeCard(root, "verbal");
    await waitFor(() => expect(chip(root)).toBe(nodeTitle(m, "verbal")));
    await expect(one(chatPlace(root), ".ds-chat__subject .ds-chat__mark svg")).not.toBeNull();
    // A button that has just come takes no press for 500 ms.
    await new Promise((done) => setTimeout(done, 600));
    await userEvent.click(within(chatPlace(root)).getByRole("button", { name: m.chat.scopeOff }));
    await expect(chip(root)).toBe(m.chat.brand);
    await expect(panel(root)).not.toBeNull();
    await new Promise((done) => setTimeout(done, 600));
    await userEvent.click(
      within(chatPlace(root)).getByRole("button", {
        name: fill(m.chat.scopeBack, { title: nodeTitle(m, "verbal") }),
      }),
    );
    await expect(chip(root)).toBe(nodeTitle(m, "verbal"));
    field(root).focus();
    // Escape in the field concerns the chat: the node stays open.
    await userEvent.keyboard("{Escape}");
    await expect(panel(root)).not.toBeNull();
    one(root, "[data-step-panel] [role=region]").focus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(panel(root)).toBeNull());
    await expect(chip(root)).toBe(m.chat.brand);
  });
}
export const TheChipFollowsTheNode: Story = chatStory("th", (root) => followsTheNode(root, "th"));
export const TheChipFollowsTheNodeEnglish: Story = chatStory("en", (root) =>
  followsTheNode(root, "en"),
);

/** Rows 3 to 6: the board stays, a name opens its node, and Escape folds before it closes. */
async function aName(root: HTMLElement, lang: Locale) {
  const m = messagesFor(lang);
  await ready(root);
  await atWindow(1280, 800, async () => {
    await rest(root);
    const before = view(root);
    await ask(root, "hello");
    await rest(root);
    await expect(view(root)).toBe(before);
    await expect(talkOpen(root)).toBe(true);
    await waitFor(() => expect(clashes(root)).toEqual([]));
    await userEvent.click(nameButton(root, lang, "audience"));
    await waitFor(() => expect(panel(root)).not.toBeNull());
    await waitFor(() => expect(chip(root)).toBe(nodeTitle(m, "audience")));
    await rest(root);
    await expect(talkOpen(root)).toBe(true);
    const at = drawn(card(root, "audience"));
    const over = drawn(talk(root) as HTMLElement);
    await expect(at.bottom, "the card stands over the conversation").toBeLessThanOrEqual(over.top);
    await expect(at.top).toBeGreaterThan(drawn(one(root, "[data-board-brand]")).bottom);
    await expect(at.right).toBeLessThanOrEqual(drawn(panel(root) as HTMLElement).left);
    await waitFor(() => expect(clashes(root)).toEqual([]));
    // Row 5: the next question says what it was about.
    await ask(root, "again");
    await waitFor(() => expect(root.querySelectorAll(".ds-chat__question")).toHaveLength(2));
    const asked = [...root.querySelectorAll<HTMLElement>(".ds-chat__about")].map(textOf);
    await expect(asked).toEqual([
      m.chat.aboutBrand,
      fill(m.chat.aboutNode, { title: nodeTitle(m, "audience") }),
    ]);
    // Row 6: Escape in the chat folds it and leaves the node open.
    field(root).focus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(talkOpen(root)).toBe(false));
    await expect(panel(root)).not.toBeNull();
    await userEvent.click(one(chatPlace(root), ".ds-chat__unfold"));
    await waitFor(() => expect(talkOpen(root)).toBe(true));
  });
}
export const ANameOpensItsNode: Story = chatStory("th", (root) => aName(root, "th"));
export const ANameOpensItsNodeEnglish: Story = chatStory("en", (root) => aName(root, "en"));

/** Row 4: closing the node puts the focus back on the name that was pressed. */
export const ClosingGoesBackToTheName: Story = chatStory("th", async (root) => {
  await ready(root);
  await atWindow(1280, 800, async () => {
    await ask(root, "hello");
    const name = nameButton(root, "th", "positioning");
    await userEvent.click(name);
    await waitFor(() => expect(panel(root)).not.toBeNull());
    await waitFor(() => expect(panel(root)?.contains(document.activeElement)).toBe(true));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(panel(root)).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(name));
  });
});

/** Row 9 and design D5 at a narrow window: the line that says why, and the conversation over the board. */
export const AFailureSaysWhy: Story = {
  args: { chat: "fails" },
  play: async ({ canvasElement: root }) => {
    await ready(root);
    await atWindow(768, 1024, async () => {
      await rest(root);
      const headline = () => root.querySelector("[data-next-step-headline]");
      await expect(headline()).not.toBeNull();
      await userEvent.click(field(root));
      await userEvent.type(field(root), "hello{Enter}");
      await waitFor(() =>
        expect(textOf(one(root, ".ds-chat__failure p"))).toBe(
          messagesFor("th").business.chat.errors.down,
        ),
      );
      await expect(textOf(one(root, ".ds-chat__question .ds-chat__text"))).toBe("hello");
      // D5: under 1024 px the next step leaves the line while the conversation is open.
      await waitFor(() => expect(headline()).toBeNull());
    });
  },
};

/** Row 10: every window keeps the parts apart, with the conversation open and with a node. */
export const TheOpenChatMeetsNothing: Story = chatStory("th", async (root) => {
  await ready(root);
  await ask(root, "hello");
  await apartAt(
    root,
    [
      [360, 780],
      [1024, 768],
      [1280, 800],
      [1440, 900],
    ],
    () => rest(root),
  );
});

/** Row 10: under 1024 px a named node covers the board, and closing it comes back to the chat. */
export const ANameUnderANarrowWindow: Story = chatStory("th", async (root) => {
  await ready(root);
  await atWindow(768, 1024, async () => {
    await ask(root, "hello");
    const name = nameButton(root, "th", "audience");
    await userEvent.click(name);
    const dialog = await within(document.body).findByRole("dialog");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(dialog.isConnected).toBe(false));
    await expect(talkOpen(root)).toBe(true);
    await waitFor(() => expect(document.activeElement).toBe(name));
  });
});

/** A stand-in for the part of the window a phone's keyboard leaves. */
const phoneView = Object.assign(new EventTarget(), { height: 0, offsetTop: 0 });
/** Row 10: at 360 px the box clears the zoom bar, and over a keyboard it stands 8 px on it. */
export const OverAPhonesKeyboard: Story = {
  args: { chat: "answers" },
  beforeEach: () => {
    const real = window.visualViewport;
    Object.defineProperty(window, "visualViewport", { configurable: true, value: phoneView });
    return () =>
      Object.defineProperty(window, "visualViewport", { configurable: true, value: real });
  },
  play: async ({ canvasElement: root }) => {
    await ready(root);
    await atWindow(360, 780, async () => {
      phoneView.height = window.innerHeight;
      await rest(root);
      const box = () => drawn(one(root, ".ds-chat__composer"));
      const bar = () => drawn(one(root, ".ds-controls"));
      await expect(box().width).toBe(336);
      await expect(box().bottom).toBeLessThanOrEqual(bar().top - 7.5);
      const barWas = bar().top;
      await userEvent.click(field(root));
      phoneView.height = window.innerHeight - 336;
      phoneView.dispatchEvent(new Event("resize"));
      const screenTop = drawn(one(root, "[data-board-screen]")).top;
      await waitFor(() =>
        expect(Math.abs(screenTop + 780 - 336 - 8 - box().bottom)).toBeLessThanOrEqual(1),
      );
      await expect(bar().top).toBe(barWas);
      await userEvent.type(field(root), "hello{Enter}");
      await waitFor(() => expect(talkOpen(root)).toBe(true));
      await expect(document.activeElement).toBe(field(root));
      await expect(drawn(talk(root) as HTMLElement).top).toBeGreaterThanOrEqual(screenTop + 56);
      await expect(drawn(talk(root) as HTMLElement).bottom).toBeLessThanOrEqual(box().top - 7.5);
      phoneView.height = window.innerHeight;
      phoneView.dispatchEvent(new Event("resize"));
      await waitFor(() => expect(box().bottom).toBeLessThanOrEqual(bar().top - 7.5));
    });
  },
};

/** The list hides the start of the board in the lowest window with the map. */
const namesAt = (height: number) => (height === 720 ? ["02", "03"] : ["01", "02", "03"]);

/**
 * The numbers of the parts' names that are seen. A seen name keeps 12 px from every floating part;
 * under the line at the top, with the box, it only has to keep off it.
 */
function partNames(root: HTMLElement): string[] {
  const floating = PARTS.flatMap((selector) => [...root.querySelectorAll(selector)]);
  return [...root.querySelectorAll<HTMLElement>("[data-stage-name]")]
    .filter((name) => getComputedStyle(name).visibility !== "hidden")
    .filter((name) => {
      const at = drawn(name);
      return floating.every((part) => {
        const p = drawn(part);
        const below = part.closest("[data-board-line]") ? 0.5 : 11.5;
        return (
          at.left >= p.right + 11.5 ||
          p.left >= at.right + 11.5 ||
          at.top >= p.bottom + below ||
          p.top >= at.bottom + 11.5
        );
      });
    })
    .map((name) => textOf(name).slice(0, 2));
}

/** ORV-385 row 1: the end of a run keeps the brand clear of the box in low windows too. */
async function theEnd(
  root: HTMLElement,
  sizes: readonly (readonly [number, number])[],
  locale: Locale,
) {
  await ready(root);
  for (const [i, [width, height]] of sizes.entries()) {
    await atWindow(width, height, async () => {
      // The list hides the start of the board in the lowest window with the map.
      const hidden = height === 720 ? ["situation"] : [];
      const covered = () => {
        const parts = [...root.querySelectorAll(PARTS.join())].map(drawn);
        return [...root.querySelectorAll<HTMLElement>(".react-flow__node")]
          .filter((node) => {
            const at = drawn(node);
            return (
              at.bottom > window.innerHeight ||
              at.right > window.innerWidth ||
              parts.some(
                (p) =>
                  at.left < p.right - 1 &&
                  p.left < at.right - 1 &&
                  at.top < p.bottom - 1 &&
                  p.top < at.bottom - 1,
              )
            );
          })
          .map((node) => node.dataset.id);
      };
      await waitFor(() => expect(covered(), `${width} x ${height}`).toEqual(hidden), {
        timeout: 4_000,
      });
      // Every part's name is seen but the one the list hides, whole and off every floating part.
      await waitFor(
        () => expect(partNames(root), `${width} x ${height}`).toEqual(namesAt(height)),
        { timeout: 4_000 },
      );
      // A press is the person's move, after which no resize frames again: the last size only.
      // The button's name is the Thai one.
      if (i < sizes.length - 1 || locale !== "th") return;
      await rest(root);
      const before = view(root);
      await userEvent.click(within(root).getByRole("button", { name: /ซูมให้เห็นทั้งกระดาน/ }));
      await rest(root);
      await expect(view(root)).toBe(before);
    });
  }
}
const endStory = (sizes: readonly (readonly [number, number])[], locale: Locale = "th"): Story => ({
  args: { chat: "answers", moment: "done", locale },
  beforeEach: () => window.localStorage.setItem("orv-board-steps", "open"),
  play: ({ canvasElement }) => theEnd(canvasElement, sizes, locale),
});
export const TheEndClearsTheBox: Story = endStory([
  [1280, 800],
  [1280, 720],
]);
export const TheEndClearsTheBoxInALowWindow: Story = endStory([
  [1280, 665],
  [1366, 650],
]);

export const TheEndKeepsTheNamesInAWideWindow: Story = endStory([
  [1920, 950],
  [1536, 730],
]);
export const TheEndClearsTheBoxInALowWindowEnglish: Story = endStory(
  [
    [1280, 665],
    [1366, 650],
  ],
  "en",
);

const secondName = (root: ParentNode) => one(root, '[data-stage="strategy"] [data-stage-name]');
const shownNames = (root: ParentNode) =>
  [...root.querySelectorAll<HTMLElement>("[data-stage-name]")]
    .filter((name) => getComputedStyle(name).visibility !== "hidden")
    .map((name) => textOf(name).slice(0, 2));
/** The names are read again when something comes to the screen. */
const readAgain = (root: ParentNode) =>
  one(root, "[data-board-frame]").append(document.createElement("span"));

/** The line at the top brought 10 px from the second part's name, then which names are seen. */
async function nearTheLine(root: HTMLElement, seen: string[]) {
  await waitFor(() => expect(partNames(root)).toEqual(["01", "02", "03"]), { timeout: 4_000 });
  await rest(root);
  const line = one(root, "[data-board-line]");
  const gap = drawn(secondName(root)).top - drawn(one(line, ".ds-card")).bottom;
  line.style.translate = `0 ${gap - 10}px`;
  readAgain(root);
  await waitFor(() => expect(shownNames(root)).toEqual(seen));
  line.style.translate = "";
}

export const WithoutTheBoxANameNearTheLineGoes: Story = {
  args: { moment: "done" },
  play: async ({ canvasElement: root }) => {
    await ready(root);
    await atWindow(1280, 800, () => nearTheLine(root, ["01", "03"]));
  },
};

/** With the box only the line at the top, and only from far, lets a name stand that near. */
export const ANameNearTheLineStays: Story = {
  args: { chat: "answers", moment: "done" },
  play: async ({ canvasElement: root }) => {
    await ready(root);
    await atWindow(1280, 800, async () => {
      await nearTheLine(root, ["01", "02", "03"]);
      // Another floating part as near over the name takes it off.
      const bar = one(root, ".ds-controls");
      const under = drawn(secondName(root));
      const was = drawn(bar);
      bar.style.translate = `${under.left - was.left}px ${under.top - 10 - was.bottom}px`;
      readAgain(root);
      await waitFor(() => expect(shownNames(root)).toEqual(["01", "03"]));
      bar.style.translate = "";
      // From near the line keeps the name as far off as every other part does.
      const zoom = () => new DOMMatrix(one(root, ".react-flow__viewport").style.transform).a;
      while (zoom() < FAR_ZOOM) {
        await userEvent.click(one(root, '[data-command="board.zoom-in"]'));
        await rest(root);
      }
      const name = secondName(root);
      const card = one(root, "[data-board-line] .ds-card");
      // Put under the line by hand, the given px below it.
      const putUnder = (px: number) => {
        name.style.translate = "";
        const at = drawn(name);
        const line = drawn(card);
        name.style.translate = `${(line.left + 20 - at.left) / zoom()}px ${(line.bottom + px - at.top) / zoom()}px`;
        readAgain(root);
      };
      putUnder(20);
      await waitFor(() => expect(shownNames(root)).toContain("02"));
      putUnder(6);
      await waitFor(() => expect(shownNames(root)).not.toContain("02"));
    });
  },
};

/** Where there is no room over the box, the starters are not seen. */
export const NoRoomForTheStarters: Story = chatStory("th", async (root) => {
  await ready(root);
  const starters = () => root.querySelector<HTMLElement>(".ds-chat__starters");
  await atWindow(1280, 800, async () => {
    await userEvent.click(field(root));
    await waitFor(() => expect(starters()).toBeVisible());
  });
  await atWindow(1280, 230, async () => {
    field(root).focus();
    await waitFor(() => expect(starters()).not.toBeNull());
    await waitFor(() => expect(starters()).not.toBeVisible());
  });
});

/** Design section 8: the map and the library's name ride in the time the card comes. */
export const TheMapRidesWithTheChat: Story = chatStory("th", async (root) => {
  await ready(root);
  for (const part of [".react-flow__minimap", ".react-flow__attribution"]) {
    const style = getComputedStyle(one(root, part));
    await expect(style.transitionProperty).toBe("bottom");
    await expect(style.transitionDuration).toBe("0.2s");
  }
  if (!inVitest) return;
  const { cdp } = await import("vitest/browser");
  const reduced = (value: string) =>
    (cdp() as { send: (method: string, params: object) => Promise<unknown> }).send(
      "Emulation.setEmulatedMedia",
      { features: [{ name: "prefers-reduced-motion", value }] },
    );
  await reduced("reduce");
  try {
    for (const part of [".react-flow__minimap", ".react-flow__attribution"])
      await expect(getComputedStyle(one(root, part)).transitionDuration).toBe("0s");
  } finally {
    await reduced("no-preference");
  }
});

/** Row 4 in Safari, which gives a pressed button no focus: the name is remembered from the press. */
export const ClosingGoesBackToTheNameWithoutFocus: Story = chatStory("th", async (root) => {
  await ready(root);
  await atWindow(1280, 800, async () => {
    await ask(root, "hello");
    const name = nameButton(root, "th", "positioning");
    name.addEventListener("mousedown", (event) => event.preventDefault());
    (document.activeElement as HTMLElement).blur();
    await userEvent.click(name);
    await waitFor(() => expect(panel(root)?.contains(document.activeElement)).toBe(true));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(panel(root)).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(name));
  });
});
