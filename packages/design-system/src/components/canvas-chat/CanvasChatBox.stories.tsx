import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { LocaleProvider } from "../../i18n/LocaleProvider";
import { fill, messagesFor } from "../../i18n/messages/index";
import { expectNoGlyphClip, inVitest, realUser } from "../../testing/visual-asserts";
import { parkPointer } from "../../testing/window";
import { Button } from "../button/Button";
import { GLYPHS } from "../canvas-node/FramedNode";
import { chatPanelFixtures, chatPanelHost, type ChatHost } from "../fixtures";
import { Matrix } from "../matrix";
import { CanvasChat, type CanvasChatProps, type ChatReply, type ChatRequest } from "./CanvasChat";

const meta = {
  title: "Application/Canvas chat",
  component: CanvasChat,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "The chat at the foot of the canvas (ORV-385): the box is the field, with a chip for what the question is about, and the conversation opens upward out of it as a card of its own. No story calls a model: every reply comes from a fixture host that gives made-up text, the replies labelled AI too.",
      },
    },
  },
  args: { variant: "box", basis: "ai", onAsk: fn() },
} satisfies Meta<typeof CanvasChat>;

export default meta;
type Story = StoryObj<typeof meta>;

type Lang = "th" | "en";
type Size = { width: number; height: number };
type NodeId = keyof (typeof chatPanelFixtures)["th"]["titles"];

const MODEL = "Claude Sonnet 5.5";
/** The box and a conversation of 400 px over it, at 1280 x 800 with a node open. */
const DESK: Size = { width: 596, height: 494 };
/** The conversation at its lowest beside a window's top row. */
const LOW: Size = { width: 480, height: 294 };
const GLYPH: Record<NodeId, keyof typeof GLYPHS> = {
  positioning: "target",
  frame: "compass",
  audience: "users",
  core: "gem",
  name: "tag",
};
const PICKS = [null, "positioning", "audience"] as const;

/**
 * The chat as the canvas holds it: its place ends at the foot, so the box stands and the
 * conversation opens upward. The buttons over the place stand in for the board; they are story
 * chrome. A node opened there puts its name on the chip.
 */
function BoxChat({ args, lang, size, first }: BoxChatProps) {
  const f = chatPanelFixtures[lang];
  const titles: Record<string, string> = f.titles;
  const title = (id: string) => titles[id] ?? id;
  const [node, setNode] = useState<string | null>(first);
  const [scope, setScope] = useState<string | null>(first);
  return (
    <div className="flex max-w-full flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {PICKS.map((id) => (
          <Button
            key={id ?? "none"}
            size="sm"
            data-pick={id ?? ""}
            onClick={() => {
              setNode(id);
              setScope(id);
            }}
          >
            {id === null ? messagesFor(lang).chat.brand : title(id)}
          </Button>
        ))}
      </div>
      <div data-place className="flex flex-col justify-end" style={size}>
        <CanvasChat
          {...args}
          scope={scope}
          openNode={node}
          onScopeChange={setScope}
          nodeTitle={title}
          nodeIcon={(id) => {
            const Glyph = GLYPHS[GLYPH[id as NodeId]];
            return <Glyph />;
          }}
          starters={f.starters[scope === null ? "brand" : "node"]}
        />
      </div>
    </div>
  );
}
interface BoxChatProps {
  args: CanvasChatProps;
  lang: Lang;
  size: Size;
  /** The node open at the start. */
  first: string | null;
}

const q = <T extends Element = HTMLElement>(root: ParentNode, selector: string) =>
  root.querySelector(selector) as T;
const last = (root: ParentNode, selector: string) =>
  [...root.querySelectorAll<HTMLElement>(selector)].at(-1) as HTMLElement;
const box = (el: Element) => el.getBoundingClientRect();
const near = (actual: number, expected: number, tolerance = 0.75, message?: string) =>
  expect(Math.abs(actual - expected), message ?? `${actual} is ${expected}`).toBeLessThanOrEqual(
    tolerance,
  );
const inside = (inner: Element, outer: Element) => {
  const [a, b] = [box(inner), box(outer)];
  return (
    a.left >= b.left - 0.5 &&
    a.right <= b.right + 0.5 &&
    a.top >= b.top - 0.5 &&
    a.bottom <= b.bottom + 0.5
  );
};
const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
/** A button that has just come takes no press for 500 ms; a play that means to press waits. */
const pressable = () => sleep(600);
const frame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));
/** The layout, what a size observer did about it, and its own frame, are on the screen. */
const painted = async () => {
  for (let i = 0; i < 3; i += 1) await frame();
};

interface BoxContext {
  root: HTMLElement;
  args: CanvasChatProps;
  lang: Lang;
  m: ReturnType<typeof messagesFor>;
  c: ReturnType<typeof messagesFor>["chat"];
  f: (typeof chatPanelFixtures)[Lang];
  chat: HTMLElement;
  place: HTMLElement;
  canvas: ReturnType<typeof within>;
  field: () => HTMLTextAreaElement;
  /** The field's card, the conversation's, and its scroll viewport. */
  card: () => HTMLElement;
  talk: () => HTMLElement;
  log: () => HTMLElement;
  button: (name: string) => HTMLElement;
  /** Puts `text` in the field in one go, as a paste does. */
  paste: (text: string) => Promise<void>;
  send: (text: string) => Promise<void>;
  pick: (id: string | null) => Promise<void>;
  status: () => string | null;
}

function boxStory(
  lang: Lang,
  options: {
    onAsk?: ChatHost;
    first?: string | null;
    size?: Size;
    failureLine?: CanvasChatProps["failureLine"];
    canRetry?: CanvasChatProps["canRetry"];
    play: (context: BoxContext) => Promise<void>;
  },
): Story {
  const size = options.size ?? DESK;
  return {
    args: {
      model: MODEL,
      onAsk: fn(
        options.onAsk ??
          chatPanelHost(chatPanelFixtures[lang].answer, {
            nodeIds: ["positioning", "frame", "audience"],
          }),
      ),
      onOpenNode: fn(),
      onOpenChange: fn(),
      ...(options.failureLine ? { failureLine: options.failureLine } : {}),
      ...(options.canRetry ? { canRetry: options.canRetry } : {}),
    },
    decorators: [(Story) => <LocaleProvider locale={lang}>{Story()}</LocaleProvider>],
    render: (args) => (
      <BoxChat
        args={args}
        lang={lang}
        size={size}
        first={options.first === undefined ? "positioning" : options.first}
      />
    ),
    play: async ({ canvasElement, args }) => {
      const m = messagesFor(lang);
      const chat = q(canvasElement, ".ds-chat");
      const canvas = within(chat);
      const field = () => q<HTMLTextAreaElement>(chat, "textarea");
      const paste = async (text: string) => {
        await userEvent.clear(field());
        await userEvent.click(field());
        await userEvent.paste(text);
      };
      await document.fonts.ready;
      await options.play({
        root: canvasElement,
        args,
        lang,
        m,
        c: m.chat,
        f: chatPanelFixtures[lang],
        chat,
        place: q(canvasElement, "[data-place]"),
        canvas,
        field,
        card: () => q(chat, ".ds-chat__composer > .ds-chat__card"),
        talk: () => q(chat, ".ds-chat__conversation"),
        log: () => q(chat, ".ds-scroll__viewport"),
        button: (name) => canvas.getByRole("button", { name }),
        paste,
        send: async (text) => {
          await paste(text);
          await userEvent.keyboard("{Enter}");
        },
        pick: (id) => userEvent.click(q(canvasElement, `[data-pick="${id ?? ""}"]`)),
        status: () => q(chat, ":scope > [role='status']").textContent,
      });
      if (inVitest) await parkPointer();
    },
  };
}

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
const said = (text: string, more: Partial<ChatReply> = {}): ChatReply => ({
  text,
  basis: "ai",
  ...more,
});
const settled = (t: BoxContext, count: number) =>
  waitFor(() => expect(t.chat.querySelectorAll(".ds-chat__basis")).toHaveLength(count));

