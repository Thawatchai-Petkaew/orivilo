import {
  BUSINESS_NODES,
  type BusinessNodeId,
  type BusinessView,
  type FoundationNodeId,
} from "@orivilo/intent-engine";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Under } from "../components/matrix";
import { exactContrast, inVitest, lastShadowColor, parseCssColor } from "../testing/visual-asserts";
import { parkPointer } from "../testing/window";
import type { Locale } from "../i18n/locale";
import { fill, type Messages } from "../i18n/messages/index";
import { BusinessBoardScreen } from "./business-board";
import { givenEntry, nameEntry, answeredEntry, PERSONALITY_ANSWERS } from "./foundation-fixtures";
import { sourcesOf } from "./logo-mark-fixtures";
import { nextStepView } from "./next-step-fixtures";
import { ENGLISH_VIEW, THAI_VIEW, foundationProject } from "./business-fixtures";
import { atWindow, en, FixtureNote, inEnglish, textOf, th } from "./business-story-helpers";
import { fieldLabel, nodeTitle } from "./business-text";
import {
  nodeEl,
  viewNode,
  boardReady,
  viewportOf,
  dialogNamed,
  closeViewer,
  LEAD_NODES,
  stateWord,
  settled,
  zoomOf,
  NEXT_NAMED,
  nextStory,
  expectCardsApart,
  ViewHost,
  forgetWidth,
  draftedCards,
  type NodeId,
} from "./business-board.stories";

const meta = {
  title: "Examples/Application: Business board card",
  component: BusinessBoardScreen,
  args: { access: "ready", view: THAI_VIEW, signInHref: "/account", listHref: "/business" },
  decorators: [
    (Story, { parameters }) => (
      <>
        <FixtureNote
          readings={parameters["fixtureReadings"] === true}
          drafts={parameters["fixtureDrafts"] === true}
        />
        <Story />
      </>
    ),
  ],
} satisfies Meta<typeof BusinessBoardScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

// ----- the card at rest -----

/** A story of the screen on a view, in a language and a mode. */
const viewStory = (
  view: BusinessView,
  locale: Locale,
  play: (canvasElement: HTMLElement, m: Messages) => Promise<void>,
  mode: "light" | "dark" = "light",
): Story => ({
  decorators: locale === "en" ? [inEnglish] : [],
  render: () => (
    <Under profile="neutral" mode={mode}>
      <ViewHost view={view} locale={locale} />
    </Under>
  ),
  play: async ({ canvasElement }) => {
    await play(canvasElement, locale === "th" ? th : en);
  },
});

const bodyOf = (root: HTMLElement, id: string) =>
  nodeEl(root, id).querySelector(".ds-node__body") as HTMLElement;

/** The lines of a card's body, one per child element: the state line first, then the value, then the tile. */
const bodyLines = (root: HTMLElement, id: string) =>
  [...(bodyOf(root, id).firstElementChild as HTMLElement).children].map(textOf);

