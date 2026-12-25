import type { Meta, StoryObj } from "@storybook/react-vite";
import { useReactFlow } from "@xyflow/react";
import { useRef, useState, type ReactNode } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { commandById } from "../../commands/index";
import { formatNumber } from "../../i18n/format";
import { DEFAULT_LOCALE, isLocale, pick } from "../../i18n/locale";
import { LocaleProvider, useLocale } from "../../i18n/LocaleProvider";
import { fill, messagesFor } from "../../i18n/messages/index";
import { CanvasBoard } from "../canvas-board/CanvasBoard";
import { BOARD } from "../canvas-board/fixtures";
import type { Graph } from "../canvas-board/graph";
import {
  chatFixtures,
  chatPanelFixtures,
  chatPanelHost,
  fixtures,
  type ChatHost,
} from "../fixtures";
import { Button } from "../button/Button";
import { Card } from "../card/Card";
import { DesignProfileBoundary } from "../../boundary/DesignProfileBoundary";
import { fillHeight, Matrix } from "../matrix";
import { CanvasChat, type ChatReply, type ChatRequest } from "./CanvasChat";
import { CANVAS_WORDS } from "../../tokens/canvas";
import { placeReply, replyTitle } from "./place-reply";
import {
  expectEdgeInk,
  expectNoGlyphClip,
  expectRimAtRest,
  expectSameHeight,
  expectScrollMarkClear,
  inVitest,
  realTap,
  realUser,
  tabToRegion,
} from "../../testing/visual-asserts";
import { parkPointer } from "../../testing/window";

const meta = {
  title: "Application/Canvas chat",
  component: CanvasChat,
  parameters: {
    layout: "padded",
    // axe rejects role="combobox" on a textarea, but the mention list needs the combobox pattern
    // CommandMenu uses (review F1); a multiline field cannot be an input.
    a11y: { config: { rules: [{ id: "aria-allowed-role", enabled: false }] } },
    docs: {
      description: {
        component:
          "The board chat. The sidebar variant (E4-5 part 3) is a card whose transcript follows the newest reply; the panel variant (ORV-369) fills a column of the board, stands each new question at the top and stays there. The host answers through onAsk; the chat shows each reply as it streams and says on every reply where it came from: rules, mock data, or AI for the basis a host with a real model gives. No story calls a model: every reply comes from a fixture host that streams typed sample text, the replies labelled AI in the panel stories too. Inside a CanvasBoard (slice B) the host can place a finished reply as a note linked to the node it is about, and the chat offers a jump to it; the note says by rules, mock data or AI. In the sidebar @ mentions pick nodes; the at-cursor form arrives in a later slice.",
      },
    },
  },
  args: {
    variant: "sidebar",
    basis: "rules",
    onAsk: fn(chatFixtures.host(chatFixtures.reply)),
    onReply: fn(),
    onClose: fn(),
  },
  render: (args) => (
    <Frame size="panel">
      <CanvasChat {...args} />
    </Frame>
  ),
} satisfies Meta<typeof CanvasChat>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The widths a host gives the chat: the panel range, 240 to 480. The chat is a card, so the frame draws nothing. */
const WIDTH = {
  min: "w-[240px]",
  panel: "w-[320px]",
  sheet: "w-[360px]",
  max: "w-[480px]",
} as const;

/**
 * A panel frame: 560 px tall, or the viewport frame when that is taller (spec ORV-189,
 * `fill-height-1`). `fill={false}` keeps the 560 px, for a story that shows several frames at once.
 */
function Frame({
  size,
  fill: filled = true,
  children,
}: {
  size: keyof typeof WIDTH;
  fill?: boolean;
  children: ReactNode;
}) {
  return (
    <div style={{ height: filled ? fillHeight(560) : 560 }} className={`max-w-full ${WIDTH[size]}`}>
      {children}
    </div>
  );
}

const chatOf = (root: HTMLElement) => root.querySelector<HTMLElement>(".ds-chat") as HTMLElement;
const viewportOf = (root: HTMLElement) =>
  root.querySelector<HTMLElement>(".ds-scroll__viewport") as HTMLElement;
const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
/** Send or Stop takes no press for 500 ms after it has come; a play that means to press waits. */
const pressable = () => sleep(600);
/** The chat's own status region; Button keeps a status of its own while loading. */
const statusOf = (root: HTMLElement) =>
  chatOf(root).querySelector<HTMLElement>(":scope > [role='status']") as HTMLElement;
const box = (el: Element) => el.getBoundingClientRect();
const inside = (inner: DOMRect, outer: DOMRect) =>
  inner.left >= outer.left - 0.5 &&
  inner.right <= outer.right + 0.5 &&
  inner.top >= outer.top - 0.5 &&
  inner.bottom <= outer.bottom + 0.5;
const overlap = (a: DOMRect, b: DOMRect) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

const q = <T extends Element = HTMLElement>(root: ParentNode, selector: string) =>
  root.querySelector(selector) as T;
/** A semantic or component custom property as the browser resolves it, in the cascade of `el`. */
function resolved(el: Element, property: string, prop: "color" | "borderTopColor" = "color") {
  const probe = document.createElement("span");
  probe.style.setProperty(prop === "color" ? "color" : "border-top-color", `var(${property})`);
  if (prop !== "color") probe.style.borderTopStyle = "solid";
  el.appendChild(probe);
  const value = getComputedStyle(probe)[prop];
  probe.remove();
  return value;
}
/**
 * A gone chip (ORV-107 v1.6): it stays one line, as tall as a normal chip, with the caution mark
 * inside it and the title truncated; the explanation sits whole under the chip row in the warning
 * ink and the textarea is described by it. Measured in the browser; the request leaves the id out.
 */
async function expectGoneChip(root: HTMLElement, words: string, title: string) {
  const gone = q(root, ".ds-chat__chip[data-gone]");
  const tag = q(gone, ".ds-tag");
  const normal = q(root, ".ds-chat__chip:not([data-gone]) .ds-tag");
  const label = q(tag, ".ds-tag__label");
  const message = q(root, ".ds-chat__gone-message");
  const chat = chatOf(root);
  expectSameHeight(tag, normal);
  expectNoGlyphClip(tag);
  expectNoGlyphClip(normal);
  await expect(label).toHaveTextContent(title);
  await expect(inside(box(q(tag, ".ds-chat__gone-mark svg")), box(tag))).toBe(true);
  await expect(inside(box(tag), box(chat))).toBe(true);
  await expect(message).toBeVisible();
  await expect(message).toHaveTextContent(`${title} ${words}`);
  await expect(message.scrollHeight).toBeLessThanOrEqual(message.clientHeight);
  await expect(message.scrollWidth).toBeLessThanOrEqual(message.clientWidth);
  await expect(inside(box(message), box(chat))).toBe(true);
  await expect(box(message).top).toBeGreaterThanOrEqual(box(q(root, ".ds-chat__chips")).bottom);
  await expect(inside(box(message), box(q(root, ".ds-chat__box")))).toBe(true);
  await expect(getComputedStyle(message).color).toBe(resolved(message, "--ds-feedback-warning-fg"));
  await expect(q(root, "form textarea")).toHaveAttribute(
    "aria-describedby",
    expect.stringContaining(message.id),
  );
}
const near = (actual: number, expected: number, tolerance = 0.5) =>
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tolerance);

/** The honesty line sits under the composer box, centred, in the chat, and wraps instead of clipping (spec row 35). */
async function expectNotice(root: HTMLElement, text: string) {
  const notice = q(root, ".ds-chat__notice");
  await expect(notice).toBeVisible();
  await expect(notice).toHaveTextContent(text);
  await expect(getComputedStyle(notice).textAlign).toBe("center");
  await expect(notice.scrollWidth).toBeLessThanOrEqual(notice.clientWidth);
  await expect(inside(box(notice), box(chatOf(root)))).toBe(true);
  await expect(box(notice).top).toBeGreaterThanOrEqual(box(q(root, ".ds-chat__box")).bottom);
  await expect(q(root, "form textarea")).toHaveAttribute(
    "aria-describedby",
    expect.stringContaining(notice.id),
  );
}

/** Every inner-row control is a round 32 px button, on one row, with the counter clear of Send (design change 10). */
async function expectActions(root: HTMLElement) {
  const buttons = [...root.querySelectorAll<HTMLElement>(".ds-chat__actions .ds-button")];
  await expect(buttons.length).toBeGreaterThan(0);
  for (const button of buttons) {
    near(box(button).width, 32);
    near(box(button).height, 32);
    await expect(parseFloat(getComputedStyle(button).borderTopLeftRadius)).toBeGreaterThanOrEqual(
      16,
    );
    await expect(inside(box(button), box(q(root, ".ds-chat__box")))).toBe(true);
  }
  const send = box(q(root, ".ds-chat__send"));
  const mention = root.querySelector(".ds-chat__mention");
  if (mention) near(box(mention).top, send.top);
  // Under 1,800 characters the counter is hidden (ORV-107 comment 10146).
  await expect(getComputedStyle(q(root, ".ds-textarea__counter")).display).toBe("none");
}

/** The catalog of the locale the toolbar set (Thai in a Vitest run), so a play never hard-codes a language. */
const localeOf = (globals: Record<string, unknown>) =>
  isLocale(globals["locale"]) ? globals["locale"] : DEFAULT_LOCALE;
const catalogOf = (globals: Record<string, unknown>) => messagesFor(localeOf(globals));

/**
 * The field's name in either catalog, for `goneStory`, whose own `LocaleProvider` differs from the
 * toolbar (ORV-119 own-locale-1). Every other play names the field from `catalogOf(globals)`.
 */
const inputNames: string[] = [messagesFor("th").chat.input, messagesFor("en").chat.input];
const input = (
  canvas: ReturnType<typeof within>,
  name: string | ((accessibleName: string) => boolean) = (accessibleName) =>
    inputNames.includes(accessibleName),
) =>
  // A combobox on a board (mentions are possible), a plain textbox otherwise.
  (canvas.queryByRole("combobox", { name }) ??
    canvas.getByRole("textbox", { name })) as HTMLElement;

/** Types a message and sends it with Enter; `name` is the field's name in the active catalog. */
async function ask(canvas: ReturnType<typeof within>, text: string, name: string) {
  await userEvent.type(input(canvas, name), `${text}{Enter}`);
}

/** The Stop button (with a stream running) or Send (without one) in the composer. */
const action = (canvas: ReturnType<typeof within>, name: string) =>
  canvas.getByRole("button", { name });

/** The signal of the nth `onAsk` call. */
function signalOf(onAsk: { mock: { calls: unknown[][] } }, n = 0): AbortSignal {
  return onAsk.mock.calls[n]?.[1] as AbortSignal;
}

/**
 * Empty transcript at 320: the floating card (radius 24, shadow, inset edge), the quiet 48 px header
 * row, the invite text and three starters at the foot of the log, one rounded box with a round
 * grey Send, and the honesty line (rules) centred under it. A starter fills the textarea and
 * sends nothing. The notice says the replies are worked out by rules.
 */
export const Idle: Story = {
  play: async ({ canvasElement, args, globals }) => {
    const c = catalogOf(globals).chat;
    const canvas = within(canvasElement);
    const chatEl = chatOf(canvasElement);
    const chat = box(chatEl);
    // The panel fills the padded frame and is never shorter than its 560 px (spec ORV-189, `fill-height-1`).
    near(chat.height, Math.max(560, window.innerHeight - 32));
    await expect(canvas.getByRole("region", { name: c.label })).toBeVisible();
    await expect(canvas.getByText(c.empty)).toBeVisible();
    await expectNotice(canvasElement, c.noticeRules);
    await expect(input(canvas, c.input)).toHaveAttribute("placeholder", c.placeholder);
    await expect(action(canvas, c.send)).toBeVisible();
    await expect(canvas.getByRole("button", { name: c.close })).toBeVisible();
    await expect(canvas.getByRole("region", { name: c.transcript })).toBeVisible();
    // Change 1: the floating card.
    const style = getComputedStyle(chatEl);
    await expect(style.borderTopLeftRadius).toBe("24px");
    await expect(style.borderBottomRightRadius).toBe("24px");
    await expect(style.boxShadow).not.toBe("none");
    // The panel's edge is a 1 px border since round 2 (`chat.border`), not an inset outline: the
    // rim paints under a border, never an outline (tech notes 31.2).
    await expect(style.outlineStyle).toBe("none");
    await expect(style.borderTopWidth).toBe("1px");
    await expect(style.borderTopColor).toBe(
      resolved(chatEl, "--cmp-chat-border", "borderTopColor"),
    );
    // The border is inside the chat's outer box, so the content starts one border in: the 16 px
    // gutters below are counted from there (tech notes 31.4, the panel keeps its outer size).
    const edge = parseFloat(style.borderTopWidth);
    // Change 2: one 48 px row, an icon before the title, the close ending on the content edge, no rule.
    const header = q(canvasElement, ".ds-chat__header");
    const close = canvas.getByRole("button", { name: c.close });
    near(box(header).height, 48);
    await expect(header.querySelectorAll("svg[aria-hidden]")).toHaveLength(1);
    await expect(header.firstElementChild?.tagName.toLowerCase()).toBe("svg");
    near(
      box(q(header, ".ds-chat__title")).top + box(q(header, ".ds-chat__title")).height / 2,
      box(close).top + box(close).height / 2,
      1,
    );
    near(box(q(close, "svg")).right, chat.right - edge - 16);
    await expect(getComputedStyle(header).borderBottomWidth).toBe("0px");
    await expect(header.nextElementSibling).toBe(q(canvasElement, ".ds-chat__scroll"));
    // Change 7: no rule above the composer; the box 8 below its top, edge to edge on the content
    // width, the honesty line 8 under the box and 12 above the chat's end.
    const composer = q(canvasElement, ".ds-chat__composer");
    const boxEl = q(canvasElement, ".ds-chat__box");
    const notice = q(canvasElement, ".ds-chat__notice");
    await expect(getComputedStyle(composer).borderTopWidth).toBe("0px");
    near(box(boxEl).top - box(composer).top, 8);
    near(box(boxEl).left, chat.left + edge + 16);
    near(box(boxEl).right, chat.right - edge - 16);
    near(box(notice).top - box(boxEl).bottom, 8);
    near(chat.bottom - box(notice).bottom, edge + 12);
    // Change 8: one box, 89.2 tall with no chips, one edge, radius 24 (the container radius since ORV-322).
    near(box(boxEl).height, 89.2, 1);
    await expect(getComputedStyle(boxEl).borderTopWidth).toBe("1px");
    await expect(getComputedStyle(boxEl).borderTopLeftRadius).toBe("24px");
    await expectActions(canvasElement);
    // Change 12: three starters at the foot of the log, inside the content width.
    const starters = canvas.getByRole("list", { name: c.starters });
    const pills = within(starters).getAllByRole("button");
    await expect(pills.map((b) => b.textContent)).toEqual([
      c.starterMissing,
      c.starterColours,
      c.starterNext,
    ]);
    for (const pill of pills)
      await expect(box(pill).right).toBeLessThanOrEqual(chat.right - edge - 16 + 0.5);
    const viewport = box(viewportOf(canvasElement));
    near(viewport.bottom - box(starters).bottom, 16, 1);
    // Pressing one fills the textarea, focuses it with the caret at the end and sends nothing.
    await userEvent.click(within(starters).getByRole("button", { name: c.starterNext }));
    const field = input(canvas, c.input) as HTMLTextAreaElement;
    await expect(field.value).toBe(c.starterNext);
    await expect(field).toHaveFocus();
    await expect(field.selectionStart).toBe(field.value.length);
    await expect(args.onAsk).not.toHaveBeenCalled();
    await expect(canvas.queryByRole("list", { name: c.starters })).toBeNull();
    // Clearing the text brings them back; one letter takes them away.
    await userEvent.clear(field);
    await expect(canvas.getByRole("list", { name: c.starters })).toBeVisible();
    await userEvent.type(field, "ก");
    await expect(canvas.queryByRole("list", { name: c.starters })).toBeNull();
  },
};

/** Mock basis: the notice and the reply word both say mock data, and nothing says AI answered. */
export const Mock: Story = {
  args: { basis: "mock", onAsk: fn(chatFixtures.host(chatFixtures.reply, "mock")) },
  play: async ({ canvasElement, globals }) => {
    const m = catalogOf(globals);
    const c = m.chat;
    const canvas = within(canvasElement);
    await expectNotice(canvasElement, c.noticeMock);
    await ask(canvas, chatFixtures.question, c.input);
    await waitFor(() =>
      expect(canvas.getByText(m.taskBar.basisMock, { selector: ".ds-chat__basis" })).toBeVisible(),
    );
    await expect(chatOf(canvasElement).textContent).not.toMatch(
      /(AI|เอไอ)\s*(answered|replied|ตอบ)|(answered|replied|ตอบ)\s*(by|โดย)\s*(AI|เอไอ)/i,
    );
  },
};

/** Blank and space-only text: Send is aria-disabled, stays focusable, and nothing is sent. Nothing is asked, so no host answers (a rules host is wired). */
export const BlankSend: Story = {
  play: async ({ canvasElement, args, globals }) => {
    const c = catalogOf(globals).chat;
    const canvas = within(canvasElement);
    const send = action(canvas, c.send);
    await expect(send).toHaveAttribute("aria-disabled", "true");
    await expect(send).toBeEnabled();
    // The lime appears only once there is something to send.
    await expect(getComputedStyle(send).backgroundColor).toBe(
      resolved(send, "--cmp-button-primary-bg-disabled"),
    );
    await userEvent.click(send);
    await userEvent.type(input(canvas, c.input), "   {Enter}");
    await expect(send).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(send);
    await expect(args.onAsk).not.toHaveBeenCalled();
    await expect(canvas.getByText(c.empty)).toBeVisible();
  },
};

/** 2,010 graphemes: the counter says by how much, Send is aria-disabled, Enter does nothing. Nothing is asked, so no host answers (a rules host is wired). */
export const OverLimit: Story = {
  play: async ({ canvasElement, args, globals }) => {
    const m = catalogOf(globals);
    const c = m.chat;
    const locale = localeOf(globals);
    const canvas = within(canvasElement);
    await userEvent.click(input(canvas, c.input));
    await userEvent.paste("ก".repeat(2010));
    await expect(
      canvas.getByText(
        fill(m.textarea.countOver, {
          count: formatNumber(2010, locale),
          max: formatNumber(2000, locale),
          over: formatNumber(10, locale),
        }),
      ),
    ).toBeInTheDocument();
    await expect(action(canvas, c.send)).toHaveAttribute("aria-disabled", "true");
    await expect(input(canvas, c.input)).toHaveAttribute("aria-invalid", "true");
    // The edge eases to the error colour (feedback motion), so wait for it to land.
    // `resolved` adds a node, so it runs outside `waitFor`, whose observer would see it and loop.
    const errorEdge = resolved(chatOf(canvasElement), "--cmp-input-border-error");
    await waitFor(() =>
      expect(getComputedStyle(q(canvasElement, ".ds-chat__box")).borderTopColor).toBe(errorEdge),
    );
    await userEvent.keyboard("{Enter}");
    await userEvent.click(action(canvas, c.send));
    await expect(args.onAsk).not.toHaveBeenCalled();
  },
};

/** The counter stays hidden below 1,800 graphemes and shows from 1,800. The fixture host answers by rules. */
export const CounterThreshold: Story = {
  play: async ({ canvasElement, globals }) => {
    const m = catalogOf(globals);
    const c = m.chat;
    const locale = localeOf(globals);
    const canvas = within(canvasElement);
    const counter = q(canvasElement, ".ds-textarea__counter");
    await userEvent.click(input(canvas, c.input));
    await userEvent.paste("ก".repeat(1799));
    await expect(getComputedStyle(counter).display).toBe("none");
    await expect(input(canvas, c.input).getAttribute("aria-describedby")).not.toContain(counter.id);
    await userEvent.paste("ก");
    await expect(getComputedStyle(counter).display).not.toBe("none");
    await expect(input(canvas, c.input).getAttribute("aria-describedby")).toContain(counter.id);
    await expect(
      canvas.getByText(
        fill(m.textarea.countOf, {
          count: formatNumber(1800, locale),
          max: formatNumber(2000, locale),
        }),
      ),
    ).toBeInTheDocument();
  },
};

