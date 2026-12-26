import type { BusinessView, EntryRequest, FoundationNode } from "@orivilo/intent-engine";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { Under } from "../components/matrix";
import { LocaleProvider } from "../i18n/LocaleProvider";
import type { Locale } from "../i18n/locale";
import { en } from "../i18n/messages/en";
import { th } from "../i18n/messages/th";
import { fill } from "../i18n/messages/index";
import { BusinessBoardScreen } from "./business-board";
import { colourFixture, type ColourState } from "./color-fixtures";
import { type FoundationEditor, FoundationNodeView } from "./foundation-view";

/**
 * Every state of the Colour step (ORV-363 design section 4, ORV-389), in Thai and English, light and
 * dark, at the panel's column, at half a window and on a phone. Every brand is a labelled fixture:
 * nobody gave these answers and no AI proposed a colour.
 */
const meta = { title: "Examples/Application: Colour step" } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const enter = fn<(entry: EntryRequest) => void>();
const ask = fn<() => void>();

type ColorNode = Extract<FoundationNode, { id: "color" }>;
const nodeOf = (view: BusinessView) => view.foundation.find((n) => n.id === "color") as ColorNode;

/** The step's body as the board draws it: the editor held outside, the slot's state as props. */
function Step({
  view,
  state,
  pending = null,
  failure,
}: {
  view: BusinessView;
  state?: ColourState | undefined;
  pending?: "saving" | "drafting" | null | undefined;
  failure?: string | undefined;
}) {
  const [editor, setEditor] = useState<FoundationEditor>(null);
  const making = state === "making" || state === "makingAgain";
  return (
    <div role="region" aria-label={state ?? "colour"} tabIndex={-1} className="flex flex-col gap-4">
      <FoundationNodeView
        node={nodeOf(view)}
        heading={false}
        stateLine={false}
        making={making}
        slotDraws={making || state === "failed" || state === "rulesFailed" || state === "outOfDate"}
        controls={{
          pending: making ? "drafting" : pending,
          failure,
          onEnter: enter,
          onDraft: ask,
          editor,
          onEditor: setEditor,
        }}
      />
    </div>
  );
}

/** The panel's column at 480, a half of 1600 and the dialog's column on a 360 window. */
const WIDTHS = { panel: 434, half: 720, phone: 282 } as const;
type Width = keyof typeof WIDTHS;

const FIRST: readonly ColourState[] = [
  "offers",
  "twoOffers",
  "picked",
  "given",
  "givenRed",
  "rules",
  "rulesFailed",
  "outOfDate",
  "round",
];
const SECOND: readonly ColourState[] = [
  "none",
  "rivalsOnly",
  "failed",
  "failedOverOffers",
  "waiting",
  "skipped",
  "making",
  "makingAgain",
  "compared",
];

const inLocale = (locale: Locale, children: React.ReactNode) =>
  locale === "en" ? <LocaleProvider locale="en">{children}</LocaleProvider> : children;

/** The lines a text is drawn on. */
function lineCount(el: Element) {
  const range = document.createRange();
  range.selectNodeContents(el);
  let lines = 0;
  let bottom = -Infinity;
  for (const rect of range.getClientRects()) {
    if (rect.top > bottom - 2) lines += 1;
    bottom = Math.max(bottom, rect.bottom);
  }
  return lines;
}

/** Where a box's words begin: its edge, the border and the start padding. */
const inkStart = (el: Element) => {
  const style = getComputedStyle(el);
  return (
    el.getBoundingClientRect().left +
    parseFloat(style.borderLeftWidth) +
    parseFloat(style.paddingLeft)
  );
};

const middle = (rect: DOMRect) => rect.top + rect.height / 2;