/** One start edge, 16 px in: the chip's picture, the line, the title, the answer and the names. */
async function expectOneEdge(t: BoxContext) {
  const edge = box(t.chat).left + 16;
  const picture = t.chat.querySelector(".ds-chat__subject svg");
  if (picture) near(box(picture).left, edge, 0.75, "chip picture");
  near(box(q(t.chat, ".ds-chat__notice .ds-chat__phrase")).left, edge, 0.75, "the line");
  if (t.chat.querySelector(".ds-chat__row[data-wide]")) {
    const style = getComputedStyle(t.field());
    near(box(t.field()).left + parseFloat(style.paddingLeft), edge, 0.75, "typed words");
  }
  if (!t.chat.hasAttribute("data-open")) return;
  for (const part of [".ds-chat__title", ".ds-chat__reply > *", ".ds-chat__named li"]) {
    const el = t.chat.querySelector(part);
    if (el) near(box(el).left, edge, 0.75, part);
  }
}

/* The box. ------------------------------------------------------------------------------------- */

/**
 * At rest, about the whole brand: one row and the line about the AI, 86 px high at 640, 400 and
 * 336 px, no conversation and no button that opens one. Send keeps its colour with nothing typed,
 * and a press on it, or beside the words, goes to the field.
 */
const atRest = (lang: Lang): Story =>
  boxStory(lang, {
    first: null,
    size: { width: 640, height: 494 },
    play: async (t) => {
      const { c, chat, place } = t;
      await expect(within(t.root).getByRole("region", { name: c.title })).toBe(chat);
      for (const width of [640, 400, 336]) {
        place.style.width = `${width}px`;
        await painted();
        near(box(chat).width, width);
        near(box(t.card()).height, 86, 0.75, `${width} px wide`);
        near(box(chat).height, 86);
        near(box(chat).bottom, box(place).bottom);
        await expect(q(chat, ".ds-chat__notice")).toHaveTextContent(
          fill(c.noticeModel, { model: MODEL }),
        );
        near(box(q(chat, ".ds-chat__send")).width, 40);
        near(box(t.card()).right - box(q(chat, ".ds-chat__send")).right, 8);
        near(box(q(chat, ".ds-chat__subject")).height, 32);
        await expectOneEdge(t);
        expectNoGlyphClip(q(chat, ".ds-chat__subject"));
      }
      const card = getComputedStyle(t.card());
      await expect(card.borderTopLeftRadius).toBe("28px");
      await expect(card.boxShadow).not.toBe("none");
      await expect(chat.querySelector(".ds-chat__conversation, .ds-chat__unfold")).toBeNull();
      await expect(q(chat, ".ds-chat__subject")).toHaveTextContent(c.brand);
      await expect(chat.querySelector(".ds-chat__subject button")).toBeNull();
      await expect(t.field()).toHaveAttribute("placeholder", c.ask);
      await expect(t.field()).toHaveAttribute("enterkeyhint", "send");
      const send = t.button(c.send);
      await expect(send).toHaveAttribute("data-variant", "intent");
      await expect(send).not.toHaveAttribute("aria-disabled", "true");
      await userEvent.click(send);
      await expect(t.field()).toHaveFocus();
      t.field().blur();
      // The line about the AI can be marked and copied; a press on it is no press on the field.
      await userEvent.click(q(chat, ".ds-chat__notice"));
      await expect(t.field()).not.toHaveFocus();
      // Between the words and Send, on the card itself.
      await userEvent.click(q(chat, ".ds-chat__row"));
      await expect(t.field()).toHaveFocus();
      await expect(t.args.onAsk).not.toHaveBeenCalled();
    },
  });
export const BoxAtRest: Story = atRest("th");
export const BoxAtRestEnglish: Story = atRest("en");

/**
 * About a node: its picture and name, with an X. A double press on the X takes it off once; the
 * arrow in its place goes back to the node that is still open. The focus goes to the field, which
 * is described by what it asks about, and the words typed stay.
 */
const chip = (lang: Lang): Story =>
  boxStory(lang, {
    play: async (t) => {
      const { c, f, chat } = t;
      const subject = () => q(chat, ".ds-chat__subject");
      const described = () =>
        (t.field().getAttribute("aria-describedby") ?? "")
          .split(" ")
          .map((id) => document.getElementById(id)?.textContent);
      await expect(subject()).toHaveTextContent(f.titles.positioning);
      await expect(described()).toEqual([
        fill(c.scopeNode, { title: f.titles.positioning }),
        fill(c.noticeModel, { model: MODEL }),
      ]);
      await t.paste("a");
      await pressable();
      const off = t.button(c.scopeOff);
      if (inVitest) await (await realUser()).dblClick(off);
      else await userEvent.click(off);
      await sleep(100);
      await expect(subject()).toHaveTextContent(c.brand);
      await expect(described()[0]).toBe(c.scopeBrand);
      // The arrow has just come: a press on it that was meant for the X does nothing.
      const back = () => t.button(fill(c.scopeBack, { title: f.titles.positioning }));
      await userEvent.click(back());
      await expect(subject()).toHaveTextContent(c.brand);
      await expect(t.field()).toHaveFocus();
      await pressable();
      await userEvent.click(back());
      await expect(subject()).toHaveTextContent(f.titles.positioning);
      await expect(t.field()).toHaveFocus();
      // Another node opened: its name; none open: the brand, with no way back.
      await t.pick("audience");
      await expect(subject()).toHaveTextContent(f.titles.audience);
      await t.pick(null);
      await expect(subject()).toHaveTextContent(c.brand);
      await expect(chat.querySelector(".ds-chat__subject button")).toBeNull();
      await expect(t.field()).toHaveValue("a");
    },
  });
export const BoxChip: Story = chip("th");
export const BoxChipEnglish: Story = chip("en");

/**
 * Typed: one line stands beside the chip; more, or a line break, takes a row of its own over the
 * whole width, to five lines and 213 px, then it scrolls. Chip and Send do not move. The change of
 * rows comes once, letter by letter, and no letter is drawn on a second line before it.
 */
