import {
  BUSINESS_NODES,
  type BusinessNodeId,
  type BusinessView,
  type FoundationNodeId,
} from "@orivilo/intent-engine";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Under } from "../components/matrix";
import { exactContrast, inVitest, parseCssColor } from "../testing/visual-asserts";
import { parkPointer } from "../testing/window";
import type { Locale } from "../i18n/locale";
import { fill, type Messages } from "../i18n/messages/index";
import { BusinessBoardScreen } from "./business-board";
import { givenEntry, nameEntry, answeredEntry, PERSONALITY_ANSWERS } from "./foundation-fixtures";
import { sourcesOf } from "./logo-mark-fixtures";
import { nextStepView } from "./next-step-fixtures";
import { type ColourChoice, runFixture } from "./run-fixtures";
import { ENGLISH_VIEW, THAI_VIEW, foundationProject } from "./business-fixtures";
import {
  atWindow,
  en,
  FixtureNote,
  inEnglish,
  ScreenBox,
  textOf,
  th,
} from "./business-story-helpers";
import { fieldLabel, nodeTitle } from "./business-text";
import { NODE_BOXES } from "./business-graph";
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
      <ScreenBox
        note={
          <FixtureNote
            readings={parameters["fixtureReadings"] === true}
            drafts={parameters["fixtureDrafts"] === true}
          />
        }
      >
        <Story />
      </ScreenBox>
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
  nodeEl(root, id).querySelector(".ds-node__tray") as HTMLElement;

/** The state's word in a node's header. */
const headerWord = (root: HTMLElement, id: string) =>
  textOf(nodeEl(root, id).querySelector(".ds-node__bar .ds-node__state") as Element);

/** Who made the node, in its footer; empty where the footer names nobody. */
const madeWord = (root: HTMLElement, id: string) => {
  const by = nodeEl(root, id).querySelector(".ds-node__by > span");
  return by === null ? "" : textOf(by);
};

/** A node's place reads its room (design section 11): no body makes a card taller than that. */
async function expectRooms(root: HTMLElement) {
  for (const [id, { room }] of Object.entries(NODE_BOXES)) {
    const card = nodeEl(root, id).querySelector(".ds-node") as HTMLElement;
    await expect(card.offsetHeight, `${id} stays in its room`).toBeLessThanOrEqual(room);
  }
}

/** One told node: each answer under its field's name, and what is still to ask as missing. */
async function expectLeadRest(
  root: HTMLElement,
  m: Messages,
  view: BusinessView,
  id: BusinessNodeId,
) {
  const node = viewNode(view, id);
  const tray = bodyOf(root, id);
  const answered = node.fields.filter((f) => f.answer !== null);
  await expect(headerWord(root, id)).toBe(
    node.state === "skipped"
      ? m.business.state.skipped
      : answered.length > 0
        ? m.business.next.rail.done
        : m.business.state.empty,
  );
  for (const { field, answer } of answered) {
    // What only AI's reading fills is no quote.
    if (["situation.name", "business-core.why", "competitive-frame.category"].includes(field))
      continue;
    const label = within(tray).getByText(fieldLabel(m, field));
    const value = label.nextElementSibling as HTMLElement;
    await expect(textOf(value)).toBe(answer?.text.replace(/\s+/g, " ").trim());
  }
  if (answered.length === 0) await expect(textOf(tray)).toContain(m.business.state.empty);
  await expect(madeWord(root, id)).toBe(
    node.state !== "skipped" && answered.length > 0 ? m.business.state.fromAnswers : "",
  );
}

/** Row 23, the told nodes: each quotes the person's answers; Positioning asks or waits. */
async function leadValuesPlay(root: HTMLElement, m: Messages, view: BusinessView) {
  await boardReady(root);
  for (const id of BUSINESS_NODES.filter((n) => n !== "positioning")) {
    await expectLeadRest(root, m, view, id);
  }
  await expect(headerWord(root, "positioning")).not.toBe(m.business.next.rail.done);
  await expectRooms(root);
}

export const ValuesLead: Story = nextStory("N1", "th", (root, m) =>
  leadValuesPlay(root, m, nextStepView("N1", "th")),
);

export const ValuesLeadEnglish: Story = nextStory("N1", "en", (root, m) =>
  leadValuesPlay(root, m, nextStepView("N1", "en")),
);

const foundationNode = <Id extends FoundationNodeId>(view: BusinessView, id: Id) =>
  view.foundation.find((n) => n.id === id) as Extract<
    BusinessView["foundation"][number],
    { id: Id }
  >;

/** The sentence a statement draws, without the legend under it. */
const sentenceOf = (root: HTMLElement, id: string) =>
  textOf(bodyOf(root, id).querySelector(".ds-node-statement__text") as Element);
const flat = (text: string) => text.replace(/\s+/g, " ").trim();