/** The values, the copy buttons, the cautions and the comparison's note, at any width. */
async function expectDetails(root: HTMLElement, state: ColourState, width: Width) {
  const all = (selector: string) => [...root.querySelectorAll<HTMLElement>(selector)];
  for (const name of all("[data-part-name]"))
    await expect(lineCount(name), `${state}: "${name.textContent}" on one line`).toBe(1);
  for (const glyph of all("[data-copy] svg"))
    await expect(glyph.getBoundingClientRect().width, `${state}: the copy glyph`).toBe(16);
  for (const value of all("[data-value-mode]")) {
    const button = value.querySelector("[data-copy]");
    const hex = value.querySelector(".font-mono") as HTMLElement;
    if (button === null) continue;
    const off = Math.abs(
      middle(button.getBoundingClientRect()) - middle(hex.getBoundingClientRect()),
    );
    await expect(off, `${state}: the button beside its value`).toBeLessThanOrEqual(2);
    await expect(
      button.getBoundingClientRect().right,
      `${state}: the button inside its column`,
    ).toBeLessThanOrEqual(value.getBoundingClientRect().right + 9);
  }
  for (const line of all("[data-cautions] li")) {
    const glyph = line.querySelector("svg") as SVGElement;
    const words = line.querySelector("span.min-w-0") as HTMLElement;
    const first =
      words.getBoundingClientRect().top + parseFloat(getComputedStyle(words).lineHeight) / 2;
    const off = Math.abs(middle(glyph.getBoundingClientRect()) - first);
    await expect(off, `${state}: the glyph on the first line`).toBeLessThanOrEqual(1);
  }
  for (const compare of all('[data-compare="none"]')) {
    const button = compare.querySelector<HTMLElement>('[data-choice="give"]');
    const note = compare.querySelector("p") as HTMLElement;
    if (button === null) continue;
    await expect(
      Math.abs(inkStart(note) - inkStart(button)),
      `${state}: the note under the button's words`,
    ).toBeLessThanOrEqual(1);
    const range = document.createRange();
    range.selectNodeContents(button);
    const lefts = [...range.getClientRects()].map((r) => r.left);
    await expect(
      Math.max(...lefts) - Math.min(...lefts),
      `${state}: a wrapped label starts at the start edge (${width})`,
    ).toBeLessThanOrEqual(1);
  }
  for (const row of all("[data-in-use]")) {
    const name = row.querySelector("bdi") as HTMLElement;
    const keep = row.querySelector('[data-choice="keep"]') as HTMLElement;
    await expect(lineCount(name), `${state}: the name in use on one line`).toBe(1);
    const under = keep.getBoundingClientRect().top >= name.getBoundingClientRect().bottom;
    await expect(under, `${state}: keep under the name only when narrow`).toBe(width === "phone");
  }
}