const typed = (lang: Lang): Story =>
  boxStory(lang, {
    play: async (t) => {
      const { chat, f } = t;
      const foot = (selector: string) => box(chat).bottom - box(q(chat, selector)).bottom;
      const rest = { chip: foot(".ds-chat__subject"), send: foot(".ds-chat__send") };
      const still = () => {
        near(foot(".ds-chat__subject"), rest.chip, 0.75, "the chip");
        near(foot(".ds-chat__send"), rest.send, 0.75, "Send");
      };
      const wide = () => q(chat, ".ds-chat__row").hasAttribute("data-wide");
      const line = parseFloat(getComputedStyle(t.field()).lineHeight);
      await userEvent.click(t.field());
      let turned = 0;
      for (const [i, letter] of [...f.longQuestion].entries()) {
        await userEvent.paste(letter);
        if (wide() && turned === 0) turned = i;
        await expect(wide()).toBe(turned > 0);
        // One line in view until the words need two of the whole width.
        if (!wide()) near(box(t.card()).height, 86, 0.75, `letter ${i}`);
        await expect(t.field().scrollHeight).toBeLessThanOrEqual(t.field().clientHeight + 1);
      }
      await expect(turned).toBeGreaterThan(20);
      still();
      await expectOneEdge(t);
      near(box(t.field()).width, box(chat).width - 16);
      await t.paste("a\nb\nc");
      near(t.field().clientHeight, 3 * line + 8, 1);
      still();
      await t.paste(Array(5).fill("a").join("\n"));
      near(box(t.card()).height, 213, 1);
      await t.paste(Array(9).fill("a").join("\n"));
      near(box(t.card()).height, 213, 1);
      await expect(t.field().style.overflowY).toBe("auto");
      still();
      await t.paste("a");
      near(box(t.card()).height, 86);
      await expect(wide()).toBe(false);
    },
  });
export const BoxTyped: Story = typed("th");
export const BoxTypedEnglish: Story = typed("en");

/** The counter stands before Send from 1,800 letters on; over 2,000 Send is off and the edge says so. */
export const BoxCounter: Story = boxStory("th", {
  play: async (t) => {
    const { chat, c } = t;
    const counter = () => q(chat, ".ds-textarea__counter");
    await t.paste("a".repeat(1799));
    await expect(counter()).not.toBeVisible();
    await t.paste("a".repeat(1800));
    await expect(counter()).toBeVisible();
    const [n, send] = [box(counter()), box(q(chat, ".ds-chat__send"))];
    near(n.top + n.height / 2, send.top + send.height / 2, 1);
    near(send.left - n.right, 8);
    await expect(t.button(c.send)).not.toHaveAttribute("aria-disabled", "true");
    await t.paste("a".repeat(2001));
    await expect(t.button(c.send)).toHaveAttribute("aria-disabled", "true");
    await userEvent.keyboard("{Enter}");
    await expect(t.args.onAsk).not.toHaveBeenCalled();
    near(box(t.card()).height, 213, 1);
  },
});

/** A host with little room gives the field fewer lines, and a tab of a sheet stays one in the bubble. */
export const BoxFewerLines: Story = {
  ...boxStory("th", {
    play: async (t) => {
      await t.paste(Array(5).fill("a").join("\n"));
      const line = parseFloat(getComputedStyle(t.field()).lineHeight);
      near(t.field().clientHeight, 2 * line + 8, 1);
      await t.send("ก\tข");
      const text = q(t.chat, ".ds-chat__question .ds-chat__text");
      await expect(text.textContent).toBe("ก\tข");
      await expect(getComputedStyle(text).tabSize).toBe("4");
    },
  }),
};
BoxFewerLines.args = { ...BoxFewerLines.args, maxRows: 2 };

/**
 * The starters stand over the box while the field has the focus, holds nothing and nothing was
 * asked. A press fills the field and never sends. Escape puts them away, a letter too, and an empty
 * field brings them back. They take no room from what stands on the box.
 */
const starters = (lang: Lang, first: string | null): Story =>
  boxStory(lang, {
    first,
    play: async (t) => {
      const { chat, c, f } = t;
      const list = () => t.canvas.queryByRole("list", { name: c.starters });
      const words = f.starters[first === null ? "brand" : "node"];
      await expect(list()).toBeNull();
      const height = box(chat).height;
      await userEvent.click(t.field());
      const shown = within(list() as HTMLElement).getAllByRole("button");
      await expect(shown.map((b) => b.textContent)).toEqual([...words]);
      near(box(chat).height, height);
      near(box(t.card()).top - box(list() as HTMLElement).bottom, 8);
      near(box(shown[0] as Element).left, box(chat).left);
      await userEvent.keyboard("{Escape}");
      await expect(list()).toBeNull();
      await expect(t.field()).toHaveFocus();
      await userEvent.type(t.field(), "a");
      await expect(list()).toBeNull();
      await userEvent.clear(t.field());
      await expect(list()).not.toBeNull();
      t.field().blur();
      await waitFor(() => expect(list()).toBeNull());
      await userEvent.click(t.field());
      const second = t.button(words[1]);
      // The browser's own press: a starter that took the focus would be gone before the click.
      if (inVitest) await (await realUser()).click(second);
      else await userEvent.click(second);
      await expect(t.field()).toHaveValue(words[1]);
      await expect(t.field()).toHaveFocus();
      await expect(t.field().selectionStart).toBe(words[1].length);
      await expect(t.args.onAsk).not.toHaveBeenCalled();
      // From the field they are the stop before the chip.
      await userEvent.clear(t.field());
      await userEvent.tab({ shift: true });
      if (first !== null) await userEvent.tab({ shift: true });
      await expect(t.button(words[2])).toHaveFocus();
      // After the first question they do not come back.
      await t.send(f.question);
      await expect(t.field()).toHaveFocus();
      await expect(list()).toBeNull();
    },
  });
export const BoxStarters: Story = starters("th", "positioning");
export const BoxStartersBrandEnglish: Story = starters("en", null);

/** The host says where the starters end; they wrap there. */
export const BoxStartersWidth: Story = {
  ...boxStory("th", {
    play: async (t) => {
      await userEvent.click(t.field());
      const list = t.canvas.getByRole("list", { name: t.c.starters });
      await expect(box(list).width).toBeLessThanOrEqual(300);
      await expect(box(list).height).toBeGreaterThan(60);
      near(box(t.card()).top - box(list).bottom, 8);
    },
  }),
};
BoxStartersWidth.args = { ...BoxStartersWidth.args, startersWidth: 300 };

/* The conversation. ---------------------------------------------------------------------------- */

/** How far the newest question's bubble and answer stand under the log's top, on the screen. */
const standing = (t: BoxContext) => {
  const at = (selector: string) => box(last(t.chat, selector)).top - box(t.log()).top;
  return {
    question: () => at(".ds-chat__question"),
    answer: () => at(".ds-chat__reply .ds-chat__text"),
  };
};
const toLatest = (t: BoxContext) => t.canvas.queryByRole("button", { name: t.c.toLatest });

/**
 * Sent: the conversation opens over the box, 400 px here, 8 px between them; the question at its
 * top says what it was about, under it the spinner, and Stop stands where Send was.
 */
