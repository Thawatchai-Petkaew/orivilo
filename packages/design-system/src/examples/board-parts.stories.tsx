import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { Button, CanvasBoard, Card } from "../components/index";
import { CheckIcon } from "../components/icons";
import { useMessages } from "../i18n/LocaleProvider";
import { fill, type Messages } from "../i18n/messages/index";
import { expectNoGlyphClip } from "../testing/visual-asserts";
import { found, sampleGroups } from "./board-list.stories";
import { BoardListCard } from "./board-list";
import { BoardBook, BoardBrand, BoardFrame, BoardParts, BoardTheme } from "./board-parts";
import { boardGraphOf } from "./business-graph";
import { atWindow, en, inEnglish, th } from "./business-story-helpers";
import { nextStepView } from "./next-step-fixtures";
import { nodeTitle } from "./business-text";

/**
 * The names, dates and counts are made by hand, and the board's cards are the sample view's: no
 * project was read and no AI drafted anything. The line and the panel are stand-ins of this card,
 * which the screen replaces with its own.
 */

const NAME = { th: "คาเฟ่ริมคลอง", en: "Canalside Cafe" };
const LONG =
  "บริษัทพัฒนาซอฟต์แวร์เพื่อการออกแบบอัตลักษณ์แบรนด์และผลิตภัณฑ์ดิจิทัลสำหรับธุรกิจขนาดกลางและขนาดย่อมในประเทศไทยจำกัดมหาชน";
const SAVED = "2026-12-25T03:15:00.000Z";
const BRANDS = ["Canalside Cafe", LONG, "B3", "B4", "B5", "B6"].map((name, i) => ({
  id: `b${i}`,
  name,
  href: `#b${i}`,
}));
const PARTS = [
  { id: "told", filled: 4, total: 4, settled: true },
  { id: "strategy", filled: 5, total: 5, settled: false },
  { id: "identity", filled: 4, total: 4, settled: false },
] as const;

const onAnswers = fn();
const onLanguage = fn();
const onPart = fn();

function Brand({ name, lang }: { name: string; lang: "th" | "en" }) {
  return (
    <BoardBrand
      name={name}
      savedAt={SAVED}
      brands={BRANDS}
      allHref={`#all-${lang}`}
      onAnswers={onAnswers}
      onLanguage={onLanguage}
    />
  );
}

interface FrameProps {
  lang: "th" | "en";
  list?: boolean;
  panel?: boolean;
  name?: string;
  lines?: boolean;
  mode?: "dark" | "light";
}

function Frame({
  lang,
  list: listAt = false,
  panel: panelAt = false,
  name = NAME[lang],
  lines = true,
  mode = "dark",
}: FrameProps) {
  const m = useMessages();
  const [list, setList] = useState(listAt);
  const [panel, setPanel] = useState(panelAt);
  // The board's measured sizes come back through `onChange`, which the small map draws from.
  const [graph, setGraph] = useState(() => boardGraphOf(nextStepView("N1", lang), m));
  return (
    <div className="h-dvh w-full">
      <BoardFrame
        brand={<Brand name={name} lang={lang} />}
        parts={
          <BoardParts
            parts={PARTS}
            current="strategy"
            listOpen={list}
            onList={() => setList((open) => !open)}
            onPart={onPart}
          />
        }
        theme={<BoardTheme mode={mode} onToggle={fn()} />}
        book={<BoardBook href="#book" />}
        lines={
          lines
            ? [
                {
                  key: "next",
                  node: (
                    <Card variant="float" shape="bar" className="max-w-full">
                      <span className="flex min-w-0 flex-1 items-center gap-2 px-2">
                        <CheckIcon className="size-4 shrink-0" />
                        <span className="min-w-0 text-label-md">{m.business.run.doneTitle}</span>
                      </span>
                      <Button variant="primary" size="sm">
                        {fill(m.business.next.open, { node: nodeTitle(m, "positioning") })}
                      </Button>
                    </Card>
                  ),
                },
              ]
            : []
        }
        list={
          list ? (
            <BoardListCard
              notes={[m.business.next.byRule]}
              groups={sampleGroups(m)}
              openId={panel ? "positioning" : undefined}
              onOpen={() => setPanel(true)}
              onClose={() => setList(false)}
            />
          ) : undefined
        }
        panel={
          panel ? (
            <Card variant="float" className="w-[420px]" data-board-panel="">
              <h2 className="text-heading-sm">{nodeTitle(m, "positioning")}</h2>
            </Card>
          ) : undefined
        }
      >
        {(places, { w, h }) => (
          <CanvasBoard
            variant="present"
            ground="window"
            label={m.business.board.label}
            graph={graph}
            onChange={setGraph}
            className="h-full"
            minimap={places.map !== null}
            corner={{
              end: w - places.credit.x - places.credit.w,
              bottom: h - places.credit.y - places.credit.h,
            }}
            free={{
              top: places.free.y,
              start: places.free.x,
              end: w - places.free.x - places.free.w,
              bottom: h - places.free.y - places.free.h,
            }}
          />
        )}
      </BoardFrame>
    </div>
  );
}