/** Enter and Send both ask once with the trimmed text and a signal; Shift+Enter adds a line. The fixture host answers by rules. */
export const Send: Story = {
  play: async ({ canvasElement, args, globals }) => {
    const c = catalogOf(globals).chat;
    const canvas = within(canvasElement);
    const field = input(canvas, c.input) as HTMLTextAreaElement;
    await userEvent.type(field, "บรรทัดแรก{Shift>}{Enter}{/Shift}บรรทัดสอง");
    await expect(field.value).toBe("บรรทัดแรก\nบรรทัดสอง");
    await expect(args.onAsk).not.toHaveBeenCalled();
    // With focus in the textarea the box's 1 px border in focus.ring is the single line, with the halo touching it: no outline on top of it.
    const boxStyle = getComputedStyle(q(canvasElement, ".ds-chat__box"));
    const focusEdge = resolved(chatOf(canvasElement), "--cmp-input-border-focus");
    await waitFor(() => expect(boxStyle.borderTopColor).toBe(focusEdge));
    // The rendered edge is 4 px of ink on every side: the 1 px brand border and the 3 px halo touching it, with no gap
    // and no second line beside the border (L-0018; a border and an outline side by side would read 2 px at the line).
    if (inVitest) {
      await expectEdgeInk(q(canvasElement, ".ds-chat__box"), ["top", "right", "bottom", "left"], 4);
    }
    await expect(boxStyle.outlineStyle).toBe("none");
    await expect(boxStyle.borderTopWidth).toBe("1px");
    await expect(boxStyle.boxShadow).not.toBe("none");
    await expect(getComputedStyle(field).outlineStyle).toBe("none");
    await expect(getComputedStyle(field).boxShadow).toBe("none");
    // `resolved` adds a node, so it runs outside `waitFor`. The button colour transitions, so wait for the settled value.
    const sendBg = resolved(chatOf(canvasElement), "--cmp-button-intent-bg");
    await waitFor(() =>
      expect(getComputedStyle(action(canvas, c.send)).backgroundColor).toBe(sendBg),
    );
    // Focus on Send shows Send's own line and halo and none on the box (one focus mark at a time).
    await userEvent.tab();
    await expect(action(canvas, c.send)).toHaveFocus();
    await expect(getComputedStyle(q(canvasElement, ".ds-chat__box")).outlineStyle).toBe("none");
    await expect(getComputedStyle(action(canvas, c.send)).outlineWidth).toBe("1px");
    await userEvent.click(field);
    await userEvent.clear(field);

    await userEvent.type(field, `  ${chatFixtures.question}  {Enter}`);
    await expect(args.onAsk).toHaveBeenCalledTimes(1);
    await expect(args.onAsk).toHaveBeenLastCalledWith(
      { text: chatFixtures.question, mentions: [] },
      expect.any(AbortSignal),
    );
    await expect(canvas.getByText(c.you)).toBeVisible();
    await expect(canvas.getByText(chatFixtures.question)).toBeVisible();
    await expect(field.value).toBe("");
    await expect(field).toHaveFocus();

    // The first reply must end before a second message can go.
    await waitFor(() => expect(action(canvas, c.send)).toBeVisible());
    await pressable();
    await userEvent.type(field, "คำถามที่สอง");
    await userEvent.click(action(canvas, c.send));
    await expect(args.onAsk).toHaveBeenCalledTimes(2);
    await expect(field.value).toBe("");
    await expect(field).toHaveFocus();
    await expect(canvas.getAllByText(c.you)).toHaveLength(2);
  },
};

/** Enter that commits a Thai IME composition never sends, even when compositionend came first. The fixture host answers by rules. */
export const ImeCompose: Story = {
  play: async ({ canvasElement, args, globals }) => {
    const c = catalogOf(globals).chat;
    const canvas = within(canvasElement);
    const field = input(canvas, c.input);
    const enter = (isComposing: boolean) =>
      field.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          isComposing,
          bubbles: true,
          cancelable: true,
        }),
      );
    await userEvent.type(field, "สวัสดี");
    field.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    enter(true);
    await expect(args.onAsk).not.toHaveBeenCalled();
    // Safari fires compositionend before the Enter keydown: the flag still blocks it.
    field.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
    enter(false);
    await expect(args.onAsk).not.toHaveBeenCalled();
    await new Promise((resolve) => setTimeout(resolve, 20));
    await userEvent.keyboard("{Enter}");
    await expect(args.onAsk).toHaveBeenCalledTimes(1);
  },
};

/**
 * A host that holds mid-stream: the latest text shows with "Replying", Stop replaces Send, a second
 * Enter sends nothing, and the reply is one polite live region that is busy until it ends.
 * The fixture host answers by rules.
 */
export const Streaming: Story = {
  args: { onAsk: fn(chatFixtures.hostHold(chatFixtures.reply)) },
  play: async ({ canvasElement, args, globals }) => {
    const c = catalogOf(globals).chat;
    const canvas = within(canvasElement);
    const sendBox = box(action(canvas, c.send));
    await ask(canvas, chatFixtures.question, c.input);
    await waitFor(() =>
      expect(canvas.getByText(c.streaming, { selector: ".ds-chat__progress" })).toBeVisible(),
    );
    await expect(action(canvas, c.stop)).toBeVisible();
    // Stop is a round 32 px button in Send's place; the meta row is one 32 px line; the honesty line stays.
    near(box(action(canvas, c.stop)).width, 32);
    near(box(action(canvas, c.stop)).left, sendBox.left);
    near(box(action(canvas, c.stop)).top, sendBox.top);
    near(box(q(canvasElement, ".ds-chat__meta")).height, 32);
    await expectNotice(canvasElement, c.noticeRules);
    await expect(canvas.queryByRole("button", { name: c.send })).toBeNull();
    const reply = canvasElement.querySelector(".ds-chat__reply .ds-chat__text") as HTMLElement;
    await waitFor(() => expect(reply.textContent).not.toBe(""));
    await expect(chatFixtures.reply.startsWith(reply.textContent ?? "x")).toBe(true);
    await expect(reply).toHaveAttribute("aria-live", "polite");
    await expect(reply).toHaveAttribute("aria-busy", "true");
    await expect(statusOf(canvasElement)).toHaveTextContent(c.streaming);
    // The box stays editable for the next draft, but Enter sends nothing while a reply streams.
    await userEvent.type(input(canvas, c.input), "ข้อความที่สอง{Enter}");
    await expect(args.onAsk).toHaveBeenCalledTimes(1);
    await expect((input(canvas, c.input) as HTMLTextAreaElement).value).toBe("ข้อความที่สอง");
  },
};