/** What one state shows, whatever the language, the mode and the width. */
async function expectState(root: HTMLElement, state: ColourState, locale: Locale, width: Width) {
  const m = locale === "th" ? th : en;
  const view = colourFixture(locale, state);
  const node = nodeOf(view);
  const all = (selector: string) => root.querySelectorAll<HTMLElement>(selector);
  const offers = all("[data-offer]").length;
  const primary = all('button[data-variant="primary"]').length;
  await expect(primary, `${state}: at most one primary`).toBeLessThanOrEqual(1);
  // No box wider than its column, at any width.
  await expect(root.scrollWidth, `${state}: nothing past an edge`).toBeLessThanOrEqual(
    root.clientWidth + 1,
  );
  // The order never changes: the offers or the values, the own colour, the comparison.
  const order = [...all("[data-offers], [data-values], [data-own-row], [data-compare]")].map(
    (el) =>
      el.hasAttribute("data-compare") ? 2 : el.hasAttribute("data-own-row") ? 1 : (0 as number),
  );
  await expect(order, `${state}: the order of the body`).toEqual([...order].sort());

  await expectDetails(root, state, width);
  switch (state) {
    case "offers":
    case "skipped":
    case "failedOverOffers":
      await expect(offers).toBe(3);
      await expect(root.textContent).toContain(fill(m.business.color.offered, { count: "3" }));
      await expect(root.textContent).toContain(m.business.color.usedForNow);
      await expect(all("[data-next-action]")).toHaveLength(1);
      await expect(all("[data-next-subject]")).toHaveLength(1);
      break;
    case "twoOffers":
      await expect(offers).toBe(2);
      await expect(root.textContent).toContain(fill(m.business.color.offered, { count: "2" }));
      break;
    case "picked":
    case "compared":
      await expect(all("[data-values]")).toHaveLength(1);
      await expect(all("[data-part]")).toHaveLength(6);
      await expect(all("[data-others]")).toHaveLength(1);
      await expect(all("[data-rest]")[0]?.textContent).toBe(m.business.color.rest);
      break;
    case "given":
    case "givenRed":
      await expect(all("[data-values] [data-colour-name]")[0]?.textContent).toBe(node.carried?.hex);
      await expect(all("[data-part]")).toHaveLength(6);
      break;
    case "rulesFailed":
      // The try failed: the button and the line before it are the slot's (ORV-396 F1).
      await expect(all("[data-values]")).toHaveLength(1);
      await expect(all('[data-choice="ask"]')).toHaveLength(0);
      await expect(all("[data-takes-place]")).toHaveLength(0);
      break;
    case "rules":
      await expect(all("[data-values]")).toHaveLength(1);
      await expect(all("[data-rest]")[0]?.textContent).toBe(m.business.label.byRule);
      await expect(all("[data-all]")).toHaveLength(1);
      // Said before the press, with the price beside it (row 13).
      await expect(all("[data-takes-place]")).toHaveLength(1);
      await expect(all("[data-ask-note]")[0]?.textContent).toMatch(/\$|US/);
      await expect(all('[data-choice="ask"]')).toHaveLength(1);
      break;
    case "outOfDate":
      await expect(all('[data-values] [data-choice="keep"]')).toHaveLength(1);
      await expect(all('[data-choice="ask"]')).toHaveLength(0);
      break;
    case "round":
      await expect(root.textContent).toContain(m.business.color.round);
      await expect(all('[data-in-use] [data-choice="keep"]')).toHaveLength(1);
      // The offer with the hex in use is not shown twice.
      await expect(offers).toBe(1);
      await expect(all("[data-values]")).toHaveLength(0);
      break;
    case "rivalsOnly":
      // Never a heading over nothing for the main colour (review R2): the values, or the way to ask.
      await expect(all("[data-values]")).toHaveLength(1);
      await expect(all("[data-values] [data-colour-name]")[0]?.textContent).not.toBe("");
      await expect(all('[data-field="signature"]')).toHaveLength(0);
      break;
    case "none":
      await expect(all('[data-choice="ask"]')).toHaveLength(1);
      await expect(all("[data-ask-note]")).toHaveLength(1);
      await expect(all("[data-greys] [data-part]")).toHaveLength(4);
      break;
    case "failed":
      await expect(all('[data-choice="ask"]')).toHaveLength(0);
      await expect(all('[data-choice="giveOwn"][data-variant="primary"]')).toHaveLength(1);
      break;
    case "waiting":
      await expect(root.textContent).toContain(m.business.color.needsPersonality);
      await expect(all('[data-choice="giveOwn"][data-variant="primary"]')).toHaveLength(1);
      break;
    case "making":
      await expect(all("[data-making] > *")).toHaveLength(3);
      break;
    case "makingAgain":
      await expect(all("[data-values]")).toHaveLength(1);
      await expect(all("[data-making]")).toHaveLength(0);
      break;
  }
  if (state === "skipped") await expect(all("[data-offer]")).toHaveLength(3);
  if (state === "compared") await expect(all('[data-compare="list"]')).toHaveLength(1);
}

/** Offers side by side from a group of 34 rem, one under the other below it. */
async function expectOfferLayout(root: HTMLElement, width: Width) {
  const [first, second] = [...root.querySelectorAll<HTMLElement>("[data-offer]")].map((el) =>
    el.getBoundingClientRect(),
  );
  if (first === undefined || second === undefined) throw new Error("no two offers");
  if (width === "half") {
    await expect(second.top).toBe(first.top);
    await expect(second.height).toBe(first.height);
  } else await expect(second.top).toBeGreaterThanOrEqual(first.bottom);
}