/** The palette of the Colour node, part by part, as the engine's view holds it. */
function heldPalette(view: BusinessView) {
  const carried = foundationNode(view, "color").carried;
  if (carried?.hex == null || carried.palette === null) throw new Error("no colour in the view");
  return { ...carried, hex: carried.hex, palette: carried.palette };
}

/**
 * ORV-363 design section 3, N2 to N8, on the frame of ORV-380: the palette fills the tray with no
 * box in a box, starts where the header and the footer start, reads on every ground, and cuts
 * neither a value nor the name's marks.
 */
async function expectPalette(root: HTMLElement, m: Messages, view: BusinessView) {
  const { hex, palette, name, from, family } = heldPalette(view);
  const tray = bodyOf(root, "color");
  const card = nodeEl(root, "color").querySelector(".ds-node") as HTMLElement;
  const sheet = tray.querySelector("[data-colour-sheet]") as HTMLElement;
  await expect(sheet, "the node shows the colour").not.toBeNull();
  await expect(tray.querySelector(".ds-panel, [data-strip]"), "no box in a box").toBeNull();
  await expect(textOf(tray)).not.toContain(m.business.question.lineup);
  await expect(headerWord(root, "color")).not.toBe(m.business.state.needsAnswer);

  const z = zoomOf(root);
  const box = (el: Element) => el.getBoundingClientRect();
  const start = (selector: string) => box(card.querySelector(selector) as Element).left;
  const s = box(sheet);
  const t = box(tray);
  for (const [edge, off] of [
    ["start", s.left - t.left],
    ["end", t.right - s.right],
    ["top", s.top - t.top],
    ["foot", t.bottom - s.bottom],
  ] as const)
    await expect(Math.abs(off) / z, `the sheet meets the tray at its ${edge}`).toBeLessThan(0.6);
  await expect(Math.abs(start(".ds-node__bar") - s.left) / z, "the header").toBeLessThan(0.6);
  await expect(Math.abs(start(".ds-node__made") - s.left) / z, "the footer").toBeLessThan(0.6);

  const field = sheet.querySelector("[data-colour-field]") as HTMLElement;
  await expect(box(field).height / z).toBeGreaterThanOrEqual(83.5);
  const title = field.querySelector("[data-colour-name]") as HTMLElement;
  const called = name ?? (from === "rules" ? m.business.color.family[family] : hex);
  await expect(textOf(title)).toBe(called);
  await expect(title.scrollHeight, "no mark of the name is cut").toBeLessThanOrEqual(
    title.clientHeight + 1,
  );

  const parts = [field, ...sheet.querySelectorAll<HTMLElement>("[data-part], [data-colour-band]")];
  await expect(parts).toHaveLength(palette.greys === null ? 2 : 10);
  for (const part of parts) {
    const style = getComputedStyle(part);
    await expect(part.getAttribute("data-swatch")).toBe("role");
    await expect(style.boxShadow, "a pale part keeps an edge").not.toBe("none");
    await expect(part.scrollWidth, textOf(part)).toBeLessThanOrEqual(part.clientWidth);
    // Small values on their own ground; the name takes the brand's text colour at 24 px.
    const small = part === field ? (field.lastElementChild as HTMLElement) : part;
    await expect(
      exactContrast(
        parseCssColor(getComputedStyle(small).color),
        parseCssColor(style.backgroundColor),
      ),
      textOf(part),
    ).toBeGreaterThanOrEqual(4.5);
  }
  for (const label of sheet.querySelectorAll<HTMLElement>("[data-part] > span"))
    await expect(label.scrollWidth, `"${textOf(label)}" is whole`).toBeLessThanOrEqual(
      label.clientWidth,
    );
  await expectRooms(root);
}