/** One lead node's value at rest: its state line, then its first answer under its field label, or the state line only. */
async function expectLeadRest(
  root: HTMLElement,
  m: Messages,
  view: BusinessView,
  id: BusinessNodeId,
) {
  const node = viewNode(view, id);
  const first = node.fields.find((f) => f.answer !== null);
  const lines = bodyLines(root, id);
  await expect(lines[0]).toBe(stateWord(m, id, node.state));
  if (first?.answer == null) {
    await expect(lines, `${id} holds its state line only`).toHaveLength(1);
    return;
  }
  const value = bodyOf(root, id).querySelector("bdi") as HTMLElement;
  await expect(textOf(value)).toBe(first.answer.text.replace(/\s+/g, " ").trim());
  // The label stands over the answer, and the answer is clamped to three lines.
  const label = within(bodyOf(root, id)).getByText(fieldLabel(m, first.field));
  await expect(
    label.compareDocumentPosition(value) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  await expect(getComputedStyle(value.parentElement as HTMLElement).webkitLineClamp).toBe("3");
}

/** Row 23, the lead nodes: each shows its first answer under its field label; a card with none shows its state line. */
async function leadValuesPlay(root: HTMLElement, m: Messages, view: BusinessView) {
  await boardReady(root);
  for (const id of BUSINESS_NODES.filter((n) => n !== "positioning")) {
    await expectLeadRest(root, m, view, id);
  }
  // Positioning before an agreed statement: its state line and the next tile only.
  await expect(bodyOf(root, "positioning").querySelectorAll("bdi")).toHaveLength(0);
}

export const ValuesLead: Story = nextStory("N1", "th", (root, m) =>
  leadValuesPlay(root, m, nextStepView("N1", "th")),
);

export const ValuesLeadEnglish: Story = nextStory("N1", "en", (root, m) =>
  leadValuesPlay(root, m, nextStepView("N1", "en")),
);

/** The text of a foundation value, in its `bdi`, equal to what the view holds. */
async function expectOwn(root: HTMLElement, id: string, text: string, clamp: string) {
  const own = bodyOf(root, id).querySelector("bdi") as HTMLElement;
  await expect(textOf(own)).toBe(text.replace(/\s+/g, " ").trim());
  await expect(getComputedStyle(own.parentElement as HTMLElement).webkitLineClamp).toBe(clamp);
}

const foundationNode = <Id extends FoundationNodeId>(view: BusinessView, id: Id) =>
  view.foundation.find((n) => n.id === id) as Extract<
    BusinessView["foundation"][number],
    { id: Id }
  >;

/**
 * Row 23, design 5.2 row P4: the Colour card's strip stands 40 board px high in a 72 px Panel
 * hidden from assistive technology, the card stays 137.8 board px, and every filled segment reads
 * against the Panel's ground through its fill or its swatch edge, at 1.2 or more. A segment with
 * no fill carries no swatch mark, so it shows as an empty slot.
 */
async function expectStripReads(root: HTMLElement, filled: number) {
  const strip = bodyOf(root, "color").querySelector('[data-strip="light"]') as HTMLElement;
  const panel = strip.closest(".ds-panel") as HTMLElement;
  await expect(panel, "the strip sits in a Panel").not.toBeNull();
  await expect(panel.getAttribute("aria-hidden")).toBe("true");
  const zoom = zoomOf(root);
  await expect(panel.getBoundingClientRect().height / zoom).toBeCloseTo(72, 0);
  await expect(strip.getBoundingClientRect().height / zoom).toBeCloseTo(40, 0);
  const card = nodeEl(root, "color").getBoundingClientRect().height / zoom;
  await expect(Math.abs(card - 137.8), `the Colour card is ${card} px high`).toBeLessThanOrEqual(1);

  const ground = parseCssColor(getComputedStyle(panel).backgroundColor);
  await expect(ground[3], "the Panel's ground is opaque").toBe(1);
  const segments = [...strip.querySelectorAll<HTMLElement>("[data-segment]")];
  await expect(segments.filter((s) => s.style.backgroundColor !== "")).toHaveLength(filled);
  for (const segment of segments) {
    const name = segment.getAttribute("data-segment");
    if (segment.style.backgroundColor === "") {
      await expect(segment.hasAttribute("data-swatch"), `${name} has no mark`).toBe(false);
      continue;
    }
    await expect(segment.getAttribute("data-swatch"), `${name} is marked`).toBe("role");
    const style = getComputedStyle(segment);
    await expect(style.boxShadow, `${name} has an edge`).not.toBe("none");
    const fill = parseCssColor(style.backgroundColor);
    const [r, g, b, a] = parseCssColor(lastShadowColor(style.boxShadow));
    const edge = [r, g, b].map((c, i) => c * a + (fill[i] ?? 0) * (1 - a)) as [
      number,
      number,
      number,
    ];
    const read = Math.max(exactContrast(fill, ground), exactContrast(edge, ground));
    await expect(read, `${name} reads against the Panel`).toBeGreaterThanOrEqual(1.2);
  }
}

/** Row 23, the strategy values: the positioning statement, the personality, the architecture word, the name, the core idea. */
async function strategyValuesPlay(root: HTMLElement, m: Messages, locale: Locale) {
  await boardReady(root);
  const view = nextStepView("N8", locale);
  // N8: Positioning agreed, personality given, architecture derived, the name, the core idea.
  await expectOwn(root, "positioning", view.positioning.statement?.text ?? "", "4");
  await expectOwn(root, "identity-frame", foundationNode(view, "identity-frame").person ?? "", "3");
  await expect(bodyLines(root, "architecture")).toEqual([
    m.business.state.derived,
    m.business.architecture.single,
  ]);
  await expectOwn(root, "name", foundationNode(view, "name").name ?? "", "2");
  await expectOwn(root, "core-idea", foundationNode(view, "core-idea").statement?.text ?? "", "3");
  // The Core idea card at rest holds no gate line; the viewer's description keeps it.
  const idea = textOf(nodeEl(root, "core-idea").querySelector(".ds-node") as HTMLElement);
  await expect(idea.includes(m.business.coreIdea.gatePassed)).toBe(false);
  await expect(idea.includes(m.business.state.gate)).toBe(false);
  await expect(
    bodyOf(root, "name").querySelector("[data-next-tile]"),
    "the card the walk names is Logo type, not Name",
  ).toBeNull();
  // Colour is carried on with no competitors to compare with: one swatch and its family, as a draft.
  const color = bodyOf(root, "color");
  await expect(color.querySelector("[data-node-mark]")).toHaveAttribute("data-node-mark", "draft");
  await expect(color.querySelectorAll("[data-segment]")).toHaveLength(1);
  await expect(textOf(color)).toContain(m.business.mark.notCompared);
}

export const ValuesStrategy: Story = nextStory("N8", "th", (root, m) =>
  strategyValuesPlay(root, m, "th"),
);

export const ValuesStrategyEnglish: Story = nextStory("N8", "en", (root, m) =>
  strategyValuesPlay(root, m, "en"),
);

export const ValuesStrategyDark: Story = nextStory(
  "N8",
  "th",
  (root, m) => strategyValuesPlay(root, m, "th"),
  { mode: "dark" },
);

/** A working name of 60 characters: the card shows two lines of it and no more (design 5.2). */
const LONG_WORKING_NAME =
  "คาเฟ่ริมคลองบ้านสวนผลไม้ไทยกับขนมอบสดใหม่ทุกเช้าที่ตลาดน้ำเก่าแก่แห่งนี้";

async function nameClampPlay(root: HTMLElement) {
  await boardReady(root);
  const own = bodyOf(root, "name").querySelector("bdi") as HTMLElement;
  await expect(own.textContent).toHaveLength(LONG_WORKING_NAME.length);
  await expect(getComputedStyle(own.parentElement as HTMLElement).webkitLineClamp).toBe("2");
  // The drawn text is two lines: the clamp ends the third.
  const paragraph = own.parentElement as HTMLElement;
  const range = document.createRange();
  range.selectNodeContents(own);
  const tops = [...new Set([...range.getClientRects()].map((r) => Math.round(r.top)))].sort(
    (a, b) => a - b,
  );
  await expect(tops.length, "the text runs over more than the two lines shown").toBeGreaterThan(2);
  // The box ends where the third line would start: two lines are drawn, the rest is cut.
  await expect(paragraph.getBoundingClientRect().bottom).toBeLessThanOrEqual((tops[2] ?? 0) + 1);
  await expect(paragraph.getBoundingClientRect().bottom).toBeGreaterThan(tops[1] ?? 0);
}

const longNameView = (locale: Locale) =>
  foundationProject(locale, "agreed", [
    givenEntry(PERSONALITY_ANSWERS[locale]),
    answeredEntry(false),
    nameEntry(LONG_WORKING_NAME),
  ]);

export const ValuesLongName: Story = viewStory(longNameView("th"), "th", (root) =>
  nameClampPlay(root),
);

/** Row 23, the identity values: the logo type word, the picked draft, the colour strip and the two faces, and the drafts of a round. */
async function identityValuesPlay(root: HTMLElement, m: Messages, locale: Locale) {
  await boardReady(root);
  const view = nextStepView("D1", locale);
  const logoType = foundationNode(view, "logo-type").decision;
  await expect(bodyLines(root, "logo-type")).toEqual([
    m.business.state.derived,
    logoType?.type === "wordmark"
      ? m.business.logoType.wordmark
      : m.business.logoType.symbolPlusName,
  ]);
  // The picked draft: one image through the image path the page gives, with no alt of its own.
  const pick = foundationNode(view, "logo-mark").pick;
  const images = [...bodyOf(root, "logo-mark").querySelectorAll<HTMLElement>("[data-draft-image]")];
  await expect(images).toHaveLength(1);
  const img = images[0]?.querySelector("img") as HTMLImageElement;
  await expect(img.getAttribute("src")).toBe(sourcesOf(view)[pick?.draftId ?? ""]);
  await expect(img.getAttribute("alt")).toBe("");
  // The strip: five segments in the order of the palette's own strips.
  const strip = bodyOf(root, "color").querySelector('[data-strip="light"]') as HTMLElement;
  await expect(
    [...strip.querySelectorAll("[data-segment]")].map((s) => s.getAttribute("data-segment")),
  ).toEqual([
    "brand.signature",
    "surface.canvas",
    "surface.card",
    "text.primary",
    "action.primary",
  ]);
  await expectStripReads(root, 5);
  // The two faces: each field name over its first family.
  const faces = foundationNode(view, "typography").faces;
  await expect(
    [...(bodyOf(root, "typography").querySelector("[data-faces]") as HTMLElement).children].map(
      (pair) => [...pair.children].map(textOf),
    ),
  ).toEqual([
    [m.business.field.displayFace, faces?.display[0]?.family],
    [m.business.field.readingFace, faces?.reading[0]?.family],
  ]);
}

export const ValuesIdentity: Story = nextStory("D1", "th", (root, m) =>
  identityValuesPlay(root, m, "th"),
);

export const ValuesIdentityEnglish: Story = nextStory("D1", "en", (root, m) =>
  identityValuesPlay(root, m, "en"),
);

export const ValuesIdentityDark: Story = nextStory(
  "D1",
  "th",
  (root, m) => identityValuesPlay(root, m, "th"),
  { mode: "dark" },
);

/** Row 23, the drafts of a round: four images in a two by two grid. */
async function draftGridPlay(root: HTMLElement) {
  await boardReady(root);
  const grid = bodyOf(root, "logo-mark").querySelector("[data-drafts]") as HTMLElement;
  const cells = [...grid.querySelectorAll<HTMLElement>("[data-draft-image]")];
  await expect(cells).toHaveLength(4);
  // The picture that goes on large, the other three in a column beside it (ORV-374).
  const [large, ...others] = cells.map((c) => c.getBoundingClientRect()) as [DOMRect, ...DOMRect[]];
  await expect(new Set(others.map((r) => Math.round(r.left))).size, "one column").toBe(1);
  const [beside] = others as [DOMRect];
  await expect(beside.left, "beside the large one").toBeGreaterThan(large.right);
  await expect(large.width).toBeGreaterThan(beside.width * 2);
  await expect(bodyOf(root, "logo-mark").querySelectorAll("[data-next-tile]")).toHaveLength(1);
}

export const ValuesDrafts: Story = nextStory("N10", "th", (root) => draftGridPlay(root));

export const ValuesDraftsEnglish: Story = nextStory("N10", "en", (root) => draftGridPlay(root));

/** Row 23: a waiting card and a skipped card hold their state line only. */
async function quietCardsPlay(root: HTMLElement, m: Messages, kind: "waiting" | "skipped") {
  await boardReady(root);
  const id = kind === "waiting" ? "identity-frame" : "core-idea";
  const lines = bodyLines(root, id);
  await expect(lines, `${id} holds one line`).toHaveLength(1);
  await expect(lines[0]).toBe(
    kind === "waiting"
      ? fill(m.business.state.waiting, { nodes: nodeTitle(m, "positioning") })
      : m.business.state.skipped,
  );
  await expect(
    bodyOf(root, id).querySelectorAll("bdi, img, [data-strip], [data-next-tile]"),
  ).toHaveLength(0);
}

export const ValuesWaiting: Story = nextStory("N1", "th", (root, m) =>
  quietCardsPlay(root, m, "waiting"),
);

export const ValuesSkipped: Story = nextStory("D2", "th", (root, m) =>
  quietCardsPlay(root, m, "skipped"),
);

export const ValuesSkippedEnglish: Story = nextStory("D2", "en", (root, m) =>
  quietCardsPlay(root, m, "skipped"),
);

/** Row 25: the card the region names carries the next tile, and no other card does. */
async function tilePlay(
  root: HTMLElement,
  m: Messages,
  id: keyof typeof NEXT_NAMED | null,
  none: readonly string[] = [],
) {
  await boardReady(root);
  const tiles = [...root.querySelectorAll<HTMLElement>("[data-next-tile]")];
  if (id === null) {
    await expect(tiles, "a done or stopped state names no card").toHaveLength(0);
  } else {
    const want = NEXT_NAMED[id];
    await expect(tiles).toHaveLength(1);
    const tile = tiles[0] as HTMLElement;
    await expect(tile.closest(".react-flow__node")).toBe(nodeEl(root, want.node));
    await expect([...tile.children].map(textOf)).toEqual([m.business.next.title, want.action(m)]);
    // Static: a tile holds no control and no Tab stop; the card around it is the control.
    await expect(tile.querySelectorAll("a, button, input, [tabindex]")).toHaveLength(0);
    await expect(tile.getAttribute("tabindex")).toBeNull();
    await expect(tile.getAttribute("data-variant")).toBe("inverse");
    for (const other of none) {
      await expect(nodeEl(root, other).querySelector("[data-next-tile]")).toBeNull();
    }
  }
  // The view holds at most one inverse card (the project `afterEach` checks it as well).
  await expect(
    root.querySelectorAll('.ds-card[data-variant="inverse"]').length,
  ).toBeLessThanOrEqual(1);
}

export const TileN1: Story = nextStory("N1", "th", (root, m) => tilePlay(root, m, "N1"));

export const TileN1English: Story = nextStory("N1", "en", (root, m) => tilePlay(root, m, "N1"));

export const TileN9: Story = nextStory("N9", "th", (root, m) => tilePlay(root, m, "N9"));

export const TileN9English: Story = nextStory("N9", "en", (root, m) => tilePlay(root, m, "N9"));

export const TileN12: Story = nextStory("N12", "th", (root, m) =>
  tilePlay(root, m, "N12", ["color"]),
);

export const TileN12English: Story = nextStory("N12", "en", (root, m) =>
  tilePlay(root, m, "N12", ["color"]),
);

export const TileD1: Story = nextStory("D1", "th", (root, m) => tilePlay(root, m, null));

export const TileD1English: Story = nextStory("D1", "en", (root, m) => tilePlay(root, m, null));

export const TileX1: Story = nextStory("X1", "th", (root, m) => tilePlay(root, m, null));

export const TileD2: Story = nextStory("D2", "th", (root, m) => tilePlay(root, m, null));

export const TileX2: Story = nextStory("X2", "th", (root, m) => tilePlay(root, m, null));

/** Row 7: the lead nodes' `proposed` line reads "From your answers", on the card and in the view. */
async function leadWordPlay(root: HTMLElement, m: Messages, view: BusinessView) {
  await boardReady(root);
  const proposedLead = view.nodes.filter(
    (n) => LEAD_NODES.includes(n.id) && n.state === "proposed",
  );
  await expect(proposedLead.length, "the fixture holds a proposed lead node").toBeGreaterThan(0);
  for (const node of view.nodes) {
    const want = stateWord(m, node.id, node.state);
    const line = nodeEl(root, node.id).querySelector("[data-node-state]") as HTMLElement;
    await expect(textOf(line), `${node.id}: card`).toBe(want);
    await userEvent.click(nodeEl(root, node.id));
    const dialog = await dialogNamed(nodeTitle(m, node.id));
    const inView = dialog.querySelector("[data-node-state]") as HTMLElement;
    await expect(textOf(inView), `${node.id}: view`).toBe(want);
    if (LEAD_NODES.includes(node.id) && node.state === "proposed") {
      await expect(want).toBe(m.business.state.fromAnswers);
      await expect(want).not.toBe(m.business.state.proposed);
    }
    await closeViewer(root, node.id);
  }
  // Positioning keeps "Not confirmed yet" while it is proposed.
  const positioning = viewNode(view, "positioning");
  if (positioning.state === "proposed") {
    await expect(
      textOf(nodeEl(root, "positioning").querySelector("[data-node-state]") as Element),
    ).toBe(m.business.state.proposed);
  }
}

export const LeadWordThai: Story = viewStory(THAI_VIEW, "th", (root, m) =>
  leadWordPlay(root, m, THAI_VIEW),
);

export const LeadWordEnglish: Story = viewStory(ENGLISH_VIEW, "en", (root, m) =>
  leadWordPlay(root, m, ENGLISH_VIEW),
);

export const LeadWordN1: Story = nextStory("N1", "th", (root, m) =>
  leadWordPlay(root, m, nextStepView("N1", "th")),
);

/**
 * A press with the browser's own mouse at a point: moved there, pressed, moved by `jitter` px (a hand
 * does not hold still), released. The static Storybook has no browser driver, so there the press is a
 * click on the element under the point.
 */
async function realPress(x: number, y: number, jitter: number) {
  if (!inVitest) {
    const under = document.elementFromPoint(x, y);
    if (under !== null) await userEvent.click(under);
    return;
  }
  const { cdp } = await import("vitest/browser");
  const send = (
    type: "mouseMoved" | "mousePressed" | "mouseReleased",
    dx: number,
    buttons: number,
  ) =>
    cdp().send("Input.dispatchMouseEvent", {
      type,
      x: x + dx,
      y,
      button: type === "mouseMoved" && buttons === 0 ? "none" : "left",
      buttons,
      clickCount: type === "mouseMoved" ? 0 : 1,
    });
  await send("mouseMoved", 0, 0);
  await send("mousePressed", 0, 1);
  if (jitter !== 0) await send("mouseMoved", jitter, 1);
  await send("mouseReleased", jitter, 0);
}

/**
 * Row 14: one press anywhere on a card opens its view, once. Each gesture's target is found by
 * what the pointer hits at its middle (`elementFromPoint`), so a cover over the card fails the play
 * where a click on the element itself would not; the press is then made with the browser's real mouse
 * at that point, once held still and once with 2 px of jitter between press and release.
 */
async function pressOpens(root: HTMLElement, m: Messages, id: NodeId, name: string, at: Element) {
  for (const jitter of [0, 2]) {
    const rect = at.getBoundingClientRect();
    await expect(rect.width, `${name}: has a box`).toBeGreaterThan(0);
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const hit = document.elementFromPoint(x, y);
    await expect(hit, `${name}: something is under the pointer`).not.toBeNull();
    await expect(
      nodeEl(root, id).contains(hit),
      `${name}: the press lands inside the ${id} card, not on a cover`,
    ).toBe(true);
    await realPress(x, y, jitter);
    await dialogNamed(nodeTitle(m, id));
    await expect(
      within(document.body).getAllByRole("dialog"),
      `${name}, jitter ${jitter}: one view`,
    ).toHaveLength(1);
    await closeViewer(root, id);
    await settled(root);
  }
  await parkPointer();
}

/** The four pointer targets of a card and the glyph, then Enter and Space on the focused card. */
async function gesturesPlay(
  root: HTMLElement,
  m: Messages,
  id: NodeId,
  targets: (card: HTMLElement) => [string, Element][],
) {
  await boardReady(root);
  const card = nodeEl(root, id);
  for (const [name, el] of targets(card)) await pressOpens(root, m, id, name, el);
  // The first opening may have panned the least it needed; the same card again moves nothing.
  await settled(root);
  const before = viewportOf(root);
  card.focus();
  await userEvent.keyboard("{Enter}");
  await dialogNamed(nodeTitle(m, id));
  await expect(within(document.body).getAllByRole("dialog")).toHaveLength(1);
  await closeViewer(root, id);
  card.focus();
  await userEvent.keyboard(" ");
  await dialogNamed(nodeTitle(m, id));
  await expect(within(document.body).getAllByRole("dialog")).toHaveLength(1);
  await closeViewer(root, id);
  // The view follows the pane's edge a frame after the layout: read it once it rests.
  await waitFor(() => expect(viewportOf(root)).toBe(before));
}

/** A point in the card's own padding: its inner box shrunk by 6 px at the foot. */
const paddingPoint = (card: HTMLElement): Element => {
  const surface = card.querySelector(".ds-node") as HTMLElement;
  const body = surface.querySelector(".ds-node__body") as HTMLElement;
  // The element at the card's foot padding, found by the pointer: the card's own box, below its body.
  const r = surface.getBoundingClientRect();
  const hit = document.elementFromPoint(r.left + r.width / 2, r.bottom - 4);
  return hit !== null && surface.contains(hit) ? hit : body;
};

export const PressAnywhereSituation: Story = nextStory("N1", "th", (root, m) =>
  gesturesPlay(root, m, "situation", (card) => [
    ["title", card.querySelector(".ds-node__title") as Element],
    ["state line", card.querySelector("[data-node-state]") as Element],
    [
      "field name",
      within(card.querySelector(".ds-node__body") as HTMLElement).getByText(
        fieldLabel(
          m,
          viewNode(nextStepView("N1", "th"), "situation").fields.find((f) => f.answer !== null)
            ?.field as Parameters<typeof fieldLabel>[1],
        ),
      ),
    ],
    ["answer", card.querySelector(".ds-node__body bdi") as Element],
    ["empty padding", paddingPoint(card)],
    ["open glyph", card.querySelector(".ds-node__open") as Element],
  ]),
);

export const PressAnywhereBrandPersonality: Story = nextStory("N4", "th", (root, m) =>
  gesturesPlay(root, m, "identity-frame", (card) => [
    ["title", card.querySelector(".ds-node__title") as Element],
    ["state line", card.querySelector("[data-node-state]") as Element],
    ["next tile", card.querySelector("[data-next-tile]") as Element],
    ["empty padding", paddingPoint(card)],
    ["open glyph", card.querySelector(".ds-node__open") as Element],
  ]),
);

async function draftedCardsPlay(root: HTMLElement, m: Messages) {
  forgetWidth();
  await boardReady(root);
  for (const [width, height] of [
    [1280, 800],
    [1440, 900],
  ] as const) {
    await atWindow(width, height, async () => {
      await settled(root);
      for (const id of ["identity-frame", "core-idea"]) {
        const card = nodeEl(root, id);
        const line = card.querySelector("[data-node-state]") as HTMLElement;
        await expect(textOf(line), `${id}: the state line`).toBe(m.business.draft.chosen);
        await expect(textOf(card).split(m.business.draft.chosen)).toHaveLength(2);
        await expect(card.offsetHeight, `${id}: card height`).toBeLessThanOrEqual(169);
      }
      await expectCardsApart(root);
    });
  }
}

export const DraftedCardsApart: Story = {
  render: () => (
    <BusinessBoardScreen
      access="ready"
      signInHref="/account"
      listHref="/business"
      view={draftedCards("th")}
    />
  ),
  play: ({ canvasElement }) => draftedCardsPlay(canvasElement, th),
};

export const DraftedCardsApartEnglish: Story = {
  decorators: [inEnglish],
  render: () => (
    <BusinessBoardScreen
      access="ready"
      signInHref="/account"
      listHref="/business"
      view={draftedCards("en")}
    />
  ),
  play: ({ canvasElement }) => draftedCardsPlay(canvasElement, en),
};