function states(
  list: readonly ColourState[],
  locale: Locale,
  mode: "light" | "dark",
  width: Width,
): Story {
  return {
    render: () => (
      <Under profile="neutral" mode={mode}>
        {inLocale(
          locale,
          <div className="flex flex-col gap-8 py-4">
            {list.map((state) => (
              <div key={state} data-case={state} style={{ width: WIDTHS[width] }}>
                <Step view={colourFixture(locale, state)} state={state} />
              </div>
            ))}
          </div>,
        )}
      </Under>
    ),
    play: async ({ canvasElement }) => {
      for (const state of list) {
        const root = canvasElement.querySelector(`[data-case="${state}"]`) as HTMLElement;
        await expectState(root, state, locale, width).catch((error: Error) => {
          throw new Error(`${state}: ${error.message}\n${error.stack ?? ""}`);
        });
        if (state === "offers") await expectOfferLayout(root, width);
      }
    },
  };
}

export const ChooseThaiLightPanel: Story = states(FIRST, "th", "light", "panel");
export const ChooseThaiDarkPanel: Story = states(FIRST, "th", "dark", "panel");
export const ChooseEnglishLightPanel: Story = states(FIRST, "en", "light", "panel");
export const ChooseEnglishDarkPanel: Story = states(FIRST, "en", "dark", "panel");
export const ChooseThaiLightHalf: Story = states(FIRST, "th", "light", "half");
export const ChooseThaiDarkHalf: Story = states(FIRST, "th", "dark", "half");
export const ChooseEnglishLightHalf: Story = states(FIRST, "en", "light", "half");
export const ChooseEnglishDarkHalf: Story = states(FIRST, "en", "dark", "half");
export const ChooseThaiLightPhone: Story = states(FIRST, "th", "light", "phone");
export const ChooseThaiDarkPhone: Story = states(FIRST, "th", "dark", "phone");
export const ChooseEnglishLightPhone: Story = states(FIRST, "en", "light", "phone");
export const ChooseEnglishDarkPhone: Story = states(FIRST, "en", "dark", "phone");
export const AskThaiLightPanel: Story = states(SECOND, "th", "light", "panel");
export const AskThaiDarkPanel: Story = states(SECOND, "th", "dark", "panel");
export const AskEnglishLightPanel: Story = states(SECOND, "en", "light", "panel");
export const AskEnglishDarkPanel: Story = states(SECOND, "en", "dark", "panel");
export const AskThaiLightHalf: Story = states(SECOND, "th", "light", "half");
export const AskThaiDarkHalf: Story = states(SECOND, "th", "dark", "half");
export const AskEnglishLightHalf: Story = states(SECOND, "en", "light", "half");
export const AskEnglishDarkHalf: Story = states(SECOND, "en", "dark", "half");
export const AskThaiLightPhone: Story = states(SECOND, "th", "light", "phone");
export const AskThaiDarkPhone: Story = states(SECOND, "th", "dark", "phone");
export const AskEnglishLightPhone: Story = states(SECOND, "en", "light", "phone");
export const AskEnglishDarkPhone: Story = states(SECOND, "en", "dark", "phone");

// ----- the presses -----

const one = (state: ColourState, props: Partial<Parameters<typeof Step>[0]> = {}) => (
  <div style={{ width: WIDTHS.panel }}>
    <Step view={colourFixture("th", state)} state={state} {...props} />
  </div>
);
const button = (root: HTMLElement, choice: string) =>
  root.querySelector<HTMLElement>(`[data-choice="${choice}"]`) as HTMLElement;

/** "Use this colour" sends the offer's hex with its draft and option. */
export const Pick: Story = {
  render: () => one("offers"),
  play: async ({ canvasElement }) => {
    enter.mockReset();
    const second = canvasElement.querySelector('[data-offer="2"]') as HTMLElement;
    await userEvent.click(button(second, "use"));
    await expect(enter).toHaveBeenCalledTimes(1);
    await expect(enter).toHaveBeenCalledWith({
      node: "color",
      kind: "own",
      payload: { hex: "#2E3A87", draft: { id: "color-draft", option: 2 } },
    });
  },
};

