import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { fill, type Messages, messagesFor } from "../i18n/messages/index";
import { pick } from "../i18n/locale";
import { PALETTE, stageGraph } from "./orivilo-canvas.data";
import { stageLayout, stagePictures } from "./account-stage";
import {
  expectGlass,
  expectNoGlyphClip,
  expectPaintAt,
  glassClips,
  groundOf,
  inVitest,
  parseCssColor,
  resolvedColor,
  type Rgba,
} from "../testing/visual-asserts";
import { atWindow, withMedia } from "../testing/window";
import { GOOGLE_G } from "./google-g.data";
import { AccountScreen, type AccountScreenView } from "./account";
import {
  FILLED_REFERENCE,
  FILLED_WAIT,
  FIXTURE_EMAIL,
  FIXTURE_WORKSPACE,
  FixtureLanguageSwitch,
  fixtureSignIn,
  LONG_EMAIL,
  LONG_THAI_NAME,
  signInCalls,
} from "./account-fixtures";

const meta = {
  title: "Examples/Application: Account",
  component: AccountScreen,
  args: { view: { kind: "not-configured" } },
  render: (args) => <AccountScreen {...args} languageSwitch={<FixtureLanguageSwitch />} />,
  parameters: {
    docs: {
      description: {
        component:
          "The account screen (ORV-347): the sign-in screen when nobody is signed in, always dark and with no navigation, and the account and not-configured views of the Studio shell. Nine states, each in Thai and in English. The words come from the catalog's `account` group; the email, the workspace name, the wait and the reference id are fixtures. The page that renders it owns the one `main`. On the signed-out screen a stage of sample work from the ORIVILO brand, a fixed picture and not the person's data, stands beside the card (under it at 360 px), with its one caption.",
      },
    },
  },
} satisfies Meta<typeof AccountScreen>;

export default meta;
type Story = StoryObj<typeof meta>;
type Locale = "th" | "en";

/** Each Thai story runs in the light toolbar and each English one in the dark toolbar (tech notes 20.4). */
const GLOBALS = {
  th: { locale: "th", mode: "light" },
  en: { locale: "en", mode: "dark" },
} as const;

const MESSAGES = { th: messagesFor("th"), en: messagesFor("en") } as const;

const FIXTURE_NOTE =
  "The data in this story is a fixture, and the sign-in action never reaches Google.";

function story(
  locale: Locale,
  what: string,
  view: AccountScreenView,
  play: (root: HTMLElement, m: Messages, locale: Locale) => Promise<void>,
  render?: Story["render"],
): Story {
  return {
    args: { view },
    globals: GLOBALS[locale],
    parameters: { docs: { description: { story: `${what} ${FIXTURE_NOTE}` } } },
    ...(render ? { render } : {}),
    play: async ({ canvasElement }) => play(canvasElement, MESSAGES[locale], locale),
  };
}

// ----- shared reads -----

const FOCUSABLE = "a[href], button, input, select, textarea, [tabindex], [contenteditable]";

function must<T extends Element>(root: ParentNode, selector: string): T {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`no element matches ${selector}`);
  return el;
}

const textOf = (el: Element) => (el.textContent ?? "").replace(/\s+/g, " ").trim();

/** The place the button holds, as four numbers. */
const boxOf = (el: Element) => {
  const { top, left, width, height } = el.getBoundingClientRect();
  return { top, left, width, height };
};

/** The drift bound of `signin-refusal-1`: the button moves at most 0.5 px. */
function expectSamePlace(a: ReturnType<typeof boxOf>, b: ReturnType<typeof boxOf>, why: string) {
  for (const key of ["top", "left", "width", "height"] as const)
    expect(Math.abs(a[key] - b[key]), `${why}: the button's ${key}`).toBeLessThanOrEqual(0.5);
}

/**
 * Where no ancestor clips (the shell views), a glyph is cut only by the window's edge: every glyph
 * box of the text under `el` lies inside the window (row 23).
 */
function expectGlyphsInWindow(el: Element) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let checked = 0;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim()) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) {
      checked += 1;
      expect(rect.left, "a glyph box starts inside the window").toBeGreaterThanOrEqual(0);
      expect(rect.right, "a glyph box ends inside the window").toBeLessThanOrEqual(
        document.documentElement.clientWidth,
      );
    }
  }
  expect(checked, "text to check").toBeGreaterThan(0);
}

/** No sideways scroll: the document is no wider than its window (row 23). */
function expectNoSidewaysScroll() {
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
    document.documentElement.clientWidth,
  );
}

/** How a control looks when it is not focused and when it is, in the properties a focus line sets. */
const lookOf = (el: Element) => {
  const s = getComputedStyle(el);
  return `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor} ${s.boxShadow}`;
};

/** Every focusable match of the screen but the stage's, which sits under `inert`; a disabled control stays seen. */
const focusablesOutsideInert = (screen: Element) =>
  [...screen.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !el.closest("[inert]"));

/**
 * The enabled focusable elements of the screen a person can reach, in document order: the stage's
 * own board holds elements with a `tabindex`, all under `inert` (row 7 reads them there).
 */
const enabledFocusables = (screen: Element) =>
  focusablesOutsideInert(screen).filter((el) => !el.matches(":disabled"));

// ----- the signed-out screen (rows 1, 2, 3, 7, 11, 23) -----

/** The corners of the window lie inside the dark screen, whatever the toolbar mode (row 11). */
function expectDarkToEveryCorner(screen: HTMLElement) {
  expect(screen.closest("[data-mode]")).toHaveAttribute("data-mode", "dark");
  const w = window.innerWidth;
  const h = window.innerHeight;
  for (const [x, y] of [
    [2, 2],
    [w - 2, 2],
    [2, h - 2],
    [w - 2, h - 2],
  ] as const)
    expect(screen.contains(document.elementFromPoint(x, y)), `the point ${x}, ${y}`).toBe(true);
}

/**
 * The card's and the button's place at a window width (design B2 and section 4): the card's start
 * inset and width, the button's start and width, each measured from the screen's own start edge.
 */
const FRAME = {
  1440: { card: [56, 400], button: [97, 318] },
  1280: { card: [48, 384], button: [89, 302] },
  360: { card: [16, 328], button: [41, 278] },
} as const;

function expectFrame(screen: HTMLElement, width: keyof typeof FRAME) {
  const origin = screen.getBoundingClientRect().left;
  const card = must(screen, "[data-signin-card]").getBoundingClientRect();
  const button = must(screen, "[data-signin-card] button").getBoundingClientRect();
  const [cardLeft, cardWidth] = FRAME[width].card;
  const [buttonLeft, buttonWidth] = FRAME[width].button;
  const near = (got: number, want: number, what: string) =>
    expect(Math.abs(got - want), `${what} at ${width}: ${got}, want ${want}`).toBeLessThanOrEqual(
      0.5,
    );
  near(card.left - origin, cardLeft, "the card's start inset");
  near(card.width, cardWidth, "the card's width");
  near(button.left - origin, buttonLeft, "the button's start");
  near(button.width, buttonWidth, "the button's width");
}

/**
 * The callback line names the button in straight quotes; the glyphs of that quoted name sit on one
 * line, so the person finds the name whole (design B6 and B15).
 */
function expectQuotedNameOnOneLine(line: Element, name: string) {
  const quoted = ['"', name, '"'].join("");
  const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
  const glyphs: { node: Node; at: number }[] = [];
  let text = "";
  for (let node = walker.nextNode(); node; node = walker.nextNode())
    for (let at = 0; at < (node.textContent ?? "").length; at += 1) {
      glyphs.push({ node, at });
      text += node.textContent?.[at] ?? "";
    }
  const start = text.indexOf(quoted);
  expect(start, "the quoted button name is in the line").toBeGreaterThanOrEqual(0);
  const middles = glyphs.slice(start, start + quoted.length).map(({ node, at }) => {
    const range = document.createRange();
    range.setStart(node, at);
    range.setEnd(node, at + 1);
    const box = range.getBoundingClientRect();
    return (box.top + box.bottom) / 2;
  });
  const lineHeight = Number.parseFloat(getComputedStyle(line).lineHeight);
  expect(lineHeight, "the line's height reads in px").toBeGreaterThan(0);
  expect(
    Math.max(...middles) - Math.min(...middles),
    "the quoted button name breaks across two lines",
  ).toBeLessThan(lineHeight / 2);
}