/** Under reduced motion the streaming mark stops: the word "Replying" carries the state. The fixture host answers by rules. */
export const StreamingReducedMotion: Story = {
  args: { onAsk: fn(chatFixtures.hostHold(chatFixtures.reply)) },
  play: async ({ canvasElement, globals }) => {
    const c = catalogOf(globals).chat;
    const canvas = within(canvasElement);
    await ask(canvas, chatFixtures.question, c.input);
    await waitFor(() =>
      expect(canvasElement.querySelector(".ds-chat__mark .ds-spin")).not.toBeNull(),
    );
    const mark = canvasElement.querySelector(".ds-chat__mark .ds-spin") as SVGElement;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    await expect(getComputedStyle(mark).animationName === "none").toBe(reduce);
    const stopsMark = () => {
      for (const sheet of Array.from(document.styleSheets)) {
        for (const rule of Array.from(sheet.cssRules)) {
          if (
            rule instanceof CSSMediaRule &&
            rule.conditionText.includes("prefers-reduced-motion")
          ) {
            for (const inner of Array.from(rule.cssRules)) {
              if (
                inner instanceof CSSStyleRule &&
                inner.selectorText.includes(".ds-chat__mark") &&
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
    await expect(stopsMark()).toBe(true);
  },
};

/** A finished rules reply: full text, its basis word, Send back, onReply once with the last snapshot. The fixture host answers by rules. */
export const Replied: Story = {
  play: async ({ canvasElement, args, globals }) => {
    const m = catalogOf(globals);
    const c = m.chat;
    const canvas = within(canvasElement);
    await ask(canvas, chatFixtures.question, c.input);
    await waitFor(() =>
      expect(canvas.getByText(m.taskBar.basisRules, { selector: ".ds-chat__basis" })).toBeVisible(),
    );
    const reply = canvasElement.querySelector(".ds-chat__reply .ds-chat__text") as HTMLElement;
    await expect(reply).toHaveTextContent(chatFixtures.reply);
    await expect(reply).toHaveAttribute("aria-busy", "false");
    await expect(action(canvas, c.send)).toBeVisible();
    await expect(canvas.queryByRole("button", { name: c.stop })).toBeNull();
    // Changes 4 and 5: a pill bubble at the end edge; "คุณ" is read first but not drawn; 12 px to the reply.
    const exchange = q(canvasElement, ".ds-chat__exchange");
    const question = q(canvasElement, ".ds-chat__question");
    const log = box(q(canvasElement, ".ds-chat__log"));
    near(box(question).right, log.right - 16);
    await expect(box(question).width).toBeLessThanOrEqual(log.width - 32 - 32 + 0.5);
    await expect(getComputedStyle(question).borderTopLeftRadius).toBe("24px");
    await expect(getComputedStyle(question).paddingInlineStart).toBe("16px");
    const speaker = q(canvasElement, ".ds-chat__speaker");
    near(box(speaker).width, 1, 0.1);
    near(box(speaker).height, 1, 0.1);
    await expect(exchange.textContent?.startsWith(c.you)).toBe(true);
    near(box(q(canvasElement, ".ds-chat__reply")).top - box(question).bottom, 12);
    // Change 6: the meta row is one 32 px line and the reply is plain text at the start edge.
    near(box(q(canvasElement, ".ds-chat__meta")).height, 32);
    near(box(reply).left, log.left + 16);
    await expect(canvas.queryByRole("list", { name: c.starters })).toBeNull();
    // The host placed nothing (onReply returns nothing): no jump, no unlinked note, as in slice A.
    await expect(canvas.queryByRole("button", { name: (n) => n.startsWith(c.jump) })).toBeNull();
    await expect(canvas.queryByText(c.unlinked)).toBeNull();
    await expect(args.onReply).toHaveBeenCalledTimes(1);
    await expect(args.onReply).toHaveBeenCalledWith(
      { text: chatFixtures.reply, basis: "rules" },
      { text: chatFixtures.question, mentions: [] },
    );
  },
};

/** A reply with line breaks keeps them: the newlines are in the text and the lines render apart. The fixture host answers by rules. */
export const RepliedLines: Story = {
  args: { onAsk: fn(chatFixtures.host(chatFixtures.replyLines)) },
  play: async ({ canvasElement, globals }) => {
    const m = catalogOf(globals);
    const c = m.chat;
    const canvas = within(canvasElement);
    await ask(canvas, chatFixtures.question, c.input);
    await waitFor(() =>
      expect(canvas.getByText(m.taskBar.basisRules, { selector: ".ds-chat__basis" })).toBeVisible(),
    );
    const reply = canvasElement.querySelector(".ds-chat__reply .ds-chat__text") as HTMLElement;
    await expect(reply.textContent).toBe(chatFixtures.replyLines);
    await expect(getComputedStyle(reply).whiteSpace).toMatch(/^pre-(wrap|line)$/);
    const lineHeight = parseFloat(getComputedStyle(reply).lineHeight);
    await expect(box(reply).height).toBeGreaterThanOrEqual(lineHeight * 4 - 1);
  },
};

/** Stop has focus when the reply ends: focus moves to the textarea instead of falling to the page. The fixture host answers by rules. */
export const FocusKeptOnEnd: Story = {
  render: (args) => {
    const latch = chatFixtures.hostLatch(chatFixtures.reply);
    (window as unknown as { __latch: () => void }).__latch = latch.release;
    return (
      <Frame size="panel">
        <CanvasChat {...args} onAsk={latch.host} />
      </Frame>
    );
  },
  play: async ({ canvasElement, globals }) => {
    const m = catalogOf(globals);
    const c = m.chat;
    const canvas = within(canvasElement);
    await ask(canvas, chatFixtures.question, c.input);
    const stop = await canvas.findByRole("button", { name: c.stop });
    stop.focus();
    await expect(stop).toHaveFocus();
    (window as unknown as { __latch: () => void }).__latch();
    await waitFor(() =>
      expect(canvas.getByText(m.taskBar.basisRules, { selector: ".ds-chat__basis" })).toBeVisible(),
    );
    await expect(input(canvas, c.input)).toHaveFocus();
  },
};

/** Stop has focus when the host throws: focus moves to the textarea. The fixture host fails, so no basis is shown. */
export const FocusKeptOnFail: Story = {
  render: (args) => {
    const latch = chatFixtures.hostLatch(chatFixtures.reply, { fail: true });
    (window as unknown as { __latch: () => void }).__latch = latch.release;
    return (
      <Frame size="panel">
        <CanvasChat {...args} onAsk={latch.host} />
      </Frame>
    );
  },
  play: async ({ canvasElement, globals }) => {
    const c = catalogOf(globals).chat;
    const canvas = within(canvasElement);
    await ask(canvas, chatFixtures.question, c.input);
    const stop = await canvas.findByRole("button", { name: c.stop });
    stop.focus();
    await expect(stop).toHaveFocus();
    (window as unknown as { __latch: () => void }).__latch();
    await expect(await failure(canvas, c.failed)).toBeVisible();
    await expect(input(canvas, c.input)).toHaveFocus();
  },
};

/** Stop mid-stream: the signal aborts, the partial text stays marked Stopped, nothing is passed on. The fixture host answers by rules. */
export const Stopped: Story = {
  args: { onAsk: fn(chatFixtures.hostHold(chatFixtures.reply)) },
  play: async ({ canvasElement, args, globals }) => {
    const c = catalogOf(globals).chat;
    const canvas = within(canvasElement);
    await ask(canvas, chatFixtures.question, c.input);
    const stop = await canvas.findByRole("button", { name: c.stop });
    const reply = canvasElement.querySelector(".ds-chat__reply .ds-chat__text") as HTMLElement;
    await waitFor(() => expect(reply.textContent).not.toBe(""));
    const partial = reply.textContent;
    await pressable();
    await userEvent.click(stop);
    await expect(signalOf(args.onAsk as never).aborted).toBe(true);
    await expect(reply).toHaveTextContent(partial ?? "");
    await expect(canvas.getByText(c.stopped, { selector: ".ds-chat__stopped" })).toBeVisible();
    await expect(args.onReply).not.toHaveBeenCalled();
    await expect(action(canvas, c.send)).toBeVisible();
    await expect(input(canvas, c.input)).toHaveFocus();
    await expect(reply).toHaveAttribute("aria-busy", "false");
    await expect(statusOf(canvasElement)).toHaveTextContent(c.stopped);
  },
};

/** The visible failure text (`chat.failed` of the active catalog); the status region says it too, for screen readers only. */
const failure = (canvas: ReturnType<typeof within>, text: string) =>
  canvas.findByText(text, { selector: ".ds-chat__failure p" });

/** The host throws at once: the question stays, the thrown text never shows, Send again repeats it. The fixture host throws, so no basis is shown. */
export const Failed: Story = {
  args: { onAsk: fn(chatFixtures.hostFail("upstream timeout 504")) },
  play: async ({ canvasElement, args, globals }) => {
    const c = catalogOf(globals).chat;
    const canvas = within(canvasElement);
    await ask(canvas, chatFixtures.question, c.input);
    await expect(await failure(canvas, c.failed)).toBeVisible();
    await expect(canvas.getByText(chatFixtures.question)).toBeVisible();
    await expect(canvas.queryByText(/504/)).toBeNull();
    await expect(args.onReply).not.toHaveBeenCalled();
    await expect(statusOf(canvasElement)).toHaveTextContent(c.failed);
    await expectNotice(canvasElement, c.noticeRules);
    await userEvent.click(canvas.getByRole("button", { name: c.retry }));
    await expect(args.onAsk).toHaveBeenCalledTimes(2);
    await expect((args.onAsk as ReturnType<typeof fn>).mock.calls[1]?.[0]).toBe(
      (args.onAsk as ReturnType<typeof fn>).mock.calls[0]?.[0],
    );
    await expect(input(canvas, c.input)).toHaveFocus();
    await expect(await failure(canvas, c.failed)).toBeVisible();
    await expect(canvas.getAllByText(chatFixtures.question)).toHaveLength(1);
  },
};

/** The iterable throws after a snapshot: the partial text is dropped, the failure shows. The fixture host answers by rules. */
export const FailedMidStream: Story = {
  args: { onAsk: fn(chatFixtures.hostFailMidStream(chatFixtures.reply, "stream reset")) },
  play: async ({ canvasElement, globals }) => {
    const m = catalogOf(globals);
    const c = m.chat;
    const canvas = within(canvasElement);
    await ask(canvas, chatFixtures.question, c.input);
    await expect(await failure(canvas, c.failed)).toBeVisible();
    await expect(canvasElement.querySelectorAll(".ds-chat__reply .ds-chat__text")).toHaveLength(0);
    await expect(canvas.queryByText(/stream reset/)).toBeNull();
    await expect(canvas.queryByText(m.taskBar.basisRules)).toBeNull();
  },
};

/** An iterable that ends with no snapshot is a failure, not an empty reply. The fixture host ends with no reply, so no basis is shown. */
export const FailedNoReply: Story = {
  args: { onAsk: fn(chatFixtures.hostEmpty) },
  play: async ({ canvasElement, args, globals }) => {
    const c = catalogOf(globals).chat;
    const canvas = within(canvasElement);
    await ask(canvas, chatFixtures.question, c.input);
    await expect(await failure(canvas, c.failed)).toBeVisible();
    await expect(args.onReply).not.toHaveBeenCalled();
    await expect(canvas.getByRole("button", { name: c.retry })).toBeVisible();
  },
};

/** Close while streaming: the signal aborts, the status region says Stopped, then onClose runs once. The fixture host answers by rules. */
export const Close: Story = {
  args: { onAsk: fn(chatFixtures.hostHold(chatFixtures.reply)) },
  play: async ({ canvasElement, args, globals }) => {
    const c = catalogOf(globals).chat;
    const canvas = within(canvasElement);
    await ask(canvas, chatFixtures.question, c.input);
    await canvas.findByRole("button", { name: c.stop });
    const order: string[] = [];
    signalOf(args.onAsk as never).addEventListener("abort", () => order.push("abort"));
    // By the time the host closes the chat, its status region already says Stopped.
    (args.onClose as ReturnType<typeof fn>).mockImplementation(() => {
      if (statusOf(canvasElement).textContent === c.stopped) order.push("status");
      order.push("close");
    });
    await userEvent.click(canvas.getByRole("button", { name: c.close }));
    await expect(args.onClose).toHaveBeenCalledTimes(1);
    await expect(order).toEqual(["abort", "status", "close"]);
    await expect(statusOf(canvasElement)).toHaveTextContent(c.stopped);
    // The host keeps the chat mounted: the reply is stopped, not stuck replying.
    await expect(canvas.getByText(c.stopped, { selector: ".ds-chat__stopped" })).toBeVisible();
    await expect(canvas.queryByRole("button", { name: c.stop })).toBeNull();
    await expect(chatOf(canvasElement)).toHaveAttribute("data-state", "stopped");
  },
};

/** Without onClose there is no close button. The fixture host answers by rules. */
export const NoClose: Story = {
  render: (args) => (
    <Frame size="panel">
      <CanvasChat {...args} onClose={undefined} />
    </Frame>
  ),
  play: async ({ canvasElement, globals }) => {
    const c = catalogOf(globals).chat;
    await expect(within(canvasElement).queryByRole("button", { name: c.close })).toBeNull();
  },
};

/** One fixture host for the long stories: the first character of the question picks the outcome. */
const conversationHost: ChatHost = (request, signal) => {
  const kind = request.text.charAt(0);
  if (kind === "3") return chatFixtures.hostFail()(request, signal);
  if (kind === "4") return chatFixtures.hostHold(chatFixtures.reply)(request, signal);
  const text =
    kind === "2"
      ? chatFixtures.replyLines
      : kind === "5"
        ? chatFixtures.longReply
        : chatFixtures.reply;
  return chatFixtures.host(text, kind === "2" ? "mock" : "rules", { steps: 2, ms: 10 })(
    request,
    signal,
  );
};

async function converse(
  canvasElement: HTMLElement,
  questions: readonly string[],
  c: ReturnType<typeof catalogOf>["chat"],
) {
  const canvas = within(canvasElement);
  for (const [i, question] of questions.entries()) {
    await ask(canvas, question, c.input);
    if (question.startsWith("4")) {
      const stop = await canvas.findByRole("button", { name: c.stop });
      await pressable();
      await userEvent.click(stop);
    }
    await waitFor(() => expect(canvas.queryByRole("button", { name: c.stop })).toBeNull());
    await waitFor(() => expect(canvas.getAllByText(c.you)).toHaveLength(i + 1));
  }
}

const SIX = [
  `1 ${chatFixtures.question}`,
  "2 ขอแบบเป็นข้อ",
  "3 ลองถามที่ล้มเหลว",
  "4 หยุดกลางคัน",
  `5 ${chatFixtures.longQuestion}`,
  "6 คำถามสุดท้าย",
] as const;

/**
 * Six exchanges in mixed states (done by rules, done by mock, failed, stopped, long): the named
 * transcript scrolls inside the chat and ends at the newest reply, and Tab goes transcript,
 * textarea, Send, close with a visible focus ring on each.
 * Fixture hosts mix worked out by rules and mock data.
 */
export const Conversation: Story = {
  args: { onAsk: fn(conversationHost) },
  play: async ({ canvasElement, globals }) => {
    const c = catalogOf(globals).chat;
    const canvas = within(canvasElement);
    await converse(canvasElement, SIX, c);
    const transcript = canvas.getByRole("region", { name: c.transcript });
    await expect(transcript.scrollHeight).toBeGreaterThan(transcript.clientHeight);
    await waitFor(() =>
      expect(transcript.scrollTop + transcript.clientHeight).toBeGreaterThanOrEqual(
        transcript.scrollHeight - 2,
      ),
    );
    // Changes 3 and 5: 8 above the first exchange, 16 at the sides and the end, 24 between exchanges.
    const log = q(canvasElement, ".ds-chat__log");
    const exchanges = [...canvasElement.querySelectorAll<HTMLElement>(".ds-chat__exchange")];
    near(box(exchanges[0] as Element).top - box(log).top, 8);
    await expect(getComputedStyle(log).paddingBlockEnd).toBe("16px");
    await expect(getComputedStyle(log).paddingInlineStart).toBe("16px");
    near(
      box(q(exchanges[1] as HTMLElement, ".ds-chat__question")).top -
        box(q(exchanges[0] as HTMLElement, ".ds-chat__meta")).bottom,
      24,
    );
    await expectNotice(canvasElement, c.noticeRules);
    // The transcript sits above the composer, and the composer stays inside the chat.
    const chat = box(chatOf(canvasElement));
    const composer = box(canvasElement.querySelector(".ds-chat__composer") as HTMLElement);
    await expect(inside(composer, chat)).toBe(true);
    await expect(box(transcript).bottom).toBeLessThanOrEqual(composer.top + 0.5);
    await expect(chatOf(canvasElement).scrollHeight).toBeLessThanOrEqual(
      chatOf(canvasElement).clientHeight,
    );
    // Only the newest exchange carries the live region; older ones do not.
    await expect(canvasElement.querySelectorAll(".ds-chat [aria-live='polite']")).toHaveLength(1);
    // R1 (ORV-336): the transcript's focus mark is clear of the turns; it rests scrolled to its end,
    // so only the start edge is read.
    await tabToRegion(transcript);
    expectScrollMarkClear(transcript);
    // Keyboard: transcript, textarea, Send, close; the focus ring shows on each.
    transcript.focus();
    // The transcript's own buttons (Copy on each finished reply) come between it and the textarea.
    const order = [
      transcript,
      ...within(transcript).queryAllByRole("button"),
      input(canvas, c.input),
      action(canvas, c.send),
      canvas.getByRole("button", { name: c.close }),
    ];
    for (const [i, target] of order.entries()) {
      if (i > 0) await userEvent.tab();
      await expect(target).toHaveFocus();
      if (target === input(canvas, c.input)) {
        // The textarea's single line is the box border in focus.ring, with its halo and no outline.
        const box = getComputedStyle(q(canvasElement, ".ds-chat__box"));
        const edge = resolved(chatOf(canvasElement), "--cmp-input-border-focus");
        await waitFor(() => expect(box.borderTopColor).toBe(edge));
        await expect(box.outlineStyle).toBe("none");
      } else {
        await waitFor(() => expect(getComputedStyle(target).outlineStyle).toBe("solid"));
      }
    }
    // The older failure keeps its text and has no retry: only the newest exchange can resend.
    await expect(canvas.getAllByText(c.failed, { selector: ".ds-chat__failure p" })).toHaveLength(
      1,
    );
    await expect(canvas.queryByRole("button", { name: c.retry })).toBeNull();
  },
};

/** The notice says rules while the reply says mock: each is shown as it is, never corrected. The fixture host answers with mock data under a rules notice. */
export const BasisMismatch: Story = {
  args: { basis: "rules", onAsk: fn(chatFixtures.host(chatFixtures.reply, "mock")) },
  play: async ({ canvasElement, globals }) => {
    const m = catalogOf(globals);
    const c = m.chat;
    const canvas = within(canvasElement);
    await expect(canvas.getByText(c.noticeRules)).toBeVisible();
    await ask(canvas, chatFixtures.question, c.input);
    await waitFor(() =>
      expect(canvas.getByText(m.taskBar.basisMock, { selector: ".ds-chat__basis" })).toBeVisible(),
    );
    await expect(canvas.queryByText(m.taskBar.basisRules)).toBeNull();
  },
};

/** What every long-text story proves: nothing overflows or clips and the controls stay reachable. */
async function expectFits(canvasElement: HTMLElement) {
  const chatEl = chatOf(canvasElement);
  const chat = box(chatEl);
  await expect(chatEl.scrollWidth).toBeLessThanOrEqual(chatEl.clientWidth);
  const viewport = viewportOf(canvasElement);
  await expect(viewport.scrollWidth).toBeLessThanOrEqual(viewport.clientWidth);
  for (const text of canvasElement.querySelectorAll<HTMLElement>(".ds-chat__text")) {
    await expect(text.scrollWidth).toBeLessThanOrEqual(text.clientWidth);
    await expect(getComputedStyle(text).textOverflow).not.toBe("ellipsis");
    // Sideways only: a long transcript scrolls, so a text block may sit above or below the viewport.
    await expect(box(text).left).toBeGreaterThanOrEqual(chat.left - 0.5);
    await expect(box(text).right).toBeLessThanOrEqual(chat.right + 0.5);
  }
  for (const question of canvasElement.querySelectorAll<HTMLElement>(".ds-chat__question")) {
    // The bubble keeps 32 px free at the start and sits at the end edge.
    await expect(box(question).left).toBeGreaterThanOrEqual(box(viewport).left + 16 + 32 - 0.5);
    await expect(box(question).right).toBeLessThanOrEqual(box(viewport).right - 16 + 0.5);
    await expect(question.scrollWidth).toBeLessThanOrEqual(question.clientWidth);
  }
  const field = box(canvasElement.querySelector(".ds-chat__composer textarea") as HTMLElement);
  const send = box(q(canvasElement, ".ds-chat__send"));
  const close = box(q(canvasElement, ".ds-chat__close"));
  const header = box(canvasElement.querySelector(".ds-chat__header") as HTMLElement);
  for (const part of [field, send, close]) await expect(inside(part, chat)).toBe(true);
  await expect(inside(field, box(q(canvasElement, ".ds-chat__box")))).toBe(true);
  await expectActions(canvasElement);
  await expect(overlap(send, field)).toBe(false);
  await expect(overlap(close, header)).toBe(false);
  await expect(overlap(close, box(viewport))).toBe(false);
  await expect(box(viewport).bottom).toBeLessThanOrEqual(field.top);
  // The composer's bottom edge is the chat's: nothing hangs below it.
  await expect(
    box(canvasElement.querySelector(".ds-chat__composer") as HTMLElement).bottom,
  ).toBeLessThanOrEqual(chat.bottom + 0.5);
}

/** A long Thai question and reply without spaces at 360 px: wrapped in full, nothing clipped. The fixture host answers by rules. */
export const Narrow: Story = {
  args: { onAsk: fn(chatFixtures.host(chatFixtures.longReply, "rules", { steps: 2, ms: 10 })) },
  render: (args) => (
    <Frame size="sheet">
      <CanvasChat {...args} />
    </Frame>
  ),
  play: async ({ canvasElement, globals }) => {
    const m = catalogOf(globals);
    const c = m.chat;
    const canvas = within(canvasElement);
    await ask(canvas, chatFixtures.longQuestion, c.input);
    await waitFor(() =>
      expect(canvas.getByText(m.taskBar.basisRules, { selector: ".ds-chat__basis" })).toBeVisible(),
    );
    await expectFits(canvasElement);
    const replyText = canvasElement.querySelector(".ds-chat__reply .ds-chat__text") as HTMLElement;
    await expect(replyText).toHaveTextContent(chatFixtures.longReply);
  },
};

/** The smallest panel the shell gives it, 240 px: the inner row still fits on one line. The fixture host answers by rules. */
export const NarrowestPanel: Story = {
  args: { onAsk: fn(chatFixtures.host(chatFixtures.longReply, "rules", { steps: 2, ms: 10 })) },
  render: (args) => (
    <Frame size="min">
      <CanvasChat {...args} />
    </Frame>
  ),
  play: async ({ canvasElement, globals }) => {
    const m = catalogOf(globals);
    const c = m.chat;
    const canvas = within(canvasElement);
    await ask(canvas, chatFixtures.longQuestion, c.input);
    await waitFor(() =>
      expect(canvas.getByText(m.taskBar.basisRules, { selector: ".ds-chat__basis" })).toBeVisible(),
    );
    await expectFits(canvasElement);
    // At 240 the row still fits: Send sits inside the box, and the counter is hidden under 1,800.
    await expect(inside(box(action(canvas, c.send)), box(q(canvasElement, ".ds-chat__box")))).toBe(
      true,
    );
    await expect(getComputedStyle(q(canvasElement, ".ds-textarea__counter")).display).toBe("none");
    // The long Thai question keeps 32 px free at the start and wraps by word.
    const question = box(q(canvasElement, ".ds-chat__question"));
    await expect(question.left).toBeGreaterThanOrEqual(
      box(chatOf(canvasElement)).left + 16 + 32 - 0.5,
    );
  },
};

/** The widest panel, 480 px, with Send inside the box and the counter hidden. The fixture host answers by rules. */
export const WidestPanel: Story = {
  render: (args) => (
    <Frame size="max">
      <CanvasChat {...args} />
    </Frame>
  ),
  play: async ({ canvasElement, globals }) => {
    const m = catalogOf(globals);
    const c = m.chat;
    const canvas = within(canvasElement);
    await ask(canvas, chatFixtures.question, c.input);
    await waitFor(() =>
      expect(canvas.getByText(m.taskBar.basisRules, { selector: ".ds-chat__basis" })).toBeVisible(),
    );
    await expectFits(canvasElement);
    near(box(chatOf(canvasElement)).width, 480);
    await expect(inside(box(action(canvas, c.send)), box(q(canvasElement, ".ds-chat__box")))).toBe(
      true,
    );
    await expect(getComputedStyle(q(canvasElement, ".ds-textarea__counter")).display).toBe("none");
  },
};

/**
 * The same chat in English at 240 px; every string comes from the English catalog. The starters fit,
 * the honesty line wraps instead of clipping, the inner row stays on one line. Replies are mock data.
 */
export const English: Story = {
  args: {
    basis: "mock",
    onAsk: fn(chatFixtures.host(chatFixtures.replyEn, "mock", { steps: 2, ms: 10 })),
  },
  decorators: [(Story) => <LocaleProvider locale="en">{Story()}</LocaleProvider>],
  render: (args) => (
    <Frame size="min">
      <CanvasChat {...args} />
    </Frame>
  ),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("region", { name: "Board chat" })).toBeVisible();
    await expect(canvas.getByText("No messages yet. Ask anything about the board")).toBeVisible();
    await expectNotice(canvasElement, "Replies are mock data. No AI yet");
    await expect(input(canvas, "Message to the engine")).toHaveAttribute(
      "placeholder",
      "Ask or give a task",
    );
    const chat = box(chatOf(canvasElement));
    const starters = canvas.getByRole("list", { name: "Ways to start" });
    const pills = within(starters).getAllByRole("button");
    await expect(pills.map((b) => b.textContent)).toEqual([
      "What is missing here?",
      "Suggest brand colours",
      "What should I do next?",
    ]);
    for (const pill of pills) {
      await expect(box(pill).right).toBeLessThanOrEqual(chat.right - 16 + 0.5);
      near(box(pill).height, 32);
    }
    await expectActions(canvasElement);
    await userEvent.click(pills[0] as HTMLElement);
    await expect(input(canvas, "Message to the engine")).toHaveValue("What is missing here?");
    await expect(args.onAsk).not.toHaveBeenCalled();
    await userEvent.clear(input(canvas, "Message to the engine"));
    await userEvent.type(
      input(canvas, "Message to the engine"),
      `${chatFixtures.questionEn}{Enter}`,
    );
    await expect(canvas.getByText("You")).toBeInTheDocument();
    await waitFor(() =>
      expect(canvas.getByText("Mock data", { selector: ".ds-chat__basis" })).toBeVisible(),
    );
    await expect(canvas.getByRole("button", { name: "Send" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Close chat" })).toBeVisible();
    await expect(canvas.getByRole("region", { name: "Conversation" })).toBeVisible();
    await expectFits(canvasElement);
  },
};

/**
 * Starter prompts at the three widths the shell gives the chat, 240, 320 and 480, in Thai and in
 * English: each list holds three buttons that fit the content width. Six chats in one document, so
 * axe's landmark-unique rule is off here, as in the matrix story. Fixture host, replies by rules.
 */
export const StartersAtWidths: Story = {
  parameters: { a11y: { config: { rules: [{ id: "landmark-unique", enabled: false }] } } },
  render: (args) => (
    <div className="flex flex-wrap gap-4">
      {(["th", "en"] as const).flatMap((locale) =>
        (["min", "panel", "max"] as const).map((size) => (
          <LocaleProvider key={`${locale}-${size}`} locale={locale}>
            <div data-case={`${locale}-${size}`}>
              <Frame size={size} fill={false}>
                <CanvasChat {...args} />
              </Frame>
            </div>
          </LocaleProvider>
        )),
      )}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const cases = [...canvasElement.querySelectorAll<HTMLElement>("[data-case]")];
    await expect(cases).toHaveLength(6);
    for (const item of cases) {
      const chat = box(chatOf(item));
      const list = q(item, ".ds-chat__starters");
      const pills = [...list.querySelectorAll<HTMLElement>(".ds-button")];
      await expect(pills).toHaveLength(3);
      for (const pill of pills) {
        await expect(box(pill).left).toBeGreaterThanOrEqual(chat.left + 16 - 0.5);
        await expect(box(pill).right).toBeLessThanOrEqual(chat.right - 16 + 0.5);
        await expect(pill.scrollWidth).toBeLessThanOrEqual(pill.clientWidth);
      }
    }
  },
};

/**
 * Six chats in one document, one per profile and mode, each with one finished reply from a fixture
 * host (worked out by rules). The region names come from the catalog and the public API has no label prop,
 * so axe's landmark-unique rule is off for this story only; each chat sits in a cell named by its
 * profile and mode. The fixture host answers by rules.
 */
export const RecipesAndModes: Story = {
  parameters: { a11y: { config: { rules: [{ id: "landmark-unique", enabled: false }] } } },
  args: { onAsk: fn(chatFixtures.host(chatFixtures.reply, "rules", { steps: 2, ms: 10 })) },
  render: (args) => (
    <Matrix>
      <Frame size="panel">
        <CanvasChat {...args} />
      </Frame>
    </Matrix>
  ),
  play: async ({ canvasElement, globals }) => {
    const m = catalogOf(globals);
    const cells = Array.from(canvasElement.querySelectorAll<HTMLElement>("[data-matrix-cell]"));
    await expect(cells).toHaveLength(6);
    for (const cell of cells) await ask(within(cell), chatFixtures.question, m.chat.input);
    await waitFor(() =>
      expect(canvasElement.querySelectorAll(".ds-chat__basis")).toHaveLength(cells.length),
    );
    // Each chat shows the panel layout: 320 px wide inside its 322 px frame, with the basis word.
    for (const cell of cells) {
      await expect(box(chatOf(cell)).width).toBeCloseTo(320, 0);
      // Each reply carries its Copy button (ORV-217 row 17).
      await expect(
        within(cell).getAllByRole("button", {
          name: (name: string) => name.startsWith(m.chat.copy),
        }),
      ).toHaveLength(1);
      await expect(
        within(cell).getByText(m.taskBar.basisRules, { selector: ".ds-chat__basis" }),
      ).toBeVisible();
      // The panel's edge is its 1 px border in `chat.border` (`border.card`), read from the border,
      // not an outline, with the rim under it (row 14).
      await expect(getComputedStyle(chatOf(cell)).outlineStyle).toBe("none");
      expectRimAtRest(chatOf(cell), "--cmp-chat-border");
      await expect(getComputedStyle(chatOf(cell)).borderTopColor).toBe(
        resolved(cell, "--ds-border-card", "borderTopColor"),
      );
    }
  },
};

/** The board of the slice B stories: the host applies placeReply to the graph it owns. */
function BoardChat({
  selected,
  args,
  height = 560,
  fill: filled = true,
  controlled = false,
  size = "panel",
}: {
  /** The node selected alone at the start, if any. */
  selected?: string;
  args: Parameters<typeof CanvasChat>[0];
  height?: number;
  /** The board fills the viewport frame when it is taller than `height`; `false` keeps `height`. */
  fill?: boolean;
  /** The shell owns the mentions: `node.mention` from the context menu adds the node (ORV-107). */
  controlled?: boolean;
  /** The chat's width, from the panel range. */
  size?: keyof typeof WIDTH;
}) {
  const [mentions, setMentions] = useState<readonly string[]>(args.defaultMentions ?? []);
  const [graph, setGraph] = useState<Graph>(() => ({
    ...BOARD,
    nodes: BOARD.nodes.map((n) => ({ ...n, selected: n.id === selected })),
  }));
  const latest = useRef(graph);
  latest.current = graph;
  const count = useRef(0);
  const place = (
    reply: ChatReply,
    request: ChatRequest,
    locale: "th" | "en",
    position: { x: number; y: number },
  ) => {
    const id = `reply-${++count.current}`;
    const next = placeReply(latest.current, {
      id,
      title: replyTitle(request.text, locale),
      text: reply.text,
      basis: reply.basis,
      sources: [...(request.contextNodeId ? [request.contextNodeId] : []), ...request.mentions],
      position,
    });
    latest.current = next;
    setGraph(next);
    return id;
  };
  return (
    <div style={{ height: filled ? fillHeight(height) : height }} className="relative">
      <CanvasBoard
        graph={graph}
        onChange={setGraph}
        label="กระดานแบรนด์ (ข้อมูลตัวอย่าง)"
        minimap={false}
        onCommand={(command, context) => {
          if (command !== "node.mention" || !context.nodeId) return;
          const id = context.nodeId;
          setMentions((list) => (list.includes(id) ? list : [...list, id]));
        }}
      >
        <ChatSlot
          args={
            controlled
              ? {
                  ...args,
                  defaultMentions: undefined,
                  mentions,
                  onMentionsChange: (ids) => {
                    setMentions(ids);
                    args.onMentionsChange?.(ids);
                  },
                }
              : args
          }
          place={place}
          size={size}
        />
      </CanvasBoard>
    </div>
  );
}

/** The chat as a child of the board, so it reads the selection; unlinked replies land at the centre. */
function ChatSlot({
  args,
  place,
  size,
}: {
  args: Parameters<typeof CanvasChat>[0];
  size: keyof typeof WIDTH;
  place: (
    reply: ChatReply,
    request: ChatRequest,
    locale: "th" | "en",
    position: { x: number; y: number },
  ) => string;
}) {
  const flow = useReactFlow();
  const locale = useLocale();
  const slot = useRef<HTMLDivElement>(null);
  const onReply = (reply: ChatReply, request: ChatRequest) => {
    const rect = slot.current?.closest(".ds-board")?.getBoundingClientRect();
    const centre = rect
      ? flow.screenToFlowPosition({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 })
      : { x: 0, y: 0 };
    return place(reply, request, locale, centre);
  };
  return (
    <div
      ref={slot}
      className={`nodrag nopan nowheel absolute z-10 h-[calc(100%-24px)] ${WIDTH[size]} end-3 top-3`}
    >
      <CanvasChat {...args} onReply={onReply} />
    </div>
  );
}

/** The ids and boxes the slice B plays read. */
const nodeEl = (root: HTMLElement, id: string) =>
  root.querySelector<HTMLElement>(`.react-flow__node[data-id="${id}"]`) as HTMLElement;
const boardEl = (root: HTMLElement) => root.querySelector<HTMLElement>(".ds-board") as HTMLElement;
/** Every other node on the board that the given node's box meets (ORV-107 row 30). */
const nodesMet = (root: HTMLElement, el: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>(".react-flow__node")]
    .filter((n) => n !== el && overlap(box(n), box(el)))
    .map((n) => n.dataset.id);

/**
 * The chat on a board with the brief node selected alone. A finished reply (worked out by rules)
 * becomes a note one grid unit right of the brief, titled by the question, with its basis word and
 * a derived edge from the brief; selection and focus stay where they were. The chat says it
 * placed the node and its jump button selects and focuses the node.
 */
export const OnBoard: Story = {
  render: (args) => <BoardChat selected="brief" args={args} />,
  play: async ({ canvasElement, globals }) => {
    const m = catalogOf(globals);
    const c = m.chat;
    const locale = localeOf(globals);
    const canvas = within(canvasElement);
    await waitFor(() => expect(nodeEl(canvasElement, "brief")).toHaveClass("selected"));
    // Change 1: the chat floats 12 px from the board's top and end edges and keeps the board's height less 24.
    const floating = box(chatOf(canvasElement));
    near(box(boardEl(canvasElement)).right - floating.right, 12);
    near(floating.top - box(boardEl(canvasElement)).top, 12);
    near(floating.height, box(boardEl(canvasElement)).height - 24);
    // Change 13: the quiet header and the one-row box leave the transcript room for the answer.
    await expect(box(viewportOf(canvasElement)).height).toBeGreaterThanOrEqual(349);
    await ask(canvas, chatFixtures.question, c.input);
    const title = replyTitle(chatFixtures.question, locale);
    await waitFor(() => expect(nodeEl(canvasElement, "reply-1")).toBeTruthy());
    const reply = nodeEl(canvasElement, "reply-1");
    const brief = nodeEl(canvasElement, "brief");
    // React Flow keeps a new node hidden until it is measured: wait for it to show.
    await waitFor(() => expect(within(reply).getByText(title)).toBeVisible());
    await expect(reply).toHaveTextContent(chatFixtures.reply);
    await expect(
      within(reply).getByText(m.node.byRules, { selector: ".ds-node__basis" }),
    ).toBeVisible();
    // The derived edge from the brief; the chat keeps focus and the brief stays the one selection.
    await expect(
      canvasElement.querySelector(`.react-flow__edge[data-id="e:brief:text:reply-1:from-brief"]`),
    ).not.toBeNull();
    await expect(brief).toHaveClass("selected");
    await expect(reply).not.toHaveClass("selected");
    await expect(canvasElement.querySelectorAll(".react-flow__node.selected")).toHaveLength(1);
    await expect(input(canvas, c.input)).toHaveFocus();
    // One grid unit (24 flow px) right of the brief; the spot beside it is covered by the logo, so
    // the note steps down in whole grid units until it covers no node (ORV-107 row 30).
    const scale = box(brief).width / brief.offsetWidth;
    await expect(box(reply).left - box(brief).right).toBeCloseTo(24 * scale, 0);
    const steps = (box(reply).top - box(brief).top) / scale / 24;
    await expect(steps).toBeGreaterThan(0);
    await expect(Math.abs(steps - Math.round(steps))).toBeLessThan(0.02);
    await expect(nodesMet(canvasElement, reply)).toEqual([]);
    await waitFor(() =>
      expect(statusOf(canvasElement)).toHaveTextContent(fill(c.placed, { title })),
    );
    // The jump button sits in the chat beside the basis word and selects and focuses the node.
    const jump = canvas.getByRole("button", {
      name: fill(c.jumpLabel, { topic: chatFixtures.question }),
    });
    await expect(jump).toHaveTextContent(c.jump);
    // Change 6: the meta row stays one 32 px line with the Jump beside the basis word.
    const meta = box(q(canvasElement, ".ds-chat__meta"));
    near(meta.height, 32);
    near(
      box(q(canvasElement, ".ds-chat__basis")).top +
        box(q(canvasElement, ".ds-chat__basis")).height / 2,
      meta.top + 16,
      1,
    );
    const chat = box(chatOf(canvasElement));
    await expect(inside(box(jump), chat)).toBe(true);
    await expect(
      overlap(box(jump), box(canvasElement.querySelector(".ds-chat__basis") as Element)),
    ).toBe(false);
    await userEvent.click(jump);
    await waitFor(() => expect(reply).toHaveClass("selected"));
    await expect(brief).not.toHaveClass("selected");
    await waitFor(() => expect(reply).toHaveFocus());
    await expect(canvasElement.querySelector(".ds-board__status")).toHaveTextContent(
      fill(m.board.jumped, { title }),
    );
    // The node settles inside the board and clear of the chat panel.
    await waitFor(() => {
      const node = box(reply);
      expect(inside(node, box(boardEl(canvasElement)))).toBe(true);
      expect(overlap(node, chat)).toBe(false);
    });
    // Deleting the node removes the jump button: it is only offered while the node is on the board.
    await userEvent.keyboard("{Delete}");
    await waitFor(() => expect(nodeEl(canvasElement, "reply-1")).toBeNull());
    await waitFor(() =>
      expect(canvas.queryByRole("button", { name: (n) => n.startsWith(c.jump) })).toBeNull(),
    );
  },
};

/**
 * No node selected and no mention: the reply (worked out by rules) lands at the board's centre
 * with no edge, and the transcript says it is not linked to any node. The jump still works.
 */
export const Unlinked: Story = {
  render: (args) => <BoardChat args={args} />,
  play: async ({ canvasElement, globals }) => {
    const c = catalogOf(globals).chat;
    const locale = localeOf(globals);
    const canvas = within(canvasElement);
    await waitFor(() => expect(nodeEl(canvasElement, "brief")).toBeTruthy());
    await expect(canvasElement.querySelectorAll(".react-flow__node.selected")).toHaveLength(0);
    // React Flow draws edges only once the nodes are measured: wait for the fixture's edges.
    const edges = BOARD.edges.length;
    await waitFor(() =>
      expect(canvasElement.querySelectorAll(".react-flow__edge")).toHaveLength(edges),
    );
    const title = replyTitle(chatFixtures.question, locale);
    await ask(canvas, chatFixtures.question, c.input);
    await waitFor(() => expect(nodeEl(canvasElement, "reply-1")).toBeTruthy());
    const reply = nodeEl(canvasElement, "reply-1");
    await waitFor(() => expect(within(reply).getByText(title)).toBeVisible());
    await expect(canvasElement.querySelectorAll(".react-flow__edge")).toHaveLength(edges);
    await expect(canvas.getByText(c.unlinked)).toBeVisible();
    // Its left edge is the board's centre, snapped to the grid: within half a grid unit. The
    // centre is covered by a node, so the note steps down by whole grid units, never up.
    const board = box(boardEl(canvasElement));
    const scale = box(reply).width / reply.offsetWidth;
    const half = 12 * scale + 0.5;
    await expect(Math.abs(box(reply).left - (board.left + board.width / 2))).toBeLessThanOrEqual(
      half,
    );
    await expect(box(reply).top).toBeGreaterThanOrEqual(board.top + board.height / 2 - half);
    // The node and the chat's controls are clear of each other and inside their parents.
    // It may sit below the visible part of the board; the jump below brings it into view.
    await expect(nodesMet(canvasElement, reply)).toEqual([]);
    await expect(overlap(box(reply), box(chatOf(canvasElement)))).toBe(false);
    for (const part of [".ds-chat__meta .ds-button", ".ds-chat__unlinked"]) {
      await expect(
        inside(box(canvasElement.querySelector(part) as Element), box(chatOf(canvasElement))),
      ).toBe(true);
    }
    await userEvent.click(
      canvas.getByRole("button", { name: fill(c.jumpLabel, { topic: chatFixtures.question }) }),
    );
    await waitFor(() => expect(reply).toHaveClass("selected"));
    await waitFor(() => expect(reply).toHaveFocus());
  },
};

/**
 * A stand-in for `navigator.clipboard`: no story writes to the real system clipboard (ORV-217).
 * `writes` holds every `writeText` argument, `write` and `readText` are spies the plays expect never
 * to be called, and `mode` says how the next `writeText` ends. `restore()` puts the browser's own back.
 */
function clipboardStub(mode: "resolve" | "reject" | "hold") {
  const own = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  const writes: string[] = [];
  const held: { resolve: () => void; reject: (error: Error) => void }[] = [];
  const stub = {
    mode,
    write: fn(),
    readText: fn(),
    writeText: (text: string): Promise<void> => {
      writes.push(text);
      if (stub.mode === "reject") return Promise.reject(new Error("NotAllowedError"));
      if (stub.mode === "hold") {
        return new Promise<void>((resolve, reject) => held.push({ resolve, reject }));
      }
      return Promise.resolve();
    },
  };
  const install = (value: unknown) =>
    Object.defineProperty(navigator, "clipboard", { value, configurable: true });
  install(stub);
  return {
    stub,
    writes,
    /** Settles the nth held write (the latest by default) as resolved or as rejected. */
    release: (n = held.length - 1) => held[n]?.resolve(),
    reject: (n = held.length - 1) => held[n]?.reject(new Error("NotAllowedError")),
    /** The page has no clipboard at all (an insecure context). */
    missing: () => install(undefined),
    restore: () => {
      if (own) Object.defineProperty(navigator, "clipboard", own);
      else Reflect.deleteProperty(navigator, "clipboard");
    },
  };
}

/** Runs a play with the stub installed and always puts the browser's clipboard back. */
async function withClipboard(
  mode: "resolve" | "reject" | "hold",
  run: (clip: ReturnType<typeof clipboardStub>) => Promise<void>,
) {
  const clip = clipboardStub(mode);
  try {
    await run(clip);
  } finally {
    clip.restore();
  }
}

/** Waits until a reply has ended: the basis word shows only on a finished or stopped reply. */
const replied = (canvas: ReturnType<typeof within>, basisWord: string) =>
  waitFor(() => expect(canvas.getByText(basisWord, { selector: ".ds-chat__basis" })).toBeVisible());

/** Two animation frames: React has rendered what an event or a scroll scheduled. */
const settled = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );

/** The copy buttons by their visible word; a name starts with it (SC 2.5.3, copy-name-1). */
const copyButtons = (canvas: ReturnType<typeof within>, word: string) =>
  canvas.queryAllByRole("button", { name: (name: string) => name.startsWith(word) });

/** True when the button's glyph is the tick; the copy glyph otherwise. */
const hasTick = (button: HTMLElement) => button.querySelector("svg.lucide-check") !== null;
const hasCopyGlyph = (button: HTMLElement) => button.querySelector("svg.lucide-copy") !== null;

/** A finished reply gets Copy beside its basis word; a press writes the text and shows the result (ORV-217 rows 1 to 3). */
export const CopyReply: Story = {
  args: { onAsk: fn(chatFixtures.host(chatFixtures.replyLines, "rules", { steps: 2, ms: 10 })) },
  play: async ({ canvasElement, globals }) => {
    const m = catalogOf(globals);
    const c = m.chat;
    const canvas = within(canvasElement);
    await withClipboard("resolve", async (clip) => {
      await ask(canvas, chatFixtures.question, c.input);
      await replied(canvas, m.taskBar.basisRules);
      const button = canvas.getByRole("button", {
        name: fill(c.copyLabel, { topic: chatFixtures.question }),
      });
      // Row 1: a ghost button with the copy glyph and its word, after the basis word.
      await expect(button).toHaveTextContent(c.copy);
      await expect(button).toHaveAttribute("data-variant", "ghost");
      await expect(hasCopyGlyph(button)).toBe(true);
      const basis = q(canvasElement, ".ds-chat__basis");
      await expect(
        Boolean(basis.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING),
      ).toBe(true);
      await expect(canvasElement.querySelector(".ds-chat__copied")).toBeNull();
      // Row 2: the text goes to the clipboard whole, then a tick and the note, last in the row.
      await userEvent.click(button);
      await waitFor(() => expect(hasTick(button)).toBe(true));
      const ticked = performance.now();
      await expect(clip.writes).toEqual([chatFixtures.replyLines]);
      await expect(clip.writes[0]?.split("\n")).toHaveLength(4);
      const note = q(canvasElement, ".ds-chat__copied");
      await expect(note).toHaveTextContent(c.copied);
      await waitFor(() => expect(statusOf(canvasElement)).toHaveTextContent(c.copied));
      await expect(q(canvasElement, ".ds-chat__meta").lastElementChild).toBe(note);
      await expect(button).toHaveFocus();
      await expect(button.getAttribute("aria-label")).toBe(
        fill(c.copyLabel, { topic: chatFixtures.question }),
      );
      // Row 3: two seconds later the note goes and the copy glyph comes back.
      await waitFor(() => expect(canvasElement.querySelector(".ds-chat__copied")).toBeNull(), {
        timeout: 4000,
      });
      // The note stays for COPIED_MS (2000 ms); polling can only make the reading a little late.
      await expect(performance.now() - ticked).toBeGreaterThanOrEqual(1900);
      await expect(hasCopyGlyph(button)).toBe(true);
      await expect(hasTick(button)).toBe(false);
      await expect(button).toHaveFocus();
    });
  },
};

/** The write has not resolved: nothing changes, then it resolves and the tick shows (ORV-217 row 4). */
export const CopyPending: Story = {
  args: { onAsk: fn(chatFixtures.host(chatFixtures.replyLines, "rules", { steps: 2, ms: 10 })) },
  play: async ({ canvasElement, globals }) => {
    const m = catalogOf(globals);
    const c = m.chat;
    const canvas = within(canvasElement);
    await withClipboard("hold", async (clip) => {
      await ask(canvas, chatFixtures.question, c.input);
      await replied(canvas, m.taskBar.basisRules);
      const button = copyButtons(canvas, c.copy)[0] as HTMLElement;
      const before = statusOf(canvasElement).textContent;
      await userEvent.click(button);
      await waitFor(() => expect(clip.writes).toHaveLength(1));
      await expect(hasTick(button)).toBe(false);
      await expect(canvasElement.querySelector(".ds-chat__copied")).toBeNull();
      await expect(canvasElement.querySelector(".ds-chat__copy-failed")).toBeNull();
      await expect(statusOf(canvasElement).textContent).toBe(before);
      // A second press while the first is pending: still nothing, then the later press settles first.
      await userEvent.click(button);
      await waitFor(() => expect(clip.writes).toHaveLength(2));
      await expect(hasTick(button)).toBe(false);
      clip.release(1);
      await waitFor(() => expect(hasTick(button)).toBe(true));
      await expect(q(canvasElement, ".ds-chat__copied")).toHaveTextContent(c.copied);
      await waitFor(() => expect(statusOf(canvasElement)).toHaveTextContent(c.copied));
      // The earlier press fails after the later one has shown its result: it is stale and shows nothing.
      clip.reject(0);
      await settled();
      await expect(canvasElement.querySelector(".ds-chat__copy-failed")).toBeNull();
      await expect(hasTick(button)).toBe(true);
      await expect(statusOf(canvasElement)).toHaveTextContent(c.copied);
    });
  },
};

/** A rejected write, then no clipboard at all: the failure says so, in the failure colour, on its own line (ORV-217 rows 5 and 6). */
export const CopyFailed: Story = {
  args: { onAsk: fn(chatFixtures.host(chatFixtures.replyLines, "rules", { steps: 2, ms: 10 })) },
  play: async ({ canvasElement, globals }) => {
    const m = catalogOf(globals);
    const c = m.chat;
    const canvas = within(canvasElement);
    /** What the chat's own failure colour resolves to, read from a probe in the same cascade. */
    const failureInk = () => {
      const probe = document.createElement("div");
      probe.className = "ds-chat__failure";
      chatOf(canvasElement).appendChild(probe);
      const ink = getComputedStyle(probe).color;
      probe.remove();
      return ink;
    };
    const expectFailed = async (button: HTMLElement) => {
      const note = q(canvasElement, ".ds-chat__copy-failed");
      await expect(note).toHaveTextContent(c.copyFailed);
      await waitFor(() => expect(statusOf(canvasElement)).toHaveTextContent(c.copyFailed));
      await expect(canvasElement).not.toHaveTextContent("NotAllowedError");
      await expect(hasTick(button)).toBe(false);
      await expect(hasCopyGlyph(button)).toBe(true);
      await expect(note.querySelector(".ds-chat__mark svg")).not.toBeNull();
      await expect(getComputedStyle(note).color).toBe(failureInk());
      await expect(q(canvasElement, ".ds-chat__meta").lastElementChild).toBe(note);
      await expect(box(note).top).toBeGreaterThanOrEqual(box(button).bottom - 0.5);
      await expect(inside(box(note), box(chatOf(canvasElement)))).toBe(true);
      await expect(canvasElement.querySelector(".ds-chat__copied")).toBeNull();
    };
    await withClipboard("reject", async (clip) => {
      await ask(canvas, chatFixtures.question, c.input);
      await replied(canvas, m.taskBar.basisRules);
      const button = copyButtons(canvas, c.copy)[0] as HTMLElement;
      await userEvent.click(button);
      await waitFor(() =>
        expect(canvasElement.querySelector(".ds-chat__copy-failed")).not.toBeNull(),
      );
      await expectFailed(button);
      await expect(button).toHaveFocus();
      // On its own line at every width, also where the sentence would fit beside the button.
      const frame = chatOf(canvasElement).parentElement as HTMLElement;
      frame.style.width = "1100px";
      await settled();
      await expect(box(chatOf(canvasElement)).width).toBeGreaterThan(900);
      await expectFailed(button);
      frame.style.width = "";
      // The failure does not clear on a timer: it is still there after the copied note's two seconds.
      await new Promise((resolve) => setTimeout(resolve, 2300));
      await expectFailed(button);
      // The failure stays until the next press; a good write replaces it at once.
      clip.stub.mode = "resolve";
      await userEvent.click(button);
      await waitFor(() => expect(hasTick(button)).toBe(true));
      await expect(canvasElement.querySelector(".ds-chat__copy-failed")).toBeNull();
      // Row 6: no clipboard in the page is the same failure.
      clip.missing();
      await userEvent.click(button);
      await waitFor(() =>
        expect(canvasElement.querySelector(".ds-chat__copy-failed")).not.toBeNull(),
      );
      await expectFailed(button);
    });
  },
};

/**
 * Every settled press is announced once in the polite status region, also when its text equals the
 * text already there: a second copy inside 2000 ms, and a retry after a failure (ORV-217 copy-status-1).
 * A MutationObserver records each text the region holds; two results with the same words need two
 * writes of those words, so a screen reader hears both.
 */
export const CopyAnnouncesEachPress: Story = {
  args: { onAsk: fn(chatFixtures.host(chatFixtures.replyLines, "rules", { steps: 2, ms: 10 })) },
  play: async ({ canvasElement, globals }) => {
    const m = catalogOf(globals);
    const c = m.chat;
    const canvas = within(canvasElement);
    const region = statusOf(canvasElement);
    const seen: string[] = [];
    const observer = new MutationObserver(() => seen.push(region.textContent ?? ""));
    const times = (text: string) => seen.filter((t) => t === text).length;
    await withClipboard("resolve", async (clip) => {
      await ask(canvas, chatFixtures.question, c.input);
      await replied(canvas, m.taskBar.basisRules);
      const button = copyButtons(canvas, c.copy)[0] as HTMLElement;
      observer.observe(region, { childList: true, characterData: true, subtree: true });
      try {
        // Two good copies in a row, well inside the 2000 ms note: the words are written twice.
        await userEvent.click(button);
        await waitFor(() => expect(times(c.copied)).toBe(1));
        await userEvent.click(button);
        await waitFor(() => expect(times(c.copied)).toBe(2));
        await expect(region).toHaveTextContent(c.copied);
        // A failure never clears on a timer, so every retry fails with the same words again.
        clip.stub.mode = "reject";
        await userEvent.click(button);
        await waitFor(() => expect(times(c.copyFailed)).toBe(1));
        await userEvent.click(button);
        await waitFor(() => expect(times(c.copyFailed)).toBe(2));
        await expect(region).toHaveTextContent(c.copyFailed);
        await expect(clip.writes).toHaveLength(4);
      } finally {
        observer.disconnect();
      }
    });
  },
};

/** The host for `CopyStates`: the first character of the question picks the outcome. */
const copyStatesHost =
  (hold: ChatHost): ChatHost =>
  (request, signal) => {
    const kind = request.text.charAt(0);
    if (kind === "1") return chatFixtures.hostHold(chatFixtures.reply)(request, signal);
    if (kind === "2") return chatFixtures.hostFail()(request, signal);
    if (kind === "3") return chatFixtures.hostBlank(request, signal);
    return hold(request, signal);
  };

/** Copy is for a finished reply with text: not stopped, failed, streaming or empty (ORV-217 rows 7, 21 and 22). */
export const CopyStates: Story = {
  render: (args) => {
    const latch = chatFixtures.hostLatch(chatFixtures.reply);
    (window as unknown as { __latch: () => void }).__latch = latch.release;
    return (
      <Frame size="sheet">
        <CanvasChat {...args} onAsk={copyStatesHost(latch.host)} />
      </Frame>
    );
  },
  play: async ({ canvasElement, globals }) => {
    const m = catalogOf(globals);
    const c = m.chat;
    const canvas = within(canvasElement);
    await ask(canvas, "1 หยุดกลางคัน", c.input);
    const stop = await canvas.findByRole("button", { name: c.stop });
    await pressable();
    await userEvent.click(stop);
    await waitFor(() => expect(canvas.queryByRole("button", { name: c.stop })).toBeNull());
    await ask(canvas, "2 ล้มเหลว", c.input);
    await waitFor(() =>
      expect(canvas.getAllByText(c.failed, { selector: ".ds-chat__failure p" })).toHaveLength(1),
    );
    await ask(canvas, "3 ตอบว่าง", c.input);
    await waitFor(() => expect(canvas.getAllByText(c.you)).toHaveLength(3));
    await waitFor(() => expect(canvasElement.querySelectorAll(".ds-chat__basis")).toHaveLength(2));
    await ask(canvas, "4 กำลังตอบ", c.input);
    await canvas.findByRole("button", { name: c.stop });
    // Stopped, failed, empty done and streaming: no Copy on any.
    await expect(copyButtons(canvas, c.copy)).toHaveLength(0);
    // Row 22: the basis word and the stopped word read as two items, 12 px apart.
    const stopped = q(canvasElement, ".ds-chat__stopped");
    const basis = q(stopped.closest(".ds-chat__meta") as HTMLElement, ".ds-chat__basis");
    near(box(stopped).left - box(basis).right, 12);
    (window as unknown as { __latch: () => void }).__latch();
    await waitFor(() => expect(copyButtons(canvas, c.copy)).toHaveLength(1));
    // The empty done reply added none; the one that shows is the last exchange's.
    const exchanges = [...canvasElement.querySelectorAll<HTMLElement>(".ds-chat__exchange")];
    await expect(exchanges).toHaveLength(4);
    await expect(exchanges[2]?.getAttribute("data-state")).toBe("done");
    await expect(exchanges[2]?.querySelector(".ds-button")).toBeNull();
    await expect(exchanges[3]?.querySelector(".ds-button")).not.toBeNull();
  },
};

/** A reply that holds markup is copied as the same characters: no HTML, no item write (ORV-217 row 8). */
export const CopyMarkup: Story = {
  args: { onAsk: fn(chatFixtures.host("<b>ตัวหนา</b> ในคำตอบ", "rules", { steps: 2, ms: 10 })) },
  play: async ({ canvasElement, globals }) => {
    const m = catalogOf(globals);
    const c = m.chat;
    const canvas = within(canvasElement);
    await withClipboard("resolve", async (clip) => {
      await ask(canvas, chatFixtures.question, c.input);
      await replied(canvas, m.taskBar.basisRules);
      await expect(q(canvasElement, ".ds-chat__reply .ds-chat__text").textContent).toBe(
        "<b>ตัวหนา</b> ในคำตอบ",
      );
      await expect(canvasElement.querySelector(".ds-chat__reply b")).toBeNull();
      await userEvent.click(copyButtons(canvas, c.copy)[0] as HTMLElement);
      await waitFor(() => expect(clip.writes).toHaveLength(1));
      await expect(clip.writes[0]).toBe("<b>ตัวหนา</b> ในคำตอบ");
      await expect(clip.stub.write).not.toHaveBeenCalled();
      await expect(clip.stub.readText).not.toHaveBeenCalled();
    });
  },
};

/** Copy in English: the name starts with the visible word, and the result reads in English (ORV-217 row 9). */
export const CopyInEnglish: Story = {
  args: {
    basis: "mock",
    onAsk: fn(chatFixtures.host(chatFixtures.replyEn, "mock", { steps: 2, ms: 10 })),
  },
  decorators: [(Story) => <LocaleProvider locale="en">{Story()}</LocaleProvider>],
  play: async ({ canvasElement }) => {
    const en = messagesFor("en");
    const canvas = within(canvasElement);
    await withClipboard("resolve", async (clip) => {
      await ask(canvas, chatFixtures.questionEn, en.chat.input);
      await replied(canvas, en.taskBar.basisMock);
      const button = canvas.getByRole("button", {
        name: "Copy reply on Summarise the brand node",
      });
      await expect(button).toHaveTextContent("Copy");
      await userEvent.click(button);
      await waitFor(() => expect(statusOf(canvasElement)).toHaveTextContent("Reply copied"));
      await expect(clip.writes).toEqual([chatFixtures.replyEn]);
      await expect(q(canvasElement, ".ds-chat__copied")).toHaveTextContent("Reply copied");
    });
  },
};

/**
 * The chat on a board at the 240 px panel, with the jump button: the row wraps with Copy on line 1
 * and the jump on line 2, its glyph on the basis word's edge; the note comes last and moves nothing
 * (ORV-217 row 23). Fixture host, replies by rules.
 */
export const CopyOnBoard: Story = {
  render: (args) => <BoardChat selected="brief" args={args} size="min" />,
  play: async ({ canvasElement, globals }) => {
    const m = catalogOf(globals);
    const c = m.chat;
    const canvas = within(canvasElement);
    await withClipboard("resolve", async () => {
      await waitFor(() => expect(nodeEl(canvasElement, "brief")).toBeTruthy());
      await ask(canvas, chatFixtures.question, c.input);
      const jump = await canvas.findByRole("button", {
        name: fill(c.jumpLabel, { topic: chatFixtures.question }),
      });
      await replied(canvas, m.taskBar.basisRules);
      const copy = canvas.getByRole("button", {
        name: fill(c.copyLabel, { topic: chatFixtures.question }),
      });
      const basis = box(q(canvasElement, ".ds-chat__basis"));
      near(box(copy).left - basis.right, 4);
      await expect(box(jump).top).toBeGreaterThanOrEqual(box(copy).bottom - 0.5);
      // The button's 1 px transparent border sits between its box and its glyph: the glyph is 1 px in.
      near(box(q(jump, "svg")).left, basis.left, 1);
      const before = box(jump);
      await userEvent.click(copy);
      await waitFor(() => expect(canvasElement.querySelector(".ds-chat__copied")).not.toBeNull());
      const after = box(jump);
      for (const edge of ["left", "top", "right", "bottom"] as const) {
        near(after[edge], before[edge]);
      }
      const note = q(canvasElement, ".ds-chat__copied");
      await expect(q(canvasElement, ".ds-chat__meta").lastElementChild).toBe(note);
      await expect(inside(box(note), box(chatOf(canvasElement)))).toBe(true);
    });
  },
};

/** The frame of `BackToLatest`: 360 by 480, so five exchanges overflow the transcript. */
function LatestFrame({ children }: { children: ReactNode }) {
  return (
    <div style={{ height: 480 }} className="w-[360px] max-w-full">
      {children}
    </div>
  );
}

/** Five quick replies, then a sixth that yields one snapshot per `__next()` call (ORV-217 rows 10 to 16). */
function PacedChat({ args }: { args: Parameters<typeof CanvasChat>[0] }) {
  const [paced] = useState(() => chatFixtures.hostPaced(chatFixtures.replyLines));
  (window as unknown as { __next: () => void }).__next = paced.next;
  const quick = chatFixtures.host(chatFixtures.reply, "rules", { steps: 2, ms: 10 });
  const onAsk = (request: ChatRequest, signal: AbortSignal) =>
    request.text.startsWith("6") ? paced.host(request, signal) : quick(request, signal);
  return (
    <LatestFrame>
      <CanvasChat {...args} onAsk={onAsk} />
    </LatestFrame>
  );
}

const next = () => (window as unknown as { __next: () => void }).__next();

/** Sets the scroll position and waits for the scroll event the chat listens to. */
async function scrollViewport(el: HTMLElement, top: number) {
  const scrolled = new Promise<void>((resolve) =>
    el.addEventListener("scroll", () => resolve(), { once: true }),
  );
  el.scrollTop = top;
  await scrolled;
  await settled();
}
const latestWrapper = (root: HTMLElement) => root.querySelector<HTMLElement>(".ds-chat__latest");
const distanceToEnd = (el: HTMLElement) => el.scrollHeight - el.scrollTop - el.clientHeight;

/** Five finished exchanges and a sixth streaming; the reader is then scrolled to the top. */
async function awayFromEnd(canvasElement: HTMLElement, c: ReturnType<typeof catalogOf>["chat"]) {
  const canvas = within(canvasElement);
  for (const [i, question] of ["1 หนึ่ง", "2 สอง", "3 สาม", "4 สี่", "5 ห้า"].entries()) {
    await ask(canvas, question, c.input);
    await waitFor(() => expect(canvas.getAllByText(c.you)).toHaveLength(i + 1));
    await waitFor(() => expect(canvas.queryByRole("button", { name: c.stop })).toBeNull());
    // New text that arrives while the reader is at the end never shows the button.
    await settled();
    await expect(canvasElement.querySelector(".ds-chat__latest")).toBeNull();
  }
  await ask(canvas, "6 หก", c.input);
  await canvas.findByRole("button", { name: c.stop });
  const viewport = viewportOf(canvasElement);
  await expect(viewport.scrollHeight).toBeGreaterThan(viewport.clientHeight);
  await waitFor(() => expect(distanceToEnd(viewport)).toBeLessThanOrEqual(32));
  await scrollViewport(viewport, 0);
  return viewport;
}

/**
 * Back to latest: it shows only when the reader is away from the end and new text arrives, floats
 * over the foot of the transcript without moving the composer, jumps at once, and leaves nothing
 * in the DOM when hidden (ORV-217 rows 10 to 15 and 24). Fixture host, replies by rules.
 */
export const BackToLatest: Story = {
  render: (args) => <PacedChat args={args} />,
  play: async ({ canvasElement, globals }) => {
    const c = catalogOf(globals).chat;
    const canvas = within(canvasElement);
    const viewport = await awayFromEnd(canvasElement, c);
    const composer = q(canvasElement, ".ds-chat__composer");
    const composerTop = box(composer).top;
    // Row 10: away from the end with nothing new, there is no button and no wrapper.
    await expect(canvas.queryByRole("button", { name: c.toLatest, hidden: true })).toBeNull();
    await expect(canvasElement.querySelector(".ds-chat__latest")).toBeNull();
    const statusBefore = statusOf(canvasElement).textContent;
    next();
    const button = await canvas.findByRole("button", { name: c.toLatest });
    await expect(canvas.getByRole("button", { name: c.toLatest })).toBe(button);
    await expect(button.querySelector("svg.lucide-chevron-down")).not.toBeNull();
    await expect(button).toHaveAttribute("data-variant", "secondary");
    near(box(composer).top, composerTop);
    const scroll = box(q(canvasElement, ".ds-chat__scroll"));
    await expect(inside(box(button), scroll)).toBe(true);
    near((box(button).left + box(button).right) / 2, (scroll.left + scroll.right) / 2, 1);
    // Row 24: 16 px above the composer, a shadow in the button's shape, no motion.
    const wrapper = latestWrapper(canvasElement) as HTMLElement;
    near(composerTop - box(button).bottom, 16);
    await expect(getComputedStyle(wrapper).boxShadow).not.toBe("none");
    await expect(getComputedStyle(wrapper).borderRadius).toBe(
      getComputedStyle(button).borderRadius,
    );
    await expect(getComputedStyle(wrapper).transitionDuration).toBe("0s");
    await expect(getComputedStyle(wrapper).animationName).toBe("none");
    // The button paints over the transcript: the point at its centre is the button.
    const centre = {
      x: (box(button).left + box(button).right) / 2,
      y: (box(button).top + box(button).bottom) / 2,
    };
    await expect(button.contains(document.elementFromPoint(centre.x, centre.y))).toBe(true);
    // Row 15: the button announces nothing; the reply's live region is as it was.
    await expect(wrapper.querySelectorAll("[aria-live], [role='status']")).toHaveLength(0);
    await expect(wrapper).not.toHaveAttribute("aria-live");
    await expect(statusOf(canvasElement).textContent).toBe(statusBefore);
    const live = canvasElement.querySelector(".ds-chat [aria-live='polite']") as HTMLElement;
    await expect(live).toHaveAttribute("aria-busy", "true");
    // Row 14: Tab from the end of the transcript reaches the button, then the textarea.
    const inTranscript = copyButtons(canvas, catalogOf(globals).chat.copy).at(-1) as HTMLElement;
    inTranscript.focus({ preventScroll: true });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.tab();
    await expect(input(canvas, c.input)).toHaveFocus();
    // Row 11: a press jumps to the end at once (no frame awaited), hides the button, focuses the textarea.
    button.focus();
    button.click();
    await expect(distanceToEnd(viewport)).toBeLessThanOrEqual(32);
    await expect(canvasElement.querySelector(".ds-chat__latest")).toBeNull();
    await expect(canvas.queryByRole("button", { name: c.toLatest, hidden: true })).toBeNull();
    await expect(input(canvas, c.input)).toHaveFocus();
    await expect(document.body).not.toHaveFocus();
    // Row 12: shown again, the reader scrolls back to the end by hand: the button goes, Tab skips it.
    await scrollViewport(viewport, 0);
    next();
    await canvas.findByRole("button", { name: c.toLatest });
    await scrollViewport(viewport, viewport.scrollHeight);
    await waitFor(() => expect(canvasElement.querySelector(".ds-chat__latest")).toBeNull());
    const lastCopy = copyButtons(canvas, c.copy).at(-1) as HTMLElement;
    lastCopy.focus({ preventScroll: true });
    await userEvent.tab();
    await expect(input(canvas, c.input)).toHaveFocus();
    // Row 13: shown once more, the reply ends and a new message is sent: the button goes and the view follows.
    await scrollViewport(viewport, 0);
    next();
    await waitFor(() => expect(copyButtons(canvas, c.copy)).toHaveLength(6));
    await canvas.findByRole("button", { name: c.toLatest });
    await ask(canvas, "7 เจ็ด", c.input);
    await waitFor(() => expect(canvasElement.querySelector(".ds-chat__latest")).toBeNull());
    await waitFor(() => expect(canvas.getAllByText(c.you)).toHaveLength(7));
    await waitFor(() => expect(distanceToEnd(viewport)).toBeLessThanOrEqual(32));
  },
};

/** Back to latest in English: the button reads "Go to latest" and is shown only after new text (ORV-217 row 16). */
export const BackToLatestInEnglish: Story = {
  decorators: [(Story) => <LocaleProvider locale="en">{Story()}</LocaleProvider>],
  render: (args) => <PacedChat args={args} />,
  play: async ({ canvasElement }) => {
    const c = messagesFor("en").chat;
    const canvas = within(canvasElement);
    await awayFromEnd(canvasElement, c);
    await expect(canvasElement.querySelector(".ds-chat__latest")).toBeNull();
    next();
    const button = await canvas.findByRole("button", { name: "Go to latest" });
    await expect(button).toHaveTextContent("Go to latest");
  },
};

const optionsOf = (canvas: ReturnType<typeof within>) =>
  within(canvas.getByRole("listbox")).getAllByRole("option");
const chipsOf = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>(".ds-chat__chip .ds-tag__label")].map(
    (el) => el.textContent,
  );
const edgesTo = (root: HTMLElement, id: string) =>
  [...root.querySelectorAll<HTMLElement>(".react-flow__edge")].filter((e) =>
    (e.dataset.id ?? "").includes(`:${id}:`),
  );

/**
 * Mentions (ORV-105 rows 18 to 21, ORV-107): typing "@" opens "โหนดบนบอร์ด" above the box, full
 * width, with every node by title and kind word; more text narrows it, arrows move, Enter picks
 * and turns the "@query" into the node title and a space, Escape closes the list only. The Mention button opens
 * the same list. Chips are neutral tags with a remove; a repeat adds nothing. Sending passes the
 * ids in pick order and the transcript lists them; the reply (rules) is linked once to each
 * mentioned node and to the node selected alone. Nothing is read from the nodes.
 */
export const Mentions: Story = {
  args: { onMentionsChange: fn() },
  render: (args) => <BoardChat selected="brief" args={args} />,
  play: async ({ canvasElement, args, globals }) => {
    const m = catalogOf(globals);
    const c = m.chat;
    const kindWord = pick(CANVAS_WORDS.node["input-block"], localeOf(globals));
    const canvas = within(canvasElement);
    await waitFor(() => expect(nodeEl(canvasElement, "brief")).toHaveClass("selected"));
    const field = input(canvas, c.input);
    const chat = box(chatOf(canvasElement));
    // Row 20: the Mention button is round, icon-only and leads the inner row; focus shows its name in a tooltip.
    const mention = canvas.getByRole("button", { name: c.mention });
    await expect(mention.textContent).toBe("");
    mention.focus();
    await waitFor(() =>
      expect(document.body.querySelector(".ds-tooltip")).toHaveTextContent(c.mention),
    );
    // Row 18: "@" at the start opens the list above the box, exactly the box's width.
    await expect(canvas.queryByRole("listbox")).toBeNull();
    await userEvent.click(field);
    await expect(field).toHaveAttribute("role", "combobox");
    await expect(field).toHaveAttribute("aria-expanded", "false");
    await userEvent.type(field, "@");
    await expect(field).toHaveAttribute("aria-expanded", "true");
    const list = canvas.getByRole("listbox", { name: c.mentionList });
    await expect(optionsOf(canvas)).toHaveLength(BOARD.nodes.length);
    await expect(optionsOf(canvas)[0]).toHaveTextContent("บรีฟ");
    await expect(optionsOf(canvas)[0]).toHaveTextContent(kindWord);
    const picker = list.parentElement as HTMLElement;
    const composer = box(q(canvasElement, ".ds-chat__box"));
    near(composer.top - box(picker).bottom, 8);
    await expect(box(picker).left).toBeCloseTo(composer.left, 0);
    await expect(box(picker).width).toBeCloseTo(composer.width, 0);
    await expect(box(picker).height).toBeLessThanOrEqual(240 + 1);
    await expect(inside(box(picker), chat)).toBe(true);
    await expect(field).toHaveAttribute("aria-controls", list.id);
    await expect(field).toHaveAttribute("aria-activedescendant", optionsOf(canvas)[0]?.id);
    await userEvent.keyboard("{ArrowDown}");
    await expect(field).toHaveAttribute("aria-activedescendant", optionsOf(canvas)[1]?.id);
    await userEvent.keyboard("{ArrowUp}{ArrowUp}");
    await expect(field).toHaveAttribute(
      "aria-activedescendant",
      optionsOf(canvas).at(-1)?.id as string,
    );
    // The list narrows by text; a miss says so.
    await userEvent.keyboard("{Backspace}");
    await userEvent.type(field, "@");
    await userEvent.type(field, "zz");
    await expect(canvas.getByText(fill(c.mentionNone, { query: "zz" }))).toBeVisible();
    await expect(canvas.queryByRole("listbox")).toBeNull();
    await expect(field).toHaveAttribute("aria-expanded", "false");
    // Escape closes the list only: the text stays, nothing is sent, the chat stays.
    await userEvent.keyboard("{Escape}");
    await expect(canvas.queryByText(fill(c.mentionNone, { query: "zz" }))).toBeNull();
    await expect(field).toHaveValue("@zz");
    await expect(args.onClose).not.toHaveBeenCalled();
    await userEvent.clear(field);
    // Row 19: picking turns "@query" into the title and a space and adds a chip; Enter during IME composition never picks.
    await userEvent.type(field, "@โล");
    await expect(optionsOf(canvas)).toHaveLength(1);
    await expect(field).toHaveAttribute("aria-expanded", "true");
    await userEvent.keyboard("{Escape}");
    await expect(field).toHaveAttribute("aria-expanded", "false");
    await userEvent.clear(field);
    await userEvent.type(field, "@โล");
    field.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    field.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        isComposing: true,
        bubbles: true,
        cancelable: true,
      }),
    );
    await expect(chipsOf(canvasElement)).toEqual([]);
    await expect(canvas.getByRole("listbox")).toBeVisible();
    field.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 20));
    await userEvent.keyboard("{Enter}");
    await expect(field).toHaveValue("โลโก้ ");
    await expect(canvas.queryByRole("listbox")).toBeNull();
    await expect(field).toHaveAttribute("aria-expanded", "false");
    await expect(args.onAsk).not.toHaveBeenCalled();
    await expect(args.onMentionsChange).toHaveBeenLastCalledWith(["logo"]);
    await expect(chipsOf(canvasElement)).toEqual(["โลโก้"]);
    const chips = canvas.getByRole("list", { name: c.mentioned });
    const boxEl = box(q(canvasElement, ".ds-chat__box"));
    await expect(inside(box(chips), boxEl)).toBe(true);
    // Change 9: chips are the box's first row; the text sits 4 below them; the chip label starts one border width (1 px) after the text and the Mention icon.
    near(box(chips).top - boxEl.top, 9);
    near(box(field).top - box(chips).bottom, 4);
    const fieldPad = parseFloat(getComputedStyle(field).paddingLeft);
    near(box(q(chips, ".ds-tag__label")).left, box(field).left + fieldPad, 1.5);
    near(box(q(canvasElement, ".ds-chat__mention svg")).left, box(field).left + fieldPad, 1);
    await expect(
      canvas.getByRole("button", { name: fill(m.tag.remove, { label: "โลโก้" }) }),
    ).toBeVisible();
    // Row 20: the Mention button opens the same list; a click picks.
    await userEvent.click(canvas.getByRole("button", { name: c.mention }));
    await expect(field).toHaveFocus();
    await expect(optionsOf(canvas)).toHaveLength(BOARD.nodes.length);
    await userEvent.click(canvas.getByRole("option", { name: /โปรไฟล์ว่าที่ลูกค้า/ }));
    await expect(field).toHaveValue("โลโก้ โปรไฟล์ว่าที่ลูกค้า ");
    await expect(chipsOf(canvasElement)).toEqual(["โลโก้", "โปรไฟล์ว่าที่ลูกค้า"]);
    // The same node again adds nothing and does not fire the callback; picking the node that is
    // selected alone is a chip like any other.
    const calls = (args.onMentionsChange as ReturnType<typeof fn>).mock.calls.length;
    await userEvent.type(field, "@โล{Enter}");
    await expect(chipsOf(canvasElement)).toEqual(["โลโก้", "โปรไฟล์ว่าที่ลูกค้า"]);
    await expect((args.onMentionsChange as ReturnType<typeof fn>).mock.calls).toHaveLength(calls);
    await userEvent.type(field, "@บรี{Enter}");
    await expect(chipsOf(canvasElement)).toEqual(["โลโก้", "โปรไฟล์ว่าที่ลูกค้า", "บรีฟ"]);
    const valueAfterPicks = (field as HTMLTextAreaElement).value;
    await expect(valueAfterPicks).toBe("โลโก้ โปรไฟล์ว่าที่ลูกค้า โลโก้ บรีฟ ");
    // Removing a chip does not edit the text.
    await userEvent.click(
      canvas.getByRole("button", { name: fill(m.tag.remove, { label: "บรีฟ" }) }),
    );
    await expect(chipsOf(canvasElement)).toEqual(["โลโก้", "โปรไฟล์ว่าที่ลูกค้า"]);
    await expect(field).toHaveValue(valueAfterPicks);
    await userEvent.type(field, "@บรี{Enter}");
    await expect(chipsOf(canvasElement)).toEqual(["โลโก้", "โปรไฟล์ว่าที่ลูกค้า", "บรีฟ"]);
    // Row 21: sending passes the ids in pick order; the question lists them; one edge per source.
    await userEvent.clear(field);
    await userEvent.type(field, `${chatFixtures.question}{Enter}`);
    await expect(args.onAsk).toHaveBeenCalledTimes(1);
    await expect((args.onAsk as ReturnType<typeof fn>).mock.calls[0]?.[0]).toEqual({
      text: chatFixtures.question,
      mentions: ["logo", "profile", "brief"],
      contextNodeId: "brief",
    });
    await expect(canvasElement.querySelector(".ds-chat__refs")).toHaveTextContent(
      fill(c.mentionedLine, {
        label: c.mentioned,
        titles: ["โลโก้", "โปรไฟล์ว่าที่ลูกค้า", "บรีฟ"].join(c.listSeparator),
      }),
    );
    await waitFor(() => expect(nodeEl(canvasElement, "reply-1")).toBeTruthy());
    await waitFor(() => expect(edgesTo(canvasElement, "reply-1")).toHaveLength(3));
    for (const source of ["brief", "logo", "profile"]) {
      await expect(
        edgesTo(canvasElement, "reply-1").filter((e) => e.dataset.id?.startsWith(`e:${source}:`)),
      ).toHaveLength(1);
    }
    await expect(nodesMet(canvasElement, nodeEl(canvasElement, "reply-1"))).toEqual([]);
    // The chips stay for the next question; removing one drops it from the row.
    await userEvent.click(
      canvas.getByRole("button", { name: fill(m.tag.remove, { label: "โลโก้" }) }),
    );
    await expect(chipsOf(canvasElement)).toEqual(["โปรไฟล์ว่าที่ลูกค้า", "บรีฟ"]);
    await expect(args.onMentionsChange).toHaveBeenLastCalledWith(["profile", "brief"]);
  },
};