/** A press that did not save says why in the offer's own tile. */
export const PickRefused: Story = {
  render: () => one("offers", { failure: th.business.notAllowed }),
  play: async ({ canvasElement }) => {
    enter.mockReset();
    const third = canvasElement.querySelector('[data-offer="3"]') as HTMLElement;
    await userEvent.click(button(third, "use"));
    await waitFor(() => expect(third.textContent).toContain(th.business.notAllowed));
    await expect(canvasElement.querySelector('[data-offer="1"]')?.textContent).not.toContain(
      th.business.notAllowed,
    );
  },
};

/** While a press is saved it loads, and every other press is inert. */
export const Saving: Story = {
  render: () => one("offers", { pending: "saving" }),
  play: async ({ canvasElement }) => {
    const uses = [...canvasElement.querySelectorAll('[data-choice="use"]')];
    for (const use of uses) await expect(use).toHaveAttribute("aria-disabled", "true");
    await expect(button(canvasElement, "giveOwn")).toHaveAttribute("aria-disabled", "true");
  },
};

/** "Keep this colour" sends the pick again, with the draft it came from. */
export const Keep: Story = {
  render: () => one("round"),
  play: async ({ canvasElement }) => {
    enter.mockReset();
    await userEvent.click(button(canvasElement, "keep"));
    await expect(enter).toHaveBeenCalledTimes(1);
    await expect(enter).toHaveBeenCalledWith({
      node: "color",
      kind: "own",
      payload: { hex: "#2F6B4F", draft: { id: "color-draft", option: 1 } },
    });
  },
};

/** A colour of one's own: a missing # is added, small letters are fine, the sample waits for both. */
export const GiveOwn: Story = {
  render: () => one("none"),
  play: async ({ canvasElement }) => {
    enter.mockReset();
    await userEvent.click(button(canvasElement, "giveOwn"));
    const input = within(canvasElement).getByLabelText(th.business.color.own.field);
    await waitFor(() => expect(input).toHaveFocus());
    await userEvent.type(input, "7a22c");
    await expect(canvasElement.querySelector("[data-own-sample]")).toBeNull();
    await userEvent.click(button(canvasElement, "saveOwn"));
    await expect(enter).not.toHaveBeenCalled();
    await expect(canvasElement.textContent).toContain(th.business.color.hexInvalid);
    await userEvent.type(input, "7");
    const sample = canvasElement.querySelector("[data-own-sample]") as HTMLElement;
    await expect(sample.getBoundingClientRect().width).toBe(96);
    await userEvent.click(button(canvasElement, "saveOwn"));
    await expect(enter).toHaveBeenCalledTimes(1);
    await expect(enter).toHaveBeenCalledWith({
      node: "color",
      kind: "own",
      payload: { hex: "#7A22C7" },
    });
  },
};

/** The one press that asks: it is handed to the wrapper, which claims the step for the person. */
export const Ask: Story = {
  render: () => one("none"),
  play: async ({ canvasElement }) => {
    ask.mockReset();
    await userEvent.click(button(canvasElement, "ask"));
    await expect(ask).toHaveBeenCalledOnce();
  },
};

/** The optional comparison opens today's editor in place of the body, and cancel comes back. */
export const Compare: Story = {
  render: () => one("offers"),
  play: async ({ canvasElement }) => {
    await userEvent.click(button(canvasElement, "give"));
    await expect(canvasElement.querySelector('[data-editor="lineup"]')).not.toBeNull();
    await expect(canvasElement.textContent).toContain(th.business.color.compareNote);
    await expect(canvasElement.querySelector("[data-offer]")).toBeNull();
    await userEvent.click(button(canvasElement, "cancel"));
    await waitFor(() => expect(button(canvasElement, "give")).toHaveFocus());
  },
};

/** With a list the closed face says the result; opened, the list and the change control. */
export const Compared: Story = {
  render: () => one("compared"),
  play: async ({ canvasElement }) => {
    const panel = canvasElement.querySelector('[data-compare="list"]') as HTMLElement;
    await expect(panel.querySelector("[data-compare-result]")?.textContent).not.toBe("");
    await expect(panel.querySelector("[data-lineup]")).toBeNull();
    await userEvent.click(within(panel).getByRole("button", { name: th.business.color.compared }));
    await expect(panel.querySelectorAll("[data-lineup] dt")).toHaveLength(2);
    await expect(panel.querySelector("[data-lineup-thin]")?.textContent).toBe(
      fill(th.business.color.compareThin, { count: "2" }),
    );
    await expect(button(panel, "change")).toBeInTheDocument();
  },
};