const meta = {
  title: "Examples/Application: Board parts",
  component: BoardFrame,
  parameters: {
    layout: "fullscreen",
    // A part's name is design section 13's own, "Go to {part}, ...": it holds the part's name, not
    // the number and count beside it, which this one rule reads as part of the visible label.
    a11y: {
      config: {
        rules: [{ id: "label-content-name-mismatch", selector: "button:not([data-board-part])" }],
      },
    },
  },
  // The dark is the canvas's own first theme.
  globals: { mode: "dark" },
} satisfies Meta<typeof BoardFrame>;

export default meta;
type Story = StoryObj;

/** Every floating part that is drawn, by name, with its box. */
function partsOf(root: HTMLElement) {
  const drawn: [string, string][] = [
    ["brand", "[data-board-brand]"],
    ["parts", "[data-board-parts]"],
    ["theme", "[data-board-theme]"],
    ["book", "[data-board-book]"],
    ["line", "[data-board-line] > div > *"],
    ["list", "[data-board-list]"],
    ["panel", "[data-board-panel]"],
    ["bar", ".react-flow__panel.ds-controls"],
    ["map", ".react-flow__minimap"],
    ["credit", ".react-flow__attribution"],
    ["chat", "[data-board-place='chat']"],
  ];
  return drawn.flatMap(([name, selector]) => {
    const el = root.querySelector<HTMLElement>(selector);
    const box = el?.getBoundingClientRect();
    return box && box.width > 0 ? [{ name, box }] : [];
  });
}

/** No two parts meet and none is nearer than 12 px to the window's edge. */
function faults(root: HTMLElement) {
  const parts = partsOf(root);
  const bad: string[] = [];
  for (const [i, a] of parts.entries()) {
    const { left, top, right, bottom } = a.box;
    if (left < 11.5 || top < 11.5 || right > innerWidth - 11.5 || bottom > innerHeight - 11.5)
      bad.push(`${a.name} at the edge: ${[left, top, right, bottom].map(Math.round).join(" ")}`);
    for (const b of parts.slice(i + 1)) {
      const meets =
        Math.min(right, b.box.right) - Math.max(left, b.box.left) > 0.5 &&
        Math.min(bottom, b.box.bottom) - Math.max(top, b.box.top) > 0.5;
      if (meets) bad.push(`${a.name} meets ${b.name}`);
    }
  }
  return bad;
}