/** Tab walks the switch's enabled control, then the button, then leaves; each stop shows a focus mark (row 3). */
async function expectTabOrder(screen: HTMLElement) {
  const expected = enabledFocusables(screen);
  expect(expected).toHaveLength(2);
  expect(expected.at(-1)).toBe(must(screen, "[data-signin-card] button"));
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  for (const el of expected) {
    const rest = lookOf(el);
    await userEvent.tab();
    expect(document.activeElement).toBe(el);
    await Promise.all(el.getAnimations().map((animation) => animation.finished));
    expect(lookOf(el), "a focus mark shows").not.toBe(rest);
  }
  // The last stop is the browser's own Tab: the stage's board holds elements with a tabindex, all
  // under `inert`, and the synthetic Tab of user-event does not honour `inert` (it would land in them).
  if (inVitest) {
    const { userEvent: browser } = await import("vitest/browser");
    await browser.tab();
    expect(screen.contains(document.activeElement), "Tab leaves the screen").toBe(false);
  }
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

/** The card's parts in order, at the window as it is; each lies in the first 800 px (rows 1, 2, 7). */
function expectCardParts(root: HTMLElement, m: Messages) {
  const canvas = within(root);
  const screen = must<HTMLElement>(root, "[data-account-screen]");
  const card = must<HTMLElement>(screen, "[data-signin-card]");
  const parts = [...must(card, "[data-signin-parts]").children];
  expect(parts.map((part) => part.tagName)).toEqual(["DIV", "H1", "P", "FORM"]);
  const [mark, heading, brand, form] = parts as [
    HTMLElement,
    HTMLElement,
    HTMLElement,
    HTMLElement,
  ];
  expect(within(mark).getByRole("img", { name: m.logo.name })).toBeVisible();
  expect(textOf(heading)).toBe(m.account.signInHeading);
  expect(canvas.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  expect(brand).toHaveAttribute("lang", "en");
  expect(textOf(brand)).toBe(m.account.brandLine);
  expect(within(card).getAllByRole("button")).toHaveLength(1);
  const button = within(card).getByRole("button", { name: m.account.signInWithGoogle });
  expect(form).toContainElement(button);
  // Row 28: Google's G leads the label at 20 px, drawn inline (no request) and hidden from the tree.
  const icon = must<HTMLElement>(button, ".ds-button__icon");
  const g = must<SVGElement>(icon, "svg");
  expect(button.firstElementChild).toBe(icon);
  expect(g).toHaveAttribute("aria-hidden", "true");
  expect(g.getBoundingClientRect().width).toBeCloseTo(20, 1);
  expect(g.getBoundingClientRect().height).toBeCloseTo(20, 1);
  // At the label's start: the label's glyphs begin after the G's box ends (a trailing G fails).
  const label = [...button.childNodes].find((n) => n.nodeType === Node.TEXT_NODE);
  const labelRange = document.createRange();
  labelRange.selectNodeContents(label ?? button);
  const [labelBox] = labelRange.getClientRects();
  expect(labelBox?.left ?? 0).toBeGreaterThanOrEqual(g.getBoundingClientRect().right);
  // The empty live region is in the card and in the accessibility tree before any refusal, with no
  // height and no gap, so a line that comes later is announced and the button does not move.
  const region = must<HTMLElement>(card, "[data-signin-status]");
  expect(card.querySelectorAll('[role="status"]')).toHaveLength(1);
  expect(region).toHaveAttribute("role", "status");
  expect(region).toHaveAttribute("aria-live", "polite");
  expect(region.textContent).toBe("");
  expect(getComputedStyle(region).display, "the empty region is not display none").not.toBe("none");
  expect(canvas.getAllByRole("status"), "the empty region is in the tree").toContain(region);
  expect(region.getBoundingClientRect().height, "the empty region has no height").toBe(0);
  expect(
    Math.abs(form.getBoundingClientRect().height - button.getBoundingClientRect().height),
    "no gap under the button",
  ).toBeLessThanOrEqual(0.5);
  // No other words in the card: the heading, the brand line and the button's label only.
  expect(textOf(card)).toBe(
    [m.account.signInHeading, m.account.brandLine, m.account.signInWithGoogle].join(""),
  );
  for (const part of [mark, heading, brand, button])
    expect(part.getBoundingClientRect().bottom).toBeLessThanOrEqual(800);
  // Row 7, the card's side: one image named ORIVILO, and it comes before the h1.
  const marks = canvas.getAllByRole("img", { name: m.logo.name });
  expect(marks).toHaveLength(1);
  expect(marks[0]?.compareDocumentPosition(heading) ?? 0).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  // Row 2: every focusable outside the card is in the switch's slot, the first child of the screen.
  const slot = screen.firstElementChild;
  expect(slot).not.toContainElement(card);
  for (const el of focusablesOutsideInert(screen))
    expect(
      card.contains(el) || slot?.contains(el),
      "a focusable outside the card and the switch",
    ).toBe(true);
}

/**
 * Row 28, the rendered half: the G on the button paints Google's four colours where the file puts
 * them (the red arc at the top, the yellow one at the start, the green one at the foot, the blue bar),
 * read from one screenshot. A G that is missing, empty or recoloured fails; it needs Vitest browser mode.
 */
async function expectGoogleGPaints(screen: HTMLElement) {
  const g = must<SVGSVGElement>(screen, "[data-signin-card] button .ds-button__icon svg");
  await expectPaintAt(g, [
    { x: 19.5, y: 12.5, hex: "#FD4641" },
    { x: 12, y: 20.5, hex: "#FFD10E" },
    { x: 19.5, y: 28.5, hex: "#0EBC60" },
    { x: 26.5, y: 20.5, hex: "#3186FF" },
  ]);
}

/**
 * The button's face on the dark screen is the fill the record of Google's G names (ruling of ORV-347
 * comment 11240). A change of the face fails here and reopens that ruling.
 */
async function expectButtonFace(screen: HTMLElement) {
  const button = must<HTMLElement>(screen, "[data-signin-card] button");
  // The stage mounts in the same task as the first render and holds the thread for a while under
  // load, so the face settles later than the default second of waiting allows.
  await waitFor(
    () =>
      expect(
        getComputedStyle(button).backgroundColor,
        "The sign-in button's face changed: the ruling of ORV-347 comment 11240 (the button departs from Google's white face, recorded in google-g.data.ts) must be looked at again.",
      ).toBe(GOOGLE_G.departures[0].measuredFill),
    { timeout: 8000 },
  );
}

// ----- the stage of sample work (rows 4 to 9, 23, 31 to 33; ORV-350) -----

/** Every wait of the stage is a condition with a bound, never a fixed time. */
const STAGE_WAIT = { timeout: 8000 } as const;

/** Clause 1's closed lists: the pieces and the edges of the stage at 1280 and 1440, and at 360. */
const WIDE_NODES = ["bb-colour", "bb-logo", "c-pal", "l-logo", "u-board"];
const WIDE_EDGES = ["e19", "e20", "e22", "e23"];
const NARROW_NODES = ["u-board"];

/** The zoom the design states for the stage (B7, "Why 0.70"), written here and not read from the code. */
const DESIGN_ZOOM = 0.7;

const THAI_GLYPH = /[฀-๿]/;

/** The palette match of `signin-stage-1` clause 12 (W6): a hex code, a colour name or the lime note. */
const PALETTE_MATCH = (text: string) =>
  /#[0-9A-Fa-f]{6}/.test(text) ||
  ["Violet", "Violet on ink", "Ink", "Canvas", "Lime"].some((name) => text.includes(name)) ||
  text.includes(MESSAGES.en.orvCanvas.palette.limeNote) ||
  text.includes(MESSAGES.th.orvCanvas.palette.limeNote);

/**
 * What the stage's pieces say, in English in both locales (clause 11): the node titles, their
 * ports and the brand in use's own line, as the two forms draw them. Pinned as a literal so the
 * Thai story and the English one hold the same string (row 31).
 */
const PIECES_TEXT = {
  wide: "Logo3 pagesIdeaConstructionEarlierLogoorivilo-brand-spec-v1.1.md §2 to §4Palette6 pagesReasonsEarlierProportionPaletteorivilo-brand-spec-v1.1.md §5, §10The brand in use8 pagesMockupsThe real mark and screens on AI scenesLogoPaletteTypeIn usebrand-ci-method.md §8; orivilo-brand-identity-v1.md §802 Logo12 pagesLogoorivilo-brand-spec-v1.1.md §1, §203 Colour and type9 pagesPaletteTypeorivilo-brand-spec-v1.1.md §5; DESIGN.md §4Press Enter or Space to select the node, Up or Down or Left or Right to move it, C to Connect to another node, Delete or Backspace to delete, Escape to deselectPress Enter or Space to select the edge, Delete or Backspace to delete, 1 2 3 to change its meaning, Escape to deselect",
  narrow:
    "The brand in use8 pagesMockupsThe real mark and screens on AI scenesLogoPaletteTypeIn usebrand-ci-method.md §8; orivilo-brand-identity-v1.md §8Press Enter or Space to select the node, Up or Down or Left or Right to move it, C to Connect to another node, Delete or Backspace to delete, Escape to deselectPress Enter or Space to select the edge, Delete or Backspace to delete, 1 2 3 to change its meaning, Escape to deselect",
} as const;

const meets = (a: DOMRect, b: { left: number; top: number; right: number; bottom: number }) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/** The elements of the stage's own board, never those of a board drawn inside one of its nodes. */
function ownOf(pieces: HTMLElement, selector: string): HTMLElement[] {
  const board = pieces.querySelector<HTMLElement>('.ds-board[data-ground="none"]');
  return [...pieces.querySelectorAll<HTMLElement>(selector)].filter(
    (el) => board !== null && el.closest(".ds-board") === board,
  );
}

/**
 * The stage once the screen has measured, drawn its pieces at the layout of this window and joined
 * them: the stage mounts on the client only, so the first read waits for it. Returns the layout the
 * window's size gives, which `account-stage.test.ts` pins to the design's table.
 */
async function stageReady(screen: HTMLElement) {
  const { width, height } = screen.getBoundingClientRect();
  const layout = stageLayout({ w: width, h: height });
  const stage = must<HTMLElement>(screen, "[data-signin-stage]");
  const origin = screen.getBoundingClientRect().left;
  const ids = layout.places.map((place) => place.id).sort();
  const edgeCount = layout.form === "wide" ? WIDE_EDGES.length : 0;
  const pieces = await waitFor(() => {
    const found = stage.querySelector<HTMLElement>("[data-stage-pieces]");
    expect(found, "the stage mounts after the first measure").not.toBeNull();
    const nodes = ownOf(found as HTMLElement, ".react-flow__node");
    expect(nodes.map((n) => n.dataset["id"]).sort()).toEqual(ids);
    for (const place of layout.places) {
      const node = nodes.find((n) => n.dataset["id"] === place.id);
      expect(node?.style.visibility, `${place.id} is measured`).not.toBe("hidden");
      const left = origin + layout.view.x + place.x * layout.view.zoom;
      expect(Math.abs((node?.getBoundingClientRect().left ?? 0) - left)).toBeLessThanOrEqual(1);
    }
    expect(ownOf(found as HTMLElement, ".react-flow__edge")).toHaveLength(edgeCount);
    return found as HTMLElement;
  }, STAGE_WAIT);
  return { stage, pieces, layout };
}

/** The animations whose target lies inside `el`, the stage's lights among them (row 9). */
const animationsIn = (el: Element) =>
  document.getAnimations().filter((a) => {
    const target = a.effect instanceof KeyframeEffect ? a.effect.target : null;
    return target !== null && el.contains(target);
  });
const runningIn = (el: Element) => animationsIn(el).filter((a) => a.playState === "running");
const nameOf = (a: Animation) => (a instanceof CSSAnimation ? a.animationName : a.constructor.name);

/**
 * A real pointer click at the centre of each stage node leaves the document's focus, every
 * `aria-selected` and every class list unchanged (row 7). The click goes through the browser's own
 * input, so `inert` decides where it lands; the Storybook page keeps no such input and skips it.
 */
async function expectClickChangesNothing(stage: HTMLElement, nodes: readonly HTMLElement[]) {
  if (!inVitest) return;
  const { userEvent: pointer } = await import("vitest/browser");
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  const look = () =>
    [stage, ...stage.querySelectorAll("*")]
      .map((el) => `${el.getAttribute("class") ?? ""}|${el.getAttribute("aria-selected") ?? ""}`)
      .join("\n");
  const focus = document.activeElement;
  const before = look();
  for (const node of nodes) await pointer.click(node, { force: true });
  // The pointer stays where the last click left it; the next play must not start with it over its button.
  await pointer.unhover(document.body);
  expect(document.activeElement, "a click on a piece moves the focus").toBe(focus);
  expect(look(), "a click on a piece changes a class or a selection").toBe(before);
}

/** The signed-out screen's stage at a window width: rows 4 to 9, 23 and 31 to 33. */
async function expectStage(
  root: HTMLElement,
  m: Messages,
  locale: Locale,
  width: 1440 | 1280 | 360,
) {
  const wide = width !== 360;
  const screen = must<HTMLElement>(root, "[data-account-screen]");
  const cardEl = must<HTMLElement>(screen, "[data-signin-card]");
  const button = must<HTMLElement>(cardEl, "button");
  const atFirstRender = boxOf(button);
  const { stage, pieces, layout } = await stageReady(screen);
  const card = cardEl.getBoundingClientRect();
  const nodes = ownOf(pieces, ".react-flow__node");
  const edges = ownOf(pieces, ".react-flow__edge");
  const caption = must<HTMLElement>(screen, "[data-stage-caption]");
  // A path with no box (the edge's focus halo is not drawn) is not a line on the screen.
  const edgePaths = edges
    .flatMap((edge) => [...edge.querySelectorAll("path")])
    .filter((path) => {
      const box = path.getBoundingClientRect();
      return box.width > 0 || box.height > 0;
    });

  // Rows 4 and 6: the closed lists, and the caption in the page's language.
  expect(nodes.map((n) => n.dataset["id"]).sort()).toEqual(wide ? WIDE_NODES : NARROW_NODES);
  expect(edges.map((e) => e.getAttribute("data-id")).sort()).toEqual(wide ? WIDE_EDGES : []);
  expect(textOf(caption)).toBe(m.account.stageCaption);
  expect(
    caption.closest("[data-signin-stage]"),
    "the caption is page text, outside the stage",
  ).toBeNull();
  expect(
    stage.compareDocumentPosition(caption) & Node.DOCUMENT_POSITION_FOLLOWING,
    "the caption follows the stage",
  ).toBeTruthy();
  for (const credit of document.querySelectorAll(
    '.react-flow__attribution, a[href*="reactflow"], a[href*="xyflow"]',
  )) {
    const box = credit.getBoundingClientRect();
    expect(box.width > 0 && box.height > 0, "the library's credit has a box").toBe(false);
  }
  if (wide) {
    // Every piece, every line and the caption lie on the end side of the card.
    for (const node of nodes)
      expect(
        node.getBoundingClientRect().left,
        `${node.dataset["id"]} is beside the card`,
      ).toBeGreaterThanOrEqual(card.right);
    for (const path of edgePaths)
      expect(path.getBoundingClientRect().left, "a line is beside the card").toBeGreaterThanOrEqual(
        card.right,
      );
    expect(
      caption.getBoundingClientRect().left,
      "the caption is beside the card",
    ).toBeGreaterThanOrEqual(card.right);
    // The brand in use's own line, in English, inside its piece.
    const collage = must(pieces, '.react-flow__node[data-id="u-board"]').getBoundingClientRect();
    for (const line of [MESSAGES.en.orvCanvas.use.badge, MESSAGES.en.orvCanvas.use.noteShort]) {
      const el = [...pieces.querySelectorAll("*")].find(
        (e) => e.children.length === 0 && textOf(e) === line,
      );
      expect(el, `the collage holds "${line}"`).toBeDefined();
      const box = (el ?? stage).getBoundingClientRect();
      expect(box.width).toBeGreaterThan(0);
      expect(box.left).toBeGreaterThanOrEqual(collage.left);
      expect(box.right).toBeLessThanOrEqual(collage.right);
      expect(box.top).toBeGreaterThanOrEqual(collage.top);
      expect(box.bottom).toBeLessThanOrEqual(collage.bottom);
    }
    // Row 5: the card stands alone, and no line or port meets the margin around it.
    expect(cardEl.closest(".react-flow__node"), "the card is not a piece").toBeNull();
    const margin = {
      left: card.left - 16,
      top: card.top - 16,
      right: card.right + 16,
      bottom: card.bottom + 16,
    };
    for (const handle of ownOf(pieces, ".react-flow__handle"))
      expect(meets(handle.getBoundingClientRect(), margin), "a port meets the card").toBe(false);
    for (const path of edgePaths)
      expect(meets(path.getBoundingClientRect(), margin), "a line meets the card").toBe(false);
    // Each drawn line is an edge of the graph the stage was given, and its ends are pieces of the list.
    const graph = stageGraph(MESSAGES.en, layout.places);
    for (const edge of edges) {
      const id = edge.getAttribute("data-id");
      const given = graph.edges.find((e) => e.id === id);
      expect(given, `${id} is an edge of the stage's graph`).toBeDefined();
      expect(WIDE_NODES, `${id} source`).toContain(given?.source);
      expect(WIDE_NODES, `${id} target`).toContain(given?.target);
    }
    // Row 33: the card is the largest block, and the board's zoom is the design's, at both sizes.
    for (const node of nodes) {
      const box = node.getBoundingClientRect();
      expect(
        card.width * card.height,
        `${node.dataset["id"]} is smaller than the card`,
      ).toBeGreaterThan(box.width * box.height);
    }
    const viewport = must(pieces, ".react-flow__viewport");
    expect(new DOMMatrixReadOnly(getComputedStyle(viewport).transform).a).toBeCloseTo(
      DESIGN_ZOOM,
      4,
    );
    // Row 32: the palette piece shows five swatches and no words.
    const palette = must(pieces, '.react-flow__node[data-id="c-pal"]');
    const swatches = [...palette.querySelectorAll("[data-swatch]")];
    expect(swatches).toHaveLength(PALETTE.length);
    for (const swatch of swatches) expect(swatch.textContent).toBe("");
    expect(PALETTE_MATCH(palette.textContent ?? "")).toBe(false);
  } else {
    // Row 6: one piece under the card, the caption after it, the brand in use's line only inside it.
    expectNoSidewaysScroll();
    expect(stage.getBoundingClientRect().top, "the stage is under the card").toBeGreaterThanOrEqual(
      card.bottom,
    );
    for (const el of screen.querySelectorAll("*")) {
      if (stage.contains(el)) continue;
      for (const catalog of Object.values(MESSAGES))
        for (const line of [catalog.orvCanvas.use.badge, catalog.orvCanvas.use.noteShort])
          expect(textOf(el), "the collage's line repeated as page text").not.toBe(line);
    }
    // Row 23, the stage's part: the caption's glyphs stay whole.
    expectNoGlyphClip(caption, screen);
  }

  // Row 7: one image named by `account.stageAlt`, after the button, nothing inside it exposed or reachable.
  expect(within(root).getAllByRole("img", { name: m.account.stageAlt })).toEqual([stage]);
  const exposed = [...stage.querySelectorAll("*")].filter(
    (el) => el.tagName !== "STYLE" && !el.closest('[aria-hidden="true"]'),
  );
  expect(exposed, "an element of the stage is exposed").toEqual([]);
  expect(
    button.compareDocumentPosition(stage) & Node.DOCUMENT_POSITION_FOLLOWING,
    "the stage follows the button",
  ).toBeTruthy();
  for (const el of stage.querySelectorAll(FOCUSABLE))
    expect(el.closest("[inert]"), "a focusable of the stage outside inert").not.toBeNull();
  await expectClickChangesNothing(stage, nodes);

  // Row 31: English pieces in both locales; the name and the caption in the page's language.
  expect(pieces).toHaveAttribute("lang", "en");
  expect(THAI_GLYPH.test(pieces.textContent ?? ""), "a Thai glyph in a piece").toBe(false);
  expect(textOf(pieces)).toBe(wide ? PIECES_TEXT.wide : PIECES_TEXT.narrow);
  expect(stage.closest("[lang]")?.getAttribute("lang")).toBe(locale);
  expect(caption.closest("[lang]")?.getAttribute("lang")).toBe(locale);

  // Row 8 (and row 10's played half): each picture is its node's, lazy, sized, and the button holds.
  const pictures = stagePictures(layout);
  for (const node of nodes) {
    const imgs = [...node.querySelectorAll("img")];
    expect(imgs.map((img) => new URL(img.src).pathname).sort()).toEqual(
      pictures
        .filter((p) => p.node === node.dataset["id"])
        .map((p) => p.file)
        .sort(),
    );
  }
  const imgs = [...pieces.querySelectorAll("img")];
  expect(imgs).toHaveLength(pictures.length);
  for (const img of imgs) {
    expect(img.getAttribute("loading")).toBe("lazy");
    expect(img.getAttribute("decoding")).toBe("async");
    expect(Number(img.getAttribute("width"))).toBeGreaterThan(0);
    expect(Number(img.getAttribute("height"))).toBeGreaterThan(0);
  }
  await waitFor(() => {
    for (const img of imgs)
      expect(img.complete && img.naturalWidth > 0, `${img.src} loaded`).toBe(true);
  }, STAGE_WAIT);
  expectSamePlace(atFirstRender, boxOf(button), "between the first render and the loaded pictures");

  // Row 9: the lines flow, in the recipe's own animation, and nothing else in the stage moves.
  if (!wide) {
    expect(runningIn(stage), "nothing in the narrow stage moves").toEqual([]);
    return;
  }
  expect(pieces.querySelectorAll('.ds-node[data-status="running"]')).toHaveLength(0);
  const lights: Animation[] = [];
  for (const edge of edges) {
    expect(
      edge.querySelector(".ds-edge[data-flowing]"),
      `${edge.getAttribute("data-id")} flows`,
    ).not.toBeNull();
    expect(edge.querySelector(".ds-edge__light")).not.toBeNull();
    await waitFor(() => {
      const own = animationsIn(edge);
      expect(own.map((a) => [nameOf(a), a.playState])).toEqual([["ds-edge-light", "running"]]);
    }, STAGE_WAIT);
    lights.push(...animationsIn(edge));
  }
  expect(runningIn(stage).map(nameOf), "another animation runs in the stage").toEqual(
    Array(WIDE_EDGES.length).fill("ds-edge-light"),
  );
  // One whole cycle of each light, walked by its own timeline in quarters (its duration is read), and
  // the button reads the same place at every step.
  const cycle = (a: Animation) => {
    const { duration } = (a.effect as KeyframeEffect).getComputedTiming();
    expect(typeof duration).toBe("number");
    return Number(duration);
  };
  for (const a of lights) a.pause();
  for (const quarter of [0, 1, 2, 3, 4])
    for (const a of lights) {
      a.currentTime = (cycle(a) * quarter) / 4;
      expectSamePlace(atFirstRender, boxOf(button), `at ${quarter} of 4 of a cycle`);
    }
  for (const a of lights) a.play();
  // With the system set to reduce motion no light runs (the media emulation needs the browser runner).
  if (inVitest)
    await withMedia("prefers-reduced-motion", "reduce", async () => {
      await waitFor(() => expect(runningIn(stage)).toEqual([]), STAGE_WAIT);
    });
}

// ----- the glass of the stage (rows 12, 13 and 34; ORV-351) -----

/** The members of the stage glass and their solid grounds (tech notes 2.2). */
const CARD_GLASS = ["--cmp-card-panel-stage", "--cmp-card-panel-stage-bg"] as const;
const NODE_GLASS = ["--cmp-node-stage", "--cmp-node-stage-bg"] as const;

/** The share of the stage glass in dark (`signin-glass-1`), written here and not read from the token. */
const STAGE_SHARE = 0.4;
/** The inner layer's top and foot shares (design B12 item 7), to two places. */
const LAYER_TOP = 0.08;
const LAYER_FOOT = 0.03;

/** The relative luminance of a colour taken whole, its alpha set aside (W8's method). */
function luminanceOf([r, g, b]: Rgba): number {
  const channel = (v: number) => {
    const x = v / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/**
 * The colours a strip's computed `background-image` paints, top first, and `null` when it paints no
 * gradient. A colour is read as the browser serialised it, so `color-mix` has already resolved.
 */
function stopsOfStrip(strip: Element): Rgba[] | null {
  const image = getComputedStyle(strip).backgroundImage;
  if (image === "none") return null;
  expect(image, "a strip paints a linear gradient").toMatch(/^linear-gradient\(/);
  expect(image.match(/gradient\(/g), "a strip paints one gradient layer").toHaveLength(1);
  return (image.match(/(?:rgba?|color)\([^)]*\)/g) ?? []).map(parseCssColor);
}

/** The cards of the stage as the page paints them, read from the drawn pieces (rows 12, 13 and 34). */
function glassHosts(screen: HTMLElement, pieces: HTMLElement) {
  return {
    card: must<HTMLElement>(screen, "[data-signin-card]"),
    nodes: ownOf(pieces, ".ds-node"),
    button: must<HTMLElement>(screen, "[data-signin-card] button"),
    strips: ownOf(pieces, ".ds-node__media"),
  };
}

/**
 * Row 12: the card and each stage node hold the glass of their own member tokens, at the stage share
 * where the browser can clip a background to the border area (solid where it cannot); the button
 * and every picture hold no filter, the button's ground is opaque, and every picture and each
 * ancestor up to its node is at opacity 1 (row 34).
 */
function expectStageGlass(screen: HTMLElement, pieces: HTMLElement, nodeIds: readonly string[]) {
  const { card, nodes, button } = glassHosts(screen, pieces);
  expect(screen.closest(".ds-backdrop"), "the screen draws on the stage backdrop").toHaveAttribute(
    "data-variant",
    "stage",
  );
  const expected = glassClips() ? STAGE_SHARE : 1;
  expect(expectGlass(card, ...CARD_GLASS), "the card's share").toBe(expected);
  expect(
    nodes.map((n) => n.closest<HTMLElement>(".react-flow__node")?.dataset["id"]).sort(),
  ).toEqual([...nodeIds].sort());
  for (const node of nodes)
    expect(expectGlass(node, ...NODE_GLASS), `${node.className} share`).toBe(expected);
  expect(getComputedStyle(button).backdropFilter, "the button holds no filter").toBe("none");
  expect(groundOf(button)[3], "the button's ground is opaque").toBe(1);
  for (const img of pieces.querySelectorAll("img")) {
    expect(getComputedStyle(img).backdropFilter, "a picture holds no filter").toBe("none");
    const node = img.closest(".ds-node");
    expect(node, "a picture lies in a stage node").not.toBeNull();
    for (let el: Element | null = img; el; el = el === node ? null : el.parentElement)
      expect(getComputedStyle(el).opacity, `${el.tagName} over a picture is opaque`).toBe("1");
  }
}

/** Each strip paints one opaque colour and no gradient: the layer's solid form (rows 13 and 34). */
function expectSolidStrips(strips: readonly HTMLElement[]) {
  expect(strips.length, "the stage has inner strips").toBeGreaterThan(0);
  for (const strip of strips) {
    expect(getComputedStyle(strip).backgroundImage, "a solid strip paints no gradient").toBe(
      "none",
    );
    expect(
      parseCssColor(getComputedStyle(strip).backgroundColor)[3],
      "a solid strip paints one opaque colour",
    ).toBe(1);
  }
}

/**
 * Row 34: every inner strip of a stage node paints the layer, two stops lighter than the card and
 * lit at the top, and no colour with an alpha of 1 while the cards are glass. The strip behind the
 * mark in `l-logo` is read by its selector (tech notes 21.2) and holds the values to two places.
 * Where the browser cannot clip a background to the border area the cards are solid and so is every
 * strip, which this reads as the solid form.
 */
function expectInnerLayers(screen: HTMLElement, pieces: HTMLElement, nodeIds: readonly string[]) {
  const { nodes, strips } = glassHosts(screen, pieces);
  for (const node of nodes) {
    const own = [...node.querySelectorAll<HTMLElement>(".ds-node__media")];
    expect(own.length, `${node.className} has an inner strip`).toBeGreaterThan(0);
    for (const strip of own) expect(strips, "a strip of a stage node").toContain(strip);
  }
  if (!glassClips()) return expectSolidStrips(strips);
  const cardGround = parseCssColor(resolvedColor(screen, "--ds-surface-card"));
  for (const strip of strips) {
    const stops = stopsOfStrip(strip);
    expect(stops, "a strip paints the layer").not.toBeNull();
    expect(stops, "the layer has a top and a foot").toHaveLength(2);
    for (const painted of [
      ...(stops ?? []),
      parseCssColor(getComputedStyle(strip).backgroundColor),
    ])
      expect(painted[3], "a strip paints no opaque colour while the cards are glass").toBeLessThan(
        1,
      );
    const [top, foot] = stops ?? [];
    expect(top?.[3], "the layer is lit at its top").toBeGreaterThan(foot?.[3] ?? 1);
    for (const stop of stops ?? []) {
      expect(stop[3], "a stop lets the glow through").toBeGreaterThan(0);
      expect(luminanceOf(stop), "a stop is lighter than the card").toBeGreaterThan(
        luminanceOf(cardGround),
      );
    }
  }
  if (!nodeIds.includes("l-logo")) return;
  const behindMark = must<HTMLElement>(pieces, '[data-id="l-logo"] .ds-node__media');
  expect(parseCssColor(getComputedStyle(behindMark).backgroundColor)[3], "no flat ground").toBe(0);
  const [top, foot] = stopsOfStrip(behindMark) ?? [];
  expect(top?.[3]).toBeCloseTo(LAYER_TOP, 2);
  expect(foot?.[3]).toBeCloseTo(LAYER_FOOT, 2);
}

/**
 * Rows 13 and 34, reduced: with the system set to reduce transparency the card and each node are
 * solid with no filter, and each strip paints one opaque colour and no gradient. The emulation
 * needs the browser runner, and `withMedia` has asserted it reads as set before this reads.
 */
async function expectStageSolid(screen: HTMLElement, pieces: HTMLElement) {
  await withMedia("prefers-reduced-transparency", "reduce", async () => {
    const { card, nodes, strips } = glassHosts(screen, pieces);
    expectGlass(card, ...CARD_GLASS, true);
    for (const node of nodes) expectGlass(node, ...NODE_GLASS, true);
    expectSolidStrips(strips);
  });
}

/** The glass of the stage at the window's width: row 12, row 34's layers, then row 13's solid form. */
async function expectGlassAt(screen: HTMLElement, wide: boolean) {
  const { pieces } = await stageReady(screen);
  const ids = wide ? WIDE_NODES : NARROW_NODES;
  expectStageGlass(screen, pieces, ids);
  expectInnerLayers(screen, pieces, ids);
  if (inVitest) await expectStageSolid(screen, pieces);
}

/**
 * ORV-350 S-3: the stage picks its form from the same breakpoint as the card's place (`lg`, on the
 * viewport), not from the screen's own width. A window of 1030 px whose screen element measures
 * 1014 (what a classic scrollbar leaves) draws the wide form, at the places of its measured size.
 * The width is set on the screen for the check and put back; it needs the browser runner's window.
 */
async function expectFormFollowsViewport(screen: HTMLElement) {
  if (!inVitest) return;
  await atWindow(1030, 800, async () => {
    screen.style.width = "1014px";
    try {
      await waitFor(() => expect(screen.getBoundingClientRect().width).toBe(1014));
      expect(matchMedia("(min-width: 64rem)").matches, "the window is at lg").toBe(true);
      const { width, height } = screen.getBoundingClientRect();
      const wide = stageLayout({ w: width, h: height }, "wide");
      const pieces = await waitFor(() => {
        const found = screen.querySelector<HTMLElement>("[data-stage-pieces]");
        expect(found, "the stage draws").not.toBeNull();
        const nodes = ownOf(found as HTMLElement, ".react-flow__node");
        expect(nodes.map((n) => n.dataset["id"]).sort()).toEqual(
          wide.places.map((place) => place.id).sort(),
        );
        return found as HTMLElement;
      }, STAGE_WAIT);
      expect(
        ownOf(pieces, ".react-flow__edge").length,
        "the wide form draws its lines",
      ).toBeGreaterThan(0);
    } finally {
      screen.style.width = "";
    }
  });
}

// ----- the composition from 1024 to 2560 (rows 1 to 7; ORV-352 wide-composition-1) -----

/** The six sizes of `wide-composition-1`. */
const SIX_SIZES = [
  [1024, 768],
  [1280, 800],
  [1440, 900],
  [1680, 1050],
  [1920, 1080],
  [2560, 1440],
] as const;

/** The stage's zoom in the band of a width (clause 5), written here and not read from the code. */
const bandZoom = (w: number) => (w >= 1200 ? 0.7 : 0.6);

/** Each piece's flow width and height, from the design's piece table (B7); the book parts at 440. */
const PIECE_FLOW: Record<string, readonly [number, number]> = {
  "l-logo": [360, 322],
  "c-pal": [360, 144],
  "u-board": [560, 392.1],
  "bb-logo": [440, 193.5],
  "bb-colour": [440, 193.5],
};

/** The 0.5 px tolerance of every measure in the spec. */
const TOLERANCE = 0.5;

const frame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));

/** The box of a node grown by every painted child of it (the node's name hangs outside its frame). */
function grownBox(node: Element) {
  const own = node.getBoundingClientRect();
  let { left, top, right, bottom } = own;
  for (const child of node.querySelectorAll("*")) {
    const box = child.getBoundingClientRect();
    if (box.width === 0 && box.height === 0) continue;
    // A part that is not painted (the port labels show on hover only) is not seen, so it is not measured.
    const look = getComputedStyle(child);
    if (look.opacity === "0" || look.visibility === "hidden") continue;
    left = Math.min(left, box.left);
    top = Math.min(top, box.top);
    right = Math.max(right, box.right);
    bottom = Math.max(bottom, box.bottom);
  }
  return { left, top, right, bottom };
}

/** The stage's own nodes and the boxes the play reads, once the stage is drawn at this window. */
async function compositionOf(screen: HTMLElement) {
  const { stage, pieces, layout } = await stageReady(screen);
  const nodes = ownOf(pieces, ".react-flow__node");
  const paths = ownOf(pieces, ".react-flow__edge")
    .flatMap((edge) => [...edge.querySelectorAll("path")])
    .filter((path) => {
      const box = path.getBoundingClientRect();
      return box.width > 0 || box.height > 0;
    });
  return { stage, pieces, layout, nodes, paths };
}

/** The node boxes by id, to compare two reads. */
const nodeBoxes = (nodes: readonly HTMLElement[]) =>
  Object.fromEntries(
    nodes.map((n) => {
      const { left, top, width, height } = n.getBoundingClientRect();
      return [n.dataset["id"] ?? "", [left, top, width, height]];
    }),
  );

/**
 * Row 7's wait: the stage has settled when two frames in a row report the same node boxes. A
 * condition with a bound, never a fixed time.
 */
async function expectSettled(screen: HTMLElement) {
  await waitFor(async () => {
    const { nodes } = await compositionOf(screen);
    const first = nodeBoxes(nodes);
    await frame();
    expect(nodeBoxes(ownOf(must(screen, "[data-stage-pieces]"), ".react-flow__node"))).toEqual(
      first,
    );
  }, STAGE_WAIT);
}

/**
 * Rows 1 to 6 of `wide-composition-1` at a window of `size`: every piece, line and the caption whole
 * inside the window with no sideways scroll (row 1); the start and end bands and the gaps within
 * their bounds (rows 2 and 3, clauses 1 to 3); the card alone at the start side (row 4); the zoom
 * of the size's band and the card the largest block (row 5); and each node's box as the layout
 * gives it, the same literal in both locales (row 6).
 */
async function expectComposition(screen: HTMLElement, size: readonly [number, number]) {
  const [width] = size;
  await expectSettled(screen);
  const { stage, layout, nodes, paths, pieces } = await compositionOf(screen);
  const windowWidth = document.documentElement.clientWidth;
  const windowHeight = document.documentElement.clientHeight;
  expect([windowWidth, windowHeight], "the window is the size under test").toEqual([...size]);
  const card = must<HTMLElement>(screen, "[data-signin-card]").getBoundingClientRect();
  const caption = must<HTMLElement>(screen, "[data-stage-caption]").getBoundingClientRect();
  expect(nodes.map((n) => n.dataset["id"]).sort(), "the five pieces are drawn").toEqual(WIDE_NODES);

  // Row 1: whole inside the window, no sideways scroll.
  const inside = (
    box: { left: number; top: number; right: number; bottom: number },
    what: string,
  ) => {
    expect(box.left, `${what} starts inside the window at ${width}`).toBeGreaterThanOrEqual(
      -TOLERANCE,
    );
    expect(box.top, `${what} starts inside the window at ${width}`).toBeGreaterThanOrEqual(
      -TOLERANCE,
    );
    expect(box.right, `${what} ends inside the window at ${width}`).toBeLessThanOrEqual(
      windowWidth + TOLERANCE,
    );
    expect(box.bottom, `${what} ends inside the window at ${width}`).toBeLessThanOrEqual(
      windowHeight + TOLERANCE,
    );
  };
  for (const node of nodes) {
    inside(node.getBoundingClientRect(), `${node.dataset["id"]}`);
    inside(grownBox(node), `${node.dataset["id"]} with its name`);
  }
  for (const path of paths) inside(path.getBoundingClientRect(), "a line");
  inside(caption, "the caption");
  expect(document.documentElement.scrollWidth, "no sideways scroll").toBeLessThanOrEqual(
    windowWidth,
  );

  // Rows 2 and 3: the bands and the gaps (clauses 1 to 3).
  const ranges: [number, number][] = [
    [card.left, card.right],
    ...nodes.map((n): [number, number] => {
      const box = n.getBoundingClientRect();
      return [box.left, box.right];
    }),
  ];
  const left = Math.min(card.left, caption.left, ...ranges.map((r) => r[0]));
  const right = Math.max(card.right, caption.right, ...ranges.map((r) => r[1]));
  expect(left, `the start band at ${width}`).toBeLessThanOrEqual(0.2 * windowWidth + TOLERANCE);
  expect(windowWidth - right, `the end band at ${width}`).toBeLessThanOrEqual(
    0.2 * windowWidth + TOLERANCE,
  );
  const merged: [number, number][] = [];
  for (const r of ranges.sort((a, b) => a[0] - b[0])) {
    const last = merged.at(-1);
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([r[0], r[1]]);
  }
  for (let i = 1; i < merged.length; i += 1)
    expect(
      (merged[i]?.[0] ?? 0) - (merged[i - 1]?.[1] ?? 0),
      `gap ${i} at ${width}`,
    ).toBeLessThanOrEqual(0.15 * windowWidth + TOLERANCE);

  // Row 4: the card alone at the start side, the pieces as one group at the end side.
  expect(card.width, "the card is a box").toBeGreaterThan(0);
  expect(screen.querySelector("[data-signin-card]")?.closest(".react-flow__node")).toBeNull();
  for (const node of nodes)
    expect(
      node.getBoundingClientRect().left,
      `${node.dataset["id"]} is beside the card`,
    ).toBeGreaterThanOrEqual(card.right - TOLERANCE);
  for (const path of paths)
    expect(path.getBoundingClientRect().left, "a line is beside the card").toBeGreaterThanOrEqual(
      card.right - TOLERANCE,
    );
  const margin = {
    left: card.left - 16,
    top: card.top - 16,
    right: card.right + 16,
    bottom: card.bottom + 16,
  };
  for (const handle of ownOf(pieces, ".react-flow__handle"))
    expect(meets(handle.getBoundingClientRect(), margin), "a port meets the card").toBe(false);
  for (const path of paths)
    expect(meets(path.getBoundingClientRect(), margin), "a line meets the card").toBe(false);
  const graph = stageGraph(MESSAGES.en, layout.places);
  const drawn = new Set(nodes.map((n) => n.dataset["id"]));
  for (const edge of ownOf(pieces, ".react-flow__edge")) {
    const given = graph.edges.find((e) => e.id === edge.getAttribute("data-id"));
    expect(given, "an edge of the stage's graph").toBeDefined();
    expect(drawn.has(given?.source), "the edge's source is drawn").toBe(true);
    expect(drawn.has(given?.target), "the edge's target is drawn").toBe(true);
  }

  // Row 5: the zoom of the width's band, and the card the largest block.
  const scale = new DOMMatrixReadOnly(
    getComputedStyle(must(stage, ".react-flow__viewport")).transform,
  ).a;
  expect(Math.abs(scale - bandZoom(width)), `the zoom at ${width}`).toBeLessThanOrEqual(0.001);
  for (const node of nodes) {
    const box = node.getBoundingClientRect();
    expect(
      card.width * card.height,
      `${node.dataset["id"]} is smaller than the card`,
    ).toBeGreaterThan(box.width * box.height);
  }

  // Row 6: each node's box is the layout's place and the design's size, whatever the language.
  const origin = screen.getBoundingClientRect().left;
  for (const node of nodes) {
    const id = node.dataset["id"] ?? "";
    const place = layout.places.find((p) => p.id === id);
    const flow = PIECE_FLOW[id];
    expect(place && flow, `${id} has a place and a size`).toBeTruthy();
    if (!place || !flow) continue;
    const box = node.getBoundingClientRect();
    const want = [
      origin + place.x * bandZoom(width),
      place.y * bandZoom(width),
      flow[0] * bandZoom(width),
      flow[1] * bandZoom(width),
    ];
    [box.left, box.top, box.width, box.height].forEach((got, i) =>
      expect(
        Math.abs(got - (want[i] ?? 0)),
        `${id} box ${["x", "y", "width", "height"][i]} at ${width}`,
      ).toBeLessThanOrEqual(TOLERANCE),
    );
  }
}

/** Moves the window with no reload and waits for it (row 7); inside an `atWindow`, which restores it. */
async function resizeTo(width: number, height: number) {
  const { page } = await import("vitest/browser");
  await page.viewport(width, height);
  await waitFor(() => expect([window.innerWidth, window.innerHeight]).toEqual([width, height]));
  await frame();
  await frame();
}

/**
 * The card's start and width and the caption's start at a window width, from the design's sections
 * 4 and 5 (W1) written as literals: the steps of the classes at their edges (1199 and 1200, 1439 and
 * 1440, 2559 and 2560), where a class that sorts the wrong way would show.
 */
const CARD_AND_CAPTION = [
  [1024, 32, 336, 408],
  [1199, 32, 336, 408],
  [1200, 40, 352, 480],
  [1279, 40, 352, 480],
  [1280, 48, 384, 528],
  [1439, 48, 384, 528],
  [1440, 56, 400, 600],
  [1680, 146, 400, 732],
  [1920, 236, 400, 864],
  [2559, 475.625, 400, 1215.45],
  [2560, 476, 400, 1216],
  [3000, 696, 400, 1436],
] as const;

/** The card's and the caption's places at the window as it is, within 0.5 px (W2, W3). */
function expectCardAndCaption(
  screen: HTMLElement,
  [width, start, cardWidth, captionStart]: (typeof CARD_AND_CAPTION)[number],
) {
  const origin = screen.getBoundingClientRect().left;
  const card = must(screen, "[data-signin-card]").getBoundingClientRect();
  const caption = must(screen, "[data-stage-caption]").getBoundingClientRect();
  const near = (got: number, want: number, what: string) =>
    expect(Math.abs(got - want), `${what} at ${width}: ${got}, want ${want}`).toBeLessThanOrEqual(
      TOLERANCE,
    );
  near(card.left - origin, start, "the card's start");
  near(card.width, cardWidth, "the card's width");
  near(caption.left - origin, captionStart, "the caption's start");
}

/** Rows 1 to 7: the composition at the six sizes, and after a resize from 1280 to 2560 and to 1024. */
async function expectCompositions(screen: HTMLElement) {
  if (!inVitest) return;
  for (const row of CARD_AND_CAPTION)
    await atWindow(row[0], 800, async () => expectCardAndCaption(screen, row));
  for (const size of SIX_SIZES)
    await atWindow(size[0], size[1], async () => {
      await expectComposition(screen, size);
      if (size[0] !== 1280) return;
      for (const next of [SIX_SIZES[5], SIX_SIZES[0]]) {
        await resizeTo(next[0], next[1]);
        await expectComposition(screen, next);
      }
    });
}

async function signedOutPlay(root: HTMLElement, m: Messages, locale: Locale) {
  const screen = must<HTMLElement>(root, "[data-account-screen]");
  await expectButtonFace(screen);
  // The card's place at 1440 and wider is its own short step: the window is the design's 1440 by 900.
  await atWindow(1440, 900, async () => {
    expectFrame(screen, 1440);
    await expectStage(root, m, locale, 1440);
    await expectGlassAt(screen, true);
  });
  for (const [width, narrow] of [
    [1280, false],
    [360, true],
  ] as const)
    await atWindow(width, 800, async () => {
      expectFrame(screen, width);
      await expectStage(root, m, locale, width);
      await expectGlassAt(screen, !narrow);
      expectCardParts(root, m);
      expectDarkToEveryCorner(screen);
      await expectTabOrder(screen);
      if (narrow) {
        expectNoSidewaysScroll();
        // The screen clips (`overflow-hidden`): a glyph past its edge is cut.
        expectNoGlyphClip(must(screen, "h1"), screen);
        expectNoGlyphClip(must(screen, "[data-signin-parts] p"), screen);
        expectNoGlyphClip(must(screen, "[data-signin-card] button"), screen);
      }
    });
  await expectFormFollowsViewport(screen);
  await expectCompositions(screen);
  // The shot is taken after the windows: a resize holds the screenshot lock (`atWindow`).
  if (inVitest) await expectGoogleGPaints(screen);
}

const SIGNED_OUT = {
  kind: "signed-out",
  signIn: fixtureSignIn(),
  pending: false,
  refusal: null,
} as const satisfies AccountScreenView;

export const SignedOut: Story = story(
  "th",
  "Signed out: the card alone, with the mark, the heading, the brand line and the one button, in the window's own dark.",
  SIGNED_OUT,
  signedOutPlay,
);

export const SignedOutInEnglish: Story = story(
  "en",
  "Signed out, in English.",
  SIGNED_OUT,
  signedOutPlay,
);

// ----- signing in (row 14) -----

/** The screen at rest until the button is pressed: the fixture action moves it to pending. */
function PressToSignIn({ view }: { view: Extract<AccountScreenView, { kind: "signed-out" }> }) {
  const [pending, setPending] = useState(false);
  return (
    <AccountScreen
      view={{ ...view, signIn: fixtureSignIn(() => setPending(true)), pending }}
      languageSwitch={<FixtureLanguageSwitch />}
    />
  );
}

const pressRender: Story["render"] = (args) =>
  args.view.kind === "signed-out" ? (
    <PressToSignIn view={args.view} />
  ) : (
    <AccountScreen {...args} />
  );

/** Two presses: the action runs once, the button keeps its name and its place, and announces the wait. */
async function signingInPlay(root: HTMLElement, m: Messages) {
  signInCalls.count = 0;
  const button = within(root).getByRole("button", { name: m.account.signInWithGoogle });
  const rest = boxOf(button);
  await userEvent.click(button);
  await userEvent.click(button);
  await waitFor(() => expect(button).toHaveAttribute("aria-busy", "true"));
  expect(signInCalls.count).toBe(1);
  expect(textOf(button)).toBe(`${m.account.signInWithGoogle}${m.account.signingIn}`);
  expect(within(button).getByRole("status")).toHaveTextContent(m.account.signingIn);
  expectSamePlace(rest, boxOf(button), "between rest and pending");
  const screen = must<HTMLElement>(root, "[data-account-screen]");
  for (const width of [1280, 360])
    await atWindow(width, 800, async () => expectDarkToEveryCorner(screen));
}

export const SigningIn: Story = story(
  "th",
  "Signing in: the button after a press, in the Button's loading state. It starts at rest and the press moves it to pending.",
  SIGNED_OUT,
  signingInPlay,
  pressRender,
);

export const SigningInInEnglish: Story = story(
  "en",
  "Signing in, in English.",
  SIGNED_OUT,
  signingInPlay,
  pressRender,
);

// ----- the refusals (rows 15 to 18, 23) -----

/**
 * The line in the status region, in the order the card shows it, and the button where it was: the
 * region is emptied for a read of the button's rest place and put back as it was (the card is
 * anchored by its top, so a line grows it downward and the button never moves).
 */
async function refusalPlay(
  root: HTMLElement,
  m: Messages,
  lines: readonly string[],
  quotesButton = false,
) {
  const screen = must<HTMLElement>(root, "[data-account-screen]");
  for (const width of [1280, 360])
    await atWindow(width, 800, async () => {
      expectDarkToEveryCorner(screen);
      const status = must<HTMLElement>(root, "[data-signin-status]");
      expect(within(status).getByText(m.account.problem)).toBeVisible();
      const shown = [...status.querySelectorAll("p")].map((p) => textOf(p));
      expect(shown).toEqual(lines);
      if (quotesButton)
        expectQuotedNameOnOneLine(must(status, "[data-signin-line]"), m.account.signInWithGoogle);
      const button = within(root).getByRole("button", { name: m.account.signInWithGoogle });
      const refused = boxOf(button);
      const held = [...status.childNodes];
      status.replaceChildren();
      const rest = boxOf(button);
      status.replaceChildren(...held);
      expectSamePlace(rest, refused, "between rest and refused");
      expectNoSidewaysScroll();
      expectNoGlyphClip(status, screen);
      expectNoGlyphClip(button, screen);
    });
}

const refused = (
  refusal: NonNullable<Extract<AccountScreenView, { kind: "signed-out" }>["refusal"]>,
) => ({ ...SIGNED_OUT, refusal }) satisfies AccountScreenView;

export const CallbackFailed: Story = story(
  "th",
  "Callback failed: the person came back from a Google sign-in that did not finish.",
  refused({ reason: MESSAGES.th.account.callbackFailed }),
  (root, m) => refusalPlay(root, m, [m.account.callbackFailed], true),
);

export const CallbackFailedInEnglish: Story = story(
  "en",
  "Callback failed, in English.",
  refused({ reason: MESSAGES.en.account.callbackFailed }),
  (root, m) => refusalPlay(root, m, [m.account.callbackFailed], true),
);

const limited = (locale: Locale) =>
  refused({
    reason: MESSAGES[locale].account.limitReason,
    retry: fill(MESSAGES[locale].account.limitRetry, { wait: pick(FILLED_WAIT, locale) }),
  });

const limitedLine = (m: Messages, locale: Locale) =>
  `${m.account.limitReason} ${fill(m.account.limitRetry, { wait: pick(FILLED_WAIT, locale) })}`;

export const Limited: Story = story(
  "th",
  "Limited: too many sign-in attempts from the network, with the wait kept whole on one line.",
  limited("th"),
  (root, m) => refusalPlay(root, m, [limitedLine(m, "th")]),
);

export const LimitedInEnglish: Story = story(
  "en",
  "Limited, in English.",
  limited("en"),
  (root, m) => refusalPlay(root, m, [limitedLine(m, "en")]),
);

export const Failed: Story = story(
  "th",
  "Failed: the sign-in cannot start right now.",
  refused({ reason: MESSAGES.th.account.failed }),
  (root, m) => refusalPlay(root, m, [m.account.failed]),
);

export const FailedInEnglish: Story = story(
  "en",
  "Failed, in English.",
  refused({ reason: MESSAGES.en.account.failed }),
  (root, m) => refusalPlay(root, m, [m.account.failed]),
);

const withReference = (locale: Locale) =>
  refused({ reason: MESSAGES[locale].account.failed, reference: pick(FILLED_REFERENCE, locale) });

export const FailedWithReference: Story = story(
  "th",
  "Failed with a reference: the failure line, then the reference id on a line of its own.",
  withReference("th"),
  (root, m) => refusalPlay(root, m, [m.account.failed, pick(FILLED_REFERENCE, "th")]),
);

export const FailedWithReferenceInEnglish: Story = story(
  "en",
  "Failed with a reference, in English.",
  withReference("en"),
  (root, m) => refusalPlay(root, m, [m.account.failed, pick(FILLED_REFERENCE, "en")]),
);

// ----- the shell views (rows 19 to 23) -----

/** The shell views: the mark, the heading, no card, no switch, and nothing wider than the window at 360. */
async function shellPlay(root: HTMLElement, m: Messages, lines: readonly string[]) {
  const canvas = within(root);
  expect(canvas.getByRole("img", { name: m.logo.name })).toBeVisible();
  expect(canvas.getByRole("heading", { level: 1, name: m.account.heading })).toBeVisible();
  expect(root.querySelector("[data-signin-card]")).toBeNull();
  expect(root.querySelector("[data-account-screen]")).toBeNull();
  expect(root.querySelector("[data-signin-stage]")).toBeNull();
  expect(root.querySelector('[data-mode="dark"] [data-account-screen]')).toBeNull();
  const shown = [...root.querySelectorAll("h1 ~ p")].map((p) => textOf(p));
  expect(shown).toEqual(lines);
  await atWindow(360, 800, async () => {
    expectNoSidewaysScroll();
    for (const el of root.querySelectorAll("h1, h1 ~ p, h1 ~ div a, h1 ~ div button"))
      expectGlyphsInWindow(el);
  });
}

async function notConfiguredPlay(root: HTMLElement, m: Messages) {
  await shellPlay(root, m, [m.account.notConfigured]);
  // No button, no link, no refusal line: the one line says why.
  expect(within(root).queryAllByRole("button")).toHaveLength(0);
  expect(within(root).queryAllByRole("link")).toHaveLength(0);
  expect(root.querySelector("[data-signin-status]")).toBeNull();
}

const NOT_CONFIGURED = { kind: "not-configured" } as const satisfies AccountScreenView;

export const NotConfigured: Story = story(
  "th",
  "Not configured: sign-in is not set up in this environment, so the screen says so and offers no button.",
  NOT_CONFIGURED,
  notConfiguredPlay,
);

export const NotConfiguredInEnglish: Story = story(
  "en",
  "Not configured, in English.",
  NOT_CONFIGURED,
  notConfiguredPlay,
);

const signedIn = (email: string, workspace: string) =>
  ({
    kind: "signed-in",
    email,
    workspace,
    businessesHref: "/business",
    signOut: fixtureSignIn(),
  }) as const satisfies AccountScreenView;

/** Signed in: the email and workspace lines, the way on to `/business`, and sign out; no sign-in button. */
async function signedInPlay(root: HTMLElement, m: Messages, email: string, workspaceLine: string) {
  await shellPlay(root, m, [fill(m.account.signedInAs, { email }), workspaceLine]);
  const canvas = within(root);
  expect(canvas.getByRole("link", { name: m.account.openBusinesses })).toHaveAttribute(
    "href",
    "/business",
  );
  expect(canvas.getByRole("button", { name: m.account.signOut })).toBeVisible();
  expect(canvas.queryByRole("button", { name: m.account.signInWithGoogle })).toBeNull();
  expect(root.querySelector("[data-signin-status]")).toBeNull();
}

// The Thai story carries row 23's long values, so the wrap shows in the narrow check; the English
// one carries row 20's own (ana@example.com, Ana Studio).
export const SignedIn: Story = story(
  "th",
  "Signed in: the account's email and workspace, a way on to the businesses and sign out. Its email and workspace name are long, to show they wrap.",
  signedIn(LONG_EMAIL, LONG_THAI_NAME),
  (root, m) =>
    signedInPlay(root, m, LONG_EMAIL, fill(m.account.workspace, { name: LONG_THAI_NAME })),
);

export const SignedInInEnglish: Story = story(
  "en",
  "Signed in, in English.",
  signedIn(FIXTURE_EMAIL, FIXTURE_WORKSPACE),
  (root, m) =>
    signedInPlay(root, m, FIXTURE_EMAIL, fill(m.account.workspace, { name: FIXTURE_WORKSPACE })),
);

/** An empty name shows the unnamed line, never "Your workspace:" with nothing after it (row 22). */
async function unnamedPlay(root: HTMLElement, m: Messages, email: string) {
  await signedInPlay(root, m, email, m.account.workspaceUnnamed);
  const prefix = m.account.workspace.split("{")[0]?.trim() ?? "";
  expect(prefix).not.toBe("");
  expect(root.textContent).not.toContain(prefix);
}

export const SignedInNoWorkspaceName: Story = story(
  "th",
  "Signed in with no workspace name: the line says the workspace has no name yet.",
  signedIn(FIXTURE_EMAIL, ""),
  (root, m) => unnamedPlay(root, m, FIXTURE_EMAIL),
);

export const SignedInNoWorkspaceNameInEnglish: Story = story(
  "en",
  "Signed in with no workspace name, in English. Its email is long, to show it wraps.",
  signedIn(LONG_EMAIL, ""),
  (root, m) => unnamedPlay(root, m, LONG_EMAIL),
);