/** Copy: focus stays, the glyph is a tick, and it is said once. No real clipboard is written to. */
export const Copy: Story = {
  render: () => one("offers"),
  play: async ({ canvasElement }) => {
    const write = fn().mockResolvedValue(undefined);
    const was = Object.getOwnPropertyDescriptor(Navigator.prototype, "clipboard");
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: write },
    });
    try {
      const copy = within(canvasElement).getByRole("button", {
        name: fill(th.business.color.copy, { hex: "#2F6B4F" }),
      });
      await userEvent.click(copy);
      await expect(write).toHaveBeenCalledTimes(1);
      await expect(write).toHaveBeenCalledWith("#2F6B4F");
      await waitFor(() => expect(copy).toHaveAttribute("data-copy", "copied"));
      await expect(copy).toHaveFocus();
      await expect(canvasElement.textContent).toContain(
        fill(th.business.color.copied, { hex: "#2F6B4F" }),
      );
    } finally {
      Reflect.deleteProperty(navigator, "clipboard");
      if (was !== undefined) Object.defineProperty(Navigator.prototype, "clipboard", was);
    }
  },
};

// ----- a new view and what the person typed (ORV-389 review F1) -----

/** What a play sends the screen next: a new view, a refusal, a request under way. */
interface Sent {
  state: ColourState;
  failure?: string | undefined;
  pending?: "saving" | "drafting" | null | undefined;
}
let send: (next: Partial<Sent>) => void = () => undefined;

function useSent(from: ColourState) {
  const [sent, setSent] = useState<Sent>({ state: from });
  send = (next) => setSent((now) => ({ ...now, ...next }));
  // One view per state, so a refusal alone is not a new view.
  const [views] = useState(() => new Map<ColourState, BusinessView>());
  const view = views.get(sent.state) ?? colourFixture("th", sent.state);
  views.set(sent.state, view);
  return { ...sent, view, setSent };
}

/** The step alone, fed as the wrapper feeds it. */
function Fed({ from }: { from: ColourState }) {
  const { view, failure, pending } = useSent(from);
  return (
    <div style={{ width: WIDTHS.panel }}>
      <Step view={view} failure={failure} pending={pending} />
    </div>
  );
}

/** The whole board, so the step can be closed and opened again. */
function FedBoard({ from }: { from: ColourState }) {
  const { view, failure, pending, setSent } = useSent(from);
  return (
    // The board screen fills the box it is given (ORV-379): here the window.
    <div className="h-dvh">
      <BusinessBoardScreen
        access="ready"
        view={view}
        signInHref="/account"
        listHref="/business"
        foundation={{
          pending: pending ?? null,
          outcomes: failure === undefined ? {} : { color: { failure } },
          onEnter: (entry) => {
            enter(entry);
            setSent((now) => ({ ...now, failure: undefined, pending: "saving" }));
          },
          onDraft: () => {
            ask();
            setSent((now) => ({ ...now, failure: undefined }));
          },
          onDismiss: () => setSent((now) => ({ ...now, failure: undefined })),
        }}
      />
    </div>
  );
}

const fed = (from: ColourState) => () => <Fed from={from} />;
const ownInput = (root: HTMLElement) =>
  root.querySelector<HTMLInputElement>("[data-own-editor] input");
const colourBody = () => document.body.querySelector<HTMLElement>("[data-colour-body]");

/** Sends the next thing and waits for the screen to take it. */
async function arrive(next: Partial<Sent>) {
  send(next);
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
}

async function typeOwn(root: HTMLElement, text: string) {
  await userEvent.click(button(root, "giveOwn"));
  await waitFor(() => expect(ownInput(root)).toHaveFocus());
  await userEvent.type(ownInput(root) as HTMLInputElement, text);
}