const waiting = (lang: Lang): Story =>
  boxStory(lang, {
    onAsk: chatPanelHost("", { silent: true }),
    play: async (t) => {
      const { chat, c, f } = t;
      const foot = box(t.card());
      await t.send(f.question);
      await painted();
      await expect(t.args.onOpenChange).toHaveBeenCalledTimes(1);
      near(box(t.card()).top, foot.top);
      near(box(t.card()).height, 86);
      near(box(t.talk()).height, 400);
      near(box(t.card()).top - box(t.talk()).bottom, 8);
      near(box(t.talk()).top, box(t.place).top);
      near(box(q(chat, ".ds-chat__header")).height, 40, 1);
      await expect(getComputedStyle(t.talk()).borderTopLeftRadius).toBe("24px");
      await expect(q(chat, ".ds-chat__title")).toHaveTextContent(c.title);
      await expect(q(chat, ".ds-chat__kept")).toHaveTextContent(c.kept);
      near(standing(t).question(), 8, 1);
      near(box(t.talk()).right - box(q(chat, ".ds-chat__question")).right, 16);
      await expect(getComputedStyle(q(chat, ".ds-chat__question")).borderRadius).toBe("16px");
      await expect(q(chat, ".ds-chat__about")).toHaveTextContent(
        fill(c.aboutNode, { title: f.titles.positioning }),
      );
      await expect(q(chat, ".ds-chat__progress")).toHaveTextContent(c.streamingAi);
      await expect(t.args.onAsk).toHaveBeenCalledWith(
        { text: f.question, mentions: [], scope: "positioning" },
        expect.anything(),
      );
      await expect(t.button(c.stop)).toBeVisible();
      near(box(t.button(c.stop)).width, 40);
      await expect(t.field()).toHaveFocus();
      await expect(t.status()).toBe(c.streamingAi);
      await expect(toLatest(t)).toBeNull();
      await expect(chat.querySelector(".ds-chat__starters")).toBeNull();
      await expectOneEdge(t);
    },
  });
export const BoxWaiting: Story = waiting("th");
export const BoxWaitingEnglish: Story = waiting("en");

/**
 * Being written, then finished: "AI" stands where the spinner stood and nothing moves. A name in the
 * answer is in medium weight, in the page's language; Copy writes the words as shown. The names come
 * once each, in the order named, with the picture of the node, and open it.
 */
const finished = (lang: Lang): Story => {
  const host = ledHost();
  const f = chatPanelFixtures[lang];
  return boxStory(lang, {
    onAsk: host.onAsk,
    play: async (t) => {
      const { chat, c } = t;
      const parts = [`${f.answer} `, { node: "frame" }, ` ${f.third}`];
      const shown = `${f.answer} ${f.titles.frame} ${f.third}`;
      await t.send(f.question);
      host.give(said("not this", { parts }));
      const words = () => q(chat, ".ds-chat__reply .ds-chat__text");
      await waitFor(() => expect(words().textContent).toBe(shown));
      const name = q(chat, ".ds-chat__name");
      await expect(name.textContent).toBe(f.titles.frame);
      await expect(getComputedStyle(name).fontWeight).toBe("500");
      await expect(getComputedStyle(words()).fontWeight).toBe("400");
      await expect(getComputedStyle(words()).fontSize).toBe("14px");
      await expect(box(words()).right).toBeLessThanOrEqual(box(t.talk()).right - 32 + 0.5);
      await expect(t.canvas.queryByText(c.named)).toBeNull();
      const before = { top: box(words()).top, spinner: box(q(chat, ".ds-chat__progress")) };
      const nodeIds = ["positioning", "frame", "audience", "core", "name", "frame"];
      host.give(said("not this", { parts, nodeIds }));
      host.give("end");
      await settled(t, 1);
      const basis = box(q(chat, ".ds-chat__basis"));
      near(box(words()).top, before.top);
      near(basis.left, before.spinner.left);
      near(
        basis.top + basis.height / 2,
        before.spinner.top + before.spinner.height / 2,
        0.75,
        "AI where the spinner stood",
      );
      const list = t.canvas.getByRole("list", { name: c.named });
      const buttons = within(list).getAllByRole("button");
      await expect(buttons.map((b) => b.textContent)).toEqual([
        f.titles.positioning,
        f.titles.frame,
        f.titles.audience,
        f.titles.core,
        f.titles.name,
      ]);
      for (const b of buttons) {
        near(box(q(b, "svg")).width, 16);
        await expect(b.scrollWidth).toBeLessThanOrEqual(b.clientWidth);
      }
      await expect(buttons[1]).toHaveAccessibleName(
        fill(t.m.business.next.open, { node: f.titles.frame }),
      );
      await expectOneEdge(t);
      expectNoGlyphClip(q(chat, ".ds-chat__reply"), t.talk());
      await userEvent.click(buttons[1] as HTMLElement);
      await expect(t.args.onOpenNode).toHaveBeenCalledWith("frame");
      const own = Object.getOwnPropertyDescriptor(navigator, "clipboard");
      const writeText = fn(() => Promise.resolve());
      Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
      try {
        await userEvent.click(
          t.canvas.getByRole("button", { name: (n: string) => n.startsWith(c.copy) }),
        );
        await expect(writeText).toHaveBeenCalledWith(shown);
      } finally {
        if (own) Object.defineProperty(navigator, "clipboard", own);
        else Reflect.deleteProperty(navigator, "clipboard");
      }
    },
  });
};
export const BoxFinished: Story = finished("th");
export const BoxFinishedEnglish: Story = finished("en");

/** Finished with one name, then with none: no row of names at all. */
export const BoxFinishedOneAndNone: Story = boxStory("th", {
  onAsk: async function* (request) {
    yield said(chatPanelFixtures.th.answer, {
      nodeIds: request.scope === null ? [] : ["positioning"],
    });
  },
  play: async (t) => {
    await t.send(t.f.question);
    await settled(t, 1);
    await expect(t.chat.querySelectorAll(".ds-chat__named button")).toHaveLength(1);
    await t.pick(null);
    await t.send(t.f.third);
    await settled(t, 2);
    await expect(t.chat.querySelectorAll(".ds-chat__named")).toHaveLength(1);
    await expect([...t.chat.querySelectorAll(".ds-chat__about")].map((p) => p.textContent)).toEqual(
      [fill(t.c.aboutNode, { title: t.f.titles.positioning }), t.c.aboutBrand],
    );
  },
});

/** Every line of an element breaks at a space of its text, never inside a phrase. */
async function expectWholePhrases(line: HTMLElement) {
  const phrases = [...line.querySelectorAll<HTMLElement>(".ds-chat__phrase")];
  await expect(phrases.map((p) => p.textContent).join(" ")).toBe(line.textContent);
  const height = parseFloat(getComputedStyle(line).lineHeight);
  for (const phrase of phrases) {
    await expect(box(phrase).height, phrase.textContent ?? "").toBeLessThan(1.5 * height);
    await expect(inside(phrase, line)).toBe(true);
  }
}

/** Cut: one quiet line between "AI" and the names, its phrases whole; said once, too. */
const cut = (lang: Lang): Story =>
  boxStory(lang, {
    size: { width: 336, height: 566 },
    onAsk: chatPanelHost(chatPanelFixtures[lang].titles.audience, {
      cut: true,
      nodeIds: ["positioning"],
    }),
    play: async (t) => {
      await t.send(t.f.question);
      await settled(t, 1);
      const line = q(t.chat, ".ds-chat__cut");
      await expect(line.textContent).toBe(t.c.cut);
      await expectWholePhrases(line);
      await expect(box(line).top).toBeGreaterThanOrEqual(box(q(t.chat, ".ds-chat__meta")).bottom);
      await expect(box(q(t.chat, ".ds-chat__named")).top).toBeGreaterThan(box(line).bottom);
      await expect(t.status()).toBe(t.c.cut);
    },
  });