/**
 * The shell side of the context menu (ORV-105 row 20): "อ้างถึง node นี้ใน prompt" on a node
 * reaches the board's shell through onCommand("node.mention", { nodeId }) and the shell adds the
 * id to the controlled mentions, so the chip appears. Fixture host, replies by rules.
 */
export const MentionFromMenu: Story = {
  args: { onMentionsChange: fn() },
  render: (args) => <BoardChat args={args} controlled />,
  play: async ({ canvasElement, args, globals }) => {
    const m = catalogOf(globals);
    const mentionItem = pick(commandById("node.mention").label, localeOf(globals));
    const canvas = within(canvasElement);
    await waitFor(() => expect(nodeEl(canvasElement, "logo")).toBeTruthy());
    await waitFor(() =>
      expect(canvasElement.querySelectorAll(".react-flow__edge")).toHaveLength(BOARD.edges.length),
    );
    await userEvent.pointer({ keys: "[MouseRight]", target: nodeEl(canvasElement, "logo") });
    const menu = await within(document.body).findByRole("menu");
    await userEvent.click(within(menu).getByRole("menuitem", { name: mentionItem }));
    await waitFor(() => expect(chipsOf(canvasElement)).toEqual(["โลโก้"]));
    // A second use adds a second chip; the same node twice adds none. The shell owns the list.
    await userEvent.pointer({ keys: "[MouseRight]", target: nodeEl(canvasElement, "palette") });
    await userEvent.click(
      within(await within(document.body).findByRole("menu")).getByRole("menuitem", {
        name: mentionItem,
      }),
    );
    await waitFor(() => expect(chipsOf(canvasElement)).toHaveLength(2));
    await userEvent.pointer({ keys: "[MouseRight]", target: nodeEl(canvasElement, "logo") });
    await userEvent.click(
      within(await within(document.body).findByRole("menu")).getByRole("menuitem", {
        name: mentionItem,
      }),
    );
    await expect(chipsOf(canvasElement)).toHaveLength(2);
    // A pick through the chat's own picker calls the callback; a shell add does not.
    await expect(args.onMentionsChange).not.toHaveBeenCalled();
    await userEvent.click(
      canvas.getByRole("button", { name: fill(m.tag.remove, { label: "โลโก้" }) }),
    );
    await expect(args.onMentionsChange).toHaveBeenCalledTimes(1);
    await expect(chipsOf(canvasElement)).toHaveLength(1);
  },
};