async function expectPlaced(
  root: HTMLElement,
  sizes: readonly [number, number][],
  wanted: readonly string[],
) {
  for (const [w, h] of sizes) {
    await atWindow(w, h, async () => {
      await waitFor(() => {
        const names = partsOf(root).map((part) => part.name);
        const under = w < 1024 ? ["list", "panel"] : [];
        if (w < 1240 && wanted.includes("panel")) under.push("list");
        for (const name of wanted.filter((n) => !under.includes(n)))
          expect(names, `${w} x ${h}`).toContain(name);
        expect(faults(root), `${w} x ${h}`).toEqual([]);
      });
    });
  }
}

const ALWAYS = ["brand", "parts", "theme", "book", "line", "bar", "credit", "chat"];
const NARROW: readonly [number, number][] = [
  [360, 780],
  [640, 900],
  [768, 1024],
  [1023, 768],
];
const MIDDLE: readonly [number, number][] = [
  [1024, 768],
  [1180, 800],
  [1240, 800],
];
const WIDE: readonly [number, number][] = [
  [1280, 800],
  [1440, 900],
  [1920, 1080],
];

export const NothingOpen: Story = {
  render: () => <Frame lang="th" />,
  play: ({ canvasElement }) => expectPlaced(canvasElement, [...NARROW, ...WIDE], ALWAYS),
};

export const ListAndPanelWide: Story = {
  render: () => <Frame lang="th" list panel />,
  play: ({ canvasElement }) => expectPlaced(canvasElement, WIDE, [...ALWAYS, "list", "panel"]),
};

export const ListAndPanelMiddle: Story = {
  render: () => <Frame lang="th" list panel />,
  play: ({ canvasElement }) => expectPlaced(canvasElement, MIDDLE, [...ALWAYS, "list", "panel"]),
};

export const ListMiddle: Story = {
  decorators: [inEnglish],
  render: () => <Frame lang="en" list mode="light" />,
  globals: { mode: "light" },
  play: ({ canvasElement }) => expectPlaced(canvasElement, MIDDLE, [...ALWAYS, "list"]),
};

export const PanelMiddle: Story = {
  render: () => <Frame lang="th" panel />,
  play: ({ canvasElement }) => expectPlaced(canvasElement, MIDDLE, [...ALWAYS, "panel"]),
};

/** A 120 letter name: the brand is cut, its bar keeps its most and nothing meets. */
export const LongName: Story = {
  render: () => <Frame lang="th" name={LONG} list />,
  play: async ({ canvasElement }) => {
    await expectPlaced(canvasElement, [...NARROW.slice(0, 1), ...WIDE.slice(0, 1)], ALWAYS);
    await atWindow(1280, 800, async () => {
      const brand = found(canvasElement, "[data-board-brand]");
      const name = found(canvasElement, "[data-brand-name]");
      await waitFor(() => expect(Math.round(brand.getBoundingClientRect().width)).toBe(232));
      await expect(name.scrollWidth).toBeGreaterThan(name.clientWidth);
    });
  },
};

/** The names, then the numbers, then the list button alone; Brand Book loses its word last. */
async function expectTopRow(root: HTMLElement, m: Messages, lang: "th" | "en") {
  const canvas = within(root);
  const shown = () => ({
    parts: [...root.querySelectorAll<HTMLElement>("[data-board-part]")].filter(
      (el) => el.offsetWidth > 0,
    ).length,
    names: found(root, "[data-board-part] span:nth-of-type(2)").getClientRects().length,
    book: found(root, "[data-board-book]").offsetWidth,
  });
  await atWindow(1280, 800, async () => {
    await waitFor(() => expect(shown()).toMatchObject({ parts: 3, names: 1 }));
    await expect(shown().book).toBeGreaterThan(100);
    const word = within(found(root, "[data-board-book]")).getByText(m.business.frame.book);
    await expect(word.getClientRects()).toHaveLength(1);
    await expect(word.offsetHeight).toBeLessThan(28);
    await expect(canvas.getByRole("heading", { level: 1, name: NAME[lang] })).toBeVisible();
    await expect(canvas.getByRole("navigation", { name: m.business.frame.top })).toBeVisible();
    await expect(canvas.getByRole("region", { name: m.business.frame.tools })).toBeVisible();
    await expect(canvas.getByRole("region", { name: m.business.frame.line })).toBeVisible();
    for (const bar of root.querySelectorAll<HTMLElement>(
      "[data-board-brand], [data-board-parts], [data-board-book]",
    ))
      await expect(bar.offsetHeight).toBe(44);
    await expectNoGlyphClip(found(root, "[data-brand-name]"));
  });
  await atWindow(768, 800, async () => {
    await waitFor(() => expect(shown()).toMatchObject({ parts: 3, names: 0 }));
  });
  await atWindow(360, 780, async () => {
    await waitFor(() => expect(shown()).toMatchObject({ parts: 0, book: 44 }));
    await expect(canvas.getByRole("button", { name: m.business.panel.allSteps })).toBeVisible();
    await expect(canvas.getByRole("link", { name: m.business.frame.book })).toBeVisible();
  });
}