/** What was typed stays, with focus, when offers, a rules' colour or a mark arrive. */
export const TypedStaysThroughNewViews: Story = {
  render: fed("none"),
  play: async ({ canvasElement }) => {
    await typeOwn(canvasElement, "#7A2");
    for (const state of ["offers", "rules", "none", "failedOverOffers", "offers"] as const) {
      await arrive({ state });
      await expect(ownInput(canvasElement), state).toHaveValue("#7A2");
      await expect(ownInput(canvasElement), state).toHaveFocus();
    }
  },
};

/** Also after a save that was refused: the offers land and neither text nor focus moves. */
export const TypedStaysAfterRefusedSave: Story = {
  render: fed("none"),
  play: async ({ canvasElement }) => {
    await typeOwn(canvasElement, "7A22C7");
    await userEvent.keyboard("{Tab}{Enter}");
    await arrive({ failure: th.business.notAllowed });
    await userEvent.click(ownInput(canvasElement) as HTMLInputElement);
    await arrive({ state: "offers" });
    await expect(ownInput(canvasElement)).toHaveValue("7A22C7");
    await expect(ownInput(canvasElement)).toHaveFocus();
  },
};

/** A mark that clears alone keeps the field; the person's own "keep" closes it. */
export const TypedStaysThroughAMark: Story = {
  render: fed("outOfDate"),
  play: async ({ canvasElement }) => {
    await typeOwn(canvasElement, "#7A2");
    await arrive({ state: "picked" });
    await expect(ownInput(canvasElement)).toHaveValue("#7A2");
    await arrive({ state: "outOfDate" });
    await userEvent.click(button(canvasElement, "keep"));
    await arrive({ state: "picked" });
    await waitFor(() => expect(ownInput(canvasElement)).toBeNull());
  },
};

/** The person's own save that landed closes the field. */
export const OwnSaveClosesTheField: Story = {
  render: fed("none"),
  play: async ({ canvasElement }) => {
    await typeOwn(canvasElement, "#2E3A87");
    await userEvent.keyboard("{Tab}{Enter}");
    await arrive({ state: "given" });
    await waitFor(() => expect(ownInput(canvasElement)).toBeNull());
  },
};

async function openColour(canvasElement: HTMLElement) {
  // The board measures its cards before it draws them: longer than the default wait on a busy machine.
  const card = await waitFor(
    () => {
      const found = canvasElement.querySelector<HTMLElement>('.react-flow__node[data-id="color"]');
      if (found === null || found.style.visibility === "hidden") throw new Error("no card yet");
      return found;
    },
    { timeout: 8_000 },
  );
  await userEvent.click(card);
  await waitFor(() => expect(colourBody()).not.toBeNull());
  return colourBody() as HTMLElement;
}

async function closeColour() {
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(colourBody()).toBeNull());
}

/** A closed step keeps the text through the offers, and loses its field to the person's save only. */
export const TypedStaysWhileClosed: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <FedBoard from="none" />,
  play: async ({ canvasElement }) => {
    let body = await openColour(canvasElement);
    await typeOwn(body, "#7A2");
    await closeColour();
    for (const state of ["offers", "rules", "offers"] as const) await arrive({ state });
    body = await openColour(canvasElement);
    await expect(ownInput(body)).toHaveValue("#7A2");
    await userEvent.clear(ownInput(body) as HTMLInputElement);
    await userEvent.type(ownInput(body) as HTMLInputElement, "#2E3A87");
    await userEvent.click(button(body, "saveOwn"));
    await closeColour();
    await arrive({ state: "given", pending: null });
    body = await openColour(canvasElement);
    await expect(ownInput(body)).toBeNull();
    await closeColour();
  },
};

// ----- each refusal under its own press (ORV-389 review F2) -----

const REFUSED = th.business.notAllowed;
/** How many times the refusal is on the screen, and whether it stands inside `selector`. */
async function expectRefusal(root: HTMLElement, selector: string | null) {
  const lines = [...root.querySelectorAll("[data-step-failure]")].filter((el) =>
    el.textContent?.includes(REFUSED),
  );
  await expect(lines, selector ?? "nowhere").toHaveLength(selector === null ? 0 : 1);
  if (selector !== null)
    await expect(lines[0]?.closest(selector), `inside ${selector}`).not.toBeNull();
}