/**
 * A mentioned node deleted from the board (ORV-105 row 22): its chip keeps the title on one line and "{title} ไม่อยู่บนบอร์ดแล้ว" shows under the chip row
 * beside a caution mark, keeps its ink and has no strikethrough, the callback is not fired, and
 * the next request leaves its id out. The chip stays until the person removes it. Fixture host,
 * replies by rules.
 */
export const MentionGone: Story = {
  args: { defaultMentions: ["logo", "palette"], onMentionsChange: fn() },
  render: (args) => <BoardChat args={args} />,
  play: async ({ canvasElement, args, globals }) => {
    const m = catalogOf(globals);
    const c = m.chat;
    const canvas = within(canvasElement);
    await waitFor(() => expect(nodeEl(canvasElement, "logo")).toBeTruthy());
    await expect(chipsOf(canvasElement)).toEqual(["โลโก้", fixtures.mixed]);
    await userEvent.click(nodeEl(canvasElement, "logo"));
    await waitFor(() => expect(nodeEl(canvasElement, "logo")).toHaveClass("selected"));
    await userEvent.keyboard("{Delete}");
    await waitFor(() => expect(nodeEl(canvasElement, "logo")).toBeNull());
    await waitFor(() => expect(chipsOf(canvasElement)).toEqual(["โลโก้", fixtures.mixed]));
    const gone = canvasElement.querySelector<HTMLElement>(
      ".ds-chat__chip[data-gone]",
    ) as HTMLElement;
    await expect(gone.querySelector(".ds-chat__gone-mark svg")).not.toBeNull();
    await expect(inside(box(gone), box(chatOf(canvasElement)))).toBe(true);
    const label = gone.querySelector(".ds-tag__label") as HTMLElement;
    await expect(getComputedStyle(label).textDecorationLine).toBe("none");
    await expect(getComputedStyle(label).color).toBe(
      getComputedStyle(
        canvasElement.querySelector(".ds-chat__chip:not([data-gone]) .ds-tag__label") as Element,
      ).color,
    );
    await expect(args.onMentionsChange).not.toHaveBeenCalled();
    await userEvent.type(input(canvas, c.input), `${chatFixtures.question}{Enter}`);
    await expect((args.onAsk as ReturnType<typeof fn>).mock.calls[0]?.[0]).toMatchObject({
      mentions: ["palette"],
    });
    await expect(canvasElement.querySelector(".ds-chat__refs")).toHaveTextContent(
      fill(c.mentionedLine, { label: c.mentioned, titles: fixtures.mixed }),
    );
    await expect(chipsOf(canvasElement)).toHaveLength(2);
    await userEvent.click(
      canvas.getByRole("button", {
        name: fill(m.tag.remove, { label: fill(c.mentionGone, { title: "โลโก้" }) }),
      }),
    );
    await expect(chipsOf(canvasElement)).toEqual([fixtures.mixed]);
    await expect(args.onMentionsChange).toHaveBeenCalledWith(["palette"]);
  },
};