export const BoxCut: Story = cut("th");
export const BoxCutEnglish: Story = cut("en");

/** Stopped, after words came and before any: the words stay, with no names and no Copy. */
const stopped = (lang: Lang, silent: boolean): Story =>
  boxStory(lang, {
    onAsk: chatPanelHost(chatPanelFixtures[lang].answer, {
      silent,
      hold: true,
      cut: true,
      nodeIds: ["positioning"],
    }),
    play: async (t) => {
      const words = () => q(t.chat, ".ds-chat__reply .ds-chat__text").textContent;
      await t.send(t.f.question);
      if (!silent) await waitFor(() => expect(words()).not.toBe(""));
      const came = words();
      await pressable();
      await userEvent.click(t.button(t.c.stop));
      await expect(q(t.chat, ".ds-chat__stopped")).toHaveTextContent(t.c.stopped);
      await expect(words()).toBe(came);
      await expect(t.chat.querySelector(".ds-chat__named, .ds-chat__cut")).toBeNull();
      await expect(
        t.canvas.queryByRole("button", { name: (n: string) => n.startsWith(t.c.copy) }),
      ).toBeNull();
      await expect(t.field()).toHaveFocus();
    },
  });
export const BoxStopped: Story = stopped("th", false);
export const BoxStoppedNoWordsEnglish: Story = stopped("en", true);

/**
 * Failed, in a box of 336 px: each line of the host, and the chat's own for a cause it does not
 * know, breaks at its spaces. The question stays, also what it was about: Send again keeps it when
 * another node is open.
 */
const failed = (lang: Lang): Story =>
  boxStory(lang, {
    size: { width: 336, height: 566 },
    onAsk: async function* (request) {
      yield said(chatPanelFixtures[lang].answer);
      throw new Error(request.text);
    },
    failureLine: (cause) => chatPanelFixtures[lang].failures[Number((cause as Error).message)],
    play: async (t) => {
      const lines = [...t.f.failures, t.c.failed];
      for (const [i, line] of lines.entries()) {
        await t.send(`${i}`);
        await waitFor(() =>
          expect(t.chat.querySelectorAll(".ds-chat__failure")).toHaveLength(i + 1),
        );
        const shown = last(t.chat, ".ds-chat__failure p");
        await expect(shown.textContent).toBe(line);
        await expectWholePhrases(shown);
        await expect(t.status()).toBe(line);
      }
      await expect(t.chat.querySelector(".ds-chat__reply .ds-chat__text")).toBeNull();
      await expect(t.canvas.getAllByRole("button", { name: t.c.retry })).toHaveLength(1);
      await t.pick("audience");
      await userEvent.click(t.button(t.c.retry));
      await expect((t.args.onAsk as ReturnType<typeof fn>).mock.lastCall?.[0]).toMatchObject({
        scope: "positioning",
      });
      await expect(t.field()).toHaveFocus();
    },
  });
export const BoxFailed: Story = failed("th");

/** No new try can mend it: the line stands alone. The next failure has its button. */
export const BoxFailedForGood: Story = boxStory("th", {
  // eslint-disable-next-line require-yield
  onAsk: async function* (request) {
    throw new Error(request.text);
  },
  canRetry: (cause) => (cause as Error).message !== "for good",
  failureLine: () => messagesFor("th").business.chat.errors.cap,
  play: async (t) => {
    await t.send("for good");
    await waitFor(() => expect(t.chat.querySelector(".ds-chat__failure")).not.toBeNull());
    await expect(t.canvas.queryByRole("button", { name: t.c.retry })).toBeNull();
    await t.send("again");
    await t.canvas.findByRole("button", { name: t.c.retry });
    // The budget's line breaks between its two sentences, never after "AI".
    const [first, second] = [
      ...last(t.chat, ".ds-chat__failure p").querySelectorAll<HTMLElement>(".ds-chat__phrase"),
    ] as [HTMLElement, HTMLElement];
    await expect(first.textContent).toMatch(/ครบแล้ว$/);
    for (const width of [640, 596, 366]) {
      t.place.style.width = `${width}px`;
      await painted();
      const line = parseFloat(getComputedStyle(first).lineHeight);
      near(box(first).height, line, 2, `the first sentence on one line at ${width}`);
      await expect(box(second).top).toBeGreaterThanOrEqual(box(first).top);
    }
  },
});
export const BoxFailedEnglish: Story = failed("en");

/**
 * The words keep their place: from the send to the end of the answer, with its cut line and its
 * names, and while five lines are typed, the card's top, the question and the first line of the
 * answer are at one place in every frame.
 */
const wordsStay = (lang: Lang): Story => {
  const host = ledHost();
  return boxStory(lang, {
    onAsk: host.onAsk,
    play: async (t) => {
      const { f } = t;
      const long = `${f.answer}\n\n${f.answer}\n\n${f.answer}`;
      for (const [i, question] of [f.question, f.second].entries()) {
        await t.send(question);
        host.give(said(f.answer));
        await waitFor(() =>
          expect(last(t.chat, ".ds-chat__reply .ds-chat__text").textContent).toBe(f.answer),
        );
        await painted();
        near(standing(t).question(), 8, 1);
        const seen = new Set<string>();
        let watching = true;
        const watch = (async () => {
          while (watching) {
            const places = [
              box(t.talk()).top,
              box(last(t.chat, ".ds-chat__question")).top,
              box(last(t.chat, ".ds-chat__reply .ds-chat__text")).top,
            ];
            seen.add(places.map((n) => n.toFixed(1)).join(" "));
            await frame();
          }
        })();
        host.give(said(long));
        await sleep(60);
        for (const text of ["a", "a\nb", "a\nb\nc\nd\ne"]) {
          await t.paste(text);
          await painted();
        }
        near(box(t.card()).height, 213, 1);
        near(box(t.card()).bottom, box(t.place).bottom);
        await userEvent.clear(t.field());
        host.give(said(long, { cut: true, nodeIds: ["positioning", "frame"] }));
        host.give("end");
        await settled(t, i + 1);
        await painted();
        watching = false;
        await watch;
        await expect([...seen]).toHaveLength(1);
      }
    },
  });
};
export const BoxWordsStay: Story = wordsStay("th");
export const BoxWordsStayEnglish: Story = wordsStay("en");

/**
 * "Go to latest" is there while words of the newest answer lie under the view, and only then: not for
 * the row with Copy or the names, not after one turn of the wheel to the end, and with no memory of
 * how the reader came there. A press goes to the end at once.
 */