export const RefusalFollowsThePress: Story = {
  render: fed("rules"),
  play: async ({ canvasElement }) => {
    await typeOwn(canvasElement, "#7A22C7");
    await userEvent.click(button(canvasElement, "saveOwn"));
    await arrive({ failure: REFUSED });
    await expectRefusal(canvasElement, "[data-own-editor]");
    await userEvent.click(button(canvasElement, "cancelOwn"));
    await arrive({ failure: undefined });
    // Saved and refused, cancelled, then asked and refused: the reason is under the ask.
    await userEvent.click(button(canvasElement, "ask"));
    await arrive({ failure: REFUSED });
    await expectRefusal(canvasElement, "[data-ask-colours]");
    // The own field opened after it says nothing of its own.
    await userEvent.click(button(canvasElement, "giveOwn"));
    await expectRefusal(canvasElement, "[data-ask-colours]");
    // A save refused and then an ask: the line moves to the ask, and leaves the field.
    await userEvent.type(ownInput(canvasElement) as HTMLInputElement, "#7A22C7");
    await userEvent.click(button(canvasElement, "saveOwn"));
    await arrive({ failure: REFUSED });
    await expectRefusal(canvasElement, "[data-own-editor]");
    await userEvent.click(button(canvasElement, "ask"));
    await arrive({ failure: REFUSED });
    await expectRefusal(canvasElement, "[data-ask-colours]");
  },
};

export const RefusalStaysOutOfTheLineupEditor: Story = {
  render: fed("none"),
  play: async ({ canvasElement }) => {
    await userEvent.click(button(canvasElement, "ask"));
    await arrive({ failure: REFUSED });
    await userEvent.click(button(canvasElement, "give"));
    await expectRefusal(canvasElement, null);
    const [name, hex] = canvasElement.querySelectorAll<HTMLInputElement>(
      "[data-rows] input:not([type=file])",
    );
    await userEvent.type(name as HTMLInputElement, "ชาดอย");
    await userEvent.type(hex as HTMLInputElement, "#112233");
    await userEvent.click(button(canvasElement, "save"));
    await arrive({ failure: REFUSED });
    await expectRefusal(canvasElement, '[data-editor="lineup"]');
    await userEvent.click(button(canvasElement, "cancel"));
    await expectRefusal(canvasElement, null);
  },
};

/** A refused pick is said under that offer, never under an offer of a later round. */
export const RefusalLeavesWithItsOffer: Story = {
  render: fed("round"),
  play: async ({ canvasElement }) => {
    const first = canvasElement.querySelector('[data-offer="1"]') as HTMLElement;
    await userEvent.click(button(first, "use"));
    await arrive({ failure: REFUSED });
    await expectRefusal(canvasElement, '[data-offer="1"]');
    // Another draft, with no colour chosen: the same place holds another offer.
    await arrive({ state: "offers" });
    await expectRefusal(canvasElement, null);
  },
};

/** Closed while the press was under way: the reason is still under that press. */
export const RefusalAfterReopening: Story = {
  parameters: { layout: "fullscreen" },
  render: () => <FedBoard from="rules" />,
  play: async ({ canvasElement }) => {
    let body = await openColour(canvasElement);
    await typeOwn(body, "#7A22C7");
    await userEvent.click(button(body, "saveOwn"));
    await closeColour();
    await arrive({ failure: REFUSED, pending: null });
    body = await openColour(canvasElement);
    await expectRefusal(body, "[data-own-editor]");
    await userEvent.click(button(body, "cancelOwn"));
    await closeColour();
    // A pick among the other offers, which sit closed: they are open where the reason is.
    await arrive({ state: "picked" });
    body = await openColour(canvasElement);
    await userEvent.click(within(body).getByRole("button", { name: th.business.color.others }));
    await userEvent.click(button(body.querySelector("[data-others]") as HTMLElement, "use"));
    await closeColour();
    await arrive({ failure: REFUSED, pending: null });
    body = await openColour(canvasElement);
    await expectRefusal(body, "[data-others]");
    await closeColour();
  },
};
