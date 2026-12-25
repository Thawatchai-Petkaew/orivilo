import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { Dialog, DialogContent } from "../components/index";
import { CheckIcon, DraftStepIcon, FillEmptyIcon, RadioDotIcon } from "../components/icons";
import { useMessages } from "../i18n/LocaleProvider";
import type { Messages } from "../i18n/messages/index";
import { BoardListCard, BoardListInDialog, type ListGroup, toldRow } from "./board-list";
import { atWindow, en, inEnglish, th } from "./business-story-helpers";
import { nodeTitle } from "./business-text";

/** The states are set by hand for these stories: no project was read and no AI drafted anything. */
export function sampleGroups(m: Messages): ListGroup[] {
  const rail = m.business.next.rail;
  const told = (id: "situation" | "competitive-frame" | "business-core" | "audience") =>
    toldRow(m, {
      id,
      title: nodeTitle(m, id),
      answered: id !== "audience",
      line: m.business.state.skipped,
    });
  const drafted = (id: "identity-frame" | "architecture" | "name" | "core-idea") => ({
    id,
    title: nodeTitle(m, id),
    Glyph: DraftStepIcon,
    word: rail.drafted,
  });
  const waiting = (id: "logo-type" | "logo-mark" | "color" | "typography") => ({
    id,
    title: nodeTitle(m, id),
    Glyph: id === "color" ? CheckIcon : FillEmptyIcon,
    word: id === "color" ? rail.done : rail.waiting,
    faint: id !== "color",
  });
  return [
    {
      stage: "told",
      rows: [told("situation"), told("competitive-frame"), told("business-core"), told("audience")],
    },
    {
      stage: "strategy",
      rows: [
        {
          id: "positioning",
          title: nodeTitle(m, "positioning"),
          Glyph: RadioDotIcon,
          word: m.business.next.title,
          next: true,
          ink: "primary",
        },
        drafted("identity-frame"),
        drafted("architecture"),
        drafted("name"),
        drafted("core-idea"),
      ],
    },
    {
      stage: "identity",
      rows: [waiting("logo-type"), waiting("logo-mark"), waiting("color"), waiting("typography")],
    },
  ];
}

/** The element a play reads; it fails by the selector when there is none. */
export function found(root: Element, selector: string): HTMLElement {
  const el = root.querySelector<HTMLElement>(selector);
  if (el === null) throw new Error(`no ${selector}`);
  return el;
}

const onOpen = fn();
const onClose = fn();

function Held({ openId, height = 560 }: { openId?: string; height?: number }) {
  const m = useMessages();
  return (
    <div
      className="grid w-[332px] grid-rows-[minmax(0,1fr)] content-start"
      style={{ maxHeight: height }}
      data-testid="held"
    >
      <BoardListCard
        notes={[m.business.next.byRule, m.business.board.aiRead]}
        groups={sampleGroups(m)}
        openId={openId}
        onOpen={onOpen}
        onClose={onClose}
      />
    </div>
  );
}

const meta = {
  title: "Examples/Application: Board list",
  component: BoardListCard,
  excludeStories: ["sampleGroups", "found"],
  parameters: { layout: "padded" },
} satisfies Meta<typeof BoardListCard>;

export default meta;
type Story = StoryObj;

/** 560 px of room: the card scrolls inside and the open node's row, the last one, is in view. */
async function expectList(canvasElement: HTMLElement, m: Messages) {
  const canvas = within(canvasElement);
  const card = canvas.getByRole("region", { name: m.business.panel.allSteps });
  await expect(card.getBoundingClientRect().height).toBeLessThanOrEqual(560.5);
  await expect(canvasElement.querySelectorAll("[data-path-node]")).toHaveLength(13);
  const view = canvas.getByRole("region", { name: m.business.next.path });
  await expect(view.scrollHeight).toBeGreaterThan(view.clientHeight);
  const row = found(canvasElement, '[data-path-node="typography"]');
  await waitFor(() =>
    expect(row.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      view.getBoundingClientRect().bottom + 0.5,
    ),
  );
  await expect(row).toHaveAttribute("aria-pressed", "true");
  await expect(window.scrollY).toBe(0);
  // Glyphs are 16 px (design section 7).
  for (const glyph of canvasElement.querySelectorAll(".ds-row__lead svg"))
    await expect(Math.round(glyph.getBoundingClientRect().width)).toBe(16);
  await expect(canvasElement.querySelector('[data-path-node="positioning"]')).toHaveAttribute(
    "aria-current",
    "step",
  );
  await userEvent.click(row);
  await expect(onOpen).toHaveBeenLastCalledWith("typography");
  await userEvent.click(canvas.getByRole("button", { name: m.business.frame.closeSteps }));
  await expect(onClose).toHaveBeenCalled();
}

export const Thai: Story = {
  render: () => <Held openId="typography" />,
  play: ({ canvasElement }) => expectList(canvasElement, th),
};

export const English: Story = {
  decorators: [inEnglish],
  render: () => <Held openId="typography" />,
  play: ({ canvasElement }) => expectList(canvasElement, en),
};

/** With room to spare the card ends with its last row. */
export const EndsWithItsRows: Story = {
  render: () => <Held height={1200} />,
  play: async ({ canvasElement }) => {
    const card = found(canvasElement, "[data-board-list]");
    const last = found(canvasElement, '[data-path-node="typography"]');
    await expect(card.getBoundingClientRect().height).toBeLessThan(1200);
    await expect(
      card.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom,
    ).toBeLessThanOrEqual(24);
  },
};

const onBack = fn();

function InDialog() {
  const m = useMessages();
  const [open, setOpen] = useState(true);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent size="viewer" title={m.business.panel.allSteps}>
        <BoardListInDialog
          notes={[m.business.next.byRule]}
          groups={sampleGroups(m)}
          onOpen={onOpen}
          onBack={onBack}
        />
      </DialogContent>
    </Dialog>
  );
}

async function expectDialog(m: Messages) {
  await atWindow(360, 780, async () => {
    const dialog = within(document.body).getByRole("dialog", { name: m.business.panel.allSteps });
    const back = within(dialog).getByRole("button", { name: m.business.panel.back });
    await waitFor(() =>
      expect(back.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight),
    );
    const view = within(dialog).getByRole("region", { name: m.business.next.path });
    await expect(view.scrollHeight).toBeGreaterThan(view.clientHeight);
    await expect(view.scrollWidth).toBeLessThanOrEqual(view.clientWidth);
    // The rows wear the floating card's face (`data-chrome-rows`).
    const chrome =
      getComputedStyle(dialog).getPropertyValue("--ds-font-chrome").split(",")[0] ?? "";
    const row = found(dialog, ".ds-row");
    await expect(getComputedStyle(row).fontFamily.split(",")[0]).toBe(chrome.trim());
    await userEvent.click(back);
    await expect(onBack).toHaveBeenCalled();
  });
}

export const DialogThai: Story = { render: () => <InDialog />, play: () => expectDialog(th) };

export const DialogEnglish: Story = {
  decorators: [inEnglish],
  render: () => <InDialog />,
  play: () => expectDialog(en),
};