export const BoxLatestRule: Story = (() => {
  const host = ledHost();
  return boxStory("th", {
    onAsk: host.onAsk,
    play: async (t) => {
      const line = (n: number) => Array(n).fill("ก").join("\n");
      const words = () => last(t.chat, ".ds-chat__reply .ds-chat__text");
      const give = async (n: number) => {
        host.give(said(line(n), { nodeIds: ["positioning"] }));
        await waitFor(() => expect(words().textContent).toBe(line(n)));
        await painted();
      };
      const under = () => box(words()).bottom - box(t.log()).bottom;
      await t.send(t.f.question);
      await give(1);
      // The most lines whose end is in view, then one more.
      const height = parseFloat(getComputedStyle(words()).lineHeight);
      const most = 1 + Math.floor(-under() / height);
      await give(most);
      await expect(under()).toBeLessThanOrEqual(0);
      await expect(toLatest(t)).toBeNull();
      host.give("end");
      await settled(t, 1);
      await painted();
      // Its row and its names lie under the view, and they are no words.
      await expect(box(q(t.chat, ".ds-chat__named")).top).toBeGreaterThan(box(t.log()).bottom);
      await expect(toLatest(t)).toBeNull();
      // Only the names lie below: the foot fades, over the whole width but the scroll bar.
      const fade = q(t.chat, ".ds-chat__more");
      near(box(fade).bottom, box(t.talk()).bottom - 1, 1);
      near(box(fade).height, 24, 1);
      await expect(getComputedStyle(fade).backgroundImage).toContain("linear-gradient");
      t.log().scrollTop = t.log().scrollHeight;
      await painted();
      await expect(t.chat.querySelector(".ds-chat__more")).toBeNull();

      await t.send(t.f.second);
      await give(most + 1);
      await expect(under()).toBeGreaterThan(2);
      const button = toLatest(t) as HTMLElement;
      await expect(button).toBeVisible();
      // On a strip of the card's ground, 12 px over its end, clear of the scroll bar.
      near(box(t.talk()).bottom - box(button).bottom, 13, 1);
      const strip = box(q(t.chat, ".ds-chat__foot"));
      await expect(strip.right).toBeLessThanOrEqual(box(q(t.chat, ".ds-scroll__bar")).left + 0.5);
      near(strip.height, 68, 1);
      await expect(strip.width).toBeGreaterThan(500);
      const wheel = async (top: number) => {
        t.log().scrollTop = top;
        await painted();
      };
      await wheel(t.log().scrollHeight);
      await expect(toLatest(t)).toBeNull();
      // Further words change nothing for the reader, and the button says that they came.
      const end = t.log().scrollTop;
      await give(most + 9);
      await expect(t.log().scrollTop).toBe(end);
      await expect(toLatest(t)).not.toBeNull();
      await userEvent.click(toLatest(t) as HTMLElement);
      await painted();
      near(t.log().scrollTop, t.log().scrollHeight - t.log().clientHeight, 1);
      await expect(toLatest(t)).toBeNull();
      await expect(t.field()).toHaveFocus();
      // Up again, with the answer ended: still words under the view.
      host.give("end");
      await settled(t, 2);
      await wheel(0);
      await expect(toLatest(t)).not.toBeNull();
      // A failure line under the view counts as words.
      await t.send(t.f.third);
      host.give(new Error("x"));
      await t.canvas.findByRole("button", { name: t.c.retry });
      await expect(toLatest(t)).toBeNull();
      await wheel(0);
      await expect(toLatest(t)).not.toBeNull();
      // So does the line that says an answer was cut.
      await t.send(t.f.question);
      host.give(said(line(most), { cut: true }));
      host.give("end");
      await settled(t, 3);
      await painted();
      await expect(under()).toBeLessThanOrEqual(0);
      await expect(toLatest(t)).not.toBeNull();
    },
  });
})();

/** A conversation under 240 px: the button is its picture alone, in the room an answer leaves free. */
export const BoxLowConversation: Story = boxStory("th", {
  size: LOW,
  onAsk: chatPanelHost(Array(4).fill(chatPanelFixtures.th.answer).join("\n\n")),
  play: async (t) => {
    await t.send(t.f.question);
    await settled(t, 1);
    await painted();
    near(box(t.talk()).height, 200);
    const button = toLatest(t) as HTMLElement;
    await expect(button.textContent).toBe("");
    near(box(button).width, 32);
    await expect(box(button).left).toBeGreaterThanOrEqual(
      box(q(t.chat, ".ds-chat__reply .ds-chat__text")).right - 1,
    );
    // With so little room the question's line stands whole, 2 px under the top.
    near(box(q(t.chat, ".ds-chat__question .ds-chat__text")).top - box(t.log()).top, 2, 1);
  },
});

/**
 * A question of any length leaves room for its reply: two lines of it, or its failure and Send again,
 * are in view after the send, and the log stays there. A question too tall for that stands higher by
 * whole lines: the first line in view is whole, with 2 px over it.
 */
const longQuestion = (lang: Lang, size: Size): Story => {
  const host = ledHost();
  const line = [...chatPanelFixtures[lang].failures].sort((a, b) => b.length - a.length)[0] ?? "";
  return boxStory(lang, {
    size,
    onAsk: host.onAsk,
    failureLine: () => line,
    play: async (t) => {
      const { f } = t;
      const all = Array(14).fill(f.longQuestion).join(" ");
      const bottom = (selector: string) => box(last(t.chat, selector)).bottom - box(t.log()).bottom;
      let tall = 0;
      for (const [i, question] of [f.question, all.slice(0, 420), all.slice(0, 2000)].entries()) {
        const when = `${question.length} letters`;
        await t.send(question);
        await painted();
        const at = t.log().scrollTop;
        const text = last(t.chat, ".ds-chat__question .ds-chat__text");
        const height = parseFloat(getComputedStyle(text).lineHeight);
        const lines = (el: HTMLElement) => Math.round(el.offsetHeight / height);
        const over = box(t.log()).top - box(text).top;
        if (over > -3) {
          tall += 1;
          // The view begins 2 px over a line's own top.
          near((over + 2) / height, Math.round((over + 2) / height), 0.05, `${when}: whole lines`);
          await expect(box(text).bottom).toBeGreaterThan(box(t.log()).top + height);
        } else near(standing(t).question(), 8, 1, when);
        host.give(said(`${f.answer}\n\n${f.answer}`));
        await waitFor(() =>
          expect(last(t.chat, ".ds-chat__reply .ds-chat__text").textContent).not.toBe(""),
        );
        const { answer } = standing(t);
        await expect(answer() + 2 * height, `${when}: two lines`).toBeLessThanOrEqual(
          t.log().clientHeight + 1,
        );
        if (size.height > 400) {
          await expect(answer() + 2 * height, `${when}: over the strip`).toBeLessThanOrEqual(
            t.log().clientHeight - 67,
          );
        }
        host.give("end");
        await settled(t, i + 1);
        await painted();
        await expect(t.log().scrollTop, `${when}: ended`).toBe(at);
        // The next question takes five lines of the box, and the words over it stay.
        await t.paste("a\nb\nc\nd\ne");
        await painted();
        await expect(t.log().scrollTop, `${when}: the field grew`).toBe(at);
        await t.send(question);
        host.give(new Error("x"));
        await t.canvas.findByRole("button", { name: t.c.retry });
        await painted();
        await expect(bottom(".ds-chat__failure p"), when).toBeLessThanOrEqual(1);
        // In a low conversation the line of a short question keeps its place before the button's foot.
        const cut = size === LOW && lines(text) === 1 ? 16 : 1;
        await expect(bottom(".ds-chat__failure button"), when).toBeLessThanOrEqual(cut);
      }
      await expect(tall).toBeGreaterThan(0);
      // A resized box stands the question anew.
      t.place.style.width = "420px";
      await painted();
      await expect(bottom(".ds-chat__failure p")).toBeLessThanOrEqual(1);
      // No room for the question's last line too: the reply takes the top.
      t.place.style.height = "214px";
      await painted();
      near(box(last(t.chat, ".ds-chat__reply")).top - box(t.log()).top, 8, 1);
    },
  });
};
export const BoxLongQuestion: Story = longQuestion("th", DESK);
export const BoxLongQuestionEnglish: Story = longQuestion("en", DESK);
export const BoxLongQuestionLow: Story = longQuestion("th", LOW);

