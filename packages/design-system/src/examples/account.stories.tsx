import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { fill, type Messages, messagesFor } from "../i18n/messages/index";
import { pick } from "../i18n/locale";
import { expectNoGlyphClip, expectPaintAt, inVitest } from "../testing/visual-asserts";
import { atWindow } from "../testing/window";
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
          "The account screen (ORV-347): the sign-in screen when nobody is signed in, always dark and with no navigation, and the account and not-configured views of the Studio shell. Nine states, each in Thai and in English. The words come from the catalog's `account` group; the email, the workspace name, the wait and the reference id are fixtures. The page that renders it owns the one `main`. The board of sample work beside the card is not drawn in these stories yet.",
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

/** The enabled focusable elements of the screen, in document order. */
const enabledFocusables = (screen: Element) =>
  [...screen.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !el.matches(":disabled"));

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
  await userEvent.tab();
  expect(screen.contains(document.activeElement), "Tab leaves the screen").toBe(false);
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
  for (const el of screen.querySelectorAll(FOCUSABLE))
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
  await waitFor(() =>
    expect(
      getComputedStyle(button).backgroundColor,
      "The sign-in button's face changed: the ruling of ORV-347 comment 11240 (the button departs from Google's white face, recorded in google-g.data.ts) must be looked at again.",
    ).toBe(GOOGLE_G.departures[0].measuredFill),
  );
}

async function signedOutPlay(root: HTMLElement, m: Messages) {
  const screen = must<HTMLElement>(root, "[data-account-screen]");
  await expectButtonFace(screen);
  // The card's place at 1440 and wider is its own short step: the window is the design's 1440 by 900.
  await atWindow(1440, 900, async () => expectFrame(screen, 1440));
  for (const [width, narrow] of [
    [1280, false],
    [360, true],
  ] as const)
    await atWindow(width, 800, async () => {
      expectFrame(screen, width);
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