/** Row 23, the strategy values: the positioning sentence, the personality, the drawing, the name, the core idea. */
async function strategyValuesPlay(root: HTMLElement, m: Messages, locale: Locale) {
  await boardReady(root);
  const view = nextStepView("N8", locale);
  // N8: Positioning agreed, personality given, architecture derived, the name, the core idea.
  await expect(sentenceOf(root, "positioning")).toBe(flat(view.positioning.statement?.text ?? ""));
  const person = foundationNode(view, "identity-frame").person ?? "";
  const said = [...bodyOf(root, "identity-frame").querySelectorAll("bdi")].map(textOf).join(" ");
  await expect(said).toContain(person.split(/[ ,]/)[0]);
  await expect(bodyOf(root, "identity-frame").querySelectorAll("li")).toHaveLength(5);
  await expect(textOf(bodyOf(root, "architecture"))).toBe(m.business.architecture.single);
  await expect(sentenceOf(root, "name")).toBe(flat(foundationNode(view, "name").name ?? ""));
  await expect(sentenceOf(root, "core-idea")).toBe(
    flat(foundationNode(view, "core-idea").statement?.text ?? ""),
  );
  // The Core idea card at rest holds no gate line; the viewer's description keeps it.
  const idea = textOf(nodeEl(root, "core-idea").querySelector(".ds-node") as HTMLElement);
  await expect(idea.includes(m.business.coreIdea.gatePassed)).toBe(false);
  await expect(idea.includes(m.business.state.gate)).toBe(false);
  // No competitors' colours and no draft: no family is guessed from the personality (ORV-363).
  const color = bodyOf(root, "color");
  await expect(headerWord(root, "color")).not.toBe(m.business.next.rail.done);
  // The greys and the background the rules decided stand, and the signature's place is empty.
  await expect(color.querySelectorAll("[data-segment]")).toHaveLength(5);
  await expect(color.querySelectorAll("[data-segment][data-swatch]")).toHaveLength(3);
  await expect(color.querySelector('[data-segment="brand.signature"][data-swatch]')).toBeNull();
  await expectRooms(root);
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
  const text = bodyOf(root, "name").querySelector(".ds-node-statement__text bdi") as HTMLElement;
  await expect(text.textContent).toHaveLength(LONG_WORKING_NAME.length);
  await expectRooms(root);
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

/** Row 23, the identity values: the drawing of the logo type, the picked draft, the palette and the faces. */
async function identityValuesPlay(root: HTMLElement, m: Messages, locale: Locale) {
  await boardReady(root);
  const view = nextStepView("D1", locale);
  const logoType = foundationNode(view, "logo-type").decision;
  await expect(textOf(bodyOf(root, "logo-type"))).toBe(
    logoType?.type === "wordmark"
      ? m.business.logoType.nameAlone
      : m.business.logoType.symbolPlusName,
  );
  // The picked draft: one image through the image path the page gives, with no alt of its own.
  const pick = foundationNode(view, "logo-mark").pick;
  const images = [...bodyOf(root, "logo-mark").querySelectorAll<HTMLElement>("[data-draft-image]")];
  await expect(images).toHaveLength(1);
  const img = images[0]?.querySelector("img") as HTMLImageElement;
  await expect(img.getAttribute("src")).toBe(sourcesOf(view)[pick?.draftId ?? ""]);
  await expect(img.getAttribute("alt")).toBe("");
  // The brand's colour as its palette (ORV-363 F1).
  await expectPalette(root, m, view);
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
  await expectRooms(root);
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

// ----- the colour that stands (ORV-363 F1, row 2's node half) -----

/** The Colour node with a colour drafted, picked, given by the person or out of date. */
const colourStory = (
  choice: ColourChoice | undefined,
  locale: Locale,
  mode: "light" | "dark" = "light",
): Story => {
  const view = runFixture(locale, "done", choice);
  return viewStory(
    view,
    locale,
    async (root, m) => {
      await boardReady(root);
      await expectPalette(root, m, view);
    },
    mode,
  );
};

export const ColourDrafted: Story = colourStory(undefined, "th");
export const ColourDraftedEnglish: Story = colourStory(undefined, "en", "dark");
export const ColourPicked: Story = colourStory("picked", "th");
export const ColourPickedEnglish: Story = colourStory("picked", "en");
export const ColourOwn: Story = colourStory("own", "th", "dark");
export const ColourOwnEnglish: Story = colourStory("own", "en");
export const ColourOutOfDate: Story = colourStory("stale", "th");
export const ColourOutOfDateEnglish: Story = colourStory("stale", "en", "dark");

/** Row 23, the drafts of a round: the one that goes on large, the other three in a column beside it. */
async function draftGridPlay(root: HTMLElement) {
  await boardReady(root);
  const grid = bodyOf(root, "logo-mark").querySelector("[data-drafts]") as HTMLElement;
  const cells = [...grid.querySelectorAll<HTMLElement>("[data-draft-image]")];
  await expect(cells).toHaveLength(4);
  const [large, ...others] = cells.map((c) => c.getBoundingClientRect()) as [DOMRect, ...DOMRect[]];
  await expect(new Set(others.map((r) => Math.round(r.left))).size, "one column").toBe(1);
  const [beside] = others as [DOMRect];
  await expect(beside.left, "beside the large one").toBeGreaterThan(large.right);
  await expect(large.width).toBeGreaterThan(beside.width * 2);
  await expectRooms(root);
}

export const ValuesDrafts: Story = nextStory("N10", "th", (root) => draftGridPlay(root));

export const ValuesDraftsEnglish: Story = nextStory("N10", "en", (root) => draftGridPlay(root));

/** Row 23: a node that waits and a skipped one say so in the header, and their tray asks. */
async function quietCardsPlay(root: HTMLElement, m: Messages, kind: "waiting" | "skipped") {
  await boardReady(root);
  const id = kind === "waiting" ? "identity-frame" : "core-idea";
  await expect(headerWord(root, id)).toBe(
    kind === "waiting" ? m.business.mark.before : m.business.state.skipped,
  );
  await expect(nodeEl(root, id).querySelector(".ds-node")).toHaveAttribute("data-state", "empty");
  if (kind === "waiting") {
    await expect(textOf(bodyOf(root, id))).toBe(
      fill(m.business.state.waiting, { nodes: nodeTitle(m, "positioning") }),
    );
  }
  await expect(
    bodyOf(root, id).querySelectorAll("bdi, img, [data-strip], .ds-node-scales"),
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

/** Row 25: the main action of the node the next step names is the one in ink, and no other is. */
async function inkPlay(root: HTMLElement, id: keyof typeof NEXT_NAMED | null) {
  await boardReady(root);
  const inked = [...root.querySelectorAll<HTMLElement>('.ds-node__act[data-variant="primary"]')];
  await expect(inked.map((b) => b.closest(".react-flow__node")?.getAttribute("data-id"))).toEqual(
    id === null ? [] : [NEXT_NAMED[id].node],
  );
  // The button takes no Tab stop of its own: thirteen cards stay thirteen stops.
  for (const button of root.querySelectorAll(".ds-node__act")) {
    await expect(button).toHaveAttribute("tabindex", "-1");
  }
  await expect(root.querySelector("[data-next-tile]")).toBeNull();
}

export const TileN1: Story = nextStory("N1", "th", (root) => inkPlay(root, "N1"));

export const TileN1English: Story = nextStory("N1", "en", (root) => inkPlay(root, "N1"));

export const TileN9: Story = nextStory("N9", "th", (root) => inkPlay(root, "N9"));

export const TileN9English: Story = nextStory("N9", "en", (root) => inkPlay(root, "N9"));

export const TileN12: Story = nextStory("N12", "th", (root) => inkPlay(root, "N12"));

export const TileN12English: Story = nextStory("N12", "en", (root) => inkPlay(root, "N12"));

export const TileD1: Story = nextStory("D1", "th", (root) => inkPlay(root, null));

export const TileD1English: Story = nextStory("D1", "en", (root) => inkPlay(root, null));

export const TileX1: Story = nextStory("X1", "th", (root) => inkPlay(root, null));

export const TileD2: Story = nextStory("D2", "th", (root) => inkPlay(root, null));

export const TileX2: Story = nextStory("X2", "th", (root) => inkPlay(root, null));

/** Row 7: a told node's card is done and says it is from the answers; its view reads "From your answers". */
async function leadWordPlay(root: HTMLElement, m: Messages, view: BusinessView) {
  await boardReady(root);
  const proposed = view.nodes.filter((n) => LEAD_NODES.includes(n.id) && n.state === "proposed");
  await expect(proposed.length, "the fixture holds a proposed lead node").toBeGreaterThan(0);
  for (const node of view.nodes.filter((n) => LEAD_NODES.includes(n.id))) {
    if (node.state === "proposed") {
      await expect(madeWord(root, node.id)).toBe(m.business.state.fromAnswers);
    }
    await userEvent.click(nodeEl(root, node.id));
    const dialog = await dialogNamed(nodeTitle(m, node.id));
    const inView = dialog.querySelector("[data-node-state]") as HTMLElement;
    await expect(textOf(inView), `${node.id}: view`).toBe(stateWord(m, node.id, node.state));
    await closeViewer(root, node.id);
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

/** A point in the card's own padding, at its foot. */
const paddingPoint = (card: HTMLElement): Element => {
  const surface = card.querySelector(".ds-node") as HTMLElement;
  const r = surface.getBoundingClientRect();
  const hit = document.elementFromPoint(r.left + r.width / 2, r.bottom - 4);
  return hit !== null && surface.contains(hit) ? hit : surface;
};

const targetsOf = (card: HTMLElement): [string, Element][] => [
  ["name", card.querySelector(".ds-node__name") as Element],
  ["state", card.querySelector(".ds-node__bar .ds-node__state") as Element],
  ["tray", card.querySelector(".ds-node__tray") as Element],
  ["main action", card.querySelector(".ds-node__act") as Element],
  ["empty padding", paddingPoint(card)],
];

// At the size of a desk, where the first view holds the told card beside Positioning.
export const PressAnywhereSituation: Story = nextStory("N1", "th", (root, m) =>
  atWindow(1440, 900, () => gesturesPlay(root, m, "situation", targetsOf)),
);

export const PressAnywhereBrandPersonality: Story = nextStory("N4", "th", (root, m) =>
  gesturesPlay(root, m, "identity-frame", targetsOf),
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
        await expect(headerWord(root, id)).toBe(m.business.next.rail.done);
        await expect(madeWord(root, id)).toBe(m.business.draft.chosen);
      }
      await expectRooms(root);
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