/** Drawn at a scale of 0.75 and 0.5, as a board shown small: the same places, in the chat's own px. */
export const BoxAtAScale: Story = boxStory("th", {
  onAsk: chatPanelHost(Array(8).fill(chatPanelFixtures.th.answer).join("\n\n")),
  play: async (t) => {
    const all = Array(8).fill(t.f.longQuestion).join(" ");
    const places: number[][] = [];
    for (const [i, scale] of [1, 0.75, 0.5].entries()) {
      t.place.style.transform = `scale(${scale})`;
      const at: number[] = [];
      for (const [n, question] of [t.f.question, all].entries()) {
        await t.send(question);
        await settled(t, 2 * i + n + 1);
        await painted();
        at.push(t.log().scrollTop - last(t.chat, ".ds-chat__exchange").offsetTop);
        await expect(toLatest(t)).not.toBeNull();
      }
      places.push(at);
    }
    for (const at of places) {
      for (const [i, n] of at.entries()) near(n, places[0]?.[i] ?? NaN, 1);
    }
    t.place.style.transform = "";
  },
});

/**
 * A change of size: the question that stood at the top stays there, and a reader who was at the end
 * stays at the end. One who read elsewhere is left where they were.
 */
export const BoxResized: Story = boxStory("th", {
  onAsk: chatPanelHost(Array(8).fill(chatPanelFixtures.th.answer).join("\n\n")),
  play: async (t) => {
    await t.send(t.f.question);
    await settled(t, 1);
    await t.send(t.f.second);
    await settled(t, 2);
    const resize = async (width: number, height: number) => {
      t.place.style.width = `${width}px`;
      t.place.style.height = `${height}px`;
      await painted();
    };
    for (const [w, h] of [
      [480, 494],
      [480, 400],
      [640, 574],
    ] as const) {
      await resize(w, h);
      near(standing(t).question(), 8, 1, `the question at ${w} x ${h}`);
    }
    t.log().scrollTop = t.log().scrollHeight;
    await painted();
    for (const [w, h] of [
      [480, 494],
      [596, 380],
    ] as const) {
      await resize(w, h);
      near(t.log().scrollHeight - t.log().clientHeight - t.log().scrollTop, 0, 1, "the end");
    }
    t.log().scrollTop = 40;
    await painted();
    await resize(596, 420);
    await expect(t.log().scrollTop).toBe(40);
  },
});

/* Folded. --------------------------------------------------------------------------------------- */

/**
 * Folded and opened: Escape in the field keeps the focus there; the button at the head puts it on
 * the one that opens, and that one on the conversation, at the place it was left. Escape in the
 * conversation folds too, and never reaches the board as its own.
 */
const folded = (lang: Lang): Story =>
  boxStory(lang, {
    onAsk: chatPanelHost(Array(3).fill(chatPanelFixtures[lang].answer).join("\n\n")),
    play: async (t) => {
      const { c } = t;
      const heard: boolean[] = [];
      const board = (event: KeyboardEvent) => {
        if (event.key === "Escape") heard.push(event.defaultPrevented);
      };
      window.addEventListener("keydown", board);
      for (const [i, text] of [t.f.question, t.f.second].entries()) {
        await t.send(text);
        await settled(t, i + 1);
      }
      t.log().scrollTop = 33;
      await painted();
      await userEvent.click(t.button(c.fold));
      const unfold = () => t.button(fill(c.unfoldLabel, { count: "2" }));
      await expect(t.talk()).not.toBeVisible();
      await expect(unfold()).toHaveFocus();
      await expect(unfold()).toHaveTextContent(c.unfold);
      // Its words are in sight, so no tooltip says them again, also with the focus on it.
      await sleep(400);
      await expect(document.querySelector("[role='tooltip']")).toBeNull();
      near(box(t.chat).height, 86);
      near(box(t.card()).bottom, box(t.place).bottom);
      await userEvent.click(unfold());
      await painted();
      await expect(t.log()).toHaveFocus();
      await expect(t.log().scrollTop).toBe(33);
      await userEvent.keyboard("{Escape}");
      await expect(unfold()).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await waitFor(() => expect(t.talk()).toBeVisible());
      await userEvent.click(t.field());
      await userEvent.keyboard("{Escape}");
      await expect(t.talk()).not.toBeVisible();
      await expect(t.field()).toHaveFocus();
      await userEvent.keyboard("{Escape}");
      window.removeEventListener("keydown", board);
      await expect(heard).toEqual([true, true, true]);
      // A question sent while it is folded opens it, at the question.
      await t.send(t.f.third);
      await painted();
      await waitFor(() => expect(t.talk()).toBeVisible());
      near(standing(t).question(), 8, 1);
      // In a narrow box the words are for a screen reader only.
      await userEvent.click(t.button(c.fold));
      for (const [width, picture] of [
        [559, true],
        [400, true],
        [399, false],
      ] as const) {
        t.place.style.width = `${width}px`;
        await waitFor(() => expect(q(t.chat, ".ds-chat__unfold .sr-only")).not.toBeNull());
        await painted();
        if (width === 399) {
          // A picture without words has its tooltip.
          t.field().focus();
          q(t.chat, ".ds-chat__unfold").focus();
          await waitFor(() => expect(document.querySelector("[role='tooltip']")).not.toBeNull());
          t.field().focus();
        }
        await expect(t.chat.querySelector(".ds-chat__subject svg:not(button svg)") !== null).toBe(
          picture,
        );
        near(box(t.card()).height, 86);
      }
    },
  });
export const BoxFolded: Story = folded("th");
export const BoxFoldedEnglish: Story = folded("en");

/**
 * What happened while it was folded: AI is answering, an answer came, the call failed. An answer is
 * said, because its own live text is hidden. Opened, nothing is new any more.
 */