export const TopRowThai: Story = {
  render: () => <Frame lang="th" />,
  play: ({ canvasElement }) => expectTopRow(canvasElement, th, "th"),
};

export const TopRowEnglish: Story = {
  decorators: [inEnglish],
  render: () => <Frame lang="en" mode="light" />,
  globals: { mode: "light" },
  play: ({ canvasElement }) => expectTopRow(canvasElement, en, "en"),
};

async function expectMenu(root: HTMLElement, m: Messages, name: string) {
  const trigger = within(root).getByRole("button", { name });
  const body = within(document.body);
  await userEvent.click(trigger);
  const menu = await body.findByRole("menu");
  await expect(menu.getBoundingClientRect().width).toBeLessThanOrEqual(320.5);
  // Five other brands, then the list of all of them.
  const links = within(menu)
    .getAllByRole("menuitem")
    .filter((item) => item.tagName === "A");
  await expect(links).toHaveLength(6);
  await expect(links.at(-1)).toHaveTextContent(m.business.frame.allBrands);
  await expect(menu).toHaveTextContent(m.business.frame.otherBrands);
  await userEvent.click(within(menu).getByRole("menuitemradio", { name: "English" }));
  await expect(onLanguage).toHaveBeenLastCalledWith("en");
  onAnswers.mockClear();
  await userEvent.click(trigger);
  await userEvent.click(
    within(await body.findByRole("menu")).getByRole("menuitem", { name: m.business.frame.answers }),
  );
  await waitFor(() => expect(onAnswers).toHaveBeenCalledTimes(1));
  await expect(document.activeElement).not.toBe(trigger);
}

export const MenuThai: Story = {
  render: () => <Frame lang="th" />,
  play: ({ canvasElement }) => expectMenu(canvasElement, th, NAME.th),
};

export const MenuEnglish: Story = {
  decorators: [inEnglish],
  render: () => <Frame lang="en" />,
  play: ({ canvasElement }) => expectMenu(canvasElement, en, NAME.en),
};

/** The list button opens the list and takes the selection look; the current part has it too. */
export const ListButton: Story = {
  render: () => <Frame lang="th" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await atWindow(1280, 800, async () => {
      const button = await canvas.findByRole("button", { name: th.business.panel.allSteps });
      const current = found(canvasElement, '[data-board-part="strategy"]');
      await expect(current).toHaveAttribute("aria-current", "true");
      await userEvent.click(button);
      await expect(button).toHaveAttribute("aria-expanded", "true");
      // The fill fades in.
      await waitFor(() =>
        expect(getComputedStyle(button).backgroundColor).toBe(
          getComputedStyle(current).backgroundColor,
        ),
      );
      await expect(canvas.getByRole("region", { name: th.business.panel.allSteps })).toBeVisible();
      await userEvent.click(current);
      await expect(onPart).toHaveBeenLastCalledWith("strategy");
    });
  },
};