/**
 * A gone chip at one width, locale and mode: one line like every chip, the title truncated with an
 * ellipsis, the explanation whole under the chip row (ORV-107 v1.6). Fixture host, replies by rules.
 */
function goneStory(
  size: "min" | "panel",
  locale: "th" | "en",
  mode: "light" | "dark",
  words: string,
): Story {
  return {
    args: { defaultMentions: ["palette", "logo"] },
    decorators: [
      (Story) => (
        <DesignProfileBoundary mode={mode}>
          <LocaleProvider locale={locale}>{Story()}</LocaleProvider>
        </DesignProfileBoundary>
      ),
    ],
    render: (args) => <BoardChat args={args} size={size} />,
    play: async ({ canvasElement, args }) => {
      await waitFor(() => expect(nodeEl(canvasElement, "palette")).toBeTruthy());
      await userEvent.click(nodeEl(canvasElement, "palette"));
      await userEvent.keyboard("{Delete}");
      await waitFor(() =>
        expect(canvasElement.querySelector(".ds-chat__chip[data-gone]")).not.toBeNull(),
      );
      await expectGoneChip(canvasElement, words, fixtures.mixed);
      if (size === "min") {
        const label = q(canvasElement, ".ds-chat__chip[data-gone] .ds-tag__label");
        await expect(label.scrollWidth).toBeGreaterThan(label.clientWidth);
      }
      const canvas = within(canvasElement);
      await userEvent.type(
        input(canvas, locale === "th" ? undefined : "Message to the engine"),
        `${chatFixtures.question}{Enter}`,
      );
      await expect((args.onAsk as ReturnType<typeof fn>).mock.calls[0]?.[0]).toMatchObject({
        mentions: ["logo"],
      });
    },
  };
}
const GONE_TH = "ไม่อยู่บนบอร์ดแล้ว";
const GONE_EN = "is no longer on the board";

export const MentionGoneNarrow: Story = goneStory("min", "th", "light", GONE_TH);
export const MentionGoneNarrowDark: Story = goneStory("min", "th", "dark", GONE_TH);
export const MentionGoneNarrowEnglish: Story = goneStory("min", "en", "light", GONE_EN);
export const MentionGoneNarrowEnglishDark: Story = goneStory("min", "en", "dark", GONE_EN);
export const MentionGonePanel: Story = goneStory("panel", "th", "light", GONE_TH);
export const MentionGonePanelDark: Story = goneStory("panel", "th", "dark", GONE_TH);
export const MentionGonePanelEnglish: Story = goneStory("panel", "en", "light", GONE_EN);
export const MentionGonePanelEnglishDark: Story = goneStory("panel", "en", "dark", GONE_EN);

/**
 * Outside a board there is no node to pick: no Mention button, and "@" is a plain character.
 * Fixture host, replies by rules.
 */
export const NoBoardNoMention: Story = {
  play: async ({ canvasElement, args, globals }) => {
    const c = catalogOf(globals).chat;
    const canvas = within(canvasElement);
    await userEvent.type(input(canvas, c.input), "@บ");
    await expect(canvas.queryByRole("button", { name: c.mention })).toBeNull();
    await expect(canvas.queryByRole("listbox")).toBeNull();
    await expect(input(canvas, c.input)).toHaveValue("@บ");
    await userEvent.keyboard("{Enter}");
    await expect((args.onAsk as ReturnType<typeof fn>).mock.calls[0]?.[0]).toEqual({
      text: "@บ",
      mentions: [],
    });
  },
};

/** The picker and the chips in English, from the catalog; fixture host, replies by rules. */
export const MentionsEnglish: Story = {
  args: { defaultMentions: ["logo"] },
  decorators: [(Story) => <LocaleProvider locale="en">{Story()}</LocaleProvider>],
  render: (args) => <BoardChat args={args} size="min" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(nodeEl(canvasElement, "logo")).toBeTruthy());
    const field = canvas.getByRole("combobox", { name: "Message to the engine" });
    await expect(canvas.getByRole("list", { name: "Mentioned nodes" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Mention a node" }));
    await expect(canvas.getByRole("listbox", { name: "Nodes on the board" })).toBeVisible();
    await userEvent.type(field, "qq");
    await expect(canvas.getByText('No node named "qq"')).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await userEvent.clear(field);
    await userEvent.click(nodeEl(canvasElement, "logo"));
    await userEvent.keyboard("{Delete}");
    await waitFor(() => expect(chipsOf(canvasElement)).toEqual(["โลโก้"]));
    await expect(
      canvas.getByRole("button", { name: "Remove โลโก้ is no longer on the board" }),
    ).toBeVisible();
    // A pick puts the node title and a space in the text, in English too.
    await userEvent.type(field, "@บรี{Enter}");
    await expect(field).toHaveValue("บรีฟ ");
    // Change 6 at 240: after a reply the Jump may take a second meta line, but the basis word stays
    // on the first one and nothing in the meta row overflows.
    await userEvent.clear(field);
    await userEvent.type(field, `${chatFixtures.questionEn}{Enter}`);
    const jump = await canvas.findByRole("button", { name: /^Go to reply node/ });
    const meta = q(canvasElement, ".ds-chat__meta");
    const basis = q(canvasElement, ".ds-chat__basis");
    await expect(meta.scrollWidth).toBeLessThanOrEqual(meta.clientWidth);
    near(box(basis).top + box(basis).height / 2, box(meta).top + 16, 1);
    await expect(inside(box(jump), box(chatOf(canvasElement)))).toBe(true);
    await expect([32, 68]).toContain(Math.round(box(meta).height));
  },
};

/**
 * The smallest chat the layout allows, 242 px wide and 380 px tall (the board's height leaves the
 * chat 356): with three chips and the picker open, the picker stays inside the chat and at the
 * composer's full width, the chips and the action buttons stay inside the composer, and the
 * picker scrolls instead of growing. Fixture host, replies by rules.
 */
export const MentionsSmallest: Story = {
  args: { defaultMentions: ["brief", "logo", "palette"] },
  render: (args) => <BoardChat args={args} height={380} fill={false} size="min" />,
  play: async ({ canvasElement, globals }) => {
    const c = catalogOf(globals).chat;
    const canvas = within(canvasElement);
    await waitFor(() => expect(nodeEl(canvasElement, "brief")).toBeTruthy());
    const field = input(canvas, c.input);
    await userEvent.type(field, "@");
    const picker = canvasElement.querySelector(".ds-chat__picker") as HTMLElement;
    const chat = box(chatOf(canvasElement));
    const composer = box(q(canvasElement, ".ds-chat__box"));
    await expect(inside(box(picker), chat)).toBe(true);
    await expect(box(picker).width).toBeCloseTo(composer.width, 0);
    await expect(box(picker).left).toBeCloseTo(composer.left, 0);
    near(composer.top - box(picker).bottom, 8);
    await expect(picker.scrollHeight).toBeGreaterThan(picker.clientHeight);
    for (const part of [".ds-chat__chips", "textarea"]) {
      await expect(inside(box(canvasElement.querySelector(part) as Element), composer)).toBe(true);
    }
    for (const button of canvasElement.querySelectorAll(".ds-chat__actions .ds-button")) {
      await expect(inside(box(button), composer)).toBe(true);
      await expect(overlap(box(button), box(field))).toBe(false);
      await expect(
        overlap(box(button), box(canvasElement.querySelector(".ds-chat__chips") as Element)),
      ).toBe(false);
    }
    await expectActions(canvasElement);
    // The chips never overlap the box or the buttons.
    await expect(
      overlap(box(canvasElement.querySelector(".ds-chat__chips") as Element), box(field)),
    ).toBe(false);
    await userEvent.keyboard("{Escape}");
    await expect(canvas.queryByRole("listbox")).toBeNull();
  },
};

/* The panel variant (ORV-369 design sections 3 to 6). ------------------------------------------ */

type PanelLang = "th" | "en";
type PanelArgs = Parameters<typeof CanvasChat>[0];

const PICKS = [null, "positioning", "audience"] as const;
const PANEL_HEIGHT = 600;
type PanelSize = { width: number; height: number };

/**
 * The chat as the board screen holds it: in a card 448 wide, `scope` and the starters following the
 * node picked. The buttons above the card stand in for the board; they are story chrome.
 */
function PanelChat({
  args,
  lang,
  scope: first = "positioning",
  width = "w-[448px]",
  size,
}: {
  args: PanelArgs;
  lang: PanelLang;
  scope?: string | null;
  width?: string;
  /** The chat's own box in px, for the plays that stand it at the panel's real sizes. */
  size?: PanelSize;
}) {
  const f = chatPanelFixtures[lang];
  const titles: Record<string, string> = f.titles;
  const [scope, setScope] = useState<string | null>(first);
  const title = (id: string) => titles[id] ?? id;
  return (
    <div className={`flex max-w-full flex-col gap-2 ${size ? "w-max" : width}`}>
      <div className="flex flex-wrap gap-2">
        {PICKS.map((id) => (
          <Button key={id ?? "brand"} size="sm" data-pick={id ?? ""} onClick={() => setScope(id)}>
            {id === null ? messagesFor(lang).chat.aboutBrand : title(id)}
          </Button>
        ))}
      </div>
      <Card className="p-4">
        <div style={size ?? { height: PANEL_HEIGHT }}>
          <CanvasChat
            {...args}
            scope={scope}
            nodeTitle={title}
            starters={f.starters[scope === null ? "brand" : "node"]}
          />
        </div>
      </Card>
    </div>
  );
}

const pickScope = (root: HTMLElement, id: string | null) =>
  userEvent.click(q(root, `[data-pick="${id ?? ""}"]`));

interface PanelContext {
  canvasElement: HTMLElement;
  args: PanelArgs;
  lang: PanelLang;
  canvas: ReturnType<typeof within>;
  chat: HTMLElement;
  m: ReturnType<typeof messagesFor>;
  f: (typeof chatPanelFixtures)[PanelLang];
  /** Types `text` into the panel's field and sends it with Enter. */
  send: (text: string) => Promise<void>;
  field: () => HTMLTextAreaElement;
}

function panelStory(
  lang: PanelLang,
  options: {
    onAsk?: ChatHost;
    scope?: string | null;
    width?: string;
    size?: PanelSize;
    failureLine?: PanelArgs["failureLine"];
    play: (context: PanelContext) => Promise<void>;
  },
): Story {
  return {
    args: {
      variant: "panel",
      basis: "ai",
      onAsk: fn(
        options.onAsk ??
          chatPanelHost(chatPanelFixtures[lang].answer, {
            nodeIds: ["positioning", "frame", "audience"],
          }),
      ),
      onReply: fn(),
      onOpenNode: fn(),
      ...(options.failureLine ? { failureLine: options.failureLine } : {}),
    },
    decorators: [(Story) => <LocaleProvider locale={lang}>{Story()}</LocaleProvider>],
    render: (args) => (
      <PanelChat
        args={args}
        lang={lang}
        {...(options.scope !== undefined ? { scope: options.scope } : {})}
        {...(options.width ? { width: options.width } : {})}
        {...(options.size ? { size: options.size } : {})}
      />
    ),
    play: async ({ canvasElement, args }) => {
      const m = messagesFor(lang);
      const chat = chatOf(canvasElement);
      const canvas = within(chat);
      const field = () =>
        canvas.getByRole("textbox", { name: m.chat.inputAi }) as HTMLTextAreaElement;
      await options.play({
        canvasElement,
        args: args as PanelArgs,
        lang,
        canvas,
        chat,
        m,
        f: chatPanelFixtures[lang],
        field,
        send: async (text) => {
          await userEvent.type(field(), `${text}{Enter}`);
        },
      });
    },
  };
}

/** The one start edge of design section 9: answer, scope line, box and notice on the chat's own. */
async function expectOneEdge(chat: HTMLElement) {
  const edge = box(chat);
  for (const part of [".ds-chat__scope", ".ds-chat__box", ".ds-chat__notice"]) {
    near(box(q(chat, part)).left, edge.left);
  }
  near(box(q(chat, ".ds-chat__box")).right, edge.right);
  const answer = chat.querySelector(".ds-chat__reply .ds-chat__text");
  if (answer) near(box(answer).left, edge.left);
}

/** Send, or Stop, stands on the middle of the field's last line of text. */
function expectSendOnLastLine(chat: HTMLElement) {
  const field = q(chat, "textarea");
  const style = getComputedStyle(field);
  const send = box(q(chat, ".ds-chat__send"));
  near(
    send.top + send.height / 2,
    box(field).bottom - parseFloat(style.paddingBottom) - parseFloat(style.lineHeight) / 2,
  );
}

/**
 * Empty, about a node: no card and no header of its own, one line, the three starters the host gives
 * at the foot, the scope line, a 53 px field with Send beside the text, and the notice at the start
 * edge. A starter fills the field and never sends.
 */
const emptyNode = (lang: PanelLang): Story =>
  panelStory(lang, {
    play: async ({ chat, canvas, args, m, f, field, canvasElement }) => {
      const c = m.chat;
      await expect(canvas.getByRole("textbox", { name: c.inputAi })).toBeVisible();
      await expect(within(canvasElement).getByRole("region", { name: c.label })).toBe(chat);
      await expect(chat.querySelector(".ds-chat__header")).toBeNull();
      await expect(chat.querySelector(".ds-chat__close")).toBeNull();
      await expect(canvas.queryByRole("button", { name: c.mention })).toBeNull();
      const style = getComputedStyle(chat);
      await expect(style.borderTopWidth).toBe("0px");
      await expect(style.borderTopLeftRadius).toBe("0px");
      await expect(style.boxShadow).toBe("none");
      await expect(style.backgroundImage).toBe("none");
      await expect(style.backgroundColor).toBe("rgba(0, 0, 0, 0)");
      await expect(canvas.getByText(c.emptyAi)).toBeVisible();
      const starters = canvas.getByRole("list", { name: c.starters });
      await expect(
        within(starters)
          .getAllByRole("button")
          .map((b) => b.textContent),
      ).toEqual([...f.starters.node]);
      await expect(field()).toHaveAttribute("placeholder", c.placeholderAi);
      const scope = q(chat, ".ds-chat__scope");
      await expect(scope).toHaveTextContent(fill(c.scopeNode, { title: f.titles.positioning }));
      await expect(getComputedStyle(scope).fontSize).toBe("14px");
      await expect(getComputedStyle(scope).color).toBe(resolved(scope, "--cmp-chat-fg"));
      await expect(field().getAttribute("aria-describedby")?.split(" ")).toContain(scope.id);
      const notice = q(chat, ".ds-chat__notice");
      await expect(notice).toHaveTextContent(c.noticeAi);
      await expect(getComputedStyle(notice).textAlign).toBe("start");
      await expectOneEdge(chat);
      const boxEl = q(chat, ".ds-chat__box");
      const sendEl = q(chat, ".ds-chat__send");
      near(box(boxEl).height, 53, 1);
      expectSendOnLastLine(chat);
      await expect(box(field()).right).toBeLessThanOrEqual(box(sendEl).left);
      near(box(boxEl).top - box(scope).bottom, 8);
      near(box(notice).top - box(boxEl).bottom, 8);
      near(box(chat).bottom, box(notice).bottom);
      // 16 over the scope line, so it does not read as the answer's next line.
      near(box(scope).top - box(q(chat, ".ds-chat__scroll")).bottom, 16);
      await expect(getComputedStyle(q(chat, ".ds-chat__empty p")).textWrap).toBe("balance");
      await expect(box(sendEl).width).toBe(32);
      await expect(canvas.getByRole("button", { name: c.send })).toHaveAttribute(
        "aria-disabled",
        "true",
      );
      await userEvent.click(within(starters).getByRole("button", { name: f.starters.node[1] }));
      await expect(field()).toHaveValue(f.starters.node[1]);
      await expect(field()).toHaveFocus();
      await expect(args.onAsk).not.toHaveBeenCalled();
    },
  });
export const PanelEmptyNode: Story = emptyNode("th");
export const PanelEmptyNodeEnglish: Story = emptyNode("en");

/** Empty, about the whole brand; picking a node changes the line and the starters at once. */
const emptyBrand = (lang: PanelLang): Story =>
  panelStory(lang, {
    scope: null,
    play: async ({ chat, canvas, canvasElement, m, f, field }) => {
      const c = m.chat;
      const names = () =>
        within(canvas.getByRole("list", { name: c.starters }))
          .getAllByRole("button")
          .map((b) => b.textContent);
      await expect(q(chat, ".ds-chat__scope")).toHaveTextContent(c.scopeBrand);
      await expect(names()).toEqual([...f.starters.brand]);
      await pickScope(canvasElement, "audience");
      await expect(q(chat, ".ds-chat__scope")).toHaveTextContent(
        fill(c.scopeNode, { title: f.titles.audience }),
      );
      await expect(names()).toEqual([...f.starters.node]);
      await userEvent.type(field(), "ก");
      await pickScope(canvasElement, null);
      await expect(field()).toHaveValue("ก");
    },
  });
export const PanelEmptyBrand: Story = emptyBrand("th");
export const PanelEmptyBrandEnglish: Story = emptyBrand("en");

/** Before the first word: the question with its scope, only the spinner line, and Stop. */
const waiting = (lang: PanelLang): Story =>
  panelStory(lang, {
    onAsk: chatPanelHost("", { silent: true }),
    play: async ({ chat, canvas, args, m, f, field, send }) => {
      await send(f.question);
      await expect(q(chat, ".ds-chat__progress")).toHaveTextContent(m.chat.streamingAi);
      await expect(q(chat, ".ds-chat__reply .ds-chat__text").textContent).toBe("");
      await expect(chat.querySelector(".ds-chat__basis")).toBeNull();
      await expect(q(chat, ".ds-chat__about")).toHaveTextContent(
        fill(m.chat.aboutNode, { title: f.titles.positioning }),
      );
      await expect(args.onAsk).toHaveBeenCalledWith(
        { text: f.question, mentions: [], scope: "positioning" },
        expect.anything(),
      );
      await expect(canvas.getByRole("button", { name: m.chat.stop })).toBeVisible();
      await expect(field()).toHaveFocus();
      await expect(statusOf(chat.parentElement as HTMLElement)).toHaveTextContent(
        m.chat.streamingAi,
      );
    },
  });
export const PanelWaiting: Story = waiting("th");
export const PanelWaitingEnglish: Story = waiting("en");

/** Being written: the words so far and, under them, the spinner with "AI is answering". */
const writing = (lang: PanelLang): Story =>
  panelStory(lang, {
    onAsk: chatPanelHost(chatPanelFixtures[lang].answer, {
      hold: true,
      nodeIds: ["positioning"],
      cut: true,
    }),
    play: async ({ chat, canvas, m, f, send }) => {
      await send(f.question);
      await waitFor(() =>
        expect(q(chat, ".ds-chat__reply .ds-chat__text").textContent).not.toBe(""),
      );
      await expect(q(chat, ".ds-chat__progress")).toHaveTextContent(m.chat.streamingAi);
      await expect(canvas.queryByText(m.chat.named)).toBeNull();
      await expect(canvas.queryByText(m.chat.cut)).toBeNull();
      await expectOneEdge(chat);
    },
  });
export const PanelWriting: Story = writing("th");
export const PanelWritingEnglish: Story = writing("en");

/**
 * Finished: "AI" stands where the spinner stood and the text does not move; Copy, then the nodes
 * named, one button each in the order named, a repeat once. A button calls `onOpenNode`.
 */
const finished = (lang: PanelLang): Story => {
  let release = () => {};
  return panelStory(lang, {
    onAsk: async function* (_request, signal) {
      yield {
        text: chatPanelFixtures[lang].answer,
        basis: "ai",
        nodeIds: ["positioning", "frame", "audience", "core", "name", "frame"],
      };
      await Promise.race([
        new Promise<void>((resolve) => (release = resolve)),
        new Promise<void>((resolve) => signal.addEventListener("abort", () => resolve())),
      ]);
    },
    play: async ({ chat, canvas, args, m, f, send }) => {
      await send(f.question);
      await waitFor(() => expect(chat.querySelector(".ds-chat__progress")).not.toBeNull());
      const answer = q(chat, ".ds-chat__reply .ds-chat__text");
      const meta = q(chat, ".ds-chat__meta");
      const top = () => box(answer).top - box(meta).top;
      const before = { gap: top(), spinner: box(q(chat, ".ds-chat__progress")) };
      release();
      await waitFor(() => expect(chat.querySelector(".ds-chat__basis")).not.toBeNull());
      const basis = q(chat, ".ds-chat__basis");
      await expect(basis).toHaveTextContent(m.chat.basisAi);
      near(top(), before.gap);
      near(box(basis).left, before.spinner.left);
      near(box(basis).top + box(basis).height / 2, before.spinner.top + before.spinner.height / 2);
      await expect(
        canvas.getByRole("button", { name: (n: string) => n.startsWith(m.chat.copy) }),
      ).toBeVisible();
      const list = canvas.getByRole("list", { name: m.chat.named });
      const buttons = within(list).getAllByRole("button");
      const titles = [
        f.titles.positioning,
        f.titles.frame,
        f.titles.audience,
        f.titles.core,
        f.titles.name,
      ];
      await expect(buttons.map((b) => b.textContent)).toEqual(titles);
      for (const [i, button] of buttons.entries()) {
        await expect(button).toHaveAccessibleName(
          fill(m.business.next.open, { node: titles[i] ?? "" }),
        );
        await expect(button).toHaveAttribute("data-variant", "secondary");
        await expect(button).toHaveAttribute("data-size", "sm");
        await expect(inside(box(button), box(chat))).toBe(true);
        await expect(button.scrollWidth).toBeLessThanOrEqual(button.clientWidth);
      }
      await expect(box(buttons[4] as Element).top).toBeGreaterThan(box(buttons[0] as Element).top);
      near(box(q(chat, ".ds-chat__named")).left, box(chat).left);
      await userEvent.click(buttons[1] as HTMLElement);
      await expect(args.onOpenNode).toHaveBeenCalledWith("frame");
      await expectOneEdge(chat);
    },
  });
};
export const PanelFinishedFiveNodes: Story = finished("th");
export const PanelFinishedFiveNodesEnglish: Story = finished("en");

/** Finished with one node named, then with none: no node row at all. */
const finishedOneAndNone = (lang: PanelLang): Story =>
  panelStory(lang, {
    onAsk: async function* (request) {
      yield {
        text: chatPanelFixtures[lang].answer,
        basis: "ai",
        nodeIds: request.scope === null ? [] : ["positioning"],
      };
    },
    play: async ({ chat, canvas, canvasElement, m, f, send }) => {
      await send(f.question);
      const list = await canvas.findByRole("list", { name: m.chat.named });
      await expect(within(list).getAllByRole("button")).toHaveLength(1);
      await pickScope(canvasElement, null);
      await send(f.third);
      await waitFor(() => expect(chat.querySelectorAll(".ds-chat__basis")).toHaveLength(2));
      await expect(canvas.getAllByRole("list", { name: m.chat.named })).toHaveLength(1);
    },
  });
export const PanelFinishedOneAndNone: Story = finishedOneAndNone("th");
export const PanelFinishedOneAndNoneEnglish: Story = finishedOneAndNone("en");

/** Cut: one small grey line between "AI" and the node buttons. */
const cut = (lang: PanelLang): Story =>
  panelStory(lang, {
    onAsk: chatPanelHost(chatPanelFixtures[lang].answer, { cut: true, nodeIds: ["positioning"] }),
    play: async ({ chat, canvas, m, f, send }) => {
      await send(f.question);
      // By its place: the status region says the same words.
      const line = await canvas.findByText(m.chat.cut, { selector: ".ds-chat__cut" });
      await expect(getComputedStyle(line).color).toBe(resolved(line, "--cmp-chat-muted-fg"));
      await expect(box(line).top).toBeGreaterThanOrEqual(box(q(chat, ".ds-chat__meta")).bottom);
      await expect(box(q(chat, ".ds-chat__named")).top).toBeGreaterThanOrEqual(box(line).bottom);
      near(box(line).left, box(chat).left);
      await expect(getComputedStyle(line).textWrap).toBe("balance");
      near(box(q(chat, ".ds-chat__named")).top - box(line).bottom, 12);
    },
  });
export const PanelCut: Story = cut("th");
export const PanelCutEnglish: Story = cut("en");

/** Stopped, after words came and before any: the words stay, no node buttons and no Copy. */
const stopped = (lang: PanelLang, silent: boolean): Story =>
  panelStory(lang, {
    onAsk: chatPanelHost(chatPanelFixtures[lang].answer, {
      silent,
      hold: true,
      cut: true,
      nodeIds: ["positioning"],
    }),
    play: async ({ chat, canvas, m, f, field, send }) => {
      await send(f.question);
      if (!silent) {
        await waitFor(() =>
          expect(q(chat, ".ds-chat__reply .ds-chat__text").textContent).not.toBe(""),
        );
      }
      const words = q(chat, ".ds-chat__reply .ds-chat__text").textContent;
      await pressable();
      await userEvent.click(canvas.getByRole("button", { name: m.chat.stop }));
      await expect(q(chat, ".ds-chat__stopped")).toHaveTextContent(m.chat.stopped);
      await expect(q(chat, ".ds-chat__reply .ds-chat__text").textContent).toBe(words);
      await expect(chat.querySelector(".ds-chat__basis")?.textContent ?? null).toBe(
        silent ? null : m.chat.basisAi,
      );
      await expect(chat.querySelector(".ds-chat__named")).toBeNull();
      await expect(canvas.queryByText(m.chat.cut)).toBeNull();
      await expect(
        canvas.queryByRole("button", { name: (n: string) => n.startsWith(m.chat.copy) }),
      ).toBeNull();
      await expect(field()).toHaveFocus();
    },
  });
export const PanelStopped: Story = stopped("th", false);
export const PanelStoppedEnglish: Story = stopped("en", false);
export const PanelStoppedNoWords: Story = stopped("th", true);
export const PanelStoppedNoWordsEnglish: Story = stopped("en", true);

/**
 * Every failure line: the host words what `onAsk` threw, and a cause it does not know takes the
 * chat's own line. Words that had come are dropped; the question stays. Send again keeps the
 * question's own node, also when another one is picked.
 */
const failed = (lang: PanelLang): Story =>
  panelStory(lang, {
    onAsk: async function* (request) {
      yield { text: chatPanelFixtures[lang].answer, basis: "ai" };
      throw new Error(request.text.split(" ")[0]);
    },
    failureLine: (cause) => chatPanelFixtures[lang].failures[Number((cause as Error).message)],
    play: async ({ chat, canvas, canvasElement, args, m, f, field, send }) => {
      const lines = [...f.failures, m.chat.failed];
      for (const [i, line] of lines.entries()) {
        await send(`${i} ${f.question}`);
        await waitFor(() =>
          expect(chat.querySelectorAll(".ds-chat__failure p")).toHaveLength(i + 1),
        );
        await expect(chat.querySelectorAll(".ds-chat__failure p")[i]?.textContent).toBe(line);
        await expect(statusOf(chat.parentElement as HTMLElement)).toHaveTextContent(line);
      }
      await expect(chat.querySelectorAll(".ds-chat__reply .ds-chat__text")).toHaveLength(0);
      await expect(getComputedStyle(q(chat, ".ds-chat__failure p")).textWrap).toBe("balance");
      await expect(canvas.getAllByRole("button", { name: m.chat.retry })).toHaveLength(1);
      await pickScope(canvasElement, "audience");
      await userEvent.click(canvas.getByRole("button", { name: m.chat.retry }));
      await expect((args.onAsk as ReturnType<typeof fn>).mock.lastCall?.[0]).toMatchObject({
        scope: "positioning",
      });
      await expect(field()).toHaveFocus();
    },
  });
export const PanelFailed: Story = failed("th");
export const PanelFailedEnglish: Story = failed("en");

/** Field focused, three lines and 1,800 letters: the counter takes a row under text and button. */
const fieldStates = (lang: PanelLang): Story =>
  panelStory(lang, {
    play: async ({ chat, canvas, m, f, field }) => {
      const boxEl = q(chat, ".ds-chat__box");
      const rest = box(boxEl).height;
      // Read before the wait: `resolved` adds a probe element, which would wake `waitFor` for ever.
      const line = resolved(boxEl, "--cmp-input-border-focus", "borderTopColor");
      await userEvent.click(field());
      // The border eases to the focus colour.
      await waitFor(() => expect(getComputedStyle(boxEl).borderTopColor).toBe(line));
      await userEvent.type(field(), `a{Shift>}{Enter}{/Shift}b{Shift>}{Enter}{/Shift}c`);
      await expect(box(boxEl).height).toBeGreaterThan(rest + 40);
      expectSendOnLastLine(chat);
      await expect(canvas.getByRole("button", { name: m.chat.send })).not.toHaveAttribute(
        "aria-disabled",
        "true",
      );
      // Five lines at most, then the field scrolls inside and the conversation keeps its room.
      const style = getComputedStyle(field());
      const five =
        5 * parseFloat(style.lineHeight) +
        parseFloat(style.paddingTop) +
        parseFloat(style.paddingBottom);
      await userEvent.clear(field());
      await userEvent.paste(Array(8).fill("a").join("\n"));
      await waitFor(() => expect(field().style.overflowY).toBe("auto"));
      near(box(field()).height, five, 1);
      await userEvent.clear(field());
      await userEvent.click(field());
      await userEvent.paste("a".repeat(1800));
      const counter = q(chat, ".ds-textarea__counter");
      await expect(counter).toBeVisible();
      await expect(box(counter).top).toBeGreaterThanOrEqual(box(field()).bottom);
      await expect(box(counter).top).toBeGreaterThanOrEqual(box(q(chat, ".ds-chat__send")).bottom);
      await expect(inside(box(counter), box(boxEl))).toBe(true);
      await userEvent.clear(field());
      await userEvent.type(field(), f.longQuestion);
      await expectOneEdge(chat);
    },
  });
export const PanelField: Story = fieldStates("th");
export const PanelFieldEnglish: Story = fieldStates("en");

/**
 * Where the conversation stands, read from the chat: the log, and how far the newest question and
 * answer are from the log's top. `gap` is what lies below the view.
 */
function standingOf(chat: HTMLElement) {
  const log = q(chat, ".ds-scroll__viewport");
  const at = (selector: string) =>
    box([...chat.querySelectorAll(selector)].at(-1) as Element).top - box(log).top;
  return {
    log,
    question: () => at(".ds-chat__question"),
    answer: () => at(".ds-chat__reply .ds-chat__text"),
    gap: () => log.scrollHeight - log.scrollTop - log.clientHeight,
  };
}

/** Two frames: the layout, then what a size observer did about it, is on the screen. */
const painted = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );

/** The newest question stands 8 px under the log's top. */
async function expectAtQuestion(chat: HTMLElement, when: string) {
  const { question } = standingOf(chat);
  await painted();
  await waitFor(() => expect(Math.abs(question() - 8), when).toBeLessThanOrEqual(1));
}

/** The reader scrolls by hand to `top`, and the chat has seen it. */
async function readerScrolls(chat: HTMLElement, top: number) {
  const { log } = standingOf(chat);
  const moved = new Promise((resolve) => log.addEventListener("scroll", resolve, { once: true }));
  log.scrollTop = top;
  await moved;
}

/**
 * A conversation whose questions are about two nodes and the brand: each keeps what it was asked
 * about. A send puts the new question at the top of the log, and there it stays when the field grows
 * and when the chat changes height or comes back into view. A reader who scrolled away is left
 * there until they send again.
 */
const conversation = (lang: PanelLang): Story =>
  panelStory(lang, {
    play: async ({ chat, canvas, canvasElement, m, f, field, send }) => {
      const turns = [
        ["positioning", f.question],
        ["audience", f.second],
        [null, f.third],
      ] as const;
      for (const [i, [scope, text]] of turns.entries()) {
        await pickScope(canvasElement, scope);
        await send(text);
        await waitFor(() => expect(chat.querySelectorAll(".ds-chat__basis")).toHaveLength(i + 1));
        await expectAtQuestion(chat, `send ${i + 1}`);
      }
      await expect([...chat.querySelectorAll(".ds-chat__about")].map((p) => p.textContent)).toEqual(
        [
          fill(m.chat.aboutNode, { title: f.titles.positioning }),
          fill(m.chat.aboutNode, { title: f.titles.audience }),
          m.chat.aboutBrand,
        ],
      );
      const { log: scroller, gap } = standingOf(chat);
      await expect(scroller.scrollHeight).toBeGreaterThan(scroller.clientHeight);
      // A short last exchange fills the log to its end, so there is nothing to scroll to below it.
      await expect(gap()).toBeLessThanOrEqual(1);
      // The bubble sits at the end edge, 12 px clear of the scroll bar; the log starts 4 px out.
      near(box(q(chat, ".ds-chat__question")).right, box(chat).right - 12);
      near(box(scroller).left, box(chat).left - 4);
      const host = q(chat, ".ds-chat__box");
      const rest = box(host).height;
      await userEvent.type(field(), "a{Shift>}{Enter}{/Shift}b{Shift>}{Enter}{/Shift}c");
      await expect(box(host).height).toBeGreaterThan(rest);
      await expectAtQuestion(chat, "the field grew");
      const frame = chat.parentElement as HTMLElement;
      frame.style.height = "420px";
      await expectAtQuestion(chat, "a lower chat");
      frame.style.height = "700px";
      await expectAtQuestion(chat, "a taller chat");
      frame.style.width = "318px";
      await expectAtQuestion(chat, "a narrower chat");
      frame.style.width = "";
      await expectAtQuestion(chat, "the first width again");
      frame.style.display = "none";
      await new Promise((resolve) => setTimeout(resolve, 100));
      frame.style.display = "";
      await expectAtQuestion(chat, "back in view");
      // A reader who scrolled away is left there.
      await readerScrolls(chat, 0);
      frame.style.height = "400px";
      frame.style.width = "366px";
      await painted();
      await expect(scroller.scrollTop).toBe(0);
      await expect(canvas.queryByRole("button", { name: m.chat.toLatest })).toBeNull();
      // Their next question takes them to it.
      await userEvent.clear(field());
      await send(f.question);
      await expectAtQuestion(chat, "a send after scrolling up");
    },
  });
export const PanelConversation: Story = conversation("th");
export const PanelConversationEnglish: Story = conversation("en");

/** A host the play leads: it gives the words, ends the answer or fails it, when it says so. */
function ledHost() {
  type Step = ChatReply | Error | "end";
  const steps: Step[] = [];
  let wake = () => {};
  return {
    give(step: Step) {
      steps.push(step);
      wake();
    },
    async *onAsk(_request: ChatRequest, signal: AbortSignal) {
      signal.addEventListener("abort", () => wake());
      while (!signal.aborted) {
        const step = steps.shift();
        if (step === undefined) {
          await new Promise<void>((resolve) => (wake = resolve));
          continue;
        }
        if (step === "end") return;
        if (step instanceof Error) throw step;
        yield step;
      }
    },
  };
}

/**
 * The panel's real sizes: a send puts the question at the top of the log and nothing moves it after,
 * not the words, not the end of the answer with its cut line and node buttons. For a first and a
 * second question, a short answer, and a question sent after scrolling up.
 */
const answerStays = (lang: PanelLang, size: PanelSize): Story => {
  const host = ledHost();
  return panelStory(lang, {
    size,
    onAsk: (request, signal) => host.onAsk(request, signal),
    play: async ({ chat, m, f, send }) => {
      const long: ChatReply = { text: `${f.answer}\n\n${f.answer}`, basis: "ai" };
      const short: ChatReply = { text: f.titles.audience, basis: "ai" };
      const turns = [
        [f.question, long],
        [f.second, long],
        [f.third, short],
        [f.second, long],
      ] as const;
      near(box(chat).width, size.width);
      near(box(chat).height, size.height);
      for (const [i, [question, reply]] of turns.entries()) {
        const when = `question ${i + 1}`;
        // The last one is sent from the top of the conversation.
        if (i === 3) await readerScrolls(chat, 0);
        await send(question);
        host.give(reply);
        const { log, answer, gap } = standingOf(chat);
        await waitFor(() =>
          expect([...chat.querySelectorAll(".ds-chat__text")].at(-1)?.textContent).toBe(reply.text),
        );
        await expectAtQuestion(chat, `${when}, written`);
        const written = answer();
        const top = log.scrollTop;
        host.give({ ...reply, cut: true, nodeIds: ["positioning", "frame", "audience"] });
        host.give("end");
        await waitFor(() => expect(chat.querySelectorAll(".ds-chat__basis")).toHaveLength(i + 1));
        await painted();
        near(answer(), written);
        await expect(log.scrollTop, `${when}, ended`).toBe(top);
        // The first line is in view.
        await expect(answer()).toBeGreaterThanOrEqual(0);
        await expect(answer() + 27).toBeLessThanOrEqual(log.clientHeight);
        await expect(chat.querySelector(".ds-chat__latest")).toBeNull();
        if (reply === long) await expect(gap()).toBeGreaterThan(1);
        await expect(chat.querySelector(".ds-chat__named")).not.toBeNull();
      }
      await expect(chat.querySelectorAll(".ds-chat__failure")).toHaveLength(0);
      await expect(m.chat.named).not.toBe("");
    },
  });
};
export const PanelAnswerStays: Story = answerStays("th", { width: 446, height: 394 });
export const PanelAnswerStaysEnglish: Story = answerStays("en", { width: 446, height: 394 });
export const PanelAnswerStaysLow: Story = answerStays("th", { width: 366, height: 370 });
export const PanelAnswerStaysLowEnglish: Story = answerStays("en", { width: 366, height: 370 });

/**
 * A question of any length leaves room for its reply: the status line, two lines of the answer, the
 * failure line and Send again are all in view after the send, and the log stays where it was put.
 * A question too tall for that stands with its end over that room.
 */