const foldedNews = (lang: Lang): Story => {
  const host = ledHost();
  return boxStory(lang, {
    onAsk: host.onAsk,
    play: async (t) => {
      const { c } = t;
      const unfold = () => q(t.chat, ".ds-chat__unfold");
      const says = async (state: string, words: string) => {
        await waitFor(() => expect(unfold()).toHaveAttribute("data-state", state));
        await expect(unfold()).toHaveAccessibleName(fill(c.unfoldState, { state: words }));
        await expect(unfold()).toHaveTextContent(words);
      };
      await t.send(t.f.question);
      await userEvent.click(t.button(c.fold));
      await says("streaming", c.streamingAi);
      await expect(t.button(c.stop)).toBeVisible();
      host.give(said(t.f.answer));
      host.give("end");
      await says("answer", c.news);
      await expect(t.status()).toBe(c.news);
      const bead = getComputedStyle(q(unfold(), ".ds-chat__mark"), "::after");
      await expect(bead.width).toBe("8px");
      await userEvent.click(unfold());
      await userEvent.click(t.button(c.fold));
      await expect(unfold()).toHaveAttribute("data-state", "plain");
      await t.send(t.f.second);
      await userEvent.click(t.button(c.fold));
      host.give(new Error("x"));
      await says("failed", c.noAnswer);
      await expect(t.status()).toBe(c.failed);
      // Stopped while folded: the person did it, so it is no news.
      await t.send(t.f.third);
      await userEvent.click(t.button(c.fold));
      await pressable();
      await userEvent.click(t.button(c.stop));
      await expect(unfold()).toHaveAttribute("data-state", "plain");
    },
  });
};
export const BoxFoldedNews: Story = foldedNews("th");
export const BoxFoldedNewsEnglish: Story = foldedNews("en");

/** The board holds whether it is open: a press asks, and the chat shows what the board gives. */
export const BoxOpenIsTheBoards: Story = {
  ...boxStory("th", {
    play: async (t) => {
      await t.send(t.f.question);
      await expect(t.args.onOpenChange).toHaveBeenLastCalledWith(true);
      await expect(t.talk()).not.toBeVisible();
      await waitFor(() =>
        expect(q(t.chat, ".ds-chat__unfold")).toHaveAttribute("data-state", "answer"),
      );
      await userEvent.click(q(t.chat, ".ds-chat__unfold"));
      await expect(t.args.onOpenChange).toHaveBeenCalledTimes(2);
    },
  }),
};
BoxOpenIsTheBoards.args = { ...BoxOpenIsTheBoards.args, open: false };

/**
 * A finger: only a tap on the box brings a phone's keyboard up. Folding, opening, the X on the chip
 * and Send again leave the focus out of the field.
 */
export const BoxFinger: Story = boxStory("th", {
  onAsk: async function* () {
    yield said("");
    throw new Error("x");
  },
  play: async (t) => {
    const tap = async (el: Element) => {
      el.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "touch", bubbles: true }));
      (el as HTMLElement).click();
      await painted();
    };
    await t.send(t.f.question);
    await t.canvas.findByRole("button", { name: t.c.retry });
    t.field().blur();
    await pressable();
    for (const press of [
      () => t.button(t.c.retry),
      () => t.button(t.c.fold),
      () => q(t.chat, ".ds-chat__unfold"),
      () => t.button(t.c.scopeOff),
    ]) {
      await tap(press());
      await expect(t.field()).not.toHaveFocus();
      // The press moves the focus nowhere else either, so no focus line is drawn under a finger.
      await expect(t.chat.contains(document.activeElement)).toBe(false);
    }
    await expect(q(t.chat, ".ds-chat__subject")).toHaveTextContent(t.c.brand);
    await tap(q(t.chat, ".ds-chat__row"));
    await expect(t.field()).toHaveFocus();
  },
});

/** The focus line and halo of the words stand on the edge of their card, of a button on its own. */
export const BoxFocus: Story = boxStory("th", {
  play: async (t) => {
    const line = document.createElement("i");
    line.style.color = "var(--ds-focus-ring)";
    t.chat.append(line);
    const ring = getComputedStyle(line).color;
    line.remove();
    const edge = (el: Element) => getComputedStyle(el).borderTopColor;
    await t.send(t.f.question);
    await settled(t, 1);
    await expect(edge(t.card())).toBe(ring);
    await expect(edge(t.talk())).not.toBe(ring);
    // In the order of the page: fold, the conversation, its buttons, the chip, the field, Send.
    t.field().blur();
    t.button(t.c.fold).focus();
    await userEvent.tab();
    await expect(t.log()).toHaveFocus();
    await waitFor(() => expect(edge(t.talk())).toBe(ring));
    await expect(edge(t.card())).not.toBe(ring);
    for (let i = 0; i < 4; i += 1) await userEvent.tab();
    await userEvent.tab();
    await expect(t.button(t.c.scopeOff)).toHaveFocus();
    await userEvent.tab();
    await expect(t.field()).toHaveFocus();
    await userEvent.tab();
    await expect(t.button(t.c.send)).toHaveFocus();
    await expect(edge(t.card())).not.toBe(ring);
  },
});

/** Every send is said, an answer that ends in view says nothing, or that it was cut. */
const statusSpoken = (lang: Lang, variant: "box" | "sidebar"): Story => {
  const host = ledHost();
  const story = boxStory(lang, {
    onAsk: host.onAsk,
    play: async (t) => {
      const status = q(t.chat, ":scope > [role='status']");
      const heard: string[] = [];
      const observer = new MutationObserver(() => heard.push(status.textContent ?? ""));
      observer.observe(status, { childList: true, characterData: true, subtree: true });
      for (const isCut of [true, true, false, false]) {
        await userEvent.type(t.field(), "a{Enter}");
        await waitFor(() => expect(status).toHaveTextContent(t.c.streamingAi));
        host.give(said("b", isCut ? { cut: true } : {}));
        host.give("end");
        await waitFor(() => expect(status.textContent).toBe(isCut ? t.c.cut : ""));
      }
      observer.disconnect();
      await expect(heard).toEqual(
        [t.c.cut, t.c.cut, "", ""].flatMap((end) => [t.c.streamingAi, end]),
      );
    },
  });
  return { ...story, args: { ...story.args, variant } };
};
export const BoxStatusSpoken: Story = statusSpoken("th", "box");
export const BoxStatusSpokenEnglish: Story = statusSpoken("en", "box");
export const SidebarStatusSpoken: Story = statusSpoken("th", "sidebar");

/** Three profiles, two modes: a finished answer with its cut line and names, over the box. */
export const BoxRecipesAndModes: Story = {
  parameters: { a11y: { config: { rules: [{ id: "landmark-unique", enabled: false }] } } },
  args: {
    model: MODEL,
    onAsk: fn(chatPanelHost(chatPanelFixtures.th.answer, { cut: true, nodeIds: ["positioning"] })),
    onOpenNode: fn(),
  },
  decorators: [(Story) => <LocaleProvider locale="th">{Story()}</LocaleProvider>],
  render: (args) => (
    <Matrix>
      <BoxChat args={args} lang="th" size={{ width: 360, height: 494 }} first="positioning" />
    </Matrix>
  ),
  play: async ({ canvasElement }) => {
    const cells = [...canvasElement.querySelectorAll<HTMLElement>("[data-matrix-cell]")];
    await expect(cells).toHaveLength(6);
    for (const cell of cells) {
      await userEvent.click(q(cell, "textarea"));
      await userEvent.paste(chatPanelFixtures.th.question);
      await userEvent.keyboard("{Enter}");
    }
    await waitFor(() =>
      expect(canvasElement.querySelectorAll(".ds-chat__named")).toHaveLength(cells.length),
    );
    for (const cell of cells) await expect(inside(q(cell, ".ds-chat"), cell)).toBe(true);
  },
};