const longQuestions = (lang: PanelLang, size: PanelSize): Story => {
  const host = ledHost();
  const line = [...chatPanelFixtures[lang].failures].sort((a, b) => b.length - a.length)[0] ?? "";
  return panelStory(lang, {
    size,
    onAsk: (request, signal) => host.onAsk(request, signal),
    failureLine: () => line,
    play: async ({ chat, canvas, m, f, field }) => {
      const { log, answer } = standingOf(chat);
      const last = (selector: string) => [...chat.querySelectorAll(selector)].at(-1) as HTMLElement;
      const whole = async (selector: string, when: string) => {
        await painted();
        const b = box(last(selector));
        await expect(b.top, `${when}: ${selector}`).toBeGreaterThanOrEqual(box(log).top - 1);
        await expect(b.bottom, `${when}: ${selector}`).toBeLessThanOrEqual(box(log).bottom + 1);
      };
      const twoLines = () =>
        2 * parseFloat(getComputedStyle(last(".ds-chat__reply .ds-chat__text")).lineHeight);
      const send = async (text: string) => {
        await userEvent.click(field());
        await userEvent.paste(text);
        await userEvent.keyboard("{Enter}");
      };
      const all = Array(14).fill(f.longQuestion).join(" ");
      // Short, the fixture, about 420 letters, and all the field takes.
      const questions = [f.question, f.longQuestion, all.slice(0, 420), all.slice(0, 2000)];
      let ended = 0;
      for (const question of questions) {
        const when = `${question.length} letters`;
        await send(question);
        await whole(".ds-chat__progress", `${when}, waiting`);
        const stood = log.scrollTop;
        host.give({ text: `${f.answer}\n\n${f.answer}`, basis: "ai" });
        await waitFor(() =>
          expect(last(".ds-chat__reply .ds-chat__text").textContent).not.toBe(""),
        );
        await painted();
        await expect(answer(), `${when}, written`).toBeGreaterThanOrEqual(0);
        await expect(answer() + twoLines()).toBeLessThanOrEqual(log.clientHeight + 1);
        host.give("end");
        ended += 1;
        await waitFor(() => expect(chat.querySelectorAll(".ds-chat__basis")).toHaveLength(ended));
        await painted();
        await expect(log.scrollTop, `${when}, ended`).toBe(stood);
        // The end of the question stands over its reply.
        await expect(box(last(".ds-chat__question")).bottom).toBeGreaterThan(box(log).top + 20);

        await send(question);
        host.give(new Error("x"));
        await canvas.findByRole("button", { name: m.chat.retry });
        await whole(".ds-chat__failure p", `${when}, failed`);
        await whole(".ds-chat__failure button", `${when}, failed`);
        const failedAt = log.scrollTop;
        // The next question being typed does not move the log.
        await userEvent.click(field());
        await userEvent.paste("a\nb\nc\nd\ne");
        await painted();
        await expect(log.scrollTop, `${when}, the field grew`).toBe(failedAt);
        await userEvent.clear(field());
        await painted();
        await userEvent.click(canvas.getByRole("button", { name: m.chat.retry }));
        await whole(".ds-chat__progress", `${when}, sent again`);
        await pressable();
        await userEvent.click(canvas.getByRole("button", { name: m.chat.stop }));
        await whole(".ds-chat__stopped", `${when}, stopped`);
      }
      // A resized panel stands the question anew, with the same room.
      const frame = chat.parentElement as HTMLElement;
      frame.style.width = "366px";
      frame.style.height = "370px";
      await whole(".ds-chat__stopped", "a smaller panel");
      frame.style.height = "600px";
      await whole(".ds-chat__stopped", "a taller panel");
    },
  });
};
export const PanelLongQuestion: Story = longQuestions("th", { width: 446, height: 394 });
export const PanelLongQuestionEnglish: Story = longQuestions("en", { width: 446, height: 394 });
export const PanelLongQuestionLow: Story = longQuestions("th", { width: 366, height: 370 });
export const PanelLongQuestionLowEnglish: Story = longQuestions("en", { width: 366, height: 370 });

/**
 * What a screen reader is given: every send changes the status region, an answer that ends empties
 * it, or says that the answer was cut, and it never keeps the words of an earlier question.
 */
const statusSpoken = (lang: PanelLang, variant: "panel" | "sidebar"): Story => {
  const host = ledHost();
  const story = panelStory(lang, {
    onAsk: (request, signal) => host.onAsk(request, signal),
    play: async ({ chat, m, field }) => {
      const status = statusOf(chat.parentElement as HTMLElement);
      const heard: string[] = [];
      const observer = new MutationObserver(() => heard.push(status.textContent ?? ""));
      observer.observe(status, { childList: true, characterData: true, subtree: true });
      const send = async () => {
        await userEvent.type(field(), "a{Enter}");
        await waitFor(() => expect(status).toHaveTextContent(m.chat.streamingAi));
      };
      for (const cut of [true, true, false, false]) {
        await send();
        host.give({ text: "b", basis: "ai", ...(cut ? { cut } : {}) });
        host.give("end");
        await waitFor(() => expect(status.textContent).toBe(cut ? m.chat.cut : ""));
      }
      observer.disconnect();
      await expect(heard).toEqual(
        [m.chat.cut, m.chat.cut, "", ""].flatMap((end) => [m.chat.streamingAi, end]),
      );
    },
  });
  return { ...story, args: { ...story.args, variant } };
};
export const PanelStatusSpoken: Story = statusSpoken("th", "panel");
export const PanelStatusSpokenEnglish: Story = statusSpoken("en", "panel");
export const SidebarStatusSpoken: Story = statusSpoken("th", "sidebar");

/** A short answer shows no scroll bar: its exchange is as tall as the log less its padding. */
const shortAnswer = (lang: PanelLang): Story =>
  panelStory(lang, {
    size: { width: 446, height: 394 },
    onAsk: chatPanelHost(chatPanelFixtures[lang].titles.audience),
    play: async ({ chat, f, send }) => {
      await send(f.second);
      await waitFor(() => expect(chat.querySelector(".ds-chat__basis")).not.toBeNull());
      await expectAtQuestion(chat, "short answer");
      const { log } = standingOf(chat);
      await expect(log.scrollHeight - log.clientHeight).toBeLessThanOrEqual(0);
      near(box(q(chat, ".ds-chat__exchange")).height, log.clientHeight - 24, 1);
    },
  });
export const PanelShortAnswer: Story = shortAnswer("th");

/**
 * The reader and the answer: scrolled up while it is written, they are not moved, and Go to latest
 * takes them to the end. A stop, a failure and Send again move nothing but a new send.
 */
const readerAway = (lang: PanelLang): Story => {
  const host = ledHost();
  return panelStory(lang, {
    size: { width: 446, height: 394 },
    onAsk: (request, signal) => host.onAsk(request, signal),
    play: async ({ chat, canvas, m, f, field, send }) => {
      const long = `${f.answer}\n\n${f.answer}`;
      const reply = (text: string): ChatReply => ({ text, basis: "ai" });
      const words = () => [...chat.querySelectorAll(".ds-chat__reply .ds-chat__text")].at(-1);
      const { log, question, gap } = standingOf(chat);
      await send(f.question);
      host.give(reply(long));
      host.give("end");
      await waitFor(() => expect(chat.querySelectorAll(".ds-chat__basis")).toHaveLength(1));

      await send(f.second);
      host.give(reply(f.answer));
      await waitFor(() => expect(words()?.textContent).toBe(f.answer));
      await expectAtQuestion(chat, "second question");
      await readerScrolls(chat, 0);
      host.give(reply(long));
      const latest = await canvas.findByRole("button", { name: m.chat.toLatest });
      await painted();
      await expect(log.scrollTop).toBe(0);
      await userEvent.click(latest);
      await waitFor(() => expect(gap()).toBeLessThanOrEqual(1));
      await expect(field()).toHaveFocus();
      // At the end by the button: more words still move nothing, and the button comes back.
      const end = log.scrollTop;
      await expect(canvas.queryByRole("button", { name: m.chat.toLatest })).toBeNull();
      host.give(reply(`${long}\n\n${f.answer}`));
      await canvas.findByRole("button", { name: m.chat.toLatest });
      await expect(log.scrollTop).toBe(end);
      // Words that lie under the view when the answer ends keep the button.
      host.give("end");
      await waitFor(() => expect(chat.querySelectorAll(".ds-chat__basis")).toHaveLength(2));
      await expect(canvas.getByRole("button", { name: m.chat.toLatest })).toBeVisible();

      await send(f.third);
      host.give(reply(f.answer));
      await waitFor(() => expect(words()?.textContent).toBe(f.answer));
      await expectAtQuestion(chat, "third question");
      await userEvent.click(canvas.getByRole("button", { name: m.chat.stop }));
      await expectAtQuestion(chat, "stopped");

      await send(f.question);
      host.give(reply(long));
      await waitFor(() => expect(words()?.textContent).toBe(long));
      await expectAtQuestion(chat, "before the failure");
      host.give(new Error("x"));
      await canvas.findByRole("button", { name: m.chat.retry });
      await expectAtQuestion(chat, "failed");
      await readerScrolls(chat, 0);
      await expect(question()).toBeGreaterThan(8);
      // Send again is a send: its button is at the end of the log.
      await readerScrolls(chat, log.scrollHeight);
      await userEvent.click(canvas.getByRole("button", { name: m.chat.retry }));
      await expectAtQuestion(chat, "send again");

      // The same for a reader who went to the end by hand, with no press.
      host.give(reply(long));
      await waitFor(() => expect(words()?.textContent).toBe(long));
      await readerScrolls(chat, 0);
      await readerScrolls(chat, log.scrollHeight);
      await waitFor(() =>
        expect(canvas.queryByRole("button", { name: m.chat.toLatest })).toBeNull(),
      );
      const byHand = log.scrollTop;
      host.give(reply(`${long}\n\n${long}`));
      await canvas.findByRole("button", { name: m.chat.toLatest });
      await expect(log.scrollTop).toBe(byHand);
    },
  });
};
export const PanelReaderAway: Story = readerAway("th");

/** Typed words are never cut by a narrower chat: the field fits itself again. */
const fieldNarrows = (lang: PanelLang): Story =>
  panelStory(lang, {
    size: { width: 446, height: 394 },
    play: async ({ chat, f, field }) => {
      await userEvent.type(field(), f.longQuestion);
      const height = box(field()).height;
      (chat.parentElement as HTMLElement).style.width = "318px";
      await waitFor(() => expect(box(field()).height).toBeGreaterThan(height));
      await expect(field().scrollHeight).toBeLessThanOrEqual(field().clientHeight);
      (chat.parentElement as HTMLElement).style.width = "446px";
      await waitFor(() => near(box(field()).height, height));
    },
  });
export const PanelFieldNarrows: Story = fieldNarrows("th");
export const PanelFieldNarrowsEnglish: Story = fieldNarrows("en");

/** The narrowest panel and a phone: five node names wrap with no clipped word. */
const narrow = (lang: PanelLang, width: string): Story =>
  panelStory(lang, {
    width,
    onAsk: chatPanelHost(chatPanelFixtures[lang].answer, {
      cut: true,
      nodeIds: ["positioning", "frame", "audience", "core", "name"],
    }),
    play: async ({ chat, canvas, m, f, field, send }) => {
      await send(f.longQuestion);
      const list = await canvas.findByRole("list", { name: m.chat.named });
      for (const button of within(list).getAllByRole("button")) {
        // The answer stays where it is read, so the reader scrolls on to the names.
        button.scrollIntoView({ block: "nearest" });
        await expect(inside(box(button), box(chat))).toBe(true);
        await expect(button.scrollWidth).toBeLessThanOrEqual(button.clientWidth);
      }
      await userEvent.type(field(), f.longQuestion);
      await expect(box(q(chat, ".ds-chat__send")).right).toBeLessThanOrEqual(box(chat).right);
      await expect(chat.scrollWidth).toBeLessThanOrEqual(chat.clientWidth);
      await expectOneEdge(chat);
    },
  });
export const PanelNarrow: Story = narrow("th", "w-[360px]");
export const PanelNarrowEnglish: Story = narrow("en", "w-[360px]");
export const PanelSheet: Story = narrow("th", "w-[400px]");

/** Three profiles, two modes: a finished answer with its cut line and node buttons in each. */
export const PanelRecipesAndModes: Story = {
  parameters: { a11y: { config: { rules: [{ id: "landmark-unique", enabled: false }] } } },
  args: {
    variant: "panel",
    basis: "ai",
    onAsk: fn(chatPanelHost(chatPanelFixtures.th.answer, { cut: true, nodeIds: ["positioning"] })),
    onOpenNode: fn(),
  },
  decorators: [(Story) => <LocaleProvider locale="th">{Story()}</LocaleProvider>],
  render: (args) => (
    <Matrix>
      <PanelChat args={args} lang="th" width="w-[360px]" />
    </Matrix>
  ),
  play: async ({ canvasElement }) => {
    const m = messagesFor("th");
    const cells = Array.from(canvasElement.querySelectorAll<HTMLElement>("[data-matrix-cell]"));
    await expect(cells).toHaveLength(6);
    for (const cell of cells) {
      await userEvent.type(
        within(cell).getByRole("textbox", { name: m.chat.inputAi }),
        `${chatPanelFixtures.th.question}{Enter}`,
      );
    }
    await waitFor(() =>
      expect(canvasElement.querySelectorAll(".ds-chat__named")).toHaveLength(cells.length),
    );
  },
};

/* Send and Stop with real presses (design "Send and Stop", ORV-385 section 6). ------------------ */

const WORDS = "half a sen";

interface PressContext {
  canvas: ReturnType<typeof within>;
  real: Awaited<ReturnType<typeof realUser>>;
  c: ReturnType<typeof messagesFor>["chat"];
  root: HTMLElement;
  field: () => HTMLTextAreaElement;
  send: () => HTMLElement;
  stop: () => HTMLElement;
  /** How many questions went out, and whether the answer to the nth of them was aborted. */
  asked: () => number;
  aborted: (n: number) => boolean;
  /** Sends a question with Enter and waits until Stop takes a press. */
  ask: () => Promise<void>;
  /** Ends the latched answer. */
  release: () => void;
  /** The answer stopped, the words stayed, nothing was sent. */
  expectStopped: (n: number) => Promise<void>;
}

/** Plays that need the browser's own pointer and keys; on the static Storybook they only render. */
function pressStory(
  lang: PanelLang,
  variant: "panel" | "sidebar",
  play: (context: PressContext) => Promise<void>,
): Story {
  let release = () => {};
  const host: ChatHost = (request, signal) => {
    const latch = chatFixtures.hostLatch(chatFixtures.reply);
    release = latch.release;
    return latch.host(request, signal);
  };
  return {
    args: { variant, onAsk: fn(host) },
    decorators: [(Story) => <LocaleProvider locale={lang}>{Story()}</LocaleProvider>],
    play: async ({ canvasElement, args }) => {
      if (!inVitest) return;
      const c = messagesFor(lang).chat;
      const canvas = within(chatOf(canvasElement));
      const onAsk = args.onAsk as ReturnType<typeof fn>;
      const field = () => input(canvas, c.input) as HTMLTextAreaElement;
      const stop = () => canvas.getByRole("button", { name: c.stop });
      const real = await realUser();
      await play({
        canvas,
        real,
        c,
        root: canvasElement,
        field,
        send: () => canvas.getByRole("button", { name: c.send }),
        stop,
        asked: () => onAsk.mock.calls.length,
        aborted: (n) => signalOf(onAsk as never, n).aborted,
        ask: async () => {
          await userEvent.clear(field());
          await userEvent.type(field(), `${chatFixtures.question}{Enter}`);
          await waitFor(() => expect(stop()).toBeVisible());
          await pressable();
        },
        release: () => release(),
        expectStopped: async (n) => {
          await sleep(100);
          await expect(onAsk).toHaveBeenCalledTimes(n);
          await expect(signalOf(onAsk as never, n - 1).aborted).toBe(true);
          await expect(chatOf(canvasElement)).toHaveAttribute("data-state", "stopped");
          await expect(field().value.trimEnd()).toBe(WORDS);
        },
      });
      // A real mouse move first: after a tap the browser keeps its hover until the mouse moves, and
      // the next story file must not find one (rule orv353-window-1).
      await real.hover(q(canvasElement, ".ds-chat__notice"));
      await parkPointer();
    },
  };
}

/** A double click, then a double tap, on Send: the question goes and the answer is not stopped. */
const doubleSend = (lang: PanelLang, variant: "panel" | "sidebar"): Story =>
  pressStory(lang, variant, async (t) => {
    const twice = [() => t.real.dblClick(t.send()), () => realTap(t.send(), 2)];
    for (const [i, press] of twice.entries()) {
      await userEvent.type(t.field(), chatFixtures.question);
      await pressable();
      await expect(t.send()).toHaveAttribute("type", "submit");
      await press();
      await sleep(100);
      await expect(t.asked()).toBe(i + 1);
      await expect(t.aborted(i)).toBe(false);
      await expect(chatOf(t.root)).toHaveAttribute("data-state", "streaming");
      // A press there takes no focus: the field keeps it.
      await expect(t.field()).toHaveFocus();
      await pressable();
      await t.real.click(t.stop());
      await expect(t.aborted(i)).toBe(true);
    }
  });

/** Stop with words in the field, once or twice, by mouse and by finger. */
const stopByPointer = (lang: PanelLang, variant: "panel" | "sidebar"): Story =>
  pressStory(lang, variant, async (t) => {
    const presses = [
      () => t.real.click(t.stop()),
      () => t.real.dblClick(t.stop()),
      () => realTap(t.stop()),
      () => realTap(t.stop(), 2),
    ];
    for (const [i, press] of presses.entries()) {
      await t.ask();
      await userEvent.type(t.field(), WORDS);
      // Never a submit button, so no press on it can send the form.
      await expect(t.stop()).toHaveAttribute("type", "button");
      await press();
      await t.expectStopped(i + 1);
      await expect(t.field()).toHaveFocus();
    }
  });

/** Stop with words in the field by Enter and by Space, also held down, and Space twice. */
const stopByKey = (lang: PanelLang, variant: "panel" | "sidebar"): Story =>
  pressStory(lang, variant, async (t) => {
    const presses = ["{Enter}", "{Enter>4/}", " ", "{ >4/}", "  "];
    for (const [i, keys] of presses.entries()) {
      await t.ask();
      await userEvent.type(t.field(), WORDS);
      t.stop().focus();
      await t.real.keyboard(keys);
      await t.expectStopped(i + 1);
    }
    // Enter in the field is no press on the button's place: it sends at once, also right after Stop.
    await t.ask();
    await userEvent.type(t.field(), WORDS);
    t.stop().focus();
    await t.real.keyboard("{Enter}");
    await t.real.keyboard("{Enter}");
    await waitFor(() => expect(t.asked()).toBe(presses.length + 2));
    await expect(t.field().value).toBe("");
  });

/**
 * The answer ends under the press: Stop has become Send, and nothing is sent, however often it is
 * pressed with less than 500 ms between. Half a second after the last press the words go.
 */
const pressAsItEnds = (lang: PanelLang, variant: "panel" | "sidebar"): Story =>
  pressStory(lang, variant, async (t) => {
    await t.ask();
    await userEvent.type(t.field(), WORDS);
    t.release();
    await waitFor(() => expect(t.send()).toBeVisible(), { interval: 10 });
    await t.real.click(t.send());
    await sleep(250);
    await realTap(t.send());
    // More than 500 ms after the button came, less than 500 ms after the last press.
    await sleep(250);
    await t.real.click(t.send());
    await sleep(100);
    await expect(t.asked()).toBe(1);
    await expect(t.field().value).toBe(WORDS);
    await expect(t.field()).toHaveFocus();
    await pressable();
    await t.real.click(t.send());
    await waitFor(() => expect(t.asked()).toBe(2));
    await expect(t.field().value).toBe("");
  });

/**
 * Send, then a press on Stop every 400 ms: the first, inside the 500 ms, does nothing, and the
 * second stops the answer, because a press held back on Stop does not start the time again.
 */
const pressStopAgain = (lang: PanelLang, variant: "panel" | "sidebar"): Story =>
  pressStory(lang, variant, async (t) => {
    await userEvent.type(t.field(), `${chatFixtures.question}{Enter}`);
    await waitFor(() => expect(t.stop()).toBeVisible(), { interval: 10 });
    const came = performance.now();
    await sleep(400);
    const at = performance.now() - came;
    t.stop().click();
    await expect(at).toBeLessThan(500);
    await expect(t.aborted(0)).toBe(false);
    await sleep(400);
    await t.real.click(t.stop());
    await expect(t.aborted(0)).toBe(true);
    await expect(chatOf(t.root)).toHaveAttribute("data-state", "stopped");
    await expect(t.asked()).toBe(1);
  });

/**
 * Enter meant for Stop, a moment after the answer ended and the focus went to the field: the words
 * half written there are not sent. Half a second later Enter sends them.
 */
const enterAsItEnds = (lang: PanelLang, variant: "panel" | "sidebar"): Story =>
  pressStory(lang, variant, async (t) => {
    await t.ask();
    await userEvent.type(t.field(), WORDS);
    t.stop().focus();
    t.release();
    await waitFor(() => expect(t.field()).toHaveFocus(), { interval: 10 });
    await t.real.keyboard("{Enter}");
    await sleep(100);
    await expect(t.asked()).toBe(1);
    await expect(t.field().value).toBe(WORDS);
    await pressable();
    await t.real.keyboard("{Enter}");
    await waitFor(() => expect(t.asked()).toBe(2));
  });

export const PanelDoubleSend: Story = doubleSend("th", "panel");
export const PanelDoubleSendEnglish: Story = doubleSend("en", "panel");
export const SidebarDoubleSend: Story = doubleSend("th", "sidebar");
export const SidebarDoubleSendEnglish: Story = doubleSend("en", "sidebar");
export const PanelStopByPointer: Story = stopByPointer("th", "panel");
export const PanelStopByPointerEnglish: Story = stopByPointer("en", "panel");
export const SidebarStopByPointer: Story = stopByPointer("th", "sidebar");
export const SidebarStopByPointerEnglish: Story = stopByPointer("en", "sidebar");
export const PanelStopByKey: Story = stopByKey("th", "panel");
export const PanelStopByKeyEnglish: Story = stopByKey("en", "panel");
export const SidebarStopByKey: Story = stopByKey("th", "sidebar");
export const SidebarStopByKeyEnglish: Story = stopByKey("en", "sidebar");
export const PanelPressAsItEnds: Story = pressAsItEnds("th", "panel");
export const PanelPressAsItEndsEnglish: Story = pressAsItEnds("en", "panel");
export const SidebarPressAsItEnds: Story = pressAsItEnds("th", "sidebar");
export const SidebarPressAsItEndsEnglish: Story = pressAsItEnds("en", "sidebar");
export const PanelPressStopAgain: Story = pressStopAgain("th", "panel");
export const SidebarPressStopAgain: Story = pressStopAgain("en", "sidebar");
export const PanelEnterAsItEnds: Story = enterAsItEnds("th", "panel");
export const SidebarEnterAsItEnds: Story = enterAsItEnds("en", "sidebar");
