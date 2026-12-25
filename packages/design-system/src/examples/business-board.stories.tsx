import {
  BUSINESS_FIELDS,
  BUSINESS_NODES,
  type BusinessAnswerKey,
  type BusinessNodeId,
  type BusinessReadReason,
  type BusinessView,
  FOUNDATION_NODES,
  type FoundationNodeId,
  PERSONALITY_AXES,
} from "@orivilo/intent-engine";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import { expect, fireEvent, fn, userEvent, waitFor, within } from "storybook/test";
import { Under } from "../components/matrix";
import {
  expectFocusBorderForm,
  expectNoGlyphClip,
  expectPortPillsClear,
  emphasisFindingsInDocument,
  expectSameHeight,
  expectViewerFocusOnEdge,
  exactContrast,
  inVitest,
  lastShadowColor,
  parseCssColor,
  resolvedColor,
} from "../testing/visual-asserts";
import { parkPointer } from "../testing/window";
import { formatNumber } from "../i18n/format";
import { LocaleProvider } from "../i18n/LocaleProvider";
import type { Locale } from "../i18n/locale";
import { fill, type Messages } from "../i18n/messages/index";
import { type BoardFoundationControls, BusinessBoardScreen } from "./business-board";
import {
  givenEntry,
  nameEntry,
  answeredEntry,
  coreIdeaEntry,
  entryOf,
  PERSONALITY_ANSWERS,
} from "./foundation-fixtures";
import { sourcesOf } from "./logo-mark-fixtures";
import type { LogoDrawAnswer, LogoPickAnswer } from "./logo-mark-view";
import { type NextFixtureId, nextStepView } from "./next-step-fixtures";
import type { ChoiceRequest } from "./business-node-view";
import {
  aiUnavailableView,
  DRAFT_ID,
  DRAFT_MODEL_ID,
  draftedAfter,
  ENGLISH_READ_VIEW,
  ENGLISH_VIEW,
  LONG_NAME,
  NARROW_VIEW,
  HOSTILE_QUOTE,
  HOSTILE_STATEMENT,
  MARKUP_READINGS,
  POSITIONING_DRAFTS,
  POSITIONING_STATEMENTS,
  POSITIONING_VIEWS,
  positioningAfter,
  SKIPPED_VIEW,
  THAI_READ_VIEW,
  THAI_VIEW,
  UNTRUSTED,
  UNTRUSTED_VIEW,
  foundationProject,
  BRAND_DRAFTS,
} from "./business-fixtures";
import {
  atWindow,
  en,
  expectAccessScreen,
  expectFitsAt360,
  FIXTURE_NOTES,
  FixtureNote,
  inEnglish,
  textOf,
  th,
} from "./business-story-helpers";
import {
  fromModelNote,
  readReasonLine,
  fieldLabel,
  nodeTitle,
  questionText,
} from "./business-text";

const meta = {
  title: "Examples/Application: Business board",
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
  parameters: {
    docs: {
      description: {
        component:
          "The project board screen, slice 2 (ORV-282): the project name, what the page holds, when it was saved and the five business nodes on a read-only present board, left to right in the order they are filled, with the six links between them. A node at rest shows its state and the names of its fields; opening it (click, Enter or Space) shows its view in a viewer: its state, its fields with the person's words and how they got there, and the questions still to ask. Every project here is a labelled fixture; nobody gave these answers. Nothing is read by AI in this slice and the screen says nothing of it. The page that renders it owns the one `main`.",
      },
    },
  },
} satisfies Meta<typeof BusinessBoardScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

// ----- helpers -----

/**
 * The kind word `CanvasNode` adds to a node's accessible name, in each language, by the kind of the
 * node's stage (ORV-346 design 5A.1): what the person told is knowledge, strategy is direction, the
 * visual identity is artifact. Typed here, not read from the graph.
 */
const KIND_WORD = {
  th: { knowledge: "ความรู้", direction: "ทิศทาง", artifact: "ชิ้นงาน" },
  en: { knowledge: "knowledge", direction: "direction", artifact: "artifact" },
} as const;
type Lang = keyof typeof KIND_WORD;
const langOf = (m: Messages): Lang => (m === th ? "th" : "en");
const KIND_OF: Record<BusinessNodeId | FoundationNodeId, "knowledge" | "direction" | "artifact"> = {
  situation: "knowledge",
  "business-core": "knowledge",
  audience: "knowledge",
  "competitive-frame": "knowledge",
  positioning: "direction",
  "identity-frame": "direction",
  architecture: "direction",
  "core-idea": "direction",
  name: "direction",
  color: "artifact",
  typography: "artifact",
  "logo-type": "artifact",
  "logo-mark": "artifact",
};

const nodeEl = (root: ParentNode, id: string) =>
  root.querySelector<HTMLElement>(`.react-flow__node[data-id="${id}"]`) as HTMLElement;
/** Every card of the board, in fill order: the business nodes, then the foundation nodes (ORV-291). */
const BOARD_NODES: readonly (BusinessNodeId | FoundationNodeId)[] = [
  ...BUSINESS_NODES,
  ...FOUNDATION_NODES,
];

const nodeNamed = (m: Messages, id: BusinessNodeId | FoundationNodeId) =>
  fill(m.graph.nodeLabel, { title: nodeTitle(m, id), kind: KIND_WORD[langOf(m)][KIND_OF[id]] });
const fieldOf = (node: ParentNode, field: string) =>
  node.querySelector<HTMLElement>(`[data-field="${field}"]`) as HTMLElement;
const answersOf = (view: BusinessView) =>
  view.nodes.flatMap((n) => n.fields.flatMap((f) => (f.answer === null ? [] : [f])));
const viewNode = (view: BusinessView, id: BusinessNodeId) =>
  view.nodes.find((n) => n.id === id) as BusinessView["nodes"][number];

/** React Flow keeps a node hidden until it is measured and draws edges after: wait for all of it. */
async function boardReady(root: HTMLElement) {
  await waitFor(() => {
    expect(root.querySelectorAll(".react-flow__node")).toHaveLength(13);
    expect(root.querySelectorAll(".react-flow__edge")).toHaveLength(20);
    for (const n of root.querySelectorAll<HTMLElement>(".react-flow__node")) {
      expect(n.style.visibility).not.toBe("hidden");
    }
  });
  // ORV-346: the board frames its first view (design 3.4) once its nodes are measured and the fonts
  // are in; a play reads the view only after that has come to rest.
  await framed(root);
  await settled(root);
}

const viewportOf = (root: HTMLElement) =>
  (root.querySelector(".react-flow__viewport") as HTMLElement).style.transform;

/** The viewer is portaled to the body, so it is looked up there. */
const dialogNamed = (name: string) => within(document.body).findByRole("dialog", { name });
const noDialog = () =>
  waitFor(() => expect(document.body.querySelector('[role="dialog"]')).toBeNull());
const focusOn = (root: HTMLElement, id: string) =>
  waitFor(() => expect(document.activeElement).toBe(nodeEl(root, id)));

/** Closes the viewer with Escape; focus lands back on the node that opened it. */
async function closeViewer(root: HTMLElement, id: string) {
  await userEvent.keyboard("{Escape}");
  await noDialog();
  await focusOn(root, id);
}

/** The page header's description, the lede (spec row 8). */
const ledeOf = (root: HTMLElement) =>
  root.querySelector<HTMLElement>(".ds-page-header__description") as HTMLElement;

/** What `honest-business-1` puts under the field it belongs to, per note key. */
const noteLine = (m: Messages, note: BusinessView["nodes"][number]["notes"][number]) =>
  ({
    "business.industry.awaitingTaxonomy": m.business.industry.awaitingTaxonomy,
    "business.website.notRead": m.business.website.notRead,
    "business.competitors.coloursNotRead": m.business.competitors.coloursNotRead,
  })[note];

/**
 * The view in the viewer for one node (spec rows 14, 15, 16, 19, 23): the title, the gate line on
 * Positioning, the state, each field of the engine's table in order, each answer a text node in a
 * `bdi` with its label, the notes, and the questions still to ask.
 */
async function expectViewer(
  dialog: HTMLElement,
  m: Messages,
  view: BusinessView,
  id: BusinessNodeId,
) {
  const node = viewNode(view, id);
  const d = within(dialog);
  await expect(d.getByRole("heading", { level: 2, name: nodeTitle(m, id) })).toBeVisible();
  if (node.gate) {
    await expect(dialog).toHaveAccessibleDescription(m.business.state.gate);
  } else {
    await expect(d.queryByText(m.business.state.gate)).toBeNull();
  }
  // The view draws no heading of its own: the dialog's title is the heading.
  await expect(d.getAllByRole("heading", { level: 2 })).toHaveLength(1);
  await expect(d.getByRole("region", { name: nodeTitle(m, id) })).toBeVisible();
  // Row D1: the state is a text line, and with no heading of its own it is the only line under the dialog title.
  await expectStateLine(dialog, m, node.state);
  // A project with no reading record (slice 1 and 2) says nothing of AI.
  await expect(dialog.querySelector("[data-ai-line]")).toBeNull();
  await expect(d.queryByText(m.business.label.aiUnavailable)).toBeNull();
  await expect(dialog.querySelector(".ds-section-header")).toBeNull();
  // These views have no controls and no statement, so Positioning has no statement section (row F1-a).
  await expect(
    [...dialog.querySelectorAll("[data-field]")].map((f) => f.getAttribute("data-field")),
  ).toEqual(BUSINESS_FIELDS.filter((f) => f.node === id).map((f) => f.id));
  // Each answer exactly as typed, with its label; a field with none says skipped or nothing given.
  const given = node.fields.flatMap((f) => (f.answer === null ? [] : [f]));
  for (const f of node.fields) {
    const el = fieldOf(dialog, f.field);
    if (f.answer === null) {
      await expect(el.querySelector("bdi")).toBeNull();
      if (node.state === "skipped") await expect(textOf(el)).toContain(m.business.state.skipped);
    } else {
      await expect(el.querySelector("bdi")?.textContent).toBe(f.answer.text);
      await expect(textOf(el)).toContain(m.business.label.yourWords);
    }
  }
  await expect(d.queryAllByText(m.business.label.yourWords)).toHaveLength(given.length);
  // The notes sit with their field, last.
  for (const note of node.notes) {
    await expect(
      [...dialog.querySelectorAll("[data-field] p")]
        .map(textOf)
        .filter((t) => t === noteLine(m, note)),
    ).toHaveLength(1);
  }
  // Still to ask, in the engine's order, and no heading when there is nothing to ask.
  const asked = d.queryAllByRole("heading", { level: 3, name: m.business.stillToAsk });
  if (node.stillToAsk.length === 0) {
    await expect(asked).toHaveLength(0);
  } else {
    await expect(asked).toHaveLength(1);
    await expect([...dialog.querySelectorAll("ul li")].map(textOf)).toEqual(
      node.stillToAsk.map((q) => questionText(m, q)),
    );
  }
  // Nothing from a person became a link, an image or markup.
  await expect(dialog.querySelectorAll("a, img, script, b")).toHaveLength(0);
  // Fields sit in one grid, 12 px between them each way, and no two fields' boxes overlap.
  const fields = [...dialog.querySelectorAll<HTMLElement>("[data-field]")];
  for (const grid of new Set(fields.map((field) => field.parentElement as HTMLElement))) {
    await expect(grid.matches("[data-fields]")).toBe(true);
    await expect(getComputedStyle(grid).rowGap).toBe("12px");
    await expect(getComputedStyle(grid).columnGap).toBe("12px");
  }
  // Q10 (design R3-C.3): the label of a read value is quiet, `text.secondary` at weight 400.
  for (const h3 of dialog.querySelectorAll<HTMLElement>("[data-field] > h3")) {
    await expect(getComputedStyle(h3).color, textOf(h3)).toBe(
      resolvedColor(h3, "--ds-text-secondary"),
    );
    await expect(getComputedStyle(h3).fontWeight, textOf(h3)).toBe("400");
  }
  for (const [i, field] of fields.entries()) {
    const a = field.getBoundingClientRect();
    for (const other of fields.slice(i + 1)) {
      const b = other.getBoundingClientRect();
      const apart =
        a.bottom <= b.top + 0.5 ||
        b.bottom <= a.top + 0.5 ||
        a.right <= b.left + 0.5 ||
        b.right <= a.left + 0.5;
      await expect(apart, `${field.dataset["field"]} and ${other.dataset["field"]} overlap`).toBe(
        true,
      );
    }
  }
}

/** Row D8: one fixture note at the top of the story, of the kind the story is. */
async function expectFixtureNote(root: HTMLElement, kind: "answers" | "readings") {
  const notes = root.querySelectorAll("[data-fixture-note]");
  await expect(notes).toHaveLength(1);
  const note = notes[0] as HTMLElement;
  await expect(note.dataset["fixtureNote"]).toBe(kind);
  await expect(Object.values(FIXTURE_NOTES[kind])).toContain(textOf(note));
}

/** Opens one node by click, reads its view, and closes it again. */
async function readNode(root: HTMLElement, m: Messages, view: BusinessView, id: BusinessNodeId) {
  await userEvent.click(nodeEl(root, id));
  const dialog = await dialogNamed(nodeTitle(m, id));
  await expect(within(document.body).getAllByRole("dialog")).toHaveLength(1);
  await expectViewer(dialog, m, view, id);
  await closeViewer(root, id);
}

// ----- access (row 7) -----

/** No database set up: the heading and the line, no board (spec row 7). */
export const NotConfigured: Story = {
  args: { access: "not-configured", view: undefined },
  play: async ({ canvasElement }) => {
    await expectAccessScreen(canvasElement, th, th.business.list.heading, "not-configured");
    await expect(canvasElement.querySelector(".react-flow")).toBeNull();
  },
};

export const NotConfiguredEnglish: Story = {
  args: { access: "not-configured", view: undefined },
  decorators: [inEnglish],
  play: async ({ canvasElement }) => {
    await expectAccessScreen(canvasElement, en, en.business.list.heading, "not-configured");
  },
};

/** The four lead nodes, whose `proposed` line reads "From your answers" (ORV-355 row 7). Typed here, not read from the helper. */
const LEAD_NODES: readonly string[] = [
  "situation",
  "business-core",
  "audience",
  "competitive-frame",
];

/** The state line the spec words for a node: row 7 on a lead node's `proposed`, the catalog's word otherwise. */
const stateWord = (
  m: Messages,
  id: string | undefined,
  state: keyof Messages["business"]["state"],
) =>
  state === "proposed" && id !== undefined && LEAD_NODES.includes(id)
    ? m.business.state.fromAnswers
    : m.business.state[state];

/**
 * Rows D1 and D2: the node's state is a text line carrying `data-node-state`, never a badge. `node`
 * is a card (inside its `.react-flow__node`) or the viewer's dialog (holding the view's `data-node`).
 */
async function expectStateLine(
  node: HTMLElement,
  m: Messages,
  state: BusinessView["nodes"][number]["state"],
) {
  await expect(node.querySelector(".ds-badge")).toBeNull();
  const line = node.querySelector<HTMLElement>("[data-node-state]");
  await expect(line).not.toBeNull();
  await expect(line?.getAttribute("data-node-state")).toBe(state);
  const id =
    node.closest<HTMLElement>(".react-flow__node")?.dataset["id"] ??
    node.querySelector<HTMLElement>("[data-node]")?.dataset["node"];
  await expect(textOf(line as HTMLElement)).toBe(stateWord(m, id, state));
}

// ----- the board (rows 22, 23, 25) -----

const W2 = [
  "situation>business-core",
  "situation>audience",
  "situation>competitive-frame",
  "business-core>positioning",
  "audience>positioning",
  "competitive-frame>positioning",
  "positioning>identity-frame",
  "situation>architecture",
  "positioning>architecture",
  "positioning>name",
  "architecture>name",
  "positioning>core-idea",
  "identity-frame>core-idea",
  // ORV-298 PR 3: Logo type reads Brand architecture and Name (spec row 35).
  "architecture>logo-type",
  "name>logo-type",
  // ORV-339: Logo mark reads Core idea and Logo type (design B3).
  "core-idea>logo-mark",
  "logo-type>logo-mark",
  // ORV-298 PR 1: Colour reads Competitive frame and Brand personality (spec row 12).
  "competitive-frame>color",
  "identity-frame>color",
  // ORV-298 PR 2: Typography reads Brand personality (spec row 18).
  "identity-frame>typography",
];

/** The header, the thirteen nodes at rest, the twenty edges and the dock (spec row 22). */
async function expectBoard(
  canvasElement: HTMLElement,
  m: Messages,
  view: BusinessView,
  saved: RegExp,
) {
  const canvas = within(canvasElement);
  await boardReady(canvasElement);
  await expectFixtureNote(canvasElement, "answers");
  await expect(canvas.getByRole("heading", { level: 1, name: view.projectName })).toBeVisible();
  // No saved reading record: no line says AI read anything (ORV-362 row 7).
  await expect(canvasElement.querySelector("[data-ai-read]")).toBeNull();
  // The lede goes through `Phrases`, which splits it into spans, so it is read as the header's line.
  const lede = ledeOf(canvasElement);
  await expect(textOf(lede)).toBe(m.business.board.lede);
  await expect(lede).toBeVisible();
  await expect(textOf(canvasElement)).toMatch(saved);
  await expect(canvas.getByRole("link", { name: m.business.list.heading })).toHaveAttribute(
    "href",
    "/business",
  );
  await expect(canvasElement.querySelector("main")).toBeNull();
  await expect(canvasElement.querySelector(".ds-alert")).toBeNull();
  // The board region has its own name, and the lede comes before it.
  const region = canvas.getByRole("region", { name: m.business.board.label });
  await expect(region.getAttribute("data-variant")).toBe("present");
  await expect(
    lede.compareDocumentPosition(region) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  // Nine nodes titled as the catalog says, in fill order, each named "title, kind" and opening a view.
  const nodes = [...canvasElement.querySelectorAll<HTMLElement>(".react-flow__node")];
  await expect(nodes.map((n) => n.dataset["id"])).toEqual([...BOARD_NODES]);
  for (const id of BOARD_NODES) {
    const el = nodeEl(canvasElement, id);
    await expect(el).toHaveAccessibleName(nodeNamed(m, id));
    await expect(el).toHaveAttribute("aria-haspopup", "dialog");
    await expect(textOf(el.querySelector(".ds-node__title") as HTMLElement)).toBe(nodeTitle(m, id));
    // The title row ends with the open glyph and has no page count (spec row 23).
    // It is drawn once the label is 10rem wide; a board in a frame under 1440 sits below that (design 2.6).
    await expect(el.querySelector(".ds-node__open")).not.toBeNull();
    await expect(el.querySelector(".ds-node__pages")).toBeNull();
    await expect(getComputedStyle(el.querySelector(".ds-node") as Element).cursor).toBe("zoom-in");
  }
  // The card at rest (row 23, design 5.2): the state line, then a lead node's first answer under its
  // field label; no list of field names, no gate line and never a reading. Positioning holds no
  // statement before the person agrees, so its card here is the state line and the next tile.
  for (const id of BUSINESS_NODES) {
    const node = viewNode(view, id);
    const card = nodeEl(canvasElement, id).querySelector(".ds-node") as HTMLElement;
    await expectStateLine(card, m, node.state);
    await expect(card.querySelectorAll(".ds-node__body ul")).toHaveLength(0);
    await expect(textOf(card).includes(m.business.state.gate)).toBe(false);
    const first = id === "positioning" ? undefined : node.fields.find((f) => f.answer !== null);
    await expect([...card.querySelectorAll("bdi")].map(textOf)).toEqual(
      first?.answer == null ? [] : [first.answer.text.replace(/\s+/g, " ").trim()],
    );
    if (first !== undefined) {
      await expect(textOf(card)).toContain(fieldLabel(m, first.field));
    }
  }
  const firstAnswers = BUSINESS_NODES.flatMap((id) =>
    id === "positioning" ? [] : [viewNode(view, id).fields.find((f) => f.answer !== null)],
  );
  for (const f of answersOf(view)) {
    await expect(
      textOf(region).includes((f.answer?.text ?? "").replace(/\s+/g, " ").trim()),
      f.field,
    ).toBe(firstAnswers.includes(f));
  }
  // ORV-339 B1 and B5, positions of ORV-346 design 5A.3: the Logo mark card sits in the last column below Typography and,
  // waiting, shows its state line only (row 23), never an image, a count or an AI word.
  const mark = nodeEl(canvasElement, "logo-mark");
  await expect(mark.style.transform).toContain("translate(2868px, 200px)");
  const markCard = mark.querySelector(".ds-node") as HTMLElement;
  const markNode = view.foundation.find((n) => n.id === "logo-mark");
  await expect(markCard.querySelector("[data-node-state]")?.getAttribute("data-node-state")).toBe(
    markNode?.state,
  );
  await expect(markCard.querySelectorAll(".ds-node__body ul")).toHaveLength(0);
  await expect([...markCard.querySelectorAll<HTMLElement>(".ds-node__body p")].map(textOf)).toEqual(
    [textOf(markCard.querySelector("[data-node-state]") as HTMLElement)],
  );
  await expect(markCard.querySelector("img")).toBeNull();
  // Exactly the twenty edges of W2 and the foundation require, and the dock says view only.
  const edges = [...canvasElement.querySelectorAll<HTMLElement>(".react-flow__edge")].map((e) => {
    const [, source, , target] = (e.dataset["id"] ?? "").split(":");
    return `${source}>${target}`;
  });
  await expect(edges).toEqual(W2);
  // The word sits in the dock; the board's own corner badge steps aside so it is said once.
  const mode = canvasElement.querySelector<HTMLElement>(".ds-controls__mode") as HTMLElement;
  await expect(mode).toBeVisible();
  await expect(textOf(mode)).toBe(m.board.readOnly);
  await expect(
    getComputedStyle(canvasElement.querySelector(".ds-board__mode") as Element).display,
  ).toBe("none");
  // Cards clear of the next label at the fit zoom and at the dock's 100 percent.
  await expectCardsClear(canvasElement);
  await expectPortPills(canvasElement, BOARD_NODES);
  await userEvent.click(
    canvasElement.querySelector('[data-command="board.zoom-100"]') as HTMLElement,
  );
  await waitFor(() => expect(zoomOf(canvasElement)).toBeCloseTo(1, 3));
  await expectCardsClear(canvasElement);
  await expectStateAlignment(canvasElement);
  await expectPortPills(canvasElement, [
    "positioning",
    "identity-frame",
    "architecture",
    "logo-type",
    "color",
    "typography",
  ]);
  await userEvent.click(
    canvasElement.querySelector('[data-command="board.zoom-to-fit"]') as HTMLElement,
  );
  // The fit animates; the gestures below start from where it comes to rest.
  await settled(canvasElement);
  // Nothing can be dragged or connected.
  await expect(canvasElement.querySelectorAll(".react-flow__node.draggable")).toHaveLength(0);
  await expect(canvasElement.querySelectorAll(".react-flow__handle.connectable")).toHaveLength(0);
}

/**
 * Row D4: each node, focused in turn (the way `NodePort` `PresentNames` does), shows its port name
 * pills, and they keep clear of one another and of every other node. Measured at the zoom the board
 * is at. A pill outside the board's frame is not read, and at zoom 1 the board shows only part of the
 * world, so `whole` names the nodes whose every pill must be read: all eight at the fit zoom, and at
 * zoom 1 the six nodes the frame holds whole with the lane of 152 (ORV-346 design 5A.3, 1.2): Positioning, Identity frame, Architecture, Logo type, Colour and Typography. The three of the first column keep their right pill outside the frame there, so it is read at the fit zoom.
 */
async function expectPortPills(
  root: HTMLElement,
  whole: readonly (BusinessNodeId | FoundationNodeId)[],
) {
  for (const id of BOARD_NODES) {
    const el = nodeEl(root, id);
    await waitFor(() => {
      el.focus({ preventScroll: true });
      expect(el).toHaveFocus();
      expect(el.matches(":focus-visible"), `${id} has a keyboard focus`).toBe(true);
      const pills = [...el.querySelectorAll<HTMLElement>(".ds-port__label")];
      expect(pills.length).toBeGreaterThan(0);
      for (const pill of pills) expect(getComputedStyle(pill).visibility).toBe("visible");
    });
    await settled(root);
    const read = expectPortPillsClear(el);
    // A node the focus left partly outside the board has pills outside it too (ORV-355: the first
    // view of PR 2 sets where the 100 percent view starts, so which nodes lie whole in it moved).
    const frame = (el.closest(".react-flow") as HTMLElement).getBoundingClientRect();
    const card = el.getBoundingClientRect();
    const cardWhole =
      card.left >= frame.left &&
      card.right <= frame.right &&
      card.top >= frame.top &&
      card.bottom <= frame.bottom;
    if (whole.includes(id) && cardWhole) {
      await expect(read, `every port pill of ${id} is read`).toBe(
        el.querySelectorAll(".ds-port__label").length,
      );
    }
    el.blur();
  }
}

/** Waits until the viewport stops moving: the same transform on two reads in a row. */
async function settled(root: HTMLElement) {
  let last = "";
  await waitFor(() => {
    const now = viewportOf(root);
    const rested = now === last;
    last = now;
    expect(rested).toBe(true);
  });
}

/** The pane has been framed once its transform leaves the one a board starts with. */
const framed = (root: HTMLElement) =>
  waitFor(() => expect(viewportOf(root)).not.toBe("translate(0px, 0px) scale(1)"));

/** The screen zoom of the board's viewport, read from its transform. */
const zoomOf = (root: HTMLElement) =>
  new DOMMatrix(getComputedStyle(root.querySelector(".react-flow__viewport") as Element).transform)
    .a;

/**
 * Row D2: on every card the state's ink starts where the value starts (within 1 px), and the value
 * sits 8 under the state line (ORV-346 design 5.1: the body's gap). The next tile is a card with its
 * own padding, so only its gap is read. Measured at the zoom the board is at, in world px.
 */
async function expectStateAlignment(root: HTMLElement) {
  const zoom = zoomOf(root);
  for (const id of BOARD_NODES) {
    const card = nodeEl(root, id).querySelector(".ds-node") as HTMLElement;
    const line = card.querySelector<HTMLElement>("[data-node-state]") as HTMLElement;
    const ink = (el: HTMLElement) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getBoundingClientRect().left;
    };
    for (const next of [line.nextElementSibling].filter((el): el is HTMLElement => el !== null)) {
      if (!next.hasAttribute("data-next-tile")) {
        await expect(Math.abs(ink(line) - ink(next)) / zoom, `${id}: ink`).toBeLessThanOrEqual(1);
      }
      await expect(
        Math.abs(
          (next.getBoundingClientRect().top - line.getBoundingClientRect().bottom) / zoom - 8,
        ),
        `${id}: gap`,
      ).toBeLessThanOrEqual(1);
    }
  }
}

/**
 * Down column 2, no card with its label overlaps another and each lower card's label starts at
 * least 8 world px under the card above (ORV-346 design 5A.3, rows P1 and P2). It replaces the 40
 * screen px of design 6.3, which the taller cards of design 5.2 (175 world px at the tallest, 61 to
 * the next card's top) cannot keep: 236 - 175 - 24.5 is 36.5 px at zoom 1. Read at the zoom the
 * board is at, which is a first view (0.6 or more) or 100 percent, where the bound holds.
 */
async function expectCardsClear(root: HTMLElement) {
  await expectCardsApart(root);
}

/**
 * Click, Tab, Enter, Space and Escape (spec row 23): each gesture opens exactly one view of that
 * node, Escape closes it, focus comes back to the node, and the viewport never moves.
 */
async function expectGestures(canvasElement: HTMLElement, m: Messages, view: BusinessView) {
  await userEvent.click(nodeEl(canvasElement, "situation"));
  const first = await dialogNamed(nodeTitle(m, "situation"));
  await expectViewer(first, m, view, "situation");
  await closeViewer(canvasElement, "situation");
  // The first opening may pan the least it needs (ORV-367 design B1); after that the same card moves
  // nothing, opened by Enter or by Space and closed again.
  await settled(canvasElement);
  // Tab goes to the next node in fill order, with a visible focus.
  await userEvent.tab();
  await focusOn(canvasElement, "business-core");
  await expect((document.activeElement as HTMLElement).matches(":focus-visible")).toBe(true);
  await userEvent.keyboard("{Enter}");
  await dialogNamed(nodeTitle(m, "business-core"));
  await expect(within(document.body).getAllByRole("dialog")).toHaveLength(1);
  await closeViewer(canvasElement, "business-core");
  await settled(canvasElement);
  const before = viewportOf(canvasElement);
  await userEvent.keyboard(" ");
  await dialogNamed(nodeTitle(m, "business-core"));
  await expect(within(document.body).getAllByRole("dialog")).toHaveLength(1);
  await closeViewer(canvasElement, "business-core");
  await expect(viewportOf(canvasElement)).toBe(before);
}

/** Tab reaches each node in fill order, then the dock, each with a visible focus (spec row 25). */
async function expectTabOrder(canvasElement: HTMLElement) {
  (nodeEl(canvasElement, BOARD_NODES[0] as string) as HTMLElement).focus();
  await focusOn(canvasElement, BOARD_NODES[0] as string);
  const seen: string[] = [BOARD_NODES[0] as string];
  for (let i = 1; i < BOARD_NODES.length; i++) {
    await userEvent.tab();
    const active = document.activeElement as HTMLElement;
    await expect(active.matches(":focus-visible")).toBe(true);
    seen.push(active.dataset["id"] ?? "");
  }
  await expect(seen).toEqual([...BOARD_NODES]);
  // Row 25 (R1 of ORV-282-pr216-review-1): Tab goes on to the dock. React Flow's attribution link may
  // come first, so Tab is pressed until focus is inside the dock, and a broken order fails at the bound.
  const dock = canvasElement.querySelector(".ds-controls") as HTMLElement;
  let reached: HTMLElement | null = null;
  for (let presses = 0; presses < 6 && reached === null; presses++) {
    await userEvent.tab();
    const active = document.activeElement as HTMLElement;
    if (dock.contains(active)) reached = active;
  }
  await expect(reached, "Tab reaches the dock within 6 presses after the last node").not.toBeNull();
  await expect((reached as HTMLElement).matches(".ds-controls button")).toBe(true);
  await expect((reached as HTMLElement).matches(":focus-visible")).toBe(true);
}

/**
 * Row F1-a (state S0): a board with no controls and no statement shows the Positioning viewer as
 * develop does, with no statement section and no bare heading.
 */
async function expectNoStatementSection(root: HTMLElement, m: Messages) {
  await userEvent.click(nodeEl(root, "positioning"));
  const dialog = await dialogNamed(nodeTitle(m, "positioning"));
  await expect(dialog.querySelector('[data-field="positioning.statement"]')).toBeNull();
  await expect(
    [...dialog.querySelectorAll("*")].filter((el) => textOf(el) === m.business.field.statement),
  ).toHaveLength(0);
  await closeViewer(root, "positioning");
}

const SAVED_TH = /บันทึกเมื่อ .*2569.*10:15/;
const SAVED_EN = /Saved .*Nov 18, 2026.*10:15/;

/**
 * A waiting foundation card on the board (ORV-291 design 6.5 B1, section 7; ORV-346 row 23): at its
 * world position, its state line and nothing else, and Enter opens the viewer with its title and
 * Escape brings focus back to the card.
 */
async function expectFoundationCard(
  root: HTMLElement,
  m: Messages,
  id: FoundationNodeId,
  at: { x: number; y: number },
  waitsFor: string,
) {
  const el = nodeEl(root, id);
  await expect(el.style.transform).toMatch(new RegExp(`translate\\(${at.x}px,\\s*${at.y}px\\)`));
  const card = el.querySelector(".ds-node") as HTMLElement;
  await expect(textOf(card.querySelector("[data-node-state]") as HTMLElement)).toBe(
    fill(m.business.state.waiting, { nodes: waitsFor }),
  );
  await expect(card.querySelectorAll(".ds-node__body ul")).toHaveLength(0);
  await expect(card.querySelector("bdi")).toBeNull();
  // A waiting card holds its state line only: no field names, and no gate line on Core idea (row 23).
  const waiting = fill(m.business.state.waiting, { nodes: waitsFor });
  await expect([...card.querySelectorAll<HTMLElement>(".ds-node__body p")].map(textOf)).toEqual([
    waiting,
  ]);
  el.focus({ preventScroll: true });
  await focusOn(root, id);
  await userEvent.keyboard("{Enter}");
  const dialog = await dialogNamed(nodeTitle(m, id));
  await expect(
    within(dialog).getByRole("heading", { level: 2, name: nodeTitle(m, id) }),
  ).toBeVisible();
  await closeViewer(root, id);
}

/** The six foundation cards (design 6.5 B1, sections 7 and 10; ORV-298 design 2.5) on the Thai or English fixture. */
async function expectFoundationCards(root: HTMLElement, m: Messages, locale: "th" | "en") {
  const list = (...ids: (FoundationNodeId | BusinessNodeId)[]) =>
    new Intl.ListFormat(locale, { type: "conjunction" }).format(ids.map((id) => nodeTitle(m, id)));
  // The positions are the table of ORV-346 design 5A.3.
  await expectFoundationCard(root, m, "identity-frame", { x: 1416, y: -200 }, list("positioning"));
  await expectFoundationCard(root, m, "architecture", { x: 1416, y: 720 }, list("positioning"));
  await expectFoundationCard(root, m, "name", { x: 1896, y: 450 }, list("positioning"));
  // PR 3 (design 10): Core idea sits above Name in column 5; at rest it holds no gate line (row 23).
  await expectFoundationCard(root, m, "core-idea", { x: 1896, y: 220 }, list("positioning"));
  // ORV-298 PR 3, spec row 35: Logo type right of Name and Brand architecture.
  await expectFoundationCard(root, m, "logo-type", { x: 2396, y: 400 }, list("positioning"));
  // ORV-298 PR 1, spec row 12: Colour right of Brand personality.
  await expectFoundationCard(root, m, "color", { x: 2396, y: 40 }, list("positioning"));
  // ORV-298 PR 2, spec row 18: Typography right of Colour.
  await expectFoundationCard(root, m, "typography", { x: 2868, y: -120 }, list("positioning"));
  for (const card of root.querySelectorAll<HTMLElement>(".ds-node")) {
    // A card shows no colour: no hex, and no element with a background of its own (expression-board-1).
    await expect(textOf(card)).not.toContain("#");
    await expect(card.querySelectorAll("[style*='background']")).toHaveLength(0);
  }
}

const GUIDEBOOK_HREF = "/business/fixture/guidebook";

/**
 * ORV-302 row 13 (design P17): the guidebook link is the first action of the header, before the list
 * link; Tab reaches it first and then the list link; both are 40 px tall with the focus form; Enter
 * follows it. The board region is what it is without the link: 70 percent of the window, never under
 * 480 px, and it starts where the header starts (the same story without `guidebookHref` holds the same).
 */
async function expectGuidebookLink(canvasElement: HTMLElement, m: Messages) {
  const canvas = within(canvasElement);
  const link = canvas.getByRole("link", { name: m.business.board.openGuidebook });
  const list = canvas.getByRole("link", { name: m.business.list.heading });
  await expect(link.tagName).toBe("A");
  await expect(link.getAttribute("href")).toBe(GUIDEBOOK_HREF);
  await expect(link.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  await expect(link.parentElement).toBe(list.parentElement);
  await expect(link.getBoundingClientRect().right).toBeLessThanOrEqual(
    list.getBoundingClientRect().left,
  );
  expectSameHeight(link, list);
  await expect(link.getBoundingClientRect().height).toBe(40);
  await expect(list.getBoundingClientRect().height).toBe(40);
  // Tab: the first stop of the page is the guidebook link, the next the list link.
  (document.activeElement as HTMLElement | null)?.blur();
  await userEvent.tab();
  await expect(document.activeElement).toBe(link);
  await expectFocusBorderForm(link);
  await userEvent.tab();
  await expect(document.activeElement).toBe(list);
  await expectFocusBorderForm(list);
  // The board region (ORV-346 design 3.1): from a container of 56 rem it stands beside the aside, as
  // high as the window less 216 px (never under 560 px) and on the aside's top edge; under it, below
  // the aside, 70 percent of the window (never under 480 px) and on the header's left edge.
  const region = canvas.getByRole("region", { name: m.business.board.label });
  const heading = canvas.getByRole("heading", { level: 1 });
  const aside = canvasElement.querySelector("[data-next-step]") as HTMLElement;
  const page = canvasElement.querySelector(".\\@container") as HTMLElement;
  const wide = page.clientWidth - 48 >= 896;
  const box = region.getBoundingClientRect();
  expect(
    Math.abs(
      box.height -
        (wide ? Math.max(window.innerHeight - 216, 560) : Math.max(0.7 * window.innerHeight, 480)),
    ),
  ).toBeLessThanOrEqual(0.5);
  if (wide) {
    expect(Math.abs(box.top - aside.getBoundingClientRect().top)).toBeLessThanOrEqual(0.5);
    expect(
      Math.abs(box.left - (aside.getBoundingClientRect().left + 22 * 16 + 24)),
    ).toBeLessThanOrEqual(0.5);
  } else {
    expect(Math.abs(box.left - heading.getBoundingClientRect().left)).toBeLessThanOrEqual(0.5);
  }
  // Enter follows the link: a click reaches it (the listener stops the page from leaving the story).
  let clicks = 0;
  const follow = (event: Event) => {
    event.preventDefault();
    clicks += 1;
  };
  link.addEventListener("click", follow);
  link.focus();
  await userEvent.keyboard("{Enter}");
  link.removeEventListener("click", follow);
  await expect(clicks).toBe(1);
}

/** A saved Thai project on the present board: thirteen nodes, twenty edges, the dock, the gestures (rows 22, 23, 25, 34). */
export const Board: Story = {
  args: { guidebookHref: GUIDEBOOK_HREF },
  play: async ({ canvasElement }) => {
    await expectBoard(canvasElement, th, THAI_VIEW, SAVED_TH);
    await expectGuidebookLink(canvasElement, th);
    await expectGestures(canvasElement, th, THAI_VIEW);
    await expectTabOrder(canvasElement);
    await expectNoStatementSection(canvasElement, th);
    await expectFoundationCards(canvasElement, th, "th");
  },
};

/**
 * ORV-298 design 2.4 (PR 3, thirteen cards with Core idea of ORV-296, Logo type and Logo mark): at the 1440 frame
 * every card sits inside the board and the fit is 0.381 within 0.01 (design 2.6, the margin step: the
 * fit padding is 0.15, not 0.2; measured 0.3800, where 0.3637 was the zoom at padding 0.2). Typography
 * at x 2864 still sets the fit, the width bound, and Logo type at x 2376 adds no width. The fit is asked
 * for again after the window is resized, then waited for. Two zoom-in steps give 1.44 times the fit.
 * ORV-346 PR 1: the board stands beside the next step's aside, 1016 px wide at 1440, so the fit is 0.381
 * in proportion to the board's width (about 0.278).
 */
export const BoardAt1440: Story = {
  play: async ({ canvasElement }) => {
    await boardAt1440Play(canvasElement, th);
  },
};

/** The parts of a label that are drawn, in DOM order: a `display: contents` wrapper gives its children. */
const drawnParts = (label: HTMLElement): HTMLElement[] =>
  [...label.children].flatMap((c) => {
    const display = getComputedStyle(c).display;
    if (display === "none") return [];
    return display === "contents" ? [...c.children] : [c];
  }) as HTMLElement[];

/**
 * Design 2.6 (ORV-298-design-f1, spec expression-board-1): at the fit the label is narrower than 10rem,
 * so the kind glyph and the open glyph are not drawn and every title is whole, not cut. After two clicks
 * on zoom in every label is at least 160 px, both glyphs are drawn and every title is still whole.
 */
async function expectTitlesWhole(canvasElement: HTMLElement, m: Messages, narrowLabel: boolean) {
  for (const id of BOARD_NODES) {
    const root = nodeEl(canvasElement, id);
    const label = root.querySelector(".ds-node__label") as HTMLElement;
    const title = label.querySelector(".ds-node__title") as HTMLElement;
    const name = nodeTitle(m, id);
    await expect(
      title.scrollWidth,
      `${name}: title scrollWidth ${title.scrollWidth} against clientWidth ${title.clientWidth}`,
    ).toBeLessThanOrEqual(title.clientWidth);
    await expect(title.hasAttribute("data-cut"), `${name}: title is cut`).toBe(false);
    const glyphs = [
      label.querySelector(":scope > svg:first-child"),
      label.querySelector(".ds-node__open"),
    ] as HTMLElement[];
    for (const glyph of glyphs) {
      await expect(glyph, `${name}: a glyph is in the label`).not.toBeNull();
      await expect(
        getComputedStyle(glyph).display === "none",
        `${name}: glyph display on a label ${label.getBoundingClientRect().width.toFixed(1)} px wide`,
      ).toBe(narrowLabel);
    }
    if (narrowLabel) {
      const card = root.querySelector(".ds-node") as HTMLElement;
      const last = drawnParts(label).at(-1) as HTMLElement;
      await expect(
        last.getBoundingClientRect().right,
        `${name}: the label's last part ends in the card`,
      ).toBeLessThanOrEqual(card.getBoundingClientRect().right + 0.5);
    } else {
      await expect(
        label.getBoundingClientRect().width,
        `${name}: label width`,
      ).toBeGreaterThanOrEqual(160);
    }
  }
}

async function boardAt1440Play(canvasElement: HTMLElement, m: Messages) {
  await atWindow(1440, 900, async () => {
    await boardReady(canvasElement);
    // ORV-346: the first view is framed on the next node, so at the first view a title is whole in a
    // label that is as wide as the card on screen (0.79 of 320, over 10 rem), glyphs drawn.
    await waitFor(() => expectTitlesWhole(canvasElement, m, false));
    await userEvent.click(
      canvasElement.querySelector('[data-command="board.zoom-to-fit"]') as HTMLElement,
    );
    await settled(canvasElement);
    const region = within(canvasElement).getByRole("region", { name: m.business.board.label });
    const box = region.getBoundingClientRect();
    // The width sets the fit: 0.381 in the 1392 px the board had alone on the page, and in the
    // 1016 px it has beside the next step's aside (ORV-346 design 3.1) it is that zoom in proportion.
    // ORV-346 design 5A.3 moved the columns in and put the lanes at 152, and 160 before Name and 180 before Logo type (v1.4): the world is 3188 px wide, where it was 3184.
    const fitHere = (0.381 * box.width * 3184) / (1392 * 3188);
    await expect(Math.abs(zoomOf(canvasElement) - fitHere)).toBeLessThanOrEqual(0.01);
    for (const id of BOARD_NODES) {
      const r = nodeEl(canvasElement, id).getBoundingClientRect();
      await expect(r.left).toBeGreaterThanOrEqual(box.left - 0.5);
      await expect(r.right).toBeLessThanOrEqual(box.right + 0.5);
      await expect(r.top).toBeGreaterThanOrEqual(box.top - 0.5);
      await expect(r.bottom).toBeLessThanOrEqual(box.bottom + 0.5);
    }
    const zoomIn = canvasElement.querySelector('[data-command="board.zoom-in"]') as HTMLElement;
    // Each click animates for 150 ms, so wait for the zoom the step gives (1.2 times), not for a rest.
    const fit = zoomOf(canvasElement);
    const zoomSteps = async (steps: number) => {
      for (let i = 0; i < steps; i++) {
        const before = zoomOf(canvasElement);
        await userEvent.click(zoomIn);
        await waitFor(() =>
          expect(Math.abs(zoomOf(canvasElement) - before * 1.2)).toBeLessThanOrEqual(0.002),
        );
      }
      await settled(canvasElement);
    };
    // ORV-346 PR 1: the labels were narrower than 10 rem and whole at the fit of 0.381. Beside the
    // aside the fit is 0.278 and a title no longer fits its label there (the whole-card frame of PR 2
    // is what gives the board its readable first view), so the check runs from two zoom-in steps, the
    // zoom (0.4) the old fit stood at, and the 10 rem check follows two steps after it, as before.
    await zoomSteps(2);
    await expect(Math.abs(zoomOf(canvasElement) - fit * 1.44)).toBeLessThanOrEqual(0.002);
    await waitFor(() => expectTitlesWhole(canvasElement, m, true));
    await zoomSteps(2);
    await expect(Math.abs(zoomOf(canvasElement) - fit * 1.44 * 1.44)).toBeLessThanOrEqual(0.004);
    await waitFor(() => expectTitlesWhole(canvasElement, m, false));
  });
}

/** The same fit in English: the longer English titles are whole too (spec expression-board-1). */
export const BoardAt1440English: Story = {
  args: { view: ENGLISH_VIEW },
  decorators: [inEnglish],
  play: async ({ canvasElement }) => {
    await boardAt1440Play(canvasElement, en);
  },
};

/** The same board in English with an English project. */
export const BoardEnglish: Story = {
  args: { view: ENGLISH_VIEW },
  decorators: [inEnglish],
  play: async ({ canvasElement }) => {
    await expectBoard(canvasElement, en, ENGLISH_VIEW, SAVED_EN);
    await expectGestures(canvasElement, en, ENGLISH_VIEW);
    await expectTabOrder(canvasElement);
    await expectNoStatementSection(canvasElement, en);
    await expectFoundationCards(canvasElement, en, "en");
  },
};

/** The Thai project read in English: the page's words change, the person's Thai answers stay as typed (row 19). */
export const BoardOtherLanguage: Story = {
  decorators: [inEnglish],
  play: async ({ canvasElement }) => {
    await expectBoard(canvasElement, en, THAI_VIEW, SAVED_EN);
    await readNode(canvasElement, en, THAI_VIEW, "situation");
  },
};

// ----- the viewer for every node (rows 14, 15, 23) -----

/** Opens each of the five nodes and reads its view: the person's words, their labels, the notes, the questions. */
async function viewersPlay(canvasElement: HTMLElement, m: Messages, view: BusinessView) {
  await boardReady(canvasElement);
  for (const id of BUSINESS_NODES) await readNode(canvasElement, m, view, id);
}

/** Every node's view, Thai project. A full intake leaves every node not confirmed. */
export const Viewers: Story = {
  play: async ({ canvasElement }) => {
    await viewersPlay(canvasElement, th, THAI_VIEW);
    // Row 15 in the viewer: the labels sit with their fields, and no address is a link.
    await userEvent.click(nodeEl(canvasElement, "situation"));
    const dialog = await dialogNamed(th.business.node.situation);
    await expect(textOf(fieldOf(dialog, "situation.industry"))).toContain(
      th.business.industry.awaitingTaxonomy,
    );
    await expect(textOf(fieldOf(dialog, "situation.website"))).toContain(
      th.business.website.notRead,
    );
    await expect(textOf(fieldOf(dialog, "situation.name"))).toContain(th.business.state.empty);
    await closeViewer(canvasElement, "situation");
    await userEvent.click(nodeEl(canvasElement, "competitive-frame"));
    const frame = await dialogNamed(th.business.node.competitiveFrame);
    await expect(
      fieldOf(frame, "competitive-frame.alternatives").lastElementChild?.textContent,
    ).toBe(th.business.competitors.coloursNotRead);
    // The category is read by a model only, so no answer fills it: nothing given, never skipped.
    const category = textOf(fieldOf(frame, "competitive-frame.category"));
    await expect(category).toContain(th.business.state.empty);
    await expect(category).not.toContain(th.business.state.skipped);
    await closeViewer(canvasElement, "competitive-frame");
    // Positioning keeps its gate line as the dialog's description.
    await userEvent.click(nodeEl(canvasElement, "positioning"));
    const positioning = await dialogNamed(th.business.node.positioning);
    await expect(positioning).toHaveAccessibleDescription(th.business.state.gate);
    await closeViewer(canvasElement, "positioning");
  },
};

export const ViewersEnglish: Story = {
  args: { view: ENGLISH_VIEW },
  decorators: [inEnglish],
  play: async ({ canvasElement }) => {
    await viewersPlay(canvasElement, en, ENGLISH_VIEW);
  },
};

// ----- the viewer at two window sizes (design 6.3) -----

/** Opens one node and reads where the viewer's parts sit; focus starts on the scroll region. */
async function viewerAt(
  canvasElement: HTMLElement,
  m: Messages,
  id: BusinessNodeId,
  check: (parts: {
    dialog: HTMLElement;
    region: HTMLElement;
    fields: HTMLElement;
    asked: HTMLElement | null;
  }) => Promise<void>,
) {
  await boardReady(canvasElement);
  await userEvent.click(nodeEl(canvasElement, id));
  const dialog = await dialogNamed(nodeTitle(m, id));
  const region = within(dialog).getByRole("region", { name: nodeTitle(m, id) });
  // On open, focus is on the scroll region so the arrow keys scroll the view.
  await waitFor(() => expect(document.activeElement).toBe(region));
  const fields = dialog.querySelector("[data-field]")?.parentElement?.parentElement as HTMLElement;
  const asked =
    [...dialog.querySelectorAll<HTMLElement>("h3")].find((h) => textOf(h) === m.business.stillToAsk)
      ?.parentElement ?? null;
  await check({ dialog, region, fields, asked });
  await closeViewer(canvasElement, id);
}

/** At 1440 by 900 the step stands beside the board, 480 wide, and the questions follow the fields. */
export const ViewerAt1440: Story = {
  play: async ({ canvasElement }) => {
    localStorage.removeItem("ds-resizable:business-step-panel");
    await atWindow(1440, 900, async () => {
      await viewerAt(
        canvasElement,
        th,
        "business-core",
        async ({ dialog, region, fields, asked }) => {
          await waitFor(() => expect(dialog.getBoundingClientRect().width).toBeCloseTo(480, 0));
          await expect(dialog.getBoundingClientRect().height).toBeCloseTo(900 - 216, 0);
          await expect(asked).not.toBeNull();
          const a = (asked as HTMLElement).getBoundingClientRect();
          const f = fields.getBoundingClientRect();
          await expect(a.top).toBeGreaterThanOrEqual(f.bottom - 0.5);
          await expect(region.scrollWidth).toBeLessThanOrEqual(region.clientWidth);
        },
      );
    });
  },
};

/**
 * Row D3: Radix draws the vertical bar over the viewport, so the view keeps an end gutter of the bar
 * plus 8. The text's ink is at least 4 from the bar's left edge and the view's box at least 8.
 */
async function expectClearOfBar(dialog: HTMLElement, region: HTMLElement) {
  // Radix mounts the bar after it has measured the overflow.
  let bar: HTMLElement | null | undefined = null;
  await waitFor(() => {
    bar = region.parentElement?.querySelector<HTMLElement>(
      '.ds-scroll__bar[data-orientation="vertical"]',
    );
    expect(bar).not.toBeNull();
  });
  const barBox = (bar as unknown as HTMLElement).getBoundingClientRect();
  await expect(barBox.width).toBeGreaterThan(0);
  const walker = document.createTreeWalker(region, NodeFilter.SHOW_TEXT);
  let inked = 0;
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) {
      inked++;
      await expect(rect.right).toBeLessThanOrEqual(barBox.left - 4 + 0.5);
    }
  }
  await expect(inked).toBeGreaterThan(0);
  const view = dialog.querySelector<HTMLElement>("[data-node]") as HTMLElement;
  await expect(view.getBoundingClientRect().right).toBeLessThanOrEqual(barBox.left - 8 + 0.5);
}

/** At 360 by 760 the view is one column, the long answers scroll in the region, nothing runs sideways. */
export const ViewerAt360: Story = {
  args: { view: NARROW_VIEW },
  play: async ({ canvasElement }) => {
    await atWindow(360, 760, async () => {
      await viewerAt(canvasElement, th, "situation", async ({ dialog, region }) => {
        const box = dialog.getBoundingClientRect();
        await expect(box.left).toBeGreaterThanOrEqual(0);
        await expect(box.right).toBeLessThanOrEqual(360);
        await expect(region.scrollWidth).toBeLessThanOrEqual(region.clientWidth);
        for (const el of dialog.querySelectorAll<HTMLElement>("[data-field], bdi")) {
          await expect(el.getBoundingClientRect().right).toBeLessThanOrEqual(box.right + 0.5);
        }
        // The region is the scroller and a Tab stop, so the keyboard can scroll it.
        await expect(region.scrollHeight).toBeGreaterThan(region.clientHeight);
        await expect(region.tabIndex).toBe(0);
        region.scrollTop = 40;
        await expect(region.scrollTop).toBeGreaterThan(0);
        region.scrollTop = 0;
        await expectClearOfBar(dialog, region);
      });
      await viewerAt(canvasElement, th, "business-core", async ({ fields, asked }) => {
        await expect(asked).not.toBeNull();
        // One column: the questions come under the fields, from the same start edge.
        const a = (asked as HTMLElement).getBoundingClientRect();
        const f = fields.getBoundingClientRect();
        await expect(Math.abs(a.left - f.left)).toBeLessThanOrEqual(0.5);
        await expect(a.top).toBeGreaterThanOrEqual(f.bottom);
      });
    });
  },
};

// ----- skipped (row 24) -----

async function skippedPlay(canvasElement: HTMLElement, m: Messages) {
  await boardReady(canvasElement);
  const canvas = within(canvasElement);
  const state = (id: BusinessNodeId) =>
    textOf(nodeEl(canvasElement, id).querySelector("[data-node-state]") as HTMLElement);
  for (const [i, id] of BUSINESS_NODES.entries()) {
    const shown = ["empty", "proposed", "skipped", "skipped", "skipped"] as const;
    await expectStateLine(
      nodeEl(canvasElement, id).querySelector(".ds-node") as HTMLElement,
      m,
      shown[i] as (typeof shown)[number],
    );
  }
  await expect(BUSINESS_NODES.map(state)).toEqual([
    m.business.state.empty,
    m.business.state.fromAnswers,
    m.business.state.skipped,
    m.business.state.skipped,
    m.business.state.skipped,
  ]);
  // No card carries the gate line at rest (design 5.1; Core idea's leaves in PR 2, row 23): the
  // viewer's description keeps it.
  await expect(canvas.queryAllByText(m.business.state.gate)).toHaveLength(0);
  // In the viewer their fields say skipped, and the questions come in the engine's order.
  for (const id of BUSINESS_NODES) await readNode(canvasElement, m, SKIPPED_VIEW, id);
  await userEvent.click(nodeEl(canvasElement, "audience"));
  const audience = await dialogNamed(nodeTitle(m, "audience"));
  await expect([...audience.querySelectorAll("ul li")].map(textOf)).toEqual([
    m.business.question.bestCustomer,
    m.business.question.problem,
  ]);
  await closeViewer(canvasElement, "audience");
  // No industry and no website given: no label for them.
  await userEvent.click(nodeEl(canvasElement, "situation"));
  const situation = await dialogNamed(nodeTitle(m, "situation"));
  await expect(within(situation).queryByText(m.business.industry.awaitingTaxonomy)).toBeNull();
  await expect(within(situation).queryByText(m.business.website.notRead)).toBeNull();
  await closeViewer(canvasElement, "situation");
}

/** A project that gave only a name and an idea: Audience, Competitive frame and Positioning skipped (row 24). */
export const Skipped: Story = {
  args: { view: SKIPPED_VIEW },
  play: async ({ canvasElement }) => {
    await skippedPlay(canvasElement, th);
  },
};

export const SkippedEnglish: Story = {
  args: { view: SKIPPED_VIEW },
  decorators: [inEnglish],
  play: async ({ canvasElement }) => {
    await skippedPlay(canvasElement, en);
  },
};

// ----- untrusted text (row 16) -----

async function untrustedPlay(canvasElement: HTMLElement, m: Messages) {
  await boardReady(canvasElement);
  // The name is the page's h1 as literal text, and the board holds no answer at rest.
  await expect(textOf(canvasElement.querySelector("h1") as HTMLElement)).toBe("<b>Project</b>");
  await expect(canvasElement.querySelector("h1 b")).toBeNull();
  const bdis: Array<string | null> = [];
  for (const id of BUSINESS_NODES) {
    await userEvent.click(nodeEl(canvasElement, id));
    const dialog = await dialogNamed(nodeTitle(m, id));
    bdis.push(...[...dialog.querySelectorAll("bdi")].map((b) => b.textContent));
    await expect(dialog.querySelectorAll("a, img, script, b")).toHaveLength(0);
    await closeViewer(canvasElement, id);
  }
  // Markup is literal text, each value inside its own bdi.
  await expect(bdis).toContain(UNTRUSTED.idea);
  await expect(bdis).toContain(UNTRUSTED.website);
  await expect(bdis).toContain("<a href=https://evil.example>click</a>");
  // No image, script, bold or anchor was made from it, and the website is not a link.
  await expect(canvasElement.querySelector("img")).toBeNull();
  await expect(canvasElement.querySelector("script")).toBeNull();
  await expect(canvasElement.querySelector("b")).toBeNull();
  // The only links are the way back and React Flow's own attribution; none comes from an answer.
  await expect(
    [...canvasElement.querySelectorAll("a:not(.react-flow__attribution a)")].map((a) =>
      a.getAttribute("href"),
    ),
  ).toEqual(["/business"]);
}

/** An idea of `<img ... onerror>`, a website ending in `"><script>`, a name of `<b>` tags: all literal text. */
export const UntrustedText: Story = {
  args: { view: UNTRUSTED_VIEW },
  play: async ({ canvasElement }) => {
    await untrustedPlay(canvasElement, th);
  },
};

export const UntrustedTextEnglish: Story = {
  args: { view: UNTRUSTED_VIEW },
  decorators: [inEnglish],
  play: async ({ canvasElement }) => {
    await untrustedPlay(canvasElement, en);
  },
};

// ----- narrow (rows 20, 25) -----

const narrow = (view: BusinessView) => (
  <div data-narrow="" className="w-[360px] max-w-full">
    <BusinessBoardScreen access="ready" view={view} signInHref="/account" listHref="/business" />
  </div>
);

async function narrowPlay(canvasElement: HTMLElement, m: Messages) {
  await boardReady(canvasElement);
  await expectFitsAt360(canvasElement);
  // The 120-character Thai name is on the page whole, and the board sits inside the 312 px column.
  await expect(textOf(canvasElement.querySelector("h1") as HTMLElement)).toBe(LONG_NAME);
  await expect(LONG_NAME).toHaveLength(120);
  const region = within(canvasElement).getByRole("region", { name: m.business.board.label });
  await expect(region.getBoundingClientRect().width).toBeLessThanOrEqual(312.5);
  await expect(region.getBoundingClientRect().height).toBeGreaterThanOrEqual(480);
  // B3 (ORV-291): the map does not fit whole at 360. ORV-346 design 3.4: the first view frames the
  // next node alone at a zoom of 0.9 or less, with every card whole or outside the board; the rest
  // of the map lies outside and each card still takes focus and opens its view.
  await expect(zoomOf(canvasElement)).toBeLessThanOrEqual(0.9);
  await expect(zoomOf(canvasElement)).toBeGreaterThanOrEqual(0.3);
  await expect(cutCards(canvasElement, m)).toEqual([]);
  await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
    Math.max(360, window.innerWidth),
  );
  // Design 2.6: a title is whole, or as wide as the label less 1 px when the label is under 10rem
  // (80 against a 79.5 label, where the head gave 62).
  for (const id of BOARD_NODES) {
    const title = nodeEl(canvasElement, id).querySelector(".ds-node__title") as HTMLElement;
    const label = title.parentElement as HTMLElement;
    await expect(
      title.scrollWidth <= title.clientWidth ||
        title.clientWidth >= label.getBoundingClientRect().width - 1,
      `${nodeTitle(m, id)}: title ${title.clientWidth} / ${title.scrollWidth} in a label ${label.getBoundingClientRect().width}`,
    ).toBe(true);
  }
  for (const id of BOARD_NODES) {
    const el = nodeEl(canvasElement, id);
    el.focus({ preventScroll: true });
    await expect(el).toHaveFocus();
    const box = region.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    await expect(Math.min(r.right, box.right) - Math.max(r.left, box.left)).toBeGreaterThan(0);
    await expect(Math.min(r.bottom, box.bottom) - Math.max(r.top, box.top)).toBeGreaterThan(0);
  }
  // Keyboard only: each node in fill order, with a visible focus.
  await expectTabOrder(canvasElement);
}

export const NarrowLight: Story = {
  render: () => (
    <Under profile="neutral" mode="light">
      {narrow(NARROW_VIEW)}
    </Under>
  ),
  play: async ({ canvasElement }) => {
    await narrowPlay(canvasElement, th);
  },
};

export const NarrowDark: Story = {
  render: () => (
    <Under profile="neutral" mode="dark">
      {narrow(NARROW_VIEW)}
    </Under>
  ),
  play: async ({ canvasElement }) => {
    await narrowPlay(canvasElement, th);
  },
};

export const NarrowEnglish: Story = {
  render: () => (
    <LocaleProvider locale="en">
      <Under profile="neutral" mode="light">
        {narrow(NARROW_VIEW)}
      </Under>
    </LocaleProvider>
  ),
  play: async ({ canvasElement }) => {
    await narrowPlay(canvasElement, en);
  },
};

/** The skipped project at 360 px: three skipped nodes still fit the map. */
export const NarrowSkipped: Story = {
  render: () => narrow(SKIPPED_VIEW),
  play: async ({ canvasElement }) => {
    await boardReady(canvasElement);
    await expectFitsAt360(canvasElement);
    await expect(within(canvasElement).getAllByText(th.business.state.skipped)).toHaveLength(3);
    // No card carries a gate line at rest (design 5.1).
    await expect(within(canvasElement).queryAllByText(th.business.state.gate)).toHaveLength(0);
  },
};

// ----- profiles and modes -----

/** One board under a profile and mode, checked by the a11y addon: one board per page keeps its name unique. */
const under = (profile: "neutral" | "professional" | "friendly", mode: "light" | "dark") => ({
  render: () => (
    <Under profile={profile} mode={mode}>
      <BusinessBoardScreen
        access="ready"
        view={THAI_VIEW}
        signInHref="/account"
        listHref="/business"
      />
    </Under>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    await boardReady(canvasElement);
    await expect(within(canvasElement).getAllByRole("heading", { level: 1 })).toHaveLength(1);
    await userEvent.click(nodeEl(canvasElement, "positioning"));
    await dialogNamed(th.business.node.positioning);
    await closeViewer(canvasElement, "positioning");
  },
});

export const BoardDark: Story = under("neutral", "dark");
export const BoardProfessional: Story = under("professional", "light");
export const BoardFriendlyDark: Story = under("friendly", "dark");

// ----- readings and the AI labels (ORV-283, rows 31 and 33) -----

const localeOf = (m: Messages): Locale => (m === th ? "th" : "en");
/** The rect of an element's text ink: where the words start, not where the box does. */
const inkLeft = (el: Element) => {
  const range = document.createRange();
  range.selectNodeContents(el);
  return range.getBoundingClientRect().left;
};
const near = (a: number, b: number, tolerance = 1) => Math.abs(a - b) <= tolerance;
/** The left edge of a field's content: its box, its border and its start padding (a Panel's recess). */
const contentEdge = (field: HTMLElement) => {
  const style = getComputedStyle(field);
  return (
    field.getBoundingClientRect().left +
    parseFloat(style.borderInlineStartWidth) +
    parseFloat(style.paddingInlineStart)
  );
};
/** The space between the lines of a field, which is a Panel: its row gap (`--cmp-panel-gap`). */
const panelGap = (field: HTMLElement) => parseFloat(getComputedStyle(field).rowGap);

/**
 * Row D7: in every field with readings, each of the field's own lines (the person's words, their
 * label, the notes) comes before the readings list; the list sits 12 under the last of them when
 * there is one; a note is never after a reading and sits 4 under the `yourWords` line when there is
 * an answer. The note wraps to two lines in English at 360, and the gap holds at every line count.
 */
async function expectNoteBeforeReadings(
  dialog: HTMLElement,
  m: Messages,
  view: BusinessView,
  id: BusinessNodeId,
) {
  const node = viewNode(view, id);
  for (const f of node.fields) {
    if (f.readings.length === 0) continue;
    const el = fieldOf(dialog, f.field);
    const list = el.querySelector("ul") as HTMLElement;
    const lines = [...el.querySelectorAll<HTMLElement>(":scope > p")];
    for (const p of lines) {
      await expect(p.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    const last = lines.at(-1);
    if (last !== undefined) {
      await expect(
        near(list.getBoundingClientRect().top - last.getBoundingClientRect().bottom, panelGap(el)),
      ).toBe(true);
    }
    const hasNote = lines.some((p) => node.notes.some((note) => textOf(p) === noteLine(m, note)));
    await expect(f.answer !== null || hasNote).toBe(last !== undefined);
  }
  for (const note of node.notes) {
    const line = [...dialog.querySelectorAll<HTMLElement>("[data-field] p")].find(
      (p) => textOf(p) === noteLine(m, note),
    );
    const field = line?.closest<HTMLElement>("[data-field]");
    if (line === undefined || field === null || field === undefined) continue;
    const items = [...field.querySelectorAll<HTMLElement>("li[data-reading]")];
    if (items.length === 0) continue;
    for (const li of items) {
      await expect(
        line.compareDocumentPosition(li) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
    const words = [...field.querySelectorAll<HTMLElement>(":scope > p")].find(
      (p) => textOf(p) === m.business.label.yourWords,
    );
    if (words !== undefined) {
      await expect(
        near(
          line.getBoundingClientRect().top - words.getBoundingClientRect().bottom,
          panelGap(field),
        ),
      ).toBe(true);
    }
    // The note's ink starts where the field's label does.
    await expect(near(inkLeft(line), inkLeft(field.querySelector("h3") as HTMLElement))).toBe(true);
  }
}

/**
 * Row 33 for one node: under each field the person's words with their label, then one list item per
 * reading, in the view's order. Each item is, top to bottom: the below-floor line when it applies,
 * the value as text in `bdi` followed by the pill that opens its quote, "Read by AI (model id)",
 * "Not confirmed yet", the confidence, and a list of the other quotes when the reading rests on more
 * than one. One "confidence numbers come from fixed rules" note ends the view, and only when a
 * reading is there.
 */
async function expectReadings(
  dialog: HTMLElement,
  m: Messages,
  view: BusinessView,
  id: BusinessNodeId,
) {
  const locale = localeOf(m);
  const node = viewNode(view, id);
  const all = node.fields.flatMap((f) => f.readings);
  await expect(dialog.querySelectorAll("[data-reading]")).toHaveLength(all.length);
  await expect(d(dialog).queryAllByText(m.business.label.confidence)).toHaveLength(
    all.length === 0 ? 0 : 1,
  );
  await expect(dialog.querySelector(".ds-badge")).toBeNull();
  await expect(dialog.querySelector("[data-ai-line]")).toBeNull();
  for (const f of node.fields) {
    const el = fieldOf(dialog, f.field);
    const items = [...el.querySelectorAll<HTMLElement>("li[data-reading]")];
    await expect(items.map((li) => li.dataset["reading"])).toEqual(
      f.readings.map((r) => r.item.id),
    );
    const label = el.querySelector("h3") as HTMLElement;
    // A reading with no answer of the person's: no "skipped" or "nothing given" beside it, no words.
    if (f.answer === null && f.readings.length > 0) {
      await expect(textOf(el)).not.toContain(m.business.state.empty);
      await expect(textOf(el)).not.toContain(m.business.state.skipped);
      await expect(textOf(el)).not.toContain(m.business.label.yourWords);
    }
    for (const [i, r] of f.readings.entries()) {
      const li = items[i] as HTMLElement;
      // The value is a text node in bdi, whatever it holds.
      await expect(li.querySelector("bdi")?.textContent).toBe(r.value);
      await expect(li.querySelector("bdi")?.children).toHaveLength(0);
      // Children, in order: the below-floor line, the fact with its pill, then three lines, then the quotes.
      const below = `${m.brandReport.engine["evidence.belowFloor"].replace("{reason}", r.quality.map((k) => m.brandReport.engine[k]).join(", "))}`;
      const lines = [
        ...(r.belowFloor ? [below] : []),
        fromModelNote(m, r.modelId),
        m.business.state.proposed,
        fill(m.business.reading.confidence, { value: formatNumber(r.confidence, locale) }),
      ];
      await expect([...li.querySelectorAll(":scope > p")].map(textOf)).toEqual(lines);
      const order = [...li.children].map((c) =>
        c.tagName === "P" ? "p" : c.classList.contains("ds-evidence-span") ? "span" : "list",
      );
      await expect(order).toEqual([
        ...(r.belowFloor ? ["p"] : []),
        "span",
        "p",
        "p",
        "p",
        ...(r.spans.length > 1 ? ["list"] : []),
      ]);
      await expect(li.querySelectorAll(".ds-evidence-list")).toHaveLength(
        r.spans.length > 1 ? 1 : 0,
      );
      // The fact has its own pill that names the fact.
      const pill = li.querySelector<HTMLElement>(".ds-evidence-span button") as HTMLElement;
      await expect(pill).toHaveAccessibleName(`${m.evidence.trigger} ${r.value}`);
      // The saved model id is in the line, and the pill reads it as a reading by a model.
      await expect(r.modelId).toBe("anthropic/claude-sonnet-5.5");
      // One start edge: every line of a reading starts where its field's label starts.
      await expect(near(li.getBoundingClientRect().left, label.getBoundingClientRect().left)).toBe(
        true,
      );
      for (const line of li.querySelectorAll(":scope > p")) {
        await expect(near(inkLeft(line), inkLeft(label))).toBe(true);
      }
      // Readings 16 px apart.
      if (i > 0) {
        const gap =
          li.getBoundingClientRect().top -
          (items[i - 1] as HTMLElement).getBoundingClientRect().bottom;
        await expect(near(gap, 16)).toBe(true);
      }
    }
    // Row D7: the field's notes before its readings, the list a panel gap under the line above it.
    await expectNoteBeforeReadings(dialog, m, view, id);
  }
  // The confidence note is the last thing of the first column, after the last field.
  if (all.length > 0) {
    const note = d(dialog).getByText(m.business.label.confidence);
    const last = [...dialog.querySelectorAll("[data-field]")].at(-1) as HTMLElement;
    await expect(
      last.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  }
  // Nothing from a person or a model became a link, an image or markup.
  await expect(dialog.querySelectorAll("a, img, script, b")).toHaveLength(0);
}

const d = (el: HTMLElement) => within(el);

/** The pill of a reading opens the exact words, and Escape closes them with focus back on the pill. */
async function expectQuoteCard(dialog: HTMLElement, m: Messages, view: BusinessView) {
  const reading = viewNode(view, "audience")
    .fields.flatMap((f) => f.readings)
    .find((r) => r.spans.length > 1);
  if (reading === undefined) throw new Error("fixture: a reading on two spans in Audience");
  const li = dialog.querySelector(`[data-reading="${reading.item.id}"]`) as HTMLElement;
  const pill = li.querySelector<HTMLElement>(".ds-evidence-span button") as HTMLElement;
  await userEvent.click(pill);
  const card = await within(document.body).findByRole("dialog", { name: m.evidence.cardLabel });
  // The quote is the words of the answer, as text, and the card says an AI model read it.
  await expect(card.querySelector("blockquote")?.textContent).toBe(reading.item.observation.quote);
  await expect(textOf(card)).toContain(m.evidence.sourceByModel);
  await expect(card.querySelectorAll("a, img, script")).toHaveLength(0);
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(document.activeElement).toBe(pill));
  // Two spans: the list holds a count, closed, and opens to both quotes.
  const trigger = within(li).getByRole("button", {
    name: fill(m.evidence.count, { count: reading.spans.length }),
  });
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await userEvent.click(trigger);
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect([...li.querySelectorAll(".ds-evidence-list blockquote")].map(textOf)).toEqual(
    reading.spans.map((s) => s.observation.quote),
  );
  // Row D6: each quote row of the list says what the pill card says, an AI model read it.
  await expect(
    [...li.querySelectorAll(".ds-evidence-list .ds-evidence-quote__meta")].map(textOf),
  ).toEqual(reading.spans.map(() => m.evidence.sourceByModel));
  await userEvent.click(trigger);
}

/** Opens each node of a project with readings and reads it; opens the pills on Audience. */
async function readingsPlay(canvasElement: HTMLElement, m: Messages, view: BusinessView) {
  // ORV-362 row 7: one line says the AI read of the form worked, for a model reading only.
  await expect(textOf(canvasElement.querySelector("[data-ai-read]") as HTMLElement)).toContain(
    m.business.board.aiRead,
  );
  await boardReady(canvasElement);
  await expectFixtureNote(canvasElement, "readings");
  // No reading is shown on the board's cards, and the line above is a note of the header, no Alert.
  await expect(
    canvasElement.querySelector("[data-ai-read]")?.closest("header, .ds-page-header__meta"),
  ).not.toBeNull();
  await expect(canvasElement.querySelectorAll(".ds-alert")).toHaveLength(0);
  // The card shows the person's own first answer (row 23), which may hold a reading's words, so the
  // answers each card shows are taken out before the board's text is searched for a reading.
  const shown = view.nodes.flatMap((n) =>
    n.id === "positioning" ? [] : n.fields.filter((f) => f.answer !== null).slice(0, 1),
  );
  let board = textOf(canvasElement.querySelector(".react-flow") as HTMLElement);
  for (const f of shown) board = board.replace(f.answer?.text ?? "", "");
  for (const r of view.nodes.flatMap((n) => n.fields).flatMap((f) => f.readings)) {
    await expect(board).not.toContain(r.value);
  }
  for (const id of BUSINESS_NODES) {
    await userEvent.click(nodeEl(canvasElement, id));
    const dialog = await dialogNamed(nodeTitle(m, id));
    await expectStateLine(dialog, m, viewNode(view, id).state);
    await expectReadings(dialog, m, view, id);
    if (id === "audience") await expectQuoteCard(dialog, m, view);
    await closeViewer(canvasElement, id);
  }
  // A fixture value with markup shows as text, in the viewer of its node.
  const markup = MARKUP_READINGS[localeOf(m)];
  await userEvent.click(nodeEl(canvasElement, "competitive-frame"));
  const frame = await dialogNamed(nodeTitle(m, "competitive-frame"));
  await expect(fieldOf(frame, "competitive-frame.alternatives").textContent).toContain(markup);
  await expect(
    [...frame.querySelectorAll("bdi")].some(
      (b) => b.textContent === markup && b.children.length === 0,
    ),
  ).toBe(true);
  await closeViewer(canvasElement, "competitive-frame");
}

/**
 * A saved Thai project with a model reading, fixture data: the readings under Audience with the
 * person's words, one above the floor on two quotes, one below it, and a model value that holds
 * markup and shows as text. Nobody gave these answers and no model read them.
 */
export const Readings: Story = {
  args: { view: THAI_READ_VIEW },
  parameters: { fixtureReadings: true },
  play: async ({ canvasElement }) => {
    await readingsPlay(canvasElement, th, THAI_READ_VIEW);
  },
};

export const ReadingsEnglish: Story = {
  args: { view: ENGLISH_READ_VIEW },
  parameters: { fixtureReadings: true },
  decorators: [inEnglish],
  play: async ({ canvasElement }) => {
    await readingsPlay(canvasElement, en, ENGLISH_READ_VIEW);
  },
};

/**
 * Row D3 for the readings: at a 360 window every node of a project with readings keeps its text
 * (values, quotes, the below-floor line, the evidence list opened) clear of the scroll bar, and the
 * region does not run sideways. The 760 window is the story size; at 480 the viewer is the shortest
 * the layout allows, so every node with a reading scrolls and has a bar to clear.
 */
async function readingsAt360Play(canvasElement: HTMLElement, m: Messages, view: BusinessView) {
  await expectFixtureNote(canvasElement, "readings");
  for (const height of [760, 480]) {
    await atWindow(360, height, async () => {
      let barred = 0;
      for (const id of BUSINESS_NODES) {
        await viewerAt(canvasElement, m, id, async ({ dialog, region }) => {
          const readings = viewNode(view, id).fields.flatMap((f) => f.readings);
          // Open every evidence list so the quotes of a reading on two spans are in the view too.
          for (const trigger of dialog.querySelectorAll<HTMLElement>(
            ".ds-evidence-list button[aria-expanded='false']",
          )) {
            await userEvent.click(trigger);
          }
          // Row D7: the order and the gap hold where the note wraps to a second line.
          await expectNoteBeforeReadings(dialog, m, view, id);
          // Row D6: every quote row of an opened list says an AI model read it, none says rules did.
          const sources = [
            ...dialog.querySelectorAll("li[data-reading] .ds-evidence-quote__meta"),
          ].map(textOf);
          await expect(sources.filter((t) => t === m.evidence.sourceByRule)).toHaveLength(0);
          await expect(sources.filter((t) => t === m.evidence.sourceByModel)).toHaveLength(
            readings.filter((r) => r.spans.length > 1).reduce((n, r) => n + r.spans.length, 0),
          );
          await expect(region.scrollWidth).toBeLessThanOrEqual(region.clientWidth);
          await expect(dialog.querySelectorAll("[data-reading]")).toHaveLength(readings.length);
          // A node that fits the window has no bar to clear; a node with readings must scroll at 480.
          if (region.scrollHeight > region.clientHeight) {
            await expectClearOfBar(dialog, region);
            barred++;
          } else {
            await expect(height === 480 && readings.length > 0).toBe(false);
          }
          for (const el of dialog.querySelectorAll<HTMLElement>(
            "[data-reading], blockquote, bdi",
          )) {
            await expect(el.getBoundingClientRect().right).toBeLessThanOrEqual(
              dialog.getBoundingClientRect().right + 0.5,
            );
          }
        });
      }
      await expect(barred).toBeGreaterThan(0);
    });
  }
  // The project holds a reading below the floor and one on two quotes, so the probe saw them.
  const all = view.nodes.flatMap((n) => n.fields).flatMap((f) => f.readings);
  await expect(all.some((r) => r.belowFloor)).toBe(true);
  await expect(all.some((r) => r.spans.length > 1)).toBe(true);
}

export const ReadingsAt360: Story = {
  args: { view: THAI_READ_VIEW },
  parameters: { fixtureReadings: true },
  play: async ({ canvasElement }) => {
    await readingsAt360Play(canvasElement, th, THAI_READ_VIEW);
  },
};

export const ReadingsAt360English: Story = {
  args: { view: ENGLISH_READ_VIEW },
  parameters: { fixtureReadings: true },
  decorators: [inEnglish],
  play: async ({ canvasElement }) => {
    await readingsAt360Play(canvasElement, en, ENGLISH_READ_VIEW);
  },
};

/**
 * Row 31: a result with no reading. The Alert under the header says AI did not read, and why; the
 * viewer says it again under the state line, and shows the person's words alone.
 */
async function aiUnavailablePlay(
  canvasElement: HTMLElement,
  m: Messages,
  view: BusinessView,
  reason: BusinessReadReason,
) {
  await boardReady(canvasElement);
  await expect(canvasElement.querySelector("[data-ai-read]")).toBeNull();
  const alert = canvasElement.querySelector<HTMLElement>(".ds-alert") as HTMLElement;
  await expect(alert).toBeVisible();
  await expect(alert.dataset["variant"]).toBe("info");
  await expect(alert.getAttribute("role")).toBeNull();
  await expect(alert.querySelector(".ds-alert__title")?.textContent).toBe(
    m.business.label.aiUnavailable,
  );
  await expect(alert.querySelector(".ds-alert__description")?.textContent).toBe(
    readReasonLine(m, reason),
  );
  // Row 31's lines, one per reason, in the language of the story.
  await expect(readReasonLine(m, reason)).toBe(
    {
      "ai-not-configured": m.business.errors.aiNotConfigured,
      "ai-failed": m.business.errors.aiFailed,
      "ai-rate-limited": m.business.errors.aiRateLimited,
      "ai-spend-cap": m.business.errors.aiSpendCap,
    }[reason],
  );
  // 24 px under the header, and before the board.
  const header = canvasElement.querySelector(".ds-page-header") as HTMLElement;
  await expect(
    near(alert.getBoundingClientRect().top - header.getBoundingClientRect().bottom, 24),
  ).toBe(true);
  const region = within(canvasElement).getByRole("region", { name: m.business.board.label });
  await expect(
    alert.compareDocumentPosition(region) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  // No reading anywhere on the screen, and nothing that says AI read.
  await expect(canvasElement.querySelector("[data-reading]")).toBeNull();
  for (const id of BUSINESS_NODES) {
    const node = viewNode(view, id);
    await userEvent.click(nodeEl(canvasElement, id));
    const dialog = await dialogNamed(nodeTitle(m, id));
    const state = dialog.querySelector("[data-node-state]") as HTMLElement;
    const line = dialog.querySelector<HTMLElement>("[data-ai-line]") as HTMLElement;
    await expect(textOf(line)).toBe(m.business.label.aiUnavailable);
    await expect(line.dataset["aiLine"]).toBe(reason);
    await expect(d(dialog).getAllByText(m.business.label.aiUnavailable)).toHaveLength(1);
    // Under the state line, 8 px apart, in one group; 24 px to the first field; one start edge.
    await expect(state.nextElementSibling).toBe(line);
    await expect(
      near(line.getBoundingClientRect().top - state.getBoundingClientRect().bottom, 8),
    ).toBe(true);
    const first = dialog.querySelector("[data-field]") as HTMLElement;
    await expect(
      near(first.getBoundingClientRect().top - line.getBoundingClientRect().bottom, 24),
    ).toBe(true);
    await expect(near(inkLeft(line), inkLeft(state))).toBe(true);
    // The person's words alone, each with its label; nothing read.
    await expect(dialog.querySelectorAll("[data-reading]")).toHaveLength(0);
    await expect(d(dialog).queryAllByText(m.business.label.confidence)).toHaveLength(0);
    await expect(textOf(dialog)).not.toContain(fromModelNote(m, "anthropic/claude-sonnet-5.5"));
    await expect(dialog.querySelector(".ds-badge")).toBeNull();
    const given = node.fields.filter((f) => f.answer !== null);
    await expect(d(dialog).queryAllByText(m.business.label.yourWords)).toHaveLength(given.length);
    for (const f of given) {
      await expect(fieldOf(dialog, f.field).querySelector("bdi")?.textContent).toBe(f.answer?.text);
    }
    await closeViewer(canvasElement, id);
  }
}

export const AiUnavailable: Story = {
  args: { view: aiUnavailableView("th", "ai-failed") },
  play: async ({ canvasElement, args }) => {
    await aiUnavailablePlay(canvasElement, th, args.view as BusinessView, "ai-failed");
  },
};

export const AiUnavailableEnglish: Story = {
  args: { view: aiUnavailableView("en", "ai-failed") },
  decorators: [inEnglish],
  play: async ({ canvasElement, args }) => {
    await aiUnavailablePlay(canvasElement, en, args.view as BusinessView, "ai-failed");
  },
};

export const AiNotConfigured: Story = {
  args: { view: aiUnavailableView("th", "ai-not-configured") },
  play: async ({ canvasElement, args }) => {
    await aiUnavailablePlay(canvasElement, th, args.view as BusinessView, "ai-not-configured");
  },
};

export const AiRateLimitedEnglish: Story = {
  args: { view: aiUnavailableView("en", "ai-rate-limited") },
  decorators: [inEnglish],
  play: async ({ canvasElement, args }) => {
    await aiUnavailablePlay(canvasElement, en, args.view as BusinessView, "ai-rate-limited");
  },
};

export const AiSpendCap: Story = {
  args: { view: aiUnavailableView("th", "ai-spend-cap") },
  play: async ({ canvasElement, args }) => {
    await aiUnavailablePlay(canvasElement, th, args.view as BusinessView, "ai-spend-cap");
  },
};

// ----- the positioning gate (ORV-285, PR 1, rows 2 to 5, 7, 8 and 10) -----

/** What the stub action answers: saved, or a line the page would have resolved from `saved.errors.*`. */
type StubResult = { ok: true } | { ok: false; failure: string };
/** What the stub draft action answers: drafted, or the reason the request stopped. */
type DraftResult = { ok: true } | { ok: false; stopped: BusinessReadReason };
/** Shared by every story below; each play resets them first. */
const choose = fn<(choice: ChoiceRequest) => Promise<StubResult>>();
const draft = fn<() => Promise<DraftResult>>();

/** Story-only copy: the lines `saved.errors.rate-limited` gives for a 20 minute wait (apps/web catalog). */
const RATE_LIMITED = {
  th: "ส่งคำขอถี่เกินไป จึงยังไม่ได้ทำรายการนี้ ลองใหม่ได้ในอีก 20 นาที",
  en: "Too many requests in a short time, so this was not done. Try again in 20 minutes.",
} as const;

/**
 * What the page does around the screen, with a stub action in place of the server: it holds the
 * view, runs the action while `pending` is set, and builds the view again from the same engine
 * function once the action has saved. Nothing is saved anywhere.
 */
function GateHost({ locale, initial }: { locale: Lang; initial: BusinessView }) {
  const [view, setView] = useState(initial);
  const [pending, setPending] = useState<"saving" | "drafting" | null>(null);
  const [failure, setFailure] = useState<string | undefined>(undefined);
  const [stopped, setStopped] = useState<BusinessReadReason | undefined>(undefined);
  const onChoose = (choice: ChoiceRequest) => {
    setPending("saving");
    setFailure(undefined);
    setStopped(undefined);
    void choose(choice).then((result) => {
      if (result.ok) {
        setView(positioningAfter(locale, choice, view.positioning.options !== null));
      } else setFailure(result.failure);
      setPending(null);
    });
  };
  const onDraft = () => {
    setPending("drafting");
    setFailure(undefined);
    setStopped(undefined);
    void draft().then((result) => {
      if (result.ok) setView(draftedAfter(locale));
      else setStopped(result.stopped);
      setPending(null);
    });
  };
  return (
    <BusinessBoardScreen
      access="ready"
      view={view}
      signInHref="/account"
      listHref="/business"
      positioning={{
        pending,
        failure,
        stopped,
        onChoose,
        onDraft,
        // Closing the viewer or cancelling drops what the last request left, as the page's wrapper does.
        onDismiss: () => {
          setFailure(undefined);
          setStopped(undefined);
        },
      }}
    />
  );
}

const hosted = (locale: Lang, initial: BusinessView) => () => (
  <GateHost locale={locale} initial={initial} />
);

const positioningOf = (root: HTMLElement, m: Messages) =>
  (async () => {
    await boardReady(root);
    await userEvent.click(nodeEl(root, "positioning"));
    return dialogNamed(nodeTitle(m, "positioning"));
  })();
const sectionOf = (dialog: HTMLElement) => fieldOf(dialog, "positioning.statement");
const sectionButtons = (section: HTMLElement) => [
  ...section.querySelectorAll<HTMLButtonElement>("button"),
];
const stateLineOf = (dialog: HTMLElement) =>
  dialog.querySelector<HTMLElement>("[data-node-state]") as HTMLElement;
/** The statement and the line under it, the two paragraphs of the person's decision. */
const statementOf = (section: HTMLElement) =>
  section.querySelector<HTMLElement>("p.whitespace-pre-wrap");
/** The line of failure under the controls, empty when nothing failed. */
const alertOf = (section: HTMLElement) => {
  // One is mounted in each drafted option too; the one that speaks, else the one at the foot.
  const all = [...section.querySelectorAll<HTMLElement>('[role="alert"]')];
  return (all.find((el) => textOf(el) !== "") ?? all.at(-1)) as HTMLElement;
};
const buttonOf = (section: HTMLElement, name: string) =>
  within(section).getByRole("button", { name });
/** A control by the `data-choice` the section marks it with (a button's name changes while it is busy). */
const choiceButton = (scope: ParentNode, choice: string, option?: number) =>
  scope.querySelector<HTMLElement>(
    `[data-choice="${choice}"]${option === undefined ? "" : `[data-option="${option}"]`}`,
  ) as HTMLElement;
const textbox = (section: HTMLElement, name: string) =>
  within(section).getByRole("textbox", { name }) as HTMLTextAreaElement;
const focusedIs = (el: Element) => waitFor(() => expect(document.activeElement).toBe(el));

/** Resets the stub to answer saved, and returns the ready `choose` spy. */
function stubSaves() {
  choose.mockReset();
  choose.mockImplementation(async () => ({ ok: true }));
  draft.mockReset();
  draft.mockImplementation(async () => ({ ok: true }));
}

// ----- row 5: the four states on the card and in the view -----

type StateKind = "open" | "valueEmpty" | "skipped" | "agreed";

/** The card and the view for each stored state (`positioning-gate-1`). */
const STATES: Record<
  StateKind,
  {
    state: "proposed" | "skipped" | "agreed";
    line: "gate" | "gatePassed";
    buttons: string[];
  }
> = {
  open: { state: "proposed", line: "gate", buttons: ["draft", "writeOwn", "skip"] },
  valueEmpty: { state: "skipped", line: "gate", buttons: ["writeOwn", "skip"] },
  skipped: { state: "skipped", line: "gate", buttons: ["draft", "writeOwn"] },
  agreed: { state: "agreed", line: "gatePassed", buttons: [] },
};

async function statesPlay(canvasElement: HTMLElement, m: Messages, kind: StateKind) {
  const want = STATES[kind];
  const lang = langOf(m);
  const view = POSITIONING_VIEWS[lang][kind];
  await boardReady(canvasElement);
  // The card (row 23, design 5.1 and 5.2): the state line, then the agreed statement and nothing
  // else of the gate: no field list and no gate line (the view's description keeps it).
  const card = nodeEl(canvasElement, "positioning").querySelector(".ds-node") as HTMLElement;
  await expectStateLine(card, m, want.state);
  await expect(card.querySelectorAll(".ds-node__body ul")).toHaveLength(0);
  await expect(textOf(card).includes(m.business.state.gate)).toBe(false);
  await expect(textOf(card).includes(m.business.positioning.gatePassed)).toBe(false);
  await expect([...card.querySelectorAll("bdi")].map(textOf)).toEqual(
    kind === "agreed" ? [POSITIONING_STATEMENTS[lang]] : [],
  );
  // The other four cards keep their states (node-state-1).
  for (const id of BUSINESS_NODES.filter((n) => n !== "positioning")) {
    const node = viewNode(view, id);
    await expectStateLine(
      nodeEl(canvasElement, id).querySelector(".ds-node") as HTMLElement,
      m,
      node.state,
    );
  }
  // The view: the state line, the dialog's description, the controls the gate offers.
  const dialog = await positioningOf(canvasElement, m);
  await expectStateLine(dialog, m, want.state);
  await expect(dialog).toHaveAccessibleDescription(
    want.line === "gate" ? m.business.state.gate : m.business.positioning.gatePassed,
  );
  const section = sectionOf(dialog);
  // Row F1-a: a statement keeps the section, here A3 with the fixture's words.
  if (kind === "agreed")
    await expect(statementOf(section)?.textContent).toBe(POSITIONING_STATEMENTS[lang]);
  await expect(sectionButtons(section).map((b) => b.dataset["choice"])).toEqual(want.buttons);
  await expect(
    within(section).getByRole("heading", { level: 3, name: m.business.field.statement }),
  ).toBeVisible();
  // P1 and P2: one start edge for the state, the value field and the section, the lines of each at
  // the content edge of the panel or plane that holds them, and the section 12 (the grid's gap)
  // under the value field.
  const edge = stateLineOf(dialog).getBoundingClientRect().left;
  const value = fieldOf(dialog, "positioning.value");
  for (const box of [value, section]) {
    await expect(Math.abs(box.getBoundingClientRect().left - edge)).toBeLessThanOrEqual(0.5);
  }
  for (const [host, el] of [
    [value, value.querySelector("h3")],
    [section.firstElementChild as HTMLElement, section.querySelector("h3")],
    [section.firstElementChild as HTMLElement, statementOf(section)],
  ] as const) {
    if (el === null) continue;
    await expect(Math.abs(el.getBoundingClientRect().left - contentEdge(host))).toBeLessThanOrEqual(
      0.5,
    );
  }
  await expect(
    Math.abs(section.getBoundingClientRect().top - value.getBoundingClientRect().bottom - 12),
  ).toBeLessThanOrEqual(0.5);
  // Every button of the row is 40 tall (`md`).
  const buttons = sectionButtons(section);
  for (const b of buttons) await expect(b.getBoundingClientRect().height).toBeCloseTo(40, 0);
  if (buttons.length > 1) expectSameHeight(buttons[0] as HTMLElement, ...buttons.slice(1));
  // No AI label anywhere: nothing was drafted (row 24's PR 1 half).
  await expect(textOf(dialog)).not.toMatch(/AI \(|AI ร่าง/);
  await closeViewer(canvasElement, "positioning");
}

/** The value answer given and no choice: not confirmed, the gate line, "Write my own" and "Skip for now". */
export const PositioningStates: Story = {
  render: hosted("th", POSITIONING_VIEWS.th.open),
  play: ({ canvasElement }) => statesPlay(canvasElement, th, "open"),
};
export const PositioningStatesEnglish: Story = {
  render: hosted("en", POSITIONING_VIEWS.en.open),
  decorators: [inEnglish],
  play: ({ canvasElement }) => statesPlay(canvasElement, en, "open"),
};
/** The value answer empty: skipped for now, the gate line, both controls. */
export const PositioningStatesValueEmpty: Story = {
  render: hosted("th", POSITIONING_VIEWS.th.valueEmpty),
  play: ({ canvasElement }) => statesPlay(canvasElement, th, "valueEmpty"),
};
export const PositioningStatesValueEmptyEnglish: Story = {
  render: hosted("en", POSITIONING_VIEWS.en.valueEmpty),
  decorators: [inEnglish],
  play: ({ canvasElement }) => statesPlay(canvasElement, en, "valueEmpty"),
};
/** The newest choice a skip: skipped for now, the gate line, only "Write my own". */
export const PositioningStatesSkipped: Story = {
  render: hosted("th", POSITIONING_VIEWS.th.skipped),
  play: ({ canvasElement }) => statesPlay(canvasElement, th, "skipped"),
};
export const PositioningStatesSkippedEnglish: Story = {
  render: hosted("en", POSITIONING_VIEWS.en.skipped),
  decorators: [inEnglish],
  play: ({ canvasElement }) => statesPlay(canvasElement, en, "skipped"),
};
/** The newest choice written: agreed, the gate passed, no control. */
export const PositioningStatesAgreed: Story = {
  render: hosted("th", POSITIONING_VIEWS.th.agreed),
  play: ({ canvasElement }) => statesPlay(canvasElement, th, "agreed"),
};
export const PositioningStatesAgreedEnglish: Story = {
  render: hosted("en", POSITIONING_VIEWS.en.agreed),
  decorators: [inEnglish],
  play: ({ canvasElement }) => statesPlay(canvasElement, en, "agreed"),
};

/**
 * The agreed positioning view stays open at the end of the play (spec row 28): the viewer portals to
 * the document body, so this is the story where the project's emphasis check reads the agreed
 * plane of the positioning view. It holds one emphasis card and nothing in it but text.
 */
async function agreedOpenPlay(canvasElement: HTMLElement, m: Messages) {
  await boardReady(canvasElement);
  // Opened by Enter, the viewer moves focus to its scroll region, and its edge shows it (R3-I.5).
  nodeEl(canvasElement, "positioning").focus({ preventScroll: true });
  await focusOn(canvasElement, "positioning");
  await userEvent.keyboard("{Enter}");
  const dialog = await dialogNamed(nodeTitle(m, "positioning"));
  await waitFor(() => expect(document.activeElement?.matches(".ds-scroll__viewport")).toBe(true));
  if (window.innerWidth >= 1024) {
    // Beside the board the scroll region shows the focus itself (ORV-367 design 7).
    const region = document.activeElement as HTMLElement;
    await expect(region.matches(":focus-visible")).toBe(true);
    await expect(getComputedStyle(region).boxShadow).not.toBe("none");
  } else {
    expectViewerFocusOnEdge(dialog);
  }
  await expect(dialog.querySelectorAll('.ds-card[data-variant="emphasis"]')).toHaveLength(1);
  await expect(emphasisFindingsInDocument(canvasElement)).toEqual([]);
}
export const PositioningAgreedOpen: Story = {
  render: hosted("th", POSITIONING_VIEWS.th.agreed),
  play: ({ canvasElement }) => atWindow(1280, 800, () => agreedOpenPlay(canvasElement, th)),
};
/** The same at 360, where the viewer fills the window and its halo lies inside its border. */
export const PositioningAgreedOpenNarrow: Story = {
  render: hosted("th", POSITIONING_VIEWS.th.agreed),
  play: ({ canvasElement }) => atWindow(360, 760, () => agreedOpenPlay(canvasElement, th)),
};

/** A statement and no controls (row F1-a): the section stays, as the statement and who wrote it, with no control. */
async function readOnlyPlay(canvasElement: HTMLElement, m: Messages) {
  const lang = langOf(m);
  await boardReady(canvasElement);
  await userEvent.click(nodeEl(canvasElement, "positioning"));
  const dialog = await dialogNamed(nodeTitle(m, "positioning"));
  const section = sectionOf(dialog);
  await expect(statementOf(section)?.textContent).toBe(POSITIONING_STATEMENTS[lang]);
  await expect(textOf(section)).toContain(m.business.positioning.by.own);
  await expect(sectionButtons(section)).toHaveLength(0);
  await expect(section.querySelector("textarea")).toBeNull();
  await closeViewer(canvasElement, "positioning");
}
export const PositioningReadOnly: Story = {
  args: { view: POSITIONING_VIEWS.th.agreed },
  play: ({ canvasElement }) => readOnlyPlay(canvasElement, th),
};
export const PositioningReadOnlyEnglish: Story = {
  args: { view: POSITIONING_VIEWS.en.agreed },
  decorators: [inEnglish],
  play: ({ canvasElement }) => readOnlyPlay(canvasElement, en),
};

// ----- row 2: write my own and agree -----

async function writtenPlay(canvasElement: HTMLElement, m: Messages) {
  stubSaves();
  const lang = langOf(m);
  const dialog = await positioningOf(canvasElement, m);
  const section = sectionOf(dialog);
  const write = buttonOf(section, m.business.positioning.writeOwn);
  // The Intent Engine action takes the one lit button; Write my own is secondary beside it (design 5).
  await expect(write).toHaveAttribute("data-variant", "secondary");
  await expect(choiceButton(section, "draft")).toHaveAttribute("data-variant", "intent");
  await userEvent.click(write);
  const field = textbox(section, m.business.positioning.writeOwn);
  await focusedIs(field);
  await expect(field.value).toBe("");
  const typed = `  ${POSITIONING_STATEMENTS[lang]}  `;
  await userEvent.click(field);
  await userEvent.paste(typed);
  await userEvent.click(buttonOf(section, m.business.positioning.save));
  // The statement as the person wrote it, trimmed, with who wrote it; the gate passed; no control.
  await waitFor(() => expect(statementOf(section)?.textContent).toBe(POSITIONING_STATEMENTS[lang]));
  const by = (statementOf(section) as HTMLElement).nextElementSibling as HTMLElement;
  await expect(textOf(by)).toBe(m.business.positioning.by.own);
  await expect(textOf(stateLineOf(dialog))).toBe(m.business.state.agreed);
  await expect(dialog).toHaveAccessibleDescription(m.business.positioning.gatePassed);
  await expect(sectionButtons(section)).toHaveLength(0);
  await expect(section.querySelector("textarea")).toBeNull();
  await expect(textOf(dialog)).not.toContain(m.business.state.gate);
  await focusedIs(section.querySelector("h3") as HTMLElement);
  await expect(choose).toHaveBeenCalledTimes(1);
  await expect(choose).toHaveBeenCalledWith({ kind: "written", statement: typed });
  expectNoGlyphClip(within(dialog).getByRole("region", { name: nodeTitle(m, "positioning") }));
  // The heading's focus line reaches into the statement's box, so the ink is read with focus off.
  (document.activeElement as HTMLElement).blur();
  // The statement sits on the emphasis plane, a gradient with no one ground pixel for the pixel read
  // of `expectInkClearsAbove`, so the line under it is read as a box: it starts under the statement.
  await expect(by.getBoundingClientRect().top).toBeGreaterThanOrEqual(
    (statementOf(section) as HTMLElement).getBoundingClientRect().bottom - 0.5,
  );
  await closeViewer(canvasElement, "positioning");
  // The card follows: agreed, with the statement in place of the gate line (row 23).
  const card = nodeEl(canvasElement, "positioning").querySelector(".ds-node") as HTMLElement;
  await expectStateLine(card, m, "agreed");
  await expect([...card.querySelectorAll("bdi")].map(textOf)).toEqual([
    POSITIONING_STATEMENTS[lang],
  ]);
}

/** A saved project, no choice: write one's own statement and agree (row 2). */
export const PositioningWritten: Story = {
  render: hosted("th", POSITIONING_VIEWS.th.open),
  play: ({ canvasElement }) => writtenPlay(canvasElement, th),
};
export const PositioningWrittenEnglish: Story = {
  render: hosted("en", POSITIONING_VIEWS.en.open),
  decorators: [inEnglish],
  play: ({ canvasElement }) => writtenPlay(canvasElement, en),
};

// ----- row 3: the editor's checks, its failure, cancel and the double press -----

async function invalidPlay(canvasElement: HTMLElement, m: Messages) {
  stubSaves();
  const lang = langOf(m);
  let dialog = await positioningOf(canvasElement, m);
  let section = sectionOf(dialog);
  await userEvent.click(buttonOf(section, m.business.positioning.writeOwn));
  const field = textbox(section, m.business.positioning.writeOwn);
  await focusedIs(field);
  // An empty field: the line of the editor, `aria-invalid`, focus on the field, no call.
  // Busy, the button's name takes its status line too, so it is found by its own mark.
  const agree = () => section.querySelector<HTMLElement>('[data-choice="save"]') as HTMLElement;
  await userEvent.click(agree());
  await waitFor(() => expect(textOf(section)).toContain(m.business.positioning.statementRequired));
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await focusedIs(field);
  await expect(choose).not.toHaveBeenCalled();
  // 301 characters: the bound, with 300 in it; typing clears the line.
  await userEvent.click(field);
  await userEvent.paste("ก".repeat(301));
  await expect(textOf(section)).not.toContain(m.business.positioning.statementRequired);
  await userEvent.click(agree());
  await waitFor(() =>
    expect(textOf(section)).toContain(fill(m.business.intake.tooLong, { max: "300" })),
  );
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await expect(choose).not.toHaveBeenCalled();
  // A valid statement while the action answers rate-limited: the line under the controls, the text kept.
  const valid = POSITIONING_STATEMENTS[lang];
  await userEvent.clear(field);
  await userEvent.paste(valid);
  choose.mockImplementation(async () => ({ ok: false, failure: RATE_LIMITED[lang] }));
  await userEvent.click(agree());
  await waitFor(() => expect(textOf(alertOf(section))).toBe(RATE_LIMITED[lang]));
  await expect(field.value).toBe(valid);
  await expect(choose).toHaveBeenCalledTimes(1);
  await expect(agree()).not.toHaveAttribute("data-loading");
  // Cancel: the editor closes, the view is as before it opened, focus is on Write my own, no call.
  await userEvent.click(buttonOf(section, m.business.positioning.cancel));
  await expect(section.querySelector("textarea")).toBeNull();
  let write = buttonOf(section, m.business.positioning.writeOwn);
  await focusedIs(write);
  await expect(textOf(stateLineOf(dialog))).toBe(m.business.state.proposed);
  // The failure line is gone with the editor (positioning-choice-1, "The editors").
  await expect(textOf(alertOf(section))).toBe("");
  await expect(choose).toHaveBeenCalledTimes(1);
  // Closing the viewer after a refusal drops the line too: reopened, the region is empty and the
  // text the person wrote is still in the editor.
  await userEvent.click(write);
  await userEvent.click(textbox(section, m.business.positioning.writeOwn));
  await userEvent.paste(valid);
  await userEvent.click(agree());
  await waitFor(() => expect(textOf(alertOf(section))).toBe(RATE_LIMITED[lang]));
  await expect(choose).toHaveBeenCalledTimes(2);
  await closeViewer(canvasElement, "positioning");
  dialog = await positioningOf(canvasElement, m);
  section = sectionOf(dialog);
  await expect(textOf(alertOf(section))).toBe("");
  await expect(textbox(section, m.business.positioning.writeOwn).value).toBe(valid);
  await userEvent.click(buttonOf(section, m.business.positioning.cancel));
  write = buttonOf(section, m.business.positioning.writeOwn);
  // Opened again it is empty: nothing typed was kept.
  await userEvent.click(write);
  await expect(textbox(section, m.business.positioning.writeOwn).value).toBe("");
  // Two presses while a save runs: one call, the button busy, Cancel inert, both 40 tall.
  let finish: (result: StubResult) => void = () => {};
  choose.mockImplementation(() => new Promise<StubResult>((done) => (finish = done)));
  await userEvent.click(textbox(section, m.business.positioning.writeOwn));
  await userEvent.paste(valid);
  await userEvent.click(agree());
  await waitFor(() => expect(agree()).toHaveAttribute("data-loading"));
  await userEvent.click(agree());
  await expect(choose).toHaveBeenCalledTimes(3);
  await expect(agree()).toHaveAttribute("aria-disabled", "true");
  await expect(buttonOf(section, m.business.positioning.cancel)).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  expectSameHeight(agree(), buttonOf(section, m.business.positioning.cancel));
  await expect(within(agree()).getByRole("status")).toHaveTextContent(
    m.business.positioning.saving,
  );
  finish({ ok: true });
  await waitFor(() => expect(statementOf(section)?.textContent).toBe(valid));
}

/** The empty field, 301 characters, a rate limit, cancel and the double press (row 3). */
export const PositioningInvalid: Story = {
  render: hosted("th", POSITIONING_VIEWS.th.open),
  play: ({ canvasElement }) => invalidPlay(canvasElement, th),
};
export const PositioningInvalidEnglish: Story = {
  render: hosted("en", POSITIONING_VIEWS.en.open),
  decorators: [inEnglish],
  play: ({ canvasElement }) => invalidPlay(canvasElement, en),
};

// ----- row 4: skip, then write -----

async function skippedFlowPlay(canvasElement: HTMLElement, m: Messages) {
  stubSaves();
  const lang = langOf(m);
  const dialog = await positioningOf(canvasElement, m);
  const section = sectionOf(dialog);
  await userEvent.click(buttonOf(section, m.strategy.skip));
  // Skipped for now, the gate line, Skip gone, focus on Write my own.
  await waitFor(() => expect(textOf(stateLineOf(dialog))).toBe(m.business.state.skipped));
  await expect(dialog).toHaveAccessibleDescription(m.business.state.gate);
  await expect(within(section).queryByRole("button", { name: m.strategy.skip })).toBeNull();
  const write = buttonOf(section, m.business.positioning.writeOwn);
  await focusedIs(write);
  await expect(write).toHaveAttribute("data-variant", "secondary");
  await expect(choose).toHaveBeenCalledTimes(1);
  await expect(choose).toHaveBeenCalledWith({ kind: "skipped" });
  // Then write and agree: the view of row 2.
  await userEvent.click(write);
  await userEvent.click(textbox(section, m.business.positioning.writeOwn));
  await userEvent.paste(POSITIONING_STATEMENTS[lang]);
  await userEvent.click(buttonOf(section, m.business.positioning.save));
  await waitFor(() => expect(textOf(stateLineOf(dialog))).toBe(m.business.state.agreed));
  await expect(statementOf(section)?.textContent).toBe(POSITIONING_STATEMENTS[lang]);
  await expect(sectionButtons(section)).toHaveLength(0);
  await expect(choose).toHaveBeenCalledTimes(2);
}

export const PositioningSkipped: Story = {
  render: hosted("th", POSITIONING_VIEWS.th.open),
  play: ({ canvasElement }) => skippedFlowPlay(canvasElement, th),
};
export const PositioningSkippedEnglish: Story = {
  render: hosted("en", POSITIONING_VIEWS.en.open),
  decorators: [inEnglish],
  play: ({ canvasElement }) => skippedFlowPlay(canvasElement, en),
};

// ----- row 7: a choice on older answers -----

async function stalePlay(canvasElement: HTMLElement, m: Messages) {
  const lang = langOf(m);
  const dialog = await positioningOf(canvasElement, m);
  const section = sectionOf(dialog);
  const line = within(section).getByText(m.business.positioning.stale);
  const statement = statementOf(section) as HTMLElement;
  // The old statement as text, the note above it, from one start edge.
  await expect(statement.textContent).toBe(POSITIONING_STATEMENTS[lang]);
  await expect(line.getBoundingClientRect().bottom).toBeLessThan(
    statement.getBoundingClientRect().top,
  );
  await expect(Math.abs(inkLeft(line) - inkLeft(statement))).toBeLessThanOrEqual(0.5);
  // Not agreed: no `by` line, no agreed state and no gate passed anywhere, the gate line instead.
  await expect(textOf(section)).not.toContain(m.business.positioning.by.own);
  await expect(textOf(dialog)).not.toContain(m.business.state.agreed);
  await expect(textOf(dialog)).not.toContain(m.business.positioning.gatePassed);
  await expect(textOf(stateLineOf(dialog))).toBe(m.business.state.proposed);
  await expect(dialog).toHaveAccessibleDescription(m.business.state.gate);
  // The gate is open again: the person can write their own or skip.
  await expect(sectionButtons(section).map((b) => b.dataset["choice"])).toEqual([
    "draft",
    "writeOwn",
    "skip",
  ]);
  await closeViewer(canvasElement, "positioning");
  const card = nodeEl(canvasElement, "positioning").querySelector(".ds-node") as HTMLElement;
  await expectStateLine(card, m, "proposed");
  await expect(textOf(card)).not.toContain(m.business.positioning.gatePassed);
}

export const PositioningStale: Story = {
  render: hosted("th", POSITIONING_VIEWS.th.stale),
  play: ({ canvasElement }) => stalePlay(canvasElement, th),
};
export const PositioningStaleEnglish: Story = {
  render: hosted("en", POSITIONING_VIEWS.en.stale),
  decorators: [inEnglish],
  play: ({ canvasElement }) => stalePlay(canvasElement, en),
};

// ----- row 8: a statement that is markup -----

async function hostilePlay(canvasElement: HTMLElement, m: Messages) {
  const dialog = await positioningOf(canvasElement, m);
  const section = sectionOf(dialog);
  const statement = statementOf(section) as HTMLElement;
  await expect(statement.textContent).toBe(HOSTILE_STATEMENT);
  await expect(statement.querySelector("bdi")?.textContent).toBe(HOSTILE_STATEMENT);
  await expect(section.querySelectorAll("img, script, a, b")).toHaveLength(0);
  await expect(dialog.querySelectorAll("img, script, a")).toHaveLength(0);
  await closeViewer(canvasElement, "positioning");
  await expect(canvasElement.querySelector("img")).toBeNull();
  // The card shows the agreed statement as literal text in its own bdi (row 23); no element came of it.
  await expect(
    [...canvasElement.querySelectorAll(".ds-node bdi")].map(textOf),
    "the card holds the statement as text",
  ).toContain(HOSTILE_STATEMENT);
  await expect(canvasElement.querySelectorAll(".ds-node bdi *")).toHaveLength(0);
}

export const PositioningUntrustedText: Story = {
  render: hosted("th", POSITIONING_VIEWS.th.hostile),
  play: ({ canvasElement }) => hostilePlay(canvasElement, th),
};
export const PositioningUntrustedTextEnglish: Story = {
  render: hosted("en", POSITIONING_VIEWS.en.hostile),
  decorators: [inEnglish],
  play: ({ canvasElement }) => hostilePlay(canvasElement, en),
};

// ----- row 10: at 360 px, a 300-character Thai statement, light and dark -----

async function narrowStatementPlay(canvasElement: HTMLElement, m: Messages) {
  // 1200 high: the 300 character statement on its plane is taller than the viewer of a 760 window,
  // and the glyph clip check reads text inside the scroll viewport.
  await atWindow(360, 1200, async () => {
    const dialog = await positioningOf(canvasElement, m);
    const section = sectionOf(dialog);
    const region = within(dialog).getByRole("region", { name: nodeTitle(m, "positioning") });
    const statement = statementOf(section) as HTMLElement;
    // 300 Thai characters with no space wrap inside the column: nothing scrolls sideways.
    await expect(statement.textContent).toHaveLength(300);
    await expect(region.scrollWidth).toBeLessThanOrEqual(region.clientWidth);
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      Math.max(360, window.innerWidth),
    );
    const view = dialog.querySelector<HTMLElement>("[data-node]") as HTMLElement;
    const walker = document.createTreeWalker(section, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) {
        await expect(rect.right).toBeLessThanOrEqual(view.getBoundingClientRect().right + 0.5);
      }
    }
    expectNoGlyphClip(region);
    await closeViewer(canvasElement, "positioning");
  });
}

async function narrowControlsPlay(canvasElement: HTMLElement, m: Messages) {
  stubSaves();
  const lang = langOf(m);
  await atWindow(360, 760, async () => {
    const dialog = await positioningOf(canvasElement, m);
    const section = sectionOf(dialog);
    const region = within(dialog).getByRole("region", { name: nodeTitle(m, "positioning") });
    await expect(region.scrollWidth).toBeLessThanOrEqual(region.clientWidth);
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      Math.max(360, window.innerWidth),
    );
    // Keyboard only: Tab goes to Draft, then Write my own, then Skip, in reading order; each focus is the line and halo.
    const drafter = choiceButton(section, "draft");
    const write = choiceButton(section, "writeOwn");
    const skip = choiceButton(section, "skip");
    await userEvent.tab();
    await focusedIs(drafter);
    await expect(drafter.matches(":focus-visible")).toBe(true);
    await userEvent.tab();
    await focusedIs(write);
    await expect(write.matches(":focus-visible")).toBe(true);
    await userEvent.tab();
    await focusedIs(skip);
    await expect(skip.matches(":focus-visible")).toBe(true);
    for (const button of [drafter, write, skip]) await expectFocusBorderForm(button);
    // Draft alone on row 1, the person's own paths on row 2 eight under it, all from the column's
    // start edge, every button inside the column (design 8, P4).
    const column = section.getBoundingClientRect().left;
    const first = drafter.getBoundingClientRect();
    await expect(Math.abs(first.left - column)).toBeLessThanOrEqual(0.5);
    await expect(
      Math.abs(write.getBoundingClientRect().top - first.bottom - 8),
    ).toBeLessThanOrEqual(0.5);
    await expect(Math.abs(write.getBoundingClientRect().left - column)).toBeLessThanOrEqual(0.5);
    for (const button of [drafter, write, skip]) {
      await expect(button.getBoundingClientRect().right).toBeLessThanOrEqual(
        region.getBoundingClientRect().right,
      );
    }
    // Back to Write my own with Shift+Tab, then Enter opens the editor with focus in the field.
    await userEvent.tab({ shift: true });
    await focusedIs(write);
    await userEvent.keyboard("{Enter}");
    const editor = textbox(section, m.business.positioning.writeOwn);
    await focusedIs(editor);
    await expect(Math.abs(editor.getBoundingClientRect().left - column)).toBeLessThanOrEqual(0.5);
    // Agree starts at the column; Cancel sits beside it, or under it from the same edge when the row wraps.
    const [agree, cancel] = sectionButtons(section).map((b) => b.getBoundingClientRect()) as [
      DOMRect,
      DOMRect,
    ];
    await expect(Math.abs(agree.left - column)).toBeLessThanOrEqual(0.5);
    if (cancel.top >= agree.bottom - 0.5) {
      await expect(Math.abs(cancel.left - column)).toBeLessThanOrEqual(0.5);
    } else {
      await expect(cancel.left).toBeGreaterThanOrEqual(agree.right);
    }
    for (const box of [agree, cancel]) {
      await expect(box.right).toBeLessThanOrEqual(region.getBoundingClientRect().right);
    }
    await expect(region.scrollWidth).toBeLessThanOrEqual(region.clientWidth);
    // Type a statement, Tab once to Agree, Enter: the outcome of row 2 from the keyboard alone (QA-1).
    await userEvent.paste(POSITIONING_STATEMENTS[lang]);
    await userEvent.tab();
    await focusedIs(choiceButton(section, "save"));
    await userEvent.keyboard("{Enter}");
    await waitFor(() =>
      expect(statementOf(section)?.textContent).toBe(POSITIONING_STATEMENTS[lang]),
    );
    const by = (statementOf(section) as HTMLElement).nextElementSibling as HTMLElement;
    await expect(textOf(by)).toBe(m.business.positioning.by.own);
    await expect(textOf(stateLineOf(dialog))).toBe(m.business.state.agreed);
    await expectChosenOnce({
      kind: "written",
      statement: POSITIONING_STATEMENTS[lang],
    });
    await closeViewer(canvasElement, "positioning");
  });
}

/** Light, Thai: the long statement wraps inside the column and the controls take the keyboard in order. */
export const PositioningNarrow: Story = {
  render: hosted("th", POSITIONING_VIEWS.th.long),
  play: async ({ canvasElement }) => {
    await narrowStatementPlay(canvasElement, th);
  },
};
export const PositioningNarrowControls: Story = {
  render: hosted("th", POSITIONING_VIEWS.th.open),
  play: async ({ canvasElement }) => {
    await narrowControlsPlay(canvasElement, th);
  },
};
export const PositioningNarrowDark: Story = {
  render: () => (
    <Under profile="neutral" mode="dark">
      <GateHost locale="th" initial={POSITIONING_VIEWS.th.long} />
    </Under>
  ),
  play: async ({ canvasElement }) => {
    await narrowStatementPlay(canvasElement, th);
  },
};
export const PositioningNarrowControlsDark: Story = {
  render: () => (
    <Under profile="neutral" mode="dark">
      <GateHost locale="th" initial={POSITIONING_VIEWS.th.open} />
    </Under>
  ),
  play: async ({ canvasElement }) => {
    await narrowControlsPlay(canvasElement, th);
  },
};
export const PositioningNarrowEnglish: Story = {
  render: hosted("en", POSITIONING_VIEWS.en.open),
  decorators: [inEnglish],
  play: async ({ canvasElement }) => {
    await narrowControlsPlay(canvasElement, en);
  },
};

/** `choose` was called once, with this choice. */
async function expectChosenOnce(choice: Parameters<typeof choose>[0]) {
  await expect(choose).toHaveBeenCalledTimes(1);
  await expect(choose).toHaveBeenCalledWith(choice);
}

// ----- drafted options (ORV-292, PR 2): rows 15 to 19, 21, 23, 24 and 28 -----

/** A wait sized for a CI runner, not for one story on the Mac. */
const WAIT = { timeout: 5000 } as const;

/** Story-only copy: the line `saved.errors.failed` gives (apps/web catalog), for the failed save at rest. */
const FAILED = {
  th: "ทำไม่สำเร็จ ลองอีกครั้ง",
  en: "That did not work. Try again.",
} as const;

const optionName = (m: Messages, n: number) =>
  fill(m.business.positioning.option, { n: String(n) });
const optionItems = (section: HTMLElement) => [
  ...section.querySelectorAll<HTMLElement>("li[data-option]"),
];
const wellOf = (section: HTMLElement) => section.querySelector<HTMLElement>('[role="group"]');
/** C3, the status region of the controls: the stopped draft's line lives here (not a button's own status). */
const statusOf = (section: HTMLElement) =>
  section.querySelector('div[role="status"]') as HTMLElement;
/** C4, the last alert of the section: the failed save's line (a field's own alert comes before it). */
const failureLine = (section: HTMLElement) =>
  [...section.querySelectorAll<HTMLElement>('[role="alert"]')].at(-1) as HTMLElement;
const answerLabel = (m: Messages, answer: BusinessAnswerKey) =>
  ({
    idea: m.business.field.offer,
    industry: m.business.field.industry,
    customers: m.business.field.customers,
    problem: m.business.field.problem,
    competitors: m.business.field.alternatives,
    value: m.business.field.value,
  })[answer];

/** The pieces of a line that holds `{model}`: what a screen must not show without a stored draft. */
const labelPieces = (line: string) => line.split("{model}").filter((piece) => piece.length > 1);
/** No line says AI drafted, picked or edited (`positioning-honest-1`, row 24). */
async function expectNoAiLabel(text: string, m: Messages) {
  await expect(text).not.toContain(m.strategy.draftedOptions);
  for (const line of [
    m.business.positioning.draftedBy,
    m.business.positioning.by.picked,
    m.business.positioning.by.edited,
  ]) {
    for (const piece of labelPieces(line)) await expect(text).not.toContain(piece);
  }
}

/** Opens Positioning on the drafted fixture and reads the well, the options and what each says. */
async function expectOptions(dialog: HTMLElement, section: HTMLElement, m: Messages) {
  const lang = langOf(m);
  const fixture = POSITIONING_DRAFTS[lang];
  await expect(textOf(stateLineOf(dialog))).toBe(m.business.state.awaitingChoice);
  await expect(dialog).toHaveAccessibleDescription(m.business.state.gate);
  const well = wellOf(section) as HTMLElement;
  await expect(well).not.toBeNull();
  // The intro says a model drafted these, once, and the well is named by it.
  await expect(within(dialog).getAllByText(m.strategy.draftedOptions)).toHaveLength(1);
  await expect(well).toHaveAccessibleName(m.strategy.draftedOptions);
  // P8: the well starts where the statement's panel or plane starts and is as wide as the column.
  const column = section.getBoundingClientRect();
  const wellBox = well.getBoundingClientRect();
  await expect(
    Math.abs(
      wellBox.left - (section.firstElementChild as HTMLElement).getBoundingClientRect().left,
    ),
  ).toBeLessThanOrEqual(0.5);
  await expect(Math.abs(wellBox.width - column.width)).toBeLessThanOrEqual(0.5);
  const items = optionItems(section);
  await expect(items).toHaveLength(fixture.options.length);
  let at = 0;
  for (const item of items) {
    const option = fixture.options[at] as (typeof fixture.options)[number];
    at += 1;
    await expect(textOf(item.querySelector("h4") as HTMLElement)).toBe(optionName(m, at));
    await expect(item.querySelector("[data-option-statement]")?.textContent).toBe(option.statement);
    await expect(textOf(item)).toContain(
      fill(m.business.positioning.draftedBy, { model: DRAFT_MODEL_ID }),
    );
    await expect(within(item).getAllByText(m.business.positioning.restsOn)).toHaveLength(1);
    const quotes = [...item.querySelectorAll<HTMLElement>("[data-quote]")];
    await expect(quotes.map((q) => q.textContent)).toEqual(option.quotes.map((q) => q.text));
    // Each quote carries the label of the field its answer sits on.
    for (const [q, quote] of quotes.entries()) {
      const answer = option.quotes[q] as (typeof option.quotes)[number];
      await expect(textOf(quote.nextElementSibling as HTMLElement)).toBe(
        answerLabel(m, answer.answer),
      );
    }
    // The same weight for every option: two buttons, 40 tall, named by their option.
    const use = within(item).getByRole("button", {
      name: `${m.business.positioning.pick} ${optionName(m, at)}`,
    });
    const edit = within(item).getByRole("button", {
      name: `${m.business.positioning.edit} ${optionName(m, at)}`,
    });
    await expect(use).toHaveAttribute("data-variant", "secondary");
    expectSameHeight(use, edit);
    await expect(use.getBoundingClientRect().height).toBeCloseTo(40, 0);
  }
  // No score, no rank, no recommendation: the only digits are the options' numbers and the model id.
  const bare = textOf(well)
    .replaceAll(DRAFT_MODEL_ID, "")
    .replace(/(Option|ตัวเลือกที่) \d/g, "");
  await expect(bare).not.toMatch(/\d|%|score|recommend|คะแนน|แนะนำ/i);
  // No button of the view is the lit primary: the decision is among the options.
  await expect(section.querySelector('[data-variant="primary"]')).toBeNull();
  await expect(choiceButton(section, "writeOwn")).toHaveAttribute("data-variant", "secondary");
  await expect(choiceButton(section, "draft")).toBeNull();
  // Three options with their quotes are taller than the panel: a tall window shows all of it.
  await atWindow(1440, 2800, async () => {
    expectNoGlyphClip(within(dialog).getByRole("region", { name: nodeTitle(m, "positioning") }));
  });
}

/** The agreed view of a picked or an edited option: its text, who drafted it, the gate passed. */
async function expectAgreedFromDraft(
  dialog: HTMLElement,
  section: HTMLElement,
  m: Messages,
  statement: string,
  by: "picked" | "edited",
) {
  await waitFor(() => expect(statementOf(section)?.textContent).toBe(statement), WAIT);
  const line = (statementOf(section) as HTMLElement).nextElementSibling as HTMLElement;
  await expect(textOf(line)).toBe(fill(m.business.positioning.by[by], { model: DRAFT_MODEL_ID }));
  await expect(textOf(stateLineOf(dialog))).toBe(m.business.state.agreed);
  await expect(dialog).toHaveAccessibleDescription(m.business.positioning.gatePassed);
  await expect(wellOf(section)).toBeNull();
  await expect(optionItems(section)).toHaveLength(0);
  await expect(sectionButtons(section)).toHaveLength(0);
  await focusedIs(section.querySelector("h3") as HTMLElement);
}

// ----- row 17 and 18: the options at rest, then "Use this one" on option 2 -----

async function optionsPlay(canvasElement: HTMLElement, m: Messages) {
  stubSaves();
  const lang = langOf(m);
  await boardReady(canvasElement);
  // The card: waiting for the person's choice, with the next tile in place of the gate line (design 5.2).
  const card = nodeEl(canvasElement, "positioning").querySelector(".ds-node") as HTMLElement;
  await expectStateLine(card, m, "awaitingChoice");
  await expect(textOf(card).includes(m.business.state.gate)).toBe(false);
  await expect(textOf(card.querySelector("[data-next-tile]") as HTMLElement)).toContain(
    m.business.next.pickOption,
  );
  const dialog = await positioningOf(canvasElement, m);
  const section = sectionOf(dialog);
  await expectOptions(dialog, section, m);
  // ORV-373 sign-off F10: a drafted statement is read at 16 px.
  for (const statement of section.querySelectorAll("[data-option-statement]")) {
    await expect(getComputedStyle(statement).fontSize).toBe("16px");
  }
  // Row 18: option 2, copied on the server from the saved draft; the others leave with the well.
  await userEvent.click(choiceButton(section, "pick", 2));
  await expectAgreedFromDraft(
    dialog,
    section,
    m,
    POSITIONING_DRAFTS[lang].options[1]?.statement ?? "",
    "picked",
  );
  await expectChosenOnce({
    kind: "picked",
    draftId: DRAFT_ID,
    option: 2,
  });
  await expect(textOf(dialog)).not.toContain(POSITIONING_DRAFTS[lang].options[0]?.statement ?? "");
  await expect(textOf(dialog)).not.toContain(POSITIONING_DRAFTS[lang].options[2]?.statement ?? "");
}

/** A draft of the newest intake stored, no choice: three options with their quotes, then one picked (rows 17 and 18). */
export const PositioningOptions: Story = {
  parameters: { fixtureDrafts: true },
  render: hosted("th", POSITIONING_VIEWS.th.drafted),
  play: ({ canvasElement }) => optionsPlay(canvasElement, th),
};
export const PositioningOptionsEnglish: Story = {
  parameters: { fixtureDrafts: true },
  render: hosted("en", POSITIONING_VIEWS.en.drafted),
  decorators: [inEnglish],
  play: ({ canvasElement }) => optionsPlay(canvasElement, en),
};

// ----- row 21: skip, then pick -----

async function optionsSkippedPlay(canvasElement: HTMLElement, m: Messages) {
  stubSaves();
  const lang = langOf(m);
  const dialog = await positioningOf(canvasElement, m);
  const section = sectionOf(dialog);
  await userEvent.click(buttonOf(section, m.strategy.skip));
  // Skipped for now with the gate line; the three options stay with their labels and the intro once.
  await waitFor(() => expect(textOf(stateLineOf(dialog))).toBe(m.business.state.skipped), WAIT);
  await expect(dialog).toHaveAccessibleDescription(m.business.state.gate);
  await expect(optionItems(section)).toHaveLength(3);
  await expect(within(dialog).getAllByText(m.strategy.draftedOptions)).toHaveLength(1);
  await expect(
    within(dialog).getAllByText(fill(m.business.positioning.draftedBy, { model: DRAFT_MODEL_ID })),
  ).toHaveLength(3);
  await expect(within(section).queryByRole("button", { name: m.strategy.skip })).toBeNull();
  await focusedIs(choiceButton(section, "writeOwn"));
  // Then option 1: the agreed view of row 18.
  await userEvent.click(choiceButton(section, "pick", 1));
  await expectAgreedFromDraft(
    dialog,
    section,
    m,
    POSITIONING_DRAFTS[lang].options[0]?.statement ?? "",
    "picked",
  );
  await expect(choose).toHaveBeenNthCalledWith(1, { kind: "skipped" });
  await expect(choose).toHaveBeenNthCalledWith(2, { kind: "picked", draftId: DRAFT_ID, option: 1 });
}

export const PositioningOptionsSkipped: Story = {
  parameters: { fixtureDrafts: true },
  render: hosted("th", POSITIONING_VIEWS.th.drafted),
  play: ({ canvasElement }) => optionsSkippedPlay(canvasElement, th),
};
export const PositioningOptionsSkippedEnglish: Story = {
  parameters: { fixtureDrafts: true },
  render: hosted("en", POSITIONING_VIEWS.en.drafted),
  decorators: [inEnglish],
  play: ({ canvasElement }) => optionsSkippedPlay(canvasElement, en),
};

// ----- row 19: edit this one (three fixtures, one story each) -----

/** Opens the option editor on `n`: the field holds the option's saved statement, the caret at its end. */
async function openOptionEditor(dialog: HTMLElement, section: HTMLElement, m: Messages, n: number) {
  const fixture = POSITIONING_DRAFTS[langOf(m)].options[n - 1];
  await userEvent.click(choiceButton(section, "edit", n));
  const field = textbox(section, optionName(m, n));
  await focusedIs(field);
  await expect(field.value).toBe(fixture?.statement);
  await expect(field.selectionStart).toBe(field.value.length);
  await expect(field.selectionEnd).toBe(field.value.length);
  // The other options lose their buttons, the controls row is gone, the editor's pair is there.
  await expect(sectionButtons(section).map((b) => b.dataset["choice"])).toEqual(["save", "cancel"]);
  await expect(section.querySelector('[data-choice="writeOwn"], [data-choice="skip"]')).toBeNull();
  // The option's own source lines stay under the field.
  const item = optionItems(section)[n - 1] as HTMLElement;
  await expect(textOf(item)).toContain(
    fill(m.business.positioning.draftedBy, { model: DRAFT_MODEL_ID }),
  );
  await expect(within(item).getAllByText(m.business.positioning.restsOn)).toHaveLength(1);
  await expect(textOf(dialog)).not.toContain(m.strategy.skip);
  return field;
}

async function editPlay(canvasElement: HTMLElement, m: Messages) {
  stubSaves();
  const lang = langOf(m);
  const dialog = await positioningOf(canvasElement, m);
  const section = sectionOf(dialog);
  const field = await openOptionEditor(dialog, section, m, 1);
  const typed = `${POSITIONING_STATEMENTS[lang]}`;
  await userEvent.clear(field);
  await userEvent.paste(`  ${typed}  `);
  await userEvent.click(choiceButton(section, "save"));
  // The edited text, trimmed, with the label that says AI drafted it and the person edited it.
  await expectAgreedFromDraft(dialog, section, m, typed, "edited");
  await expectChosenOnce({
    kind: "edited",
    draftId: DRAFT_ID,
    option: 1,
    statement: `  ${typed}  `,
  });
}

/** Option 1 edited and agreed: kind `edited`, the trimmed text, "drafted by AI and edited by you" (row 19). */
export const PositioningEdit: Story = {
  parameters: { fixtureDrafts: true },
  render: hosted("th", POSITIONING_VIEWS.th.drafted),
  play: ({ canvasElement }) => editPlay(canvasElement, th),
};
export const PositioningEditEnglish: Story = {
  parameters: { fixtureDrafts: true },
  render: hosted("en", POSITIONING_VIEWS.en.drafted),
  decorators: [inEnglish],
  play: ({ canvasElement }) => editPlay(canvasElement, en),
};

async function editUnchangedPlay(canvasElement: HTMLElement, m: Messages) {
  stubSaves();
  const lang = langOf(m);
  const dialog = await positioningOf(canvasElement, m);
  const section = sectionOf(dialog);
  await openOptionEditor(dialog, section, m, 1);
  await userEvent.click(choiceButton(section, "save"));
  // Agreed with no change: the label of a pick (W4), not of an edit.
  await expectAgreedFromDraft(
    dialog,
    section,
    m,
    POSITIONING_DRAFTS[lang].options[0]?.statement ?? "",
    "picked",
  );
}

/** Option 1 agreed with no change: saved as `picked` (W4, row 19's second fixture). */
export const PositioningEditUnchanged: Story = {
  parameters: { fixtureDrafts: true },
  render: hosted("th", POSITIONING_VIEWS.th.drafted),
  play: ({ canvasElement }) => editUnchangedPlay(canvasElement, th),
};
export const PositioningEditUnchangedEnglish: Story = {
  parameters: { fixtureDrafts: true },
  render: hosted("en", POSITIONING_VIEWS.en.drafted),
  decorators: [inEnglish],
  play: ({ canvasElement }) => editUnchangedPlay(canvasElement, en),
};

async function editCancelPlay(canvasElement: HTMLElement, m: Messages) {
  stubSaves();
  const lang = langOf(m);
  const dialog = await positioningOf(canvasElement, m);
  const section = sectionOf(dialog);
  const field = await openOptionEditor(dialog, section, m, 2);
  await userEvent.clear(field);
  await userEvent.paste(POSITIONING_STATEMENTS[lang]);
  await userEvent.click(buttonOf(section, m.business.positioning.cancel));
  // The view of row 17: option 2's saved statement, not the typed one, focus on its Edit this one, no call.
  await expect(section.querySelector("textarea")).toBeNull();
  await expect(optionItems(section)[1]?.querySelector("[data-option-statement]")?.textContent).toBe(
    POSITIONING_DRAFTS[lang].options[1]?.statement,
  );
  await expect(textOf(dialog)).not.toContain(POSITIONING_STATEMENTS[lang]);
  await focusedIs(choiceButton(section, "edit", 2));
  await expect(optionItems(section)).toHaveLength(3);
  await expect(choiceButton(section, "pick", 1)).not.toBeNull();
  await expect(choose).not.toHaveBeenCalled();
  await expect(textOf(stateLineOf(dialog))).toBe(m.business.state.awaitingChoice);
}

/** Option 2 edited, then Cancel: the saved statement and the focus back on its button (row 19's third fixture). */
export const PositioningEditCancel: Story = {
  parameters: { fixtureDrafts: true },
  render: hosted("th", POSITIONING_VIEWS.th.drafted),
  play: ({ canvasElement }) => editCancelPlay(canvasElement, th),
};
export const PositioningEditCancelEnglish: Story = {
  parameters: { fixtureDrafts: true },
  render: hosted("en", POSITIONING_VIEWS.en.drafted),
  decorators: [inEnglish],
  play: ({ canvasElement }) => editCancelPlay(canvasElement, en),
};

// ----- row 15: a draft request that stops, one case per reason -----

const STOPPED = [
  ["ai-not-configured", "aiNotConfigured"],
  ["ai-failed", "aiFailed"],
  ["ai-rate-limited", "aiRateLimited"],
  ["ai-spend-cap", "aiSpendCap"],
] as const;

async function draftStoppedPlay(canvasElement: HTMLElement, m: Messages) {
  stubSaves();
  const dialog = await positioningOf(canvasElement, m);
  const section = sectionOf(dialog);
  const column = section.getBoundingClientRect().left;
  let calls = 0;
  for (const [reason, key] of STOPPED) {
    let finish: (result: DraftResult) => void = () => {};
    draft.mockImplementation(() => new Promise<DraftResult>((done) => (finish = done)));
    const drafter = () => choiceButton(section, "draft");
    await expect(drafter()).toHaveAttribute("data-variant", "intent");
    await userEvent.click(drafter());
    calls += 1;
    // While the request runs: Draft is busy and keeps focus, the other two are inert.
    await waitFor(() => expect(drafter()).toHaveAttribute("data-loading"), WAIT);
    await focusedIs(drafter());
    await expect(within(drafter()).getByRole("status")).toHaveTextContent(
      m.business.positioning.drafting,
    );
    await expect(choiceButton(section, "writeOwn")).toHaveAttribute("aria-disabled", "true");
    await expect(choiceButton(section, "skip")).toHaveAttribute("aria-disabled", "true");
    finish({ ok: false, stopped: reason });
    // After: the reason's line in the status region, focus still on Draft, no option and no AI label.
    await waitFor(
      () => expect(textOf(statusOf(section))).toBe(m.business.positioning.errors[key]),
      WAIT,
    );
    await focusedIs(drafter());
    await expect(drafter()).not.toHaveAttribute("data-loading");
    await expect(wellOf(section)).toBeNull();
    await expect(optionItems(section)).toHaveLength(0);
    await expectNoAiLabel(textOf(dialog), m);
    await expect(choiceButton(section, "writeOwn")).not.toHaveAttribute("aria-disabled");
    await expect(choiceButton(section, "skip")).not.toHaveAttribute("aria-disabled");
    // The Notice starts where the column starts.
    const notice = statusOf(section).firstElementChild?.firstElementChild as HTMLElement;
    // A stopped draft is information, never the red of a failed save (design 5, C3).
    await expect(notice).toHaveAttribute("data-variant", "info");
    await expect(Math.abs(notice.getBoundingClientRect().left - column)).toBeLessThanOrEqual(0.5);
    await expect(draft).toHaveBeenCalledTimes(calls);
    await expect(textOf(stateLineOf(dialog))).toBe(m.business.state.proposed);
  }
  await expect(choose).not.toHaveBeenCalled();
  expectNoGlyphClip(within(dialog).getByRole("region", { name: nodeTitle(m, "positioning") }));
}

/** Each reason a draft request stops, in turn, on the one project (row 15). */
export const PositioningDraftStopped: Story = {
  render: hosted("th", POSITIONING_VIEWS.th.open),
  play: ({ canvasElement }) => draftStoppedPlay(canvasElement, th),
};
export const PositioningDraftStoppedEnglish: Story = {
  render: hosted("en", POSITIONING_VIEWS.en.open),
  decorators: [inEnglish],
  play: ({ canvasElement }) => draftStoppedPlay(canvasElement, en),
};

// ----- row 16: no value answer, no Draft -----

async function needsValuePlay(canvasElement: HTMLElement, m: Messages) {
  stubSaves();
  const dialog = await positioningOf(canvasElement, m);
  const section = sectionOf(dialog);
  await expect(
    within(section).queryByRole("button", { name: m.business.positioning.draft }),
  ).toBeNull();
  await expect(choiceButton(section, "draft")).toBeNull();
  const line = within(section).getByText(m.business.positioning.needsValue);
  await expect(line).toBeVisible();
  await expect(textOf(stateLineOf(dialog))).toBe(m.business.state.skipped);
  // No engine action is offered, so Write my own is the one lit button (design 5, S3).
  await expect(choiceButton(section, "writeOwn")).toHaveAttribute("data-variant", "primary");
  await expect(choiceButton(section, "skip")).not.toBeNull();
  // P5: the line a panel gap under the heading inside the statement's panel, the controls 12 under it.
  const panel = section.firstElementChild as HTMLElement;
  const heading = (section.querySelector("h3") as HTMLElement).getBoundingClientRect();
  const box = line.getBoundingClientRect();
  await expect(Math.abs(box.top - heading.bottom - panelGap(panel))).toBeLessThanOrEqual(0.5);
  await expect(
    Math.abs(
      choiceButton(section, "writeOwn").getBoundingClientRect().top -
        panel.getBoundingClientRect().bottom -
        12,
    ),
  ).toBeLessThanOrEqual(0.5);
  await expect(
    Math.abs(inkLeft(line) - inkLeft(section.querySelector("h3") as HTMLElement)),
  ).toBeLessThanOrEqual(0.5);
  await expect(optionItems(section)).toHaveLength(0);
  expectNoGlyphClip(within(dialog).getByRole("region", { name: nodeTitle(m, "positioning") }));
}

/** The value answer empty: the needs-value line, no Draft, Write my own and Skip (row 16). */
export const PositioningNeedsValue: Story = {
  render: hosted("th", POSITIONING_VIEWS.th.valueEmpty),
  play: ({ canvasElement }) => needsValuePlay(canvasElement, th),
};
export const PositioningNeedsValueEnglish: Story = {
  render: hosted("en", POSITIONING_VIEWS.en.valueEmpty),
  decorators: [inEnglish],
  play: ({ canvasElement }) => needsValuePlay(canvasElement, en),
};

// ----- row 23: a drafted option and a quote that are markup -----

async function untrustedDraftPlay(canvasElement: HTMLElement, m: Messages) {
  const dialog = await positioningOf(canvasElement, m);
  const section = sectionOf(dialog);
  const well = wellOf(section) as HTMLElement;
  await expect(well).not.toBeNull();
  // Both as literal text: the markup's characters, in `bdi`, with no element made from them.
  await expect(well.querySelector("[data-option-statement]")?.textContent).toBe(HOSTILE_STATEMENT);
  await expect(well.querySelector("[data-option-statement] bdi")?.textContent).toBe(
    HOSTILE_STATEMENT,
  );
  await expect(well.querySelector("[data-quote]")?.textContent).toBe(HOSTILE_QUOTE);
  await expect(well.querySelector("[data-quote] q bdi")?.textContent).toBe(HOSTILE_QUOTE);
  await expect(well.querySelectorAll("img, script, a, b")).toHaveLength(0);
  await expect(dialog.querySelectorAll("img, script, a")).toHaveLength(0);
  await closeViewer(canvasElement, "positioning");
  await expect(canvasElement.querySelector("img")).toBeNull();
  await expect(canvasElement.querySelector("script")).toBeNull();
}

export const PositioningUntrustedDraft: Story = {
  parameters: { fixtureDrafts: true },
  render: hosted("th", POSITIONING_VIEWS.th.draftedHostile),
  play: ({ canvasElement }) => untrustedDraftPlay(canvasElement, th),
};
export const PositioningUntrustedDraftEnglish: Story = {
  parameters: { fixtureDrafts: true },
  render: hosted("en", POSITIONING_VIEWS.en.draftedHostile),
  decorators: [inEnglish],
  play: ({ canvasElement }) => untrustedDraftPlay(canvasElement, en),
};

// ----- row 24: no draft, no AI label -----

async function noDraftPlay(canvasElement: HTMLElement, m: Messages) {
  stubSaves();
  const lang = langOf(m);
  let dialog = await positioningOf(canvasElement, m);
  let section = sectionOf(dialog);
  // No choice, no draft.
  await expectNoAiLabel(textOf(dialog), m);
  // A stopped request, then the viewer closed and opened again: the error is gone, still no AI label.
  draft.mockImplementation(async () => ({ ok: false, stopped: "ai-failed" }));
  await userEvent.click(choiceButton(section, "draft"));
  await waitFor(
    () => expect(textOf(statusOf(section))).toBe(m.business.positioning.errors.aiFailed),
    WAIT,
  );
  await closeViewer(canvasElement, "positioning");
  dialog = await positioningOf(canvasElement, m);
  section = sectionOf(dialog);
  await expect(textOf(statusOf(section))).toBe("");
  await expect(textOf(dialog)).not.toContain(m.business.positioning.errors.aiFailed);
  await expectNoAiLabel(textOf(dialog), m);
  // A skipped choice.
  await userEvent.click(buttonOf(section, m.strategy.skip));
  await waitFor(() => expect(textOf(stateLineOf(dialog))).toBe(m.business.state.skipped), WAIT);
  await expectNoAiLabel(textOf(dialog), m);
  // A written choice: the person's own words, labelled as theirs, never as drafted.
  await userEvent.click(choiceButton(section, "writeOwn"));
  await userEvent.click(textbox(section, m.business.positioning.writeOwn));
  await userEvent.paste(POSITIONING_STATEMENTS[lang]);
  await userEvent.click(choiceButton(section, "save"));
  await waitFor(() => expect(textOf(stateLineOf(dialog))).toBe(m.business.state.agreed), WAIT);
  await expect(textOf(section)).toContain(m.business.positioning.by.own);
  await expectNoAiLabel(textOf(dialog), m);
}

export const PositioningNoDraft: Story = {
  render: hosted("th", POSITIONING_VIEWS.th.open),
  play: ({ canvasElement }) => noDraftPlay(canvasElement, th),
};
export const PositioningNoDraftEnglish: Story = {
  render: hosted("en", POSITIONING_VIEWS.en.open),
  decorators: [inEnglish],
  play: ({ canvasElement }) => noDraftPlay(canvasElement, en),
};

// ----- row 28: four states at rest, the viewer left open -----

/** Opens Positioning and leaves the viewer open for the catalog to show (F3 of visual sign-off 1). */
async function restDialog(canvasElement: HTMLElement, m: Messages) {
  stubSaves();
  const dialog = await positioningOf(canvasElement, m);
  return { dialog, section: sectionOf(dialog) };
}

/** What each rest story ends on: the viewer open, nothing running, nothing left to press. */
async function expectAtRest(dialog: HTMLElement, section: HTMLElement) {
  await expect(document.body.querySelector('[role="dialog"]')).toBe(dialog);
  await expect(section.querySelector('[data-loading], [aria-busy="true"]')).toBeNull();
}

async function restEditorPlay(canvasElement: HTMLElement, m: Messages) {
  const { dialog, section } = await restDialog(canvasElement, m);
  await userEvent.click(choiceButton(section, "writeOwn"));
  const field = textbox(section, m.business.positioning.writeOwn);
  await focusedIs(field);
  await expect(field.value).toBe("");
  await expect(buttonOf(section, m.business.positioning.save)).toBeVisible();
  await expect(buttonOf(section, m.business.positioning.cancel)).toBeVisible();
  await expectAtRest(dialog, section);
}
async function restFieldErrorPlay(canvasElement: HTMLElement, m: Messages) {
  const { dialog, section } = await restDialog(canvasElement, m);
  await userEvent.click(choiceButton(section, "writeOwn"));
  await userEvent.click(choiceButton(section, "save"));
  const field = textbox(section, m.business.positioning.writeOwn);
  await waitFor(
    () => expect(textOf(section)).toContain(m.business.positioning.statementRequired),
    WAIT,
  );
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await focusedIs(field);
  await expect(choose).not.toHaveBeenCalled();
  await expectAtRest(dialog, section);
}
async function restSaveFailedPlay(canvasElement: HTMLElement, m: Messages) {
  const lang = langOf(m);
  const { dialog, section } = await restDialog(canvasElement, m);
  choose.mockImplementation(async () => ({ ok: false, failure: FAILED[lang] }));
  await userEvent.click(choiceButton(section, "writeOwn"));
  await userEvent.click(textbox(section, m.business.positioning.writeOwn));
  await userEvent.paste(POSITIONING_STATEMENTS[lang]);
  await userEvent.click(choiceButton(section, "save"));
  await waitFor(() => expect(textOf(failureLine(section))).toBe(FAILED[lang]), WAIT);
  await expect(failureLine(section).querySelector('[data-variant="danger"]')).not.toBeNull();
  // The typed text is kept and the line sits under the buttons.
  await expect(textbox(section, m.business.positioning.writeOwn).value).toBe(
    POSITIONING_STATEMENTS[lang],
  );
  await expect(failureLine(section).getBoundingClientRect().top).toBeGreaterThanOrEqual(
    choiceButton(section, "save").getBoundingClientRect().bottom,
  );
  await expect(choose).toHaveBeenCalledTimes(1);
  await expectAtRest(dialog, section);
}
async function restOptionEditorPlay(canvasElement: HTMLElement, m: Messages) {
  const { dialog, section } = await restDialog(canvasElement, m);
  const field = await openOptionEditor(dialog, section, m, 1);
  await expect(field.value).toBe(POSITIONING_DRAFTS[langOf(m)].options[0]?.statement);
  await expect(buttonOf(section, m.business.positioning.save)).toBeVisible();
  await expect(buttonOf(section, m.business.positioning.cancel)).toBeVisible();
  await expectAtRest(dialog, section);
}

/** The write-own editor open (S9), at rest. */
export const PositioningRestEditor: Story = {
  render: hosted("th", POSITIONING_VIEWS.th.open),
  play: ({ canvasElement }) => restEditorPlay(canvasElement, th),
};
export const PositioningRestEditorEnglish: Story = {
  render: hosted("en", POSITIONING_VIEWS.en.open),
  decorators: [inEnglish],
  play: ({ canvasElement }) => restEditorPlay(canvasElement, en),
};
/** A field error after Agree with the field empty (S11), at rest. */
export const PositioningRestFieldError: Story = {
  render: hosted("th", POSITIONING_VIEWS.th.open),
  play: ({ canvasElement }) => restFieldErrorPlay(canvasElement, th),
};
export const PositioningRestFieldErrorEnglish: Story = {
  render: hosted("en", POSITIONING_VIEWS.en.open),
  decorators: [inEnglish],
  play: ({ canvasElement }) => restFieldErrorPlay(canvasElement, en),
};
/** A failed save, the typed text kept and the failure under the buttons (S13), at rest. */
export const PositioningRestSaveFailed: Story = {
  render: hosted("th", POSITIONING_VIEWS.th.open),
  play: ({ canvasElement }) => restSaveFailedPlay(canvasElement, th),
};
export const PositioningRestSaveFailedEnglish: Story = {
  render: hosted("en", POSITIONING_VIEWS.en.open),
  decorators: [inEnglish],
  play: ({ canvasElement }) => restSaveFailedPlay(canvasElement, en),
};
/** The option editor open on option 1 of a drafted project (S10), at rest. */
export const PositioningRestOptionEditor: Story = {
  parameters: { fixtureDrafts: true },
  render: hosted("th", POSITIONING_VIEWS.th.drafted),
  play: ({ canvasElement }) => restOptionEditorPlay(canvasElement, th),
};
export const PositioningRestOptionEditorEnglish: Story = {
  parameters: { fixtureDrafts: true },
  render: hosted("en", POSITIONING_VIEWS.en.drafted),
  decorators: [inEnglish],
  play: ({ canvasElement }) => restOptionEditorPlay(canvasElement, en),
};

// ----- the next step (ORV-346 PR 1: rows 1 to 5, 8 to 13, 15, 16 and 24) -----

type NodeId = BusinessNodeId | FoundationNodeId;

/** What `next-action-1` names in each state N1 to N14: the node and the words, typed here, not read from the helper. */
const NEXT_NAMED: Record<
  Exclude<NextFixtureId, "D1" | "D2" | "X1" | "X2">,
  { node: NodeId; action: (m: Messages) => string; reason?: (m: Messages) => string }
> = {
  N1: { node: "positioning", action: (m) => m.business.positioning.draft },
  N2: { node: "positioning", action: (m) => m.business.positioning.writeOwn },
  N3: { node: "positioning", action: (m) => m.business.next.pickOption },
  N4: { node: "identity-frame", action: (m) => m.business.identity.describe },
  N5: { node: "architecture", action: (m) => m.business.question.subBrands },
  N6: { node: "name", action: (m) => m.business.name.give },
  N7: { node: "core-idea", action: (m) => m.business.positioning.writeOwn },
  N8: { node: "logo-type", action: (m) => m.business.question.appIcon },
  N9: { node: "logo-mark", action: (m) => m.business.logoMark.draw },
  N10: { node: "logo-mark", action: (m) => m.business.next.pickDraft },
  N11: { node: "logo-mark", action: (m) => m.business.logoMark.drawAgain },
  N12: {
    node: "identity-frame",
    action: (m) => m.business.identity.describe,
    reason: (m) => m.business.color.needsPersonality,
  },
  N13: { node: "color", action: (m) => m.business.color.give },
  N14: { node: "typography", action: (m) => m.business.question.scripts },
};

/** The spec's own words for the lede (row 8), typed here so a changed key fails the play. */
const LEDE = {
  th: "สร้างจากสิ่งที่คุณเล่า แต่ละขั้นต่อยอดจากขั้นก่อนหน้า",
  en: "Built from what you told us. Each step builds on the ones before it.",
} as const;

/** What a press may never cause: every call the screen can make to a caller. */
const nextSpies = {
  onDraft: fn(),
  onChoose: fn(),
  onEnter: fn(),
  onDraw: fn(async (): Promise<LogoDrawAnswer> => ({ kind: "unavailable" })),
  onPick: fn(async (): Promise<LogoPickAnswer> => ({ kind: "failed" })),
};
const resetNextSpies = () => {
  for (const spy of Object.values(nextSpies)) spy.mockClear();
};
const expectNoCalls = async () => {
  for (const [name, spy] of Object.entries(nextSpies)) {
    await expect(
      spy,
      `${name} is never called by a press that only opens a view`,
    ).toHaveBeenCalledTimes(0);
  }
};

/**
 * The screen on a fixture view of a state, with the callers' spies. `then` names the state the saved
 * view moves to once an entry comes back (row 5); no entry is stored here, the host only swaps the view.
 */
function NextHost({
  id,
  locale,
  then,
  guidebook = true,
}: {
  id: NextFixtureId;
  locale: Locale;
  then?: NextFixtureId;
  guidebook?: boolean;
}) {
  const [view, setView] = useState(() => nextStepView(id, locale));
  return (
    <BusinessBoardScreen
      access="ready"
      signInHref="/account"
      listHref="/business"
      guidebookHref={guidebook ? GUIDEBOOK_HREF : undefined}
      view={view}
      positioning={{ pending: null, onDraft: nextSpies.onDraft, onChoose: nextSpies.onChoose }}
      foundation={{
        pending: null,
        onEnter: (entry) => {
          nextSpies.onEnter(entry);
          if (then !== undefined) setView(nextStepView(then, locale));
        },
      }}
      logo={{
        sources: sourcesOf(view),
        onDraw: nextSpies.onDraw,
        onPick: nextSpies.onPick,
      }}
    />
  );
}

/** A story of the screen on one state, in a language and a mode. */
const nextStory = (
  id: NextFixtureId,
  locale: Locale,
  play: (canvasElement: HTMLElement, m: Messages) => Promise<void>,
  options: { mode?: "light" | "dark"; then?: NextFixtureId; guidebook?: boolean } = {},
): Story => ({
  decorators: locale === "en" ? [inEnglish] : [],
  render: () => (
    <Under profile="neutral" mode={options.mode ?? "light"}>
      <NextHost
        id={id}
        locale={locale}
        guidebook={options.guidebook ?? true}
        {...(options.then === undefined ? {} : { then: options.then })}
      />
    </Under>
  ),
  play: async ({ canvasElement }) => {
    await play(canvasElement, locale === "th" ? th : en);
  },
});

const regionOf = (root: ParentNode) =>
  root.querySelector<HTMLElement>("[data-next-step]") as HTMLElement;
const nextPart = (region: HTMLElement, hook: string) =>
  textOf(region.querySelector(`[data-${hook}]`) as HTMLElement);
const controlOf = (root: ParentNode) =>
  root.querySelector<HTMLElement>("[data-next-step-open]") as HTMLElement;

/** The lede, the by-rule line and the region's shape that every state shares (rows 8 and 13). */
async function expectRegionFrame(root: HTMLElement, m: Messages, locale: Locale) {
  const region = regionOf(root);
  await expect(region).toBeVisible();
  await expect(textOf(ledeOf(root))).toBe(LEDE[locale]);
  await expect(textOf(ledeOf(root))).toBe(m.business.board.lede);
  await expect(textOf(region.querySelector("[data-next-step-rule]") as HTMLElement)).toBe(
    m.business.next.byRule,
  );
  // One plane, one control: the plane holds no control, and the region has no other.
  await expect(region.querySelectorAll(".ds-card button, .ds-card a, .ds-card input")).toHaveLength(
    0,
  );
  await expect(region.querySelectorAll("button, a")).toHaveLength(controlOf(root) === null ? 0 : 1);
}

/** Rows 1 and 2: an N state names its node and its action, the control opens that node. */
async function nextPlay(
  root: HTMLElement,
  m: Messages,
  locale: Locale,
  id: keyof typeof NEXT_NAMED,
) {
  await boardReady(root);
  await expectRegionFrame(root, m, locale);
  const region = regionOf(root);
  const want = NEXT_NAMED[id];
  await expect(region.getAttribute("data-next-state")).toBe(id);
  const headline = region.querySelector("[data-next-step-headline]") as HTMLElement;
  await expect(textOf(headline.previousElementSibling as HTMLElement)).toBe(m.business.next.title);
  await expect(textOf(headline)).toBe(nodeTitle(m, want.node));
  await expect(nextPart(region, "next-step-action")).toBe(want.action(m));
  await expect(textOf(controlOf(root))).toBe(
    fill(m.business.next.open, { node: nodeTitle(m, want.node) }),
  );
  await expect(controlOf(root).tagName).toBe("BUTTON");
  const reason = region.querySelector("[data-next-step-reason]");
  if (want.reason === undefined) await expect(reason).toBeNull();
  else await expect(textOf(reason as HTMLElement)).toBe(want.reason(m));
  // Row 9: the region never names a card that waits.
  await expect(
    nodeEl(root, want.node).querySelector("[data-node-state]")?.getAttribute("data-node-state"),
  ).not.toBe("waiting");
  // The guidebook link stays in the header in an N state (design F5).
  await expect(
    within(root.querySelector(".ds-page-header__actions") as HTMLElement).getByRole("link", {
      name: m.business.board.openGuidebook,
    }),
  ).toHaveAttribute("href", GUIDEBOOK_HREF);
}

/** Row 9: a card in state `waiting` names the nodes it waits for. */
async function waitsForPositioning(root: HTMLElement, m: Messages) {
  const line = nodeEl(root, "identity-frame").querySelector("[data-node-state]") as HTMLElement;
  await expect(textOf(line)).toBe(
    fill(m.business.state.waiting, { nodes: nodeTitle(m, "positioning") }),
  );
}

// Rows 1, 2, 8, 9 and 13: the region in the states the plays read, in each language.
export const NextN1: Story = nextStory("N1", "th", async (root, m) => {
  await nextPlay(root, m, "th", "N1");
  await waitsForPositioning(root, m);
});
export const NextN1English: Story = nextStory("N1", "en", async (root, m) => {
  await nextPlay(root, m, "en", "N1");
  await waitsForPositioning(root, m);
});
const regionStory = (id: keyof typeof NEXT_NAMED, locale: Locale) =>
  nextStory(id, locale, (root, m) => nextPlay(root, m, locale, id));
export const NextN3: Story = regionStory("N3", "th");
export const NextN3English: Story = regionStory("N3", "en");
export const NextN4: Story = regionStory("N4", "th");
export const NextN4English: Story = regionStory("N4", "en");
export const NextN9: Story = regionStory("N9", "th");
export const NextN9English: Story = regionStory("N9", "en");
export const NextN10: Story = regionStory("N10", "th");
export const NextN10English: Story = regionStory("N10", "en");

/**
 * Design row P3 (PR 311, sign-off F1): N12's first view frames Brand personality with the next tile,
 * Positioning, Core idea, Name and the name of stage 02, all whole in the board box. At 1440 by 900
 * the zoom is 0.7 to 0.8 (row 31) and no board text is under 10 px; at 1280 by 800 it is 0.6 or more.
 * Brand architecture sits under the board at 720, so no card or stage name is cut.
 */
async function n12FirstViewPlay(root: HTMLElement, m: Messages, locale: Locale) {
  await nextPlay(root, m, locale, "N12");
  const wholeInBoard = async () => {
    const board = edgesOf(
      within(root).getByRole("region", { name: m.business.board.label }).getBoundingClientRect(),
    );
    const boxes = [
      ...["identity-frame", "positioning", "core-idea", "name"].map((id) => ({
        id,
        b: cardWithLabel(nodeEl(root, id)),
      })),
      {
        id: "stage strategy",
        b: edgesOf(
          (
            root.querySelector('[data-stage="strategy"] [data-stage-name]') as HTMLElement
          ).getBoundingClientRect(),
        ),
      },
    ];
    for (const { id, b } of boxes) {
      await expect(
        b.left >= board.left - 0.5 &&
          b.right <= board.right + 0.5 &&
          b.top >= board.top - 0.5 &&
          b.bottom <= board.bottom + 0.5,
        `${id} is whole in the board box`,
      ).toBe(true);
    }
  };
  await atWindow(1440, 900, async () => {
    await waitFor(() => expect(cutCards(root, m)).toEqual([]));
    await settled(root);
    await expect(cutCards(root, m)).toEqual([]);
    await wholeInBoard();
    await expectCardsApart(root);
    const zoom = zoomOf(root);
    await expect(zoom, `the board is at zoom ${zoom.toFixed(2)}`).toBeGreaterThanOrEqual(0.7);
    await expect(zoom, `the board is at zoom ${zoom.toFixed(2)}`).toBeLessThanOrEqual(0.8);
    const text = smallestTextOnScreen(root, m);
    await expect(
      Math.round(text.size),
      `the smallest text on the board is ${text.size.toFixed(2)} px (${text.of})`,
    ).toBeGreaterThanOrEqual(10);
  });
  await atWindow(1280, 800, async () => {
    await waitFor(() => expect(cutCards(root, m)).toEqual([]));
    await settled(root);
    await expect(cutCards(root, m)).toEqual([]);
    const zoom = zoomOf(root);
    await expect(zoom, `the board is at zoom ${zoom.toFixed(2)}`).toBeGreaterThanOrEqual(0.6);
  });
}
export const NextN12: Story = nextStory("N12", "th", (root, m) => n12FirstViewPlay(root, m, "th"));
export const NextN12English: Story = nextStory("N12", "en", (root, m) =>
  n12FirstViewPlay(root, m, "en"),
);
export const NextN13: Story = regionStory("N13", "th");
export const NextN13English: Story = regionStory("N13", "en");

// ----- the end of the path (rows 10, 11, 12) -----

async function doneRegion(root: HTMLElement, m: Messages, locale: Locale, linked: boolean) {
  await boardReady(root);
  await expectRegionFrame(root, m, locale);
  const region = regionOf(root);
  await expect(region.querySelector("p.text-label-md")).toBeNull();
  const link = controlOf(root);
  if (!linked) {
    await expect(link).toBeNull();
    return;
  }
  await expect(link.tagName).toBe("A");
  await expect(link.getAttribute("href")).toBe(GUIDEBOOK_HREF);
  await expect(textOf(link)).toBe(m.business.board.openGuidebook);
  // The one guidebook control of the view: the header holds the list link alone (design F5).
  const header = root.querySelector(".ds-page-header__actions") as HTMLElement;
  await expect([...header.querySelectorAll("a")].map((a) => a.getAttribute("href"))).toEqual([
    "/business",
  ]);
  await expect(
    within(root).getAllByRole("link", { name: m.business.board.openGuidebook }),
  ).toHaveLength(1);
}

async function d1Play(root: HTMLElement, m: Messages, locale: Locale, linked = true) {
  await doneRegion(root, m, locale, linked);
  const region = regionOf(root);
  await expect(region.getAttribute("data-next-state")).toBe("D1");
  await expect(nextPart(region, "next-step-headline")).toBe(m.business.next.doneTitle);
  await expect(nextPart(region, "next-step-action")).toBe(m.business.next.done);
}
async function d2Play(root: HTMLElement, m: Messages, locale: Locale) {
  await doneRegion(root, m, locale, true);
  const region = regionOf(root);
  await expect(region.getAttribute("data-next-state")).toBe("D2");
  await expect(nextPart(region, "next-step-headline")).toBe(
    fill(m.business.next.doneSkippedTitle, { count: formatNumber(1, locale) }),
  );
  await expect(nextPart(region, "next-step-action")).toBe(m.business.next.doneSkipped);
}
/**
 * The line each visible character of `el` is drawn on: its text, and the rounded top of the character's
 * own box (zero width spaces and spaces carry none). Read from ranges, not from class names (L-0018).
 */
function drawnLines(el: HTMLElement): { text: string; tops: (number | null)[] } {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let text = "";
  const tops: (number | null)[] = [];
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const data = node.textContent ?? "";
    for (let i = 0; i < data.length; i++) {
      text += data[i];
      const range = document.createRange();
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const box = range.getBoundingClientRect();
      tops.push(
        /\s|\u200b/.test(data[i] as string) || box.width === 0 ? null : Math.round(box.top),
      );
    }
  }
  return { text, tops };
}

/** Design row X1 at 1440 by 900: the reason's last English line holds more than one word; the Thai one breaks at its phrases. */
async function expectReasonBreaks(region: HTMLElement, locale: Locale) {
  const action = region.querySelector("[data-next-step-action]") as HTMLElement;
  const { text, tops } = drawnLines(action);
  const lines = [...new Set(tops.filter((t): t is number => t !== null))].sort((x, y) => x - y);
  if (locale === "th") {
    await expect(text.split("\u200b").length - 1, "one zero width space").toBe(1);
    await expect(lines, "three line boxes").toHaveLength(3);
    return;
  }
  const last = lines.at(-1);
  const first = tops.findIndex((t) => t === last);
  await expect(
    text.slice(first).trim().split(/\s+/).length,
    `the last line "${text.slice(first).trim()}" holds more than one word`,
  ).toBeGreaterThan(1);
}

async function x1Play(root: HTMLElement, m: Messages, locale: Locale) {
  await doneRegion(root, m, locale, true);
  const region = regionOf(root);
  await atWindow(1440, 900, async () => {
    await boardReady(root);
    await expectReasonBreaks(region, locale);
  });
  await expect(region.getAttribute("data-next-state")).toBe("X1");
  await expect(nextPart(region, "next-step-headline")).toBe(
    fill(m.business.next.stopped, { node: nodeTitle(m, "architecture") }),
  );
  await expect(nextPart(region, "next-step-action")).toBe(m.business.architecture.notInVersion);
  // The node's name is one inline block, so no line breaks inside it.
  const whole = region.querySelector(
    "[data-next-step-headline] > span.inline-block",
  ) as HTMLElement;
  await expect(textOf(whole)).toBe(nodeTitle(m, "architecture"));
}

export const NextD1: Story = nextStory("D1", "th", (root, m) => d1Play(root, m, "th"));
export const NextD1English: Story = nextStory("D1", "en", (root, m) => d1Play(root, m, "en"));
/** With no guidebook link given the control is left out and the plane stands alone (row 10). */
export const NextD1NoLink: Story = nextStory(
  "D1",
  "th",
  (root, m) => d1Play(root, m, "th", false),
  {
    guidebook: false,
  },
);
export const NextD2: Story = nextStory("D2", "th", (root, m) => d2Play(root, m, "th"));
export const NextD2English: Story = nextStory("D2", "en", (root, m) => d2Play(root, m, "en"));
export const NextX1: Story = nextStory("X1", "th", (root, m) => x1Play(root, m, "th"));
export const NextX1English: Story = nextStory("X1", "en", (root, m) => x1Play(root, m, "en"));

// ----- the control opens the view and focuses its action (rows 3 and 4) -----

/** The box of `el` is inside the window (row 16). */
const insideWindow = async (el: HTMLElement) => {
  const r = el.getBoundingClientRect();
  await expect(r.left).toBeGreaterThanOrEqual(0);
  await expect(r.top).toBeGreaterThanOrEqual(0);
  await expect(r.right).toBeLessThanOrEqual(window.innerWidth);
  await expect(r.bottom).toBeLessThanOrEqual(window.innerHeight);
};

/** The press opens the named node's view, focuses its action, saves nothing; Escape comes back. */
async function openPlay(
  root: HTMLElement,
  m: Messages,
  id: keyof typeof NEXT_NAMED,
  key: "pointer" | "Enter" | "Space",
) {
  await boardReady(root);
  resetNextSpies();
  const want = NEXT_NAMED[id];
  const control = controlOf(root);
  if (key === "pointer") await userEvent.click(control);
  else {
    control.focus();
    await userEvent.keyboard(key === "Space" ? " " : "{Enter}");
  }
  const dialog = await dialogNamed(nodeTitle(m, want.node));
  const action = await waitFor(() => {
    const el = dialog.querySelector<HTMLElement>("[data-next-action]");
    expect(el).not.toBeNull();
    expect(document.activeElement).toBe(el);
    return el as HTMLElement;
  });
  // The action is inside the visible part of the viewer: the scroll region's box.
  const box = (dialog.querySelector('[role="region"]') as HTMLElement).getBoundingClientRect();
  const at = action.getBoundingClientRect();
  await expect(at.top).toBeGreaterThanOrEqual(box.top - 0.5);
  await expect(at.bottom).toBeLessThanOrEqual(box.bottom + 0.5);
  await expect(at.left).toBeGreaterThanOrEqual(box.left - 0.5);
  await expect(at.right).toBeLessThanOrEqual(box.right + 0.5);
  // The button the row names, the first radio of its question, or the first option's or draft's button.
  if (id === "N5" || id === "N8" || id === "N14") {
    await expect(action).toHaveAttribute("role", "radio");
  } else if (id === "N3") {
    await expect(textOf(action)).toBe(m.business.positioning.pick);
  } else if (id === "N10") {
    await expect(textOf(action)).toBe(m.business.logoMark.pick);
  } else {
    await expect(textOf(action)).toBe(want.action(m));
  }
  await expectNoCalls();
  // The board went to the opened node, which is selected alone (ORV-367 design B2).
  await settled(root);
  await expect(
    [...root.querySelectorAll<HTMLElement>(".react-flow__node.selected")].map(
      (n) => n.dataset["id"],
    ),
  ).toEqual([want.node]);
  // Escape: the step closes and focus goes to the card of the node that was shown.
  await userEvent.keyboard("{Escape}");
  await noDialog();
  await focusOn(root, want.node);
}

/** Runs a play at 1440 by 900 and then at 360 by 740 (rows 3, 16 and 24). */
const atBothSizes = async (play: () => Promise<void>) => {
  await atWindow(1440, 900, play);
  await atWindow(360, 740, play);
};

const openStory = (id: keyof typeof NEXT_NAMED, locale: Locale) =>
  nextStory(id, locale, (root, m) => atBothSizes(() => openPlay(root, m, id, "pointer")));
export const OpenN1: Story = openStory("N1", "th");
export const OpenN1English: Story = openStory("N1", "en");
export const OpenN3: Story = openStory("N3", "th");
export const OpenN4: Story = openStory("N4", "th");
export const OpenN4English: Story = openStory("N4", "en");
export const OpenN5: Story = openStory("N5", "th");
export const OpenN8: Story = openStory("N8", "th");
export const OpenN9: Story = openStory("N9", "th");
export const OpenN10: Story = openStory("N10", "th");
export const OpenN14: Story = openStory("N14", "th");

/** Enter and Space press the control as the pointer does (row 3). */
export const OpenByKeys: Story = nextStory("N4", "th", async (root, m) => {
  await openPlay(root, m, "N4", "Enter");
  await openPlay(root, m, "N4", "Space");
});

/**
 * Row 4, second half: a viewer opened from a node card still focuses its scroll region and gives focus
 * back to that card, also after the control opened one before it (ORV-281 row 23).
 */
export const OpenFromCardAfterControl: Story = nextStory("N4", "th", async (root, m) => {
  await openPlay(root, m, "N4", "pointer");
  await userEvent.click(nodeEl(root, "positioning"));
  const dialog = await dialogNamed(nodeTitle(m, "positioning"));
  await waitFor(() => expect(document.activeElement).toBe(dialog.querySelector('[role="region"]')));
  await closeViewer(root, "positioning");
});

// ----- no reload (row 5) -----

/** Saves the personality in the open viewer; the host swaps the view to the state after it. */
async function savedPlay(root: HTMLElement, m: Messages) {
  await boardReady(root);
  resetNextSpies();
  await userEvent.click(controlOf(root));
  const dialog = await dialogNamed(nodeTitle(m, "identity-frame"));
  await userEvent.click(within(dialog).getByRole("button", { name: m.business.identity.describe }));
  for (const axis of PERSONALITY_AXES) {
    const scale = dialog.querySelector(`[data-scale="${axis}"]`) as HTMLElement;
    await userEvent.click(scale.querySelectorAll<HTMLElement>('[role="radio"]')[2] as HTMLElement);
  }
  const person = dialog.querySelector("textarea") as HTMLTextAreaElement;
  await userEvent.click(person);
  await userEvent.paste("A quiet corner shop");
  await settled(root);
  const before = viewportOf(root);
  await userEvent.click(dialog.querySelector('[data-choice="save"]') as HTMLElement);
  await waitFor(() => expect(nextSpies.onEnter).toHaveBeenCalledTimes(1));
  // The save moves nothing on the board and keeps the node selected (design B3).
  await settled(root);
  await expect(viewportOf(root)).toBe(before);
  await expect(
    [...root.querySelectorAll<HTMLElement>(".react-flow__node.selected")].map(
      (n) => n.dataset["id"],
    ),
  ).toEqual(["identity-frame"]);
  // The step reads the view that came back, with no reload: its foot leads to Brand architecture,
  // primary now that the shown step is done.
  const foot = await waitFor(() =>
    within(dialog).getByRole("button", {
      name: fill(m.business.next.inView, { node: nodeTitle(m, "architecture") }),
    }),
  );
  await expect(foot).toHaveAttribute("data-variant", "primary");
  await userEvent.keyboard("{Escape}");
  await noDialog();
  const region = regionOf(root);
  await expect(region.getAttribute("data-next-state")).toBe("N5");
  await expect(nextPart(region, "next-step-headline")).toBe(nodeTitle(m, "architecture"));
  await expect(nextPart(region, "next-step-action")).toBe(m.business.question.subBrands);
  await expect(textOf(controlOf(root))).toBe(
    fill(m.business.next.open, { node: nodeTitle(m, "architecture") }),
  );
}
export const NextAfterSave: Story = nextStory("N4", "th", savedPlay, { then: "N5" });
export const NextAfterSaveEnglish: Story = nextStory("N4", "en", savedPlay, { then: "N5" });

// ----- keyboard (row 15) -----

/** Tab from the page top: the header's links, the control, the nine rows of the list (ORV-367: each opens its step), then the board's own stops (ORV-281 row 25). */
async function tabPlay(root: HTMLElement, m: Messages, state: "N" | "D") {
  await boardReady(root);
  (document.activeElement as HTMLElement | null)?.blur();
  const board = within(root).getByRole("region", { name: m.business.board.label });
  const seen: HTMLElement[] = [];
  for (let presses = 0; presses < 24; presses++) {
    await userEvent.tab();
    const active = document.activeElement as HTMLElement;
    seen.push(active);
    await expect(active.matches(":focus-visible")).toBe(true);
    if (board.contains(active)) break;
  }
  await expect(board.contains(seen.at(-1) as HTMLElement), "Tab reaches the board").toBe(true);
  // React Flow's own attribution link may sit before the dock; it is not ours.
  const ours = seen.slice(0, -1).filter((el) => el.closest(".react-flow__attribution") === null);
  const link = within(root).getByRole("link", { name: m.business.list.heading });
  const rows = [
    ...within(root).getByRole("list", { name: m.business.next.path }).querySelectorAll("button"),
  ];
  await expect(rows).toHaveLength(9);
  if (state === "N") {
    const guidebook = within(root).getByRole("link", { name: m.business.board.openGuidebook });
    await expect(ours).toEqual([guidebook, link, controlOf(root), ...rows]);
  } else {
    await expect(ours).toEqual([link, controlOf(root), ...rows]);
  }
  for (const el of seen) await expect(el.closest(".ds-card")).toBeNull();
}
const tabStory = (id: "N1" | "D1", locale: Locale, mode: "light" | "dark" = "light") =>
  nextStory(id, locale, (root, m) => tabPlay(root, m, id === "N1" ? "N" : "D"), { mode });
export const TabOrderN1: Story = tabStory("N1", "th");
export const TabOrderN1English: Story = tabStory("N1", "en");
export const TabOrderD1: Story = tabStory("D1", "th");
export const TabOrderD1English: Story = tabStory("D1", "en");
// ORV-355 R-S4: the same Tab sequence and `:focus-visible` on every stop in dark, as row 15's Given says.
export const TabOrderN1Dark: Story = tabStory("N1", "th", "dark");
export const TabOrderN1EnglishDark: Story = tabStory("N1", "en", "dark");
export const TabOrderD1Dark: Story = tabStory("D1", "th", "dark");
export const TabOrderD1EnglishDark: Story = tabStory("D1", "en", "dark");

// ----- fit (row 16) -----

/** At 1440 by 900 and 360 by 740 the region and its control are in view with no scroll and no sideways scroll. */
async function fitPlay(root: HTMLElement) {
  await atBothSizes(async () => {
    await boardReady(root);
    await insideWindow(controlOf(root));
    await insideWindow(regionOf(root));
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    );
  });
}
const fitStory = (id: "N1" | "D1", locale: Locale, mode: "light" | "dark") =>
  nextStory(id, locale, (root) => fitPlay(root), { mode });
export const FitN1Light: Story = fitStory("N1", "th", "light");
export const FitN1Dark: Story = fitStory("N1", "th", "dark");
export const FitN1EnglishLight: Story = fitStory("N1", "en", "light");
export const FitN1EnglishDark: Story = fitStory("N1", "en", "dark");
export const FitD1Light: Story = fitStory("D1", "th", "light");
export const FitD1Dark: Story = fitStory("D1", "th", "dark");
export const FitD1EnglishLight: Story = fitStory("D1", "en", "light");
export const FitD1EnglishDark: Story = fitStory("D1", "en", "dark");

// ----- the path rail (row 24) -----

type RailState = "next" | "done" | "waiting" | "open" | "skipped" | "stopped";
const railWordOf = (m: Messages, state: RailState) =>
  ({
    next: m.business.next.title,
    done: m.business.next.rail.done,
    waiting: m.business.next.rail.waiting,
    open: m.business.next.rail.open,
    skipped: m.business.state.skipped,
    stopped: m.business.next.rail.stopped,
  })[state];

/** The nine path nodes in the order of `path-end-1`'s table, typed here. */
const RAIL_NODES = [
  "positioning",
  "identity-frame",
  "architecture",
  "name",
  "core-idea",
  "logo-type",
  "logo-mark",
  "color",
  "typography",
] as const;

/** Each row's word by state of the walk; `null` is a row the spec does not fix (X1 names only Brand architecture). */
const RAIL_WORDS: Record<"N1" | "N4" | "D1" | "D2" | "X1", (RailState | null)[]> = {
  N1: ["next", ...Array<RailState>(8).fill("waiting")],
  N4: ["done", "next", "open", ...Array<RailState>(6).fill("waiting")],
  D1: Array<RailState>(9).fill("done"),
  D2: ["done", "done", "done", "done", "skipped", "done", "done", "done", "done"],
  X1: [null, null, "stopped", null, null, null, null, null, null],
};

async function railPlay(root: HTMLElement, m: Messages, id: keyof typeof RAIL_WORDS) {
  await atWindow(1440, 900, async () => {
    await boardReady(root);
    const list = within(root).getByRole("list", { name: m.business.next.path });
    const rows = [...list.querySelectorAll<HTMLElement>(".ds-row")];
    await expect(
      rows.map((row) => textOf(row.querySelector(".ds-row__main") as HTMLElement)),
    ).toEqual(RAIL_NODES.map((node) => nodeTitle(m, node)));
    const words = RAIL_WORDS[id];
    for (const [i, row] of rows.entries()) {
      const want = words[i];
      if (want === null || want === undefined) continue;
      await expect(textOf(row.querySelector(".ds-row__end") as HTMLElement), RAIL_NODES[i]).toBe(
        railWordOf(m, want),
      );
    }
    // Design row R1: no row is drawn as the current row; in N1 and N4 one row reads next, the node the
    // region names, marked `aria-current="step"`, on the ground of a waiting row and heavier by weight.
    await expect(list.querySelectorAll("[data-current]")).toHaveLength(0);
    const next = list.querySelectorAll<HTMLElement>('[data-path-state="next"]');
    await expect(next).toHaveLength(id === "N1" || id === "N4" ? 1 : 0);
    await expect(list.querySelectorAll('[aria-current="step"]')).toHaveLength(next.length);
    const control = getComputedStyle(controlOf(root));
    for (const row of rows) {
      const ground = getComputedStyle(row);
      await expect(ground.backgroundColor, RAIL_NODES[rows.indexOf(row)]).not.toBe(
        control.backgroundColor,
      );
    }
    if (next[0] !== undefined) {
      const row = next[0];
      await expect(row.getAttribute("aria-current")).toBe("step");
      await expect(row.getAttribute("data-path-node")).toBe(
        id === "N1" ? "positioning" : "identity-frame",
      );
      const waiting = list.querySelector('[data-path-state="waiting"]') as HTMLElement;
      const ground = getComputedStyle(row);
      const rest = getComputedStyle(waiting);
      await expect(ground.backgroundColor).toBe(rest.backgroundColor);
      await expect(ground.backgroundImage).toBe(rest.backgroundImage);
      // The weight the title's own text is drawn in: the element that holds its first text.
      const weight = (el: HTMLElement) => {
        const main = el.querySelector(".ds-row__main") as HTMLElement;
        const at = document.createTreeWalker(main, NodeFilter.SHOW_TEXT).nextNode();
        return getComputedStyle(at?.parentElement as HTMLElement).fontWeight;
      };
      const ink = (el: HTMLElement) =>
        getComputedStyle(el.querySelector(".ds-row__end span") as HTMLElement).color;
      await expect(ink(row), "the next word is in the primary ink").not.toBe(ink(waiting));
      await expect(weight(row)).toBe("500");
      await expect(weight(waiting)).toBe("400");
    }
    // A glyph in front of every title, hidden from a screen reader; each row is a button.
    for (const row of rows) {
      await expect(row.querySelector(".ds-row__lead svg")).toHaveAttribute("aria-hidden", "true");
    }
    await expect(list.querySelectorAll("button")).toHaveLength(9);
  });
  await atWindow(360, 740, async () => {
    await expect(within(root).queryByRole("list", { name: m.business.next.path })).toBeNull();
  });
}
const railStory = (id: keyof typeof RAIL_WORDS, locale: Locale, mode: "light" | "dark" = "light") =>
  nextStory(id, locale, (root, m) => railPlay(root, m, id), { mode });
export const RailN1: Story = railStory("N1", "th");
export const RailN1English: Story = railStory("N1", "en");
export const RailN4: Story = railStory("N4", "th");
export const RailN4English: Story = railStory("N4", "en");
export const RailN1Dark: Story = railStory("N1", "th", "dark");
export const RailN1EnglishDark: Story = railStory("N1", "en", "dark");
export const RailN4Dark: Story = railStory("N4", "th", "dark");
export const RailN4EnglishDark: Story = railStory("N4", "en", "dark");
export const RailD1: Story = railStory("D1", "th");
export const RailD1English: Story = railStory("D1", "en");
export const RailD2: Story = railStory("D2", "th");
export const RailD2English: Story = railStory("D2", "en");
export const RailX1: Story = railStory("X1", "th");
export const RailX1English: Story = railStory("X1", "en");

// ----- the first view: whole cards only (row 21) -----

interface Edges {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
const edgesOf = (r: DOMRect): Edges => ({
  left: r.left,
  top: r.top,
  right: r.right,
  bottom: r.bottom,
});

/** A card's box grown to take its label, which stands above it and is as wide as the card. */
function cardWithLabel(node: HTMLElement): Edges {
  const card = edgesOf(node.getBoundingClientRect());
  const label = node.querySelector(".ds-node__label");
  if (label === null) return card;
  const above = edgesOf(label.getBoundingClientRect());
  return {
    left: Math.min(card.left, above.left),
    top: Math.min(card.top, above.top),
    right: Math.max(card.right, above.right),
    bottom: Math.max(card.bottom, above.bottom),
  };
}

/**
 * Row 21: every card of the board, with its label, either lies whole inside the board box inset by
 * 16 px and 8 px clear of the dock's box, or has no point inside the board box. Typed here from the
 * spec, with half a pixel of slack for the browser's rounding. Returns one line per card that breaks it.
 */
function cutCards(root: HTMLElement, m: Messages): string[] {
  const board = edgesOf(
    within(root).getByRole("region", { name: m.business.board.label }).getBoundingClientRect(),
  );
  const dockEl = root.querySelector(".react-flow__panel.bottom");
  const dock = dockEl === null ? null : edgesOf(dockEl.getBoundingClientRect());
  const slack = 0.5;
  // Every card with its label, and every stage name (design 3.4: a name is whole or outside, like a card).
  const boxes = [
    ...[...root.querySelectorAll<HTMLElement>(".react-flow__node")].map((node) => ({
      id: node.getAttribute("data-id"),
      b: cardWithLabel(node),
    })),
    ...[...root.querySelectorAll<HTMLElement>("[data-stage-name]")].map((name) => ({
      id: `stage ${name.closest("[data-stage]")?.getAttribute("data-stage")}`,
      b: edgesOf(name.getBoundingClientRect()),
    })),
  ];
  return boxes.flatMap(({ id, b }) => {
    const outside =
      b.right <= board.left + slack ||
      b.left >= board.right - slack ||
      b.bottom <= board.top + slack ||
      b.top >= board.bottom - slack;
    if (outside) return [];
    const inside =
      b.left >= board.left + 16 - slack &&
      b.right <= board.right - 16 + slack &&
      b.top >= board.top + 16 - slack &&
      b.bottom <= board.bottom - 16 + slack;
    const clear =
      dock === null ||
      b.right <= dock.left - 8 + slack ||
      b.left >= dock.right + 8 - slack ||
      b.bottom <= dock.top - 8 + slack ||
      b.top >= dock.bottom + 8 - slack;
    return inside && clear
      ? []
      : [
          `${id} (${Math.round(b.left - board.left)}, ${Math.round(b.top - board.top)}) to ` +
            `(${Math.round(b.right - board.left)}, ${Math.round(b.bottom - board.top)}) in a ` +
            `${Math.round(board.right - board.left)} by ${Math.round(board.bottom - board.top)} board` +
            `${dock === null ? "" : `, dock top ${Math.round(dock.top - board.top)}`}`,
        ];
  });
}

/**
 * The smallest text a card shows inside the board box, as drawn: its computed font size times the
 * scale the browser draws it at. The viewport zoom is that scale for the card's text; a label counter-
 * scales (it stays as large on screen as at zoom 1), so its drawn scale is read from its own box.
 */
function smallestTextOnScreen(root: HTMLElement, m: Messages): { size: number; of: string } {
  const board = edgesOf(
    within(root).getByRole("region", { name: m.business.board.label }).getBoundingClientRect(),
  );
  let smallest = { size: Infinity, of: "" };
  for (const node of root.querySelectorAll<HTMLElement>(".react-flow__node")) {
    for (const el of node.querySelectorAll<HTMLElement>("*")) {
      const holdsText = [...el.childNodes].some(
        (c) => c.nodeType === Node.TEXT_NODE && (c.textContent ?? "").trim() !== "",
      );
      if (!holdsText || el.offsetWidth === 0) continue;
      const style = getComputedStyle(el);
      if (style.visibility !== "visible" || style.display === "none" || style.opacity === "0") {
        continue;
      }
      const rect = el.getBoundingClientRect();
      const shown =
        rect.left >= board.left &&
        rect.right <= board.right &&
        rect.top >= board.top &&
        rect.bottom <= board.bottom;
      if (!shown) continue;
      const size = parseFloat(style.fontSize) * (rect.width / el.offsetWidth);
      if (size < smallest.size) {
        smallest = { size, of: `${node.getAttribute("data-id")}: "${textOf(el).slice(0, 24)}"` };
      }
    }
  }
  return smallest;
}

/**
 * Row 21 and design row P2: no card, with its label, overlaps another, and where two cards share any
 * x the lower one's label starts at least 8 world px (8 times the zoom on screen) under the upper
 * one's foot. Typed here from the spec. It reads the boxes of every node of the board, in view or not,
 * at the zoom the board is at; half a pixel of slack for the browser's rounding. Returns one line per
 * pair that breaks it.
 */
function cardsTooNear(root: HTMLElement): string[] {
  const zoom = zoomOf(root);
  const slack = 0.5;
  const cards = [...root.querySelectorAll<HTMLElement>(".react-flow__node")].map((node) => {
    const body = edgesOf(node.getBoundingClientRect());
    const label = node.querySelector(".ds-node__label");
    return {
      id: node.getAttribute("data-id") ?? "",
      body,
      withLabel: cardWithLabel(node),
      labelTop: label === null ? body.top : label.getBoundingClientRect().top,
    };
  });
  const found: string[] = [];
  for (const [i, a] of cards.entries()) {
    for (const b of cards.slice(i + 1)) {
      const across =
        Math.min(a.withLabel.right, b.withLabel.right) -
        Math.max(a.withLabel.left, b.withLabel.left);
      const down =
        Math.min(a.withLabel.bottom, b.withLabel.bottom) -
        Math.max(a.withLabel.top, b.withLabel.top);
      if (across > slack && down > slack) {
        found.push(
          `${a.id} and ${b.id} overlap by ${down.toFixed(1)} px down and ${across.toFixed(1)} px across`,
        );
        continue;
      }
      if (across <= slack) continue;
      const [upper, lower] = a.body.top <= b.body.top ? [a, b] : [b, a];
      const gap = lower.labelTop - upper.body.bottom;
      if (gap < 8 * zoom - slack) {
        found.push(
          `${lower.id}'s label is ${(gap / zoom).toFixed(1)} world px under ${upper.id}'s foot, under 8`,
        );
      }
    }
  }
  return found;
}

/** Design row P2: `cardsTooNear` finds no pair. */
const expectCardsApart = (root: HTMLElement) => expect(cardsTooNear(root)).toEqual([]);

/**
 * Design row W1 at 360 by 740: the framed card, with its label, starts 16 to 18 px under the board
 * box's top, and with `foot` its foot is at most 740 in the window.
 */
async function expectHeldAtTop(root: HTMLElement, m: Messages, id: string, foot: boolean) {
  const board = within(root)
    .getByRole("region", { name: m.business.board.label })
    .getBoundingClientRect();
  const card = cardWithLabel(nodeEl(root, id));
  const under = card.top - board.top;
  await expect(
    under,
    `${id} starts ${under.toFixed(1)} px under the board's top`,
  ).toBeGreaterThanOrEqual(16 - 0.5);
  await expect(
    under,
    `${id} starts ${under.toFixed(1)} px under the board's top`,
  ).toBeLessThanOrEqual(18 + 0.5);
  if (foot) {
    // The fixture note is the story's own line above the screen (the app has none): measure without it.
    const notes = [...root.querySelectorAll<HTMLElement>("[data-fixture-note]")];
    for (const note of notes) note.style.display = "none";
    try {
      const bottom = cardWithLabel(nodeEl(root, id)).bottom;
      await expect(
        bottom,
        `${id} ends at ${bottom.toFixed(1)} of a 740 px window`,
      ).toBeLessThanOrEqual(740);
    } finally {
      for (const note of notes) note.style.display = "";
    }
  }
}

/** What a first-view story checks beyond whole cards: the floor, the stacked pairs, the phone's held frame. */
interface FirstView {
  /** At 1440 no board text is under 10 px. */
  floor: boolean;
  /** `expectCardsApart` (design row P2) at every size. */
  apart: boolean;
  /** At 360 by 740 the framed card (D1 and X1: Colour) is held at the board's top; `foot` adds its foot in the window. */
  held?: { id: string; foot: boolean };
}

/** Row 21 at one window: the cards are whole or outside, and at 1440 no text is under 10 px. */
async function firstViewPlay(root: HTMLElement, m: Messages, check: FirstView, phone: boolean) {
  await boardReady(root);
  // The window has just been resized: the board frames itself again, so wait for that.
  await waitFor(() => expect(cutCards(root, m)).toEqual([]));
  await settled(root);
  await expect(cutCards(root, m)).toEqual([]);
  if (check.apart) await expectCardsApart(root);
  if (phone && check.held !== undefined) {
    await expectHeldAtTop(root, m, check.held.id, check.held.foot);
  }
  if (check.floor) {
    const text = smallestTextOnScreen(root, m);
    await expect(
      Math.round(text.size),
      `the smallest text on the board is ${text.size.toFixed(2)} px (${text.of})`,
    ).toBeGreaterThanOrEqual(10);
  }
}

/** Each state at 1440 by 900, 1280 by 800 and 360 by 740, as the row names them. */
async function firstViewAtEverySize(root: HTMLElement, m: Messages, check: FirstView) {
  await atWindow(1440, 900, () => firstViewPlay(root, m, check, false));
  await atWindow(1280, 800, () => firstViewPlay(root, m, { ...check, floor: false }, false));
  await atWindow(360, 740, () => firstViewPlay(root, m, { ...check, floor: false }, true));
}
const firstViewStory = (id: NextFixtureId, locale: Locale, check: Partial<FirstView> = {}) =>
  nextStory(id, locale, (root, m) =>
    firstViewAtEverySize(root, m, { floor: false, apart: false, ...check }),
  );
export const FirstViewN1: Story = firstViewStory("N1", "th", { floor: true, apart: true });
export const FirstViewN1English: Story = firstViewStory("N1", "en", { floor: true });
export const FirstViewN4: Story = firstViewStory("N4", "th");
export const FirstViewN9: Story = firstViewStory("N9", "th", { floor: true, apart: true });
export const FirstViewN9English: Story = firstViewStory("N9", "en", { floor: true, apart: true });
export const FirstViewD1: Story = firstViewStory("D1", "th", {
  floor: true,
  apart: true,
  held: { id: "color", foot: true },
});
export const FirstViewD1English: Story = firstViewStory("D1", "en", {
  floor: true,
  apart: true,
  held: { id: "color", foot: true },
});
export const FirstViewD2: Story = firstViewStory("D2", "th", { apart: true });
export const FirstViewD2English: Story = firstViewStory("D2", "en", { apart: true });
export const FirstViewX1: Story = firstViewStory("X1", "th", {
  apart: true,
  held: { id: "color", foot: false },
});
export const FirstViewX1English: Story = firstViewStory("X1", "en", {
  apart: true,
  held: { id: "color", foot: false },
});

// ----- ORV-355 (ORV-346 PR 2): the board's look, rows 22, 23 and 25, and the review items -----

/** The three stages and their nodes, typed here from design 5A.2, not read from the board's data. */
const STAGES = [
  { id: "told", nodes: ["situation", "competitive-frame", "business-core", "audience"] },
  {
    id: "strategy",
    nodes: ["positioning", "identity-frame", "architecture", "core-idea", "name"],
  },
  { id: "identity", nodes: ["color", "typography", "logo-type", "logo-mark"] },
] as const;

/** The stage names the spec's row 22 gives, in each language, typed here so a changed key fails. */
const STAGE_NAME = {
  th: { told: "สิ่งที่คุณเล่า", strategy: "กลยุทธ์แบรนด์", identity: "หน้าตาแบรนด์" },
  en: { told: "What you told us", strategy: "Brand strategy", identity: "Visual identity" },
} as const;

/** The screen on a view the story gives (the state host of `NextHost` takes a state id only). */
function ViewHost({ view, locale }: { view: BusinessView; locale: Locale }) {
  void locale;
  return (
    <BusinessBoardScreen
      access="ready"
      signInHref="/account"
      listHref="/business"
      guidebookHref={GUIDEBOOK_HREF}
      view={view}
      logo={{ sources: sourcesOf(view), onDraw: nextSpies.onDraw, onPick: nextSpies.onPick }}
    />
  );
}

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

/** Row 22: the three stage names over recessed grounds that hold their nodes (design 5A). */
async function stagesPlay(root: HTMLElement, locale: Locale) {
  await boardReady(root);
  const stages = [...root.querySelectorAll<HTMLElement>("[data-stage]")];
  await expect(stages.map((stage) => stage.dataset["stage"])).toEqual(STAGES.map((s) => s.id));
  for (const [index, want] of STAGES.entries()) {
    const stage = stages[index] as HTMLElement;
    const ground = stage.querySelector("[data-stage-ground]") as HTMLElement;
    const name = stage.querySelector("[data-stage-name]") as HTMLElement;
    // The number is the stage's place, the name is the catalog's word; they read as one line.
    await expect(textOf(name)).toBe(`0${index + 1}${STAGE_NAME[locale][want.id]}`);
    await expect(textOf(name.lastChild as Element)).toBe(STAGE_NAME[locale][want.id]);
    // Hidden from assistive technology, no pointer, under the cards and the edges.
    await expect(stage.getAttribute("aria-hidden")).toBe("true");
    await expect(getComputedStyle(ground).pointerEvents).toBe("none");
    await expect(getComputedStyle(ground).zIndex).toBe("-1");
    await expect(getComputedStyle(ground).backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
    const g = ground.getBoundingClientRect();
    // The name stands over the ground's top start corner.
    const at = name.getBoundingClientRect();
    await expect(Math.abs(at.left - g.left)).toBeLessThanOrEqual(0.5);
    await expect(at.bottom).toBeLessThanOrEqual(g.top + 0.5);
    for (const id of want.nodes) {
      const card = cardWithLabel(nodeEl(root, id));
      await expect(
        card.left >= g.left - 0.5 &&
          card.right <= g.right + 0.5 &&
          card.top >= g.top - 0.5 &&
          card.bottom <= g.bottom + 0.5,
        `${id} lies inside the ground of ${want.id}`,
      ).toBe(true);
    }
    // No node of another stage lies in this ground.
    for (const other of STAGES.filter((s) => s.id !== want.id)) {
      for (const id of other.nodes) {
        const card = edgesOf(nodeEl(root, id).getBoundingClientRect());
        await expect(
          card.right <= g.left ||
            card.left >= g.right ||
            card.bottom <= g.top ||
            card.top >= g.bottom,
          `${id} stays out of the ground of ${want.id}`,
        ).toBe(true);
      }
    }
  }
}
const stagesStory = (id: NextFixtureId, locale: Locale, mode: "light" | "dark" = "light") =>
  nextStory(id, locale, (root) => stagesPlay(root, locale), { mode });
export const StagesN1: Story = stagesStory("N1", "th");
export const StagesN1English: Story = stagesStory("N1", "en");
export const StagesD1: Story = stagesStory("D1", "th");
export const StagesD1EnglishDark: Story = stagesStory("D1", "en", "dark");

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
  // Colour is partly decided here: three segments filled, two empty slots (row P4).
  await expectStripReads(root, 3);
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
  const at = cells.map((c) => c.getBoundingClientRect());
  await expect(new Set(at.map((r) => Math.round(r.left))).size, "two columns").toBe(2);
  await expect(new Set(at.map((r) => Math.round(r.top))).size, "two rows").toBe(2);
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

// ----- review items of PR 309 (ORV-355: R-S3, S-N1, S-S4) -----

/** What the R-S3 host hands to the play: the way to give the screen another view, and how many it has been given. */
const refresh: { set: ((view: BusinessView) => void) | null } = { set: null };

/** The screen on a view the play can replace: the page's refresh, with no button of its own. */
function RefreshHost({ locale }: { locale: Locale }) {
  const [view, setView] = useState(() => nextStepView("N4", locale));
  const [given, setGiven] = useState(0);
  refresh.set = (next) => {
    setView(next);
    setGiven((n) => n + 1);
  };
  return (
    <div data-views-given={given}>
      <ViewHost view={view} locale={locale} />
    </div>
  );
}

const frames = (n: number) =>
  new Promise<void>((done) => {
    const tick = (left: number) =>
      left === 0 ? done() : requestAnimationFrame(() => tick(left - 1));
    tick(n);
  });

/**
 * R-S3: a refresh that hands over a structurally equal view keeps the person's own pan and zoom; a view
 * in another state frames again. The pan and zoom are set by a press on the dock's zoom control, a
 * change the first view never makes.
 */
async function keepsViewPlay(root: HTMLElement, locale: Locale) {
  await boardReady(root);
  const first = viewportOf(root);
  const zoomed = zoomOf(root);
  await userEvent.click(root.querySelector('[data-command="board.zoom-in"]') as HTMLElement);
  // The step animates for 150 ms: wait for the zoom it gives (1.2 times), not for a rest.
  // The last frame of the step is the one that gives the exact zoom, so it is waited for to the fifth digit.
  await waitFor(() => expect(zoomOf(root)).toBeCloseTo(zoomed * 1.2, 5));
  await settled(root);
  const own = viewportOf(root);
  await expect(own).not.toBe(first);
  const given = () =>
    Number(root.querySelector("[data-views-given]")?.getAttribute("data-views-given"));
  // The same state, a new object: the screen draws again, and the viewport stays where the person left it.
  (refresh.set as (view: BusinessView) => void)(nextStepView("N4", locale));
  await waitFor(() => expect(given()).toBe(1));
  await frames(6);
  await expect(viewportOf(root)).toBe(own);
  // Another state: the first view is found again.
  (refresh.set as (view: BusinessView) => void)(nextStepView("N5", locale));
  await waitFor(() => expect(given()).toBe(2));
  await waitFor(() => expect(viewportOf(root)).not.toBe(own));
  await settled(root);
  await expect(regionOf(root).getAttribute("data-next-state")).toBe("N5");
  await expect(cutCards(root, locale === "th" ? th : en)).toEqual([]);
}
const keepsViewStory = (locale: Locale): Story => ({
  decorators: locale === "en" ? [inEnglish] : [],
  render: () => (
    <Under profile="neutral" mode="light">
      <RefreshHost locale={locale} />
    </Under>
  ),
  play: ({ canvasElement }) => keepsViewPlay(canvasElement, locale),
});
export const KeepsViewN4: Story = keepsViewStory("th");
export const KeepsViewN4English: Story = keepsViewStory("en");

/** S-N1: the X headline breaks into an even shape at 312 px and keeps "Brand architecture." whole on a line. */
async function headlineShapePlay(root: HTMLElement, m: Messages) {
  await atWindow(360, 740, async () => {
    await boardReady(root);
    const headline = root.querySelector("[data-next-step-headline]") as HTMLElement;
    const { text, tops } = drawnLines(headline);
    // One string per line box, from the character tops.
    const lines: string[] = [];
    let last: number | null = null;
    for (const [i, top] of tops.entries()) {
      if (top !== null && top !== last) {
        last = top;
        lines.push("");
      }
      if (lines.length > 0) lines[lines.length - 1] += text[i] ?? "";
    }
    const shown = lines.map((l) => l.trim());
    await expect(shown.join(" ")).toBe(
      fill(m.business.next.stopped, { node: nodeTitle(m, "architecture") }),
    );
    await expect(shown, `the headline reads ${JSON.stringify(shown)}`).not.toEqual([
      "This version cannot go",
      "on from",
      "Brand architecture.",
    ]);
    await expect(shown).toContain(`${nodeTitle(m, "architecture")}.`);
  });
}
export const HeadlineShapeX1English: Story = nextStory("X1", "en", (root, m) =>
  headlineShapePlay(root, m),
);

/**
 * S-S4: with the stage grounds, the tiles and the values in, the wide first view of N4 and N12 at
 * 1440 by 900 stands at 0.8 or less, so the path shows rather than two cards in opposite corners.
 * The grounds' names bring N4 to 0.74 with no cap in code; the play keeps it from drifting back up.
 */
async function wideZoomPlay(root: HTMLElement) {
  await atWindow(1440, 900, async () => {
    await boardReady(root);
    await waitFor(() => expect(zoomOf(root)).toBeLessThanOrEqual(0.8));
    await settled(root);
    await expect(zoomOf(root)).toBeLessThanOrEqual(0.8);
  });
}
export const WideZoomN4: Story = nextStory("N4", "th", (root) => wideZoomPlay(root));
export const WideZoomN12: Story = nextStory("N12", "th", (root) => wideZoomPlay(root));

// ----- ORV-355 (ORV-346 PR 2): the viewer's pointer, the lead nodes' word, one press anywhere (rows 6, 7, 14, 26) -----

/** The words of the pointer's two lines, typed here from the spec's row 6 and the action each state names. */
const pointerBox = (dialog: HTMLElement) =>
  dialog.querySelector<HTMLElement>("[data-next-step-pointer]");

/**
 * The pointer sits under the scroll region, outside it, inside the dialog and inside the window, so it
 * is always in view (design 6).
 */
async function expectPointerInView(dialog: HTMLElement) {
  const pointer = pointerBox(dialog) as HTMLElement;
  const region = dialog.querySelector('[role="region"]') as HTMLElement;
  await expect(region.contains(pointer), "the pointer is outside the scroll region").toBe(false);
  const p = pointer.getBoundingClientRect();
  const r = region.getBoundingClientRect();
  const d = dialog.getBoundingClientRect();
  await expect(p.top, "under the scroll region").toBeGreaterThanOrEqual(r.bottom - 0.5);
  await expect(p.bottom, "inside the dialog's foot").toBeLessThanOrEqual(d.bottom + 0.5);
  await expect(p.left).toBeGreaterThanOrEqual(d.left - 0.5);
  await expect(p.right).toBeLessThanOrEqual(d.right + 0.5);
  // The fixture note is the story's own line above the screen (the app has none): measure without it.
  const notes = [...document.querySelectorAll<HTMLElement>("[data-fixture-note]")];
  for (const note of notes) note.style.display = "none";
  try {
    await expect(pointer.getBoundingClientRect().bottom, "inside the window").toBeLessThanOrEqual(
      window.innerHeight,
    );
  } finally {
    for (const note of notes) note.style.display = "";
  }
  await expect(p.height).toBeGreaterThan(0);
  // Measured 509 px in N4 and 537 in D1 at 360 by 740: the pointer leaves the view most of the dialog.
  await expect(r.height, `the scroll region keeps ${r.height} px`).toBeGreaterThanOrEqual(300);
}

/**
 * ORV-367 design 3, N4: the steps of the thirteen nodes. Twelve carry one control at the foot, "Next
 * step: Brand personality"; the named node's own step carries none, its action is in the body. The
 * control is primary only under a done step.
 */
async function pointerNPlay(root: HTMLElement, m: Messages) {
  await boardReady(root);
  const want = NEXT_NAMED["N4"];
  const named = nodeTitle(m, want.node);
  let shown = 0;
  for (const id of BOARD_NODES) {
    await userEvent.click(nodeEl(root, id));
    const dialog = await dialogNamed(nodeTitle(m, id));
    const pointer = pointerBox(dialog);
    if (id === want.node) {
      await expect(pointer, `${id}: the walk names this node, so no foot`).toBeNull();
      await expect(dialog.querySelector("[data-next-action]")).not.toBeNull();
    } else {
      shown++;
      await expect(pointer, `${id}: a foot`).not.toBeNull();
      const buttons = within(pointer as HTMLElement).getAllByRole("button");
      await expect(buttons.map(textOf)).toEqual([fill(m.business.next.inView, { node: named })]);
      await expect(buttons[0], id).toHaveAttribute(
        "data-variant",
        id === "positioning" ? "primary" : "secondary",
      );
      await expect(pointer?.querySelector("a")).toBeNull();
      await expectPointerInView(dialog);
    }
    await closeViewer(root, id);
  }
  await expect(shown).toBe(12);
}
const pointerNStory = (locale: Locale) =>
  nextStory("N4", locale, (root, m) => atBothSizes(() => pointerNPlay(root, m)));
export const PointerN4: Story = pointerNStory("th");
export const PointerN4English: Story = pointerNStory("en");

/** D1 and X1: in every one of the thirteen steps the foot is the guidebook link, and no button. */
async function pointerDPlay(root: HTMLElement, m: Messages, state: "D1" | "X1") {
  await boardReady(root);
  // The four business nodes before Positioning are outside the path, so never done.
  const outside = ["situation", "business-core", "audience", "competitive-frame"];
  for (const id of BOARD_NODES) {
    await userEvent.click(nodeEl(root, id));
    const dialog = await dialogNamed(nodeTitle(m, id));
    const pointer = pointerBox(dialog) as HTMLElement;
    await expect(pointer, `${id}: a foot`).not.toBeNull();
    const link = within(pointer).getByRole("link", { name: m.business.board.openGuidebook });
    await expect(link).toHaveAttribute("href", GUIDEBOOK_HREF);
    if (state === "D1") {
      await expect(link, id).toHaveAttribute(
        "data-variant",
        outside.includes(id) ? "secondary" : "primary",
      );
    }
    await expect(within(pointer).queryAllByRole("button")).toHaveLength(0);
    await expectPointerInView(dialog);
    await closeViewer(root, id);
  }
}
const pointerDStory = (id: "D1" | "X1", locale: Locale) =>
  nextStory(id, locale, (root, m) => atBothSizes(() => pointerDPlay(root, m, id)));
export const PointerD1: Story = pointerDStory("D1", "th");
export const PointerD1English: Story = pointerDStory("D1", "en");
export const PointerX1: Story = pointerDStory("X1", "th");

/** With no guidebook link a D state has no pointer: there is nothing for it to point to. */
export const PointerD1NoLink: Story = nextStory(
  "D1",
  "th",
  async (root, m) => {
    await boardReady(root);
    await userEvent.click(nodeEl(root, "name"));
    const dialog = await dialogNamed(nodeTitle(m, "name"));
    await expect(pointerBox(dialog)).toBeNull();
    await closeViewer(root, "name");
  },
  { guidebook: false },
);

/**
 * N4: from the Situation card the foot's button shows Brand personality in the same panel, focus on
 * its action; Escape closes it and focus goes to the card of the node that was shown (ORV-367 row 4).
 */
async function swapPlay(root: HTMLElement, m: Messages) {
  await boardReady(root);
  resetNextSpies();
  await userEvent.click(nodeEl(root, "situation"));
  const dialog = await dialogNamed(nodeTitle(m, "situation"));
  const button = within(pointerBox(dialog) as HTMLElement).getByRole("button", {
    name: fill(m.business.next.inView, { node: nodeTitle(m, "identity-frame") }),
  });
  await userEvent.click(button);
  await waitFor(() => expect(dialog).toHaveAccessibleName(nodeTitle(m, "identity-frame")));
  await expect(within(document.body).getAllByRole("dialog")).toEqual([dialog]);
  await expect(dialog.isConnected).toBe(true);
  const action = await waitFor(() => {
    const el = dialog.querySelector<HTMLElement>("[data-next-action]");
    expect(el).not.toBeNull();
    expect(document.activeElement).toBe(el);
    return el as HTMLElement;
  });
  await expect(textOf(action)).toBe(m.business.identity.describe);
  await expect(dialog.querySelector('[data-node="situation"]')).toBeNull();
  // The named node's own view holds no pointer.
  await expect(pointerBox(dialog)).toBeNull();
  await expectNoCalls();
  await userEvent.keyboard("{Escape}");
  await noDialog();
  await focusOn(root, "identity-frame");
}
export const PointerSwapN4: Story = nextStory("N4", "th", swapPlay);
export const PointerSwapN4English: Story = nextStory("N4", "en", swapPlay);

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

// ----- ORV-367: the step beside the board -----

const panelOf = () => document.querySelector<HTMLElement>("[data-step-panel]");
const selectedIds = (root: ParentNode) =>
  [...root.querySelectorAll<HTMLElement>(".react-flow__node.selected")].map((n) => n.dataset["id"]);
const commandOf = (root: ParentNode, id: string) =>
  root.querySelector<HTMLElement>(`[data-command="${id}"]`) as HTMLElement;

/** The card of the node is whole in the pane and above the dock (design B1 and B2). */
async function expectCardInFreePart(root: HTMLElement, id: string) {
  await settled(root);
  const card = cardWithLabel(nodeEl(root, id));
  const pane = (root.querySelector(".react-flow") as HTMLElement).getBoundingClientRect();
  const dock = root.querySelector(".react-flow__panel.bottom") as HTMLElement;
  await expect(card.left, `${id}: left`).toBeGreaterThanOrEqual(pane.left);
  await expect(card.right, `${id}: right`).toBeLessThanOrEqual(pane.right);
  await expect(card.top, `${id}: top`).toBeGreaterThanOrEqual(pane.top);
  await expect(card.bottom, `${id}: foot`).toBeLessThanOrEqual(dock.getBoundingClientRect().top);
}
const describeButton = (m: Messages) =>
  within(panelOf() as HTMLElement).getByRole("button", { name: m.business.identity.describe });
const personField = () => document.querySelector("[data-editor] textarea") as HTMLTextAreaElement;
const TYPED = "A quiet corner shop";
const forgetWidth = () => localStorage.removeItem("ds-resizable:business-step-panel");
const atSide = (play: () => Promise<void>) => {
  forgetWidth();
  return atWindow(1280, 800, play);
};

/** Typed text stays when another node is pressed, and the board stays the person's to move. */
async function panelSwapPlay(root: HTMLElement, m: Messages) {
  await boardReady(root);
  await userEvent.click(controlOf(root));
  await dialogNamed(nodeTitle(m, "identity-frame"));
  await expect(panelOf()).not.toHaveAttribute("aria-modal");
  await expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1);
  await expectCardInFreePart(root, "identity-frame");
  await expect(selectedIds(root)).toEqual(["identity-frame"]);
  await userEvent.click(describeButton(m));
  await userEvent.click(personField());
  await userEvent.paste(TYPED);
  await expect(nodeEl(root, "identity-frame").querySelector("[data-unsaved]")).toBeNull();
  // Zooming the board leaves the panel as it is; so does a press on empty board.
  const zoom = zoomOf(root);
  await userEvent.click(commandOf(root, "board.zoom-in"));
  await waitFor(() => expect(zoomOf(root)).toBeGreaterThan(zoom));
  await userEvent.click(root.querySelector(".react-flow__pane") as HTMLElement);
  await expect(panelOf()).toHaveAccessibleName(nodeTitle(m, "identity-frame"));
  await expect(selectedIds(root)).toEqual(["identity-frame"]);
  // Another node: the panel changes, the first one's card says its text is not saved.
  await userEvent.click(commandOf(root, "board.zoom-to-fit"));
  await settled(root);
  await userEvent.click(nodeEl(root, "positioning"));
  await dialogNamed(nodeTitle(m, "positioning"));
  await expect(selectedIds(root)).toEqual(["positioning"]);
  const note = nodeEl(root, "identity-frame").querySelector("[data-unsaved]") as HTMLElement;
  await expect(textOf(note)).toBe(m.business.panel.unsavedCard);
  // The list says so too.
  await userEvent.click(panelOf()?.querySelector("[data-step-close]") as HTMLElement);
  await noDialog();
  await focusOn(root, "positioning");
  const row = root.querySelector('[data-path-node="identity-frame"] .ds-row__end') as HTMLElement;
  await expect(textOf(row)).toBe(m.business.panel.unsavedRail);
  await userEvent.click(root.querySelector('[data-path-node="identity-frame"]') as HTMLElement);
  await dialogNamed(nodeTitle(m, "identity-frame"));
  await expect(personField().value).toBe(TYPED);
  // Cancel clears it.
  await userEvent.click(panelOf()?.querySelector('[data-choice="cancel"]') as HTMLElement);
  await userEvent.click(panelOf()?.querySelector("[data-step-close]") as HTMLElement);
  await noDialog();
  await expect(nodeEl(root, "identity-frame").querySelector("[data-unsaved]")).toBeNull();
}
export const PanelKeepsText: Story = nextStory("N4", "th", (root, m) =>
  atSide(() => panelSwapPlay(root, m)),
);
export const PanelKeepsTextEnglish: Story = nextStory("N4", "en", (root, m) =>
  atSide(() => panelSwapPlay(root, m)),
);

/** Head, body, foot, handle, board by Tab; Escape closes from the panel and from the board. */
async function panelKeysPlay(root: HTMLElement, m: Messages) {
  await boardReady(root);
  nodeEl(root, "positioning").focus({ preventScroll: true });
  await userEvent.keyboard("{Enter}");
  const panel = await dialogNamed(nodeTitle(m, "positioning"));
  const region = within(panel).getByRole("region", { name: nodeTitle(m, "positioning") });
  await waitFor(() => expect(document.activeElement).toBe(region));
  await userEvent.tab({ shift: true });
  await expect(document.activeElement).toBe(panel.querySelector("[data-step-close]"));
  const handle = root.querySelector('[role="separator"]') as HTMLElement;
  const foot = panel.querySelector("[data-next-pointer-open]") as HTMLElement;
  const stops: Element[] = [];
  for (let presses = 0; presses < 40; presses++) {
    await userEvent.tab();
    const active = document.activeElement as HTMLElement;
    stops.push(active);
    if (active.closest(".react-flow__node")) break;
  }
  await expect(stops.indexOf(region)).toBeGreaterThanOrEqual(0);
  await expect(stops.indexOf(foot)).toBeGreaterThan(stops.indexOf(region));
  await expect(stops.indexOf(handle)).toBeGreaterThan(stops.indexOf(foot));
  await expect(stops.at(-1)?.closest(".react-flow__node")).not.toBeNull();
  // An input method that is composing keeps its Escape.
  stops
    .at(-1)
    ?.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true, isComposing: true }),
    );
  await expect(panelOf()).not.toBeNull();
  // From the board.
  await userEvent.keyboard("{Escape}");
  await noDialog();
  await focusOn(root, "positioning");
  // From the panel.
  await userEvent.keyboard("{Enter}");
  await dialogNamed(nodeTitle(m, "positioning"));
  await userEvent.keyboard("{Escape}");
  await noDialog();
  await focusOn(root, "positioning");
}
export const PanelKeyboard: Story = nextStory("N4", "th", (root, m) =>
  atSide(() => panelKeysPlay(root, m)),
);

/** Beside the board from a 1024 window, in the viewer under it, and the handle's bounds. */
async function panelWidthsPlay(root: HTMLElement, m: Messages) {
  forgetWidth();
  const width = () => Math.round((panelOf() as HTMLElement).getBoundingClientRect().width);
  await atWindow(1024, 800, async () => {
    await boardReady(root);
    await userEvent.click(controlOf(root));
    await dialogNamed(nodeTitle(m, "identity-frame"));
    await waitFor(() => expect(width()).toBe(400));
    const board = within(root).getByRole("region", { name: m.business.board.label });
    await expect(board.getBoundingClientRect().width).toBeGreaterThanOrEqual(552 - 0.5);
    await userEvent.click(describeButton(m));
    await userEvent.click(personField());
    await userEvent.paste(TYPED);
  });
  // One pixel under it, the same step covers the board and keeps the text.
  await atWindow(1023, 800, async () => {
    await waitFor(() => expect(panelOf()).toBeNull());
    const dialog = await dialogNamed(nodeTitle(m, "identity-frame"));
    await expect(dialog.matches('.ds-dialog[data-size="viewer"]')).toBe(true);
    await expect(personField().value).toBe(TYPED);
    await userEvent.click(within(dialog).getByRole("button", { name: m.business.panel.back }));
    await noDialog();
    await focusOn(root, "identity-frame");
    await userEvent.keyboard("{Enter}");
    await dialogNamed(nodeTitle(m, "identity-frame"));
  });
  await atWindow(1600, 900, async () => {
    await waitFor(() => expect(panelOf()).not.toBeNull());
    await expect(personField().value).toBe(TYPED);
    const handle = root.querySelector('[role="separator"]') as HTMLElement;
    handle.focus();
    await userEvent.keyboard("{End}");
    await waitFor(() => expect(width()).toBe(640));
    await userEvent.keyboard("{Home}");
    await waitFor(() => expect(width()).toBe(400));
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(width()).toBe(416));
    await expect(localStorage.getItem("ds-resizable:business-step-panel")).toContain("416");
  });
}
export const PanelWidths: Story = nextStory("N4", "th", panelWidthsPlay);

/**
 * Escape in the picture viewer closes the viewer alone and gives focus back to the picture; the
 * step stays open, beside the board and in the dialog that covers it (design section 7, row 6).
 */
async function panelViewerPlay(root: HTMLElement, m: Messages) {
  const viewers = () => [...document.querySelectorAll('.ds-dialog[data-size="viewer"]')];
  const escapeViewer = async (open: number) => {
    const picture = await waitFor(() => {
      const found = document.querySelector<HTMLElement>("[data-enlarge]");
      expect(found).not.toBeNull();
      return found as HTMLElement;
    });
    await expect(picture).toHaveAccessibleName(fill(m.business.panel.enlarge, { n: "1" }));
    await userEvent.click(picture);
    await waitFor(() => expect(viewers()).toHaveLength(open + 1));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(viewers()).toHaveLength(open));
    await waitFor(() => expect(document.activeElement).toBe(picture));
    await dialogNamed(nodeTitle(m, "logo-mark"));
  };
  forgetWidth();
  await atWindow(1280, 800, async () => {
    await boardReady(root);
    await userEvent.click(controlOf(root));
    await dialogNamed(nodeTitle(m, "logo-mark"));
    // The pictures on the board's card are not buttons: the card is the control.
    await expect(nodeEl(root, "logo-mark").querySelectorAll("[data-enlarge]")).toHaveLength(0);
    await escapeViewer(0);
    await expect(panelOf()).not.toBeNull();
  });
  await atWindow(360, 800, async () => {
    await waitFor(() => expect(panelOf()).toBeNull());
    await dialogNamed(nodeTitle(m, "logo-mark"));
    await escapeViewer(1);
  });
}
export const PanelPictureViewer: Story = nextStory("N10", "th", panelViewerPlay);

/** An agreed statement's plane is the only emphasis plane while its step is open (design 1). */
export const PanelOneEmphasis: Story = {
  render: hosted("th", POSITIONING_VIEWS.th.agreed),
  play: ({ canvasElement }) =>
    atSide(async () => {
      await boardReady(canvasElement);
      await userEvent.click(nodeEl(canvasElement, "positioning"));
      await dialogNamed(nodeTitle(th, "positioning"));
      await expect(
        canvasElement.querySelectorAll('.ds-card[data-variant="emphasis"]'),
      ).toHaveLength(1);
      await expect(emphasisFindingsInDocument(canvasElement)).toEqual([]);
    }),
};

/** A save that lands while the person is on another step leaves no editor behind (design 5). */
const landing = fn<() => Promise<void>>();
function LandingHost() {
  const [view, setView] = useState(() => nextStepView("N4", "th"));
  const [pending, setPending] = useState<"saving" | null>(null);
  return (
    <BusinessBoardScreen
      access="ready"
      signInHref="/account"
      listHref="/business"
      view={view}
      foundation={{
        pending,
        onEnter: () => {
          setPending("saving");
          void landing().then(() => {
            setView(nextStepView("N5", "th"));
            setPending(null);
          });
        },
      }}
    />
  );
}
export const PanelSavedElsewhere: Story = {
  render: () => <LandingHost />,
  play: ({ canvasElement }) =>
    atSide(async () => {
      let finish: () => void = () => {};
      landing.mockImplementation(() => new Promise<void>((done) => (finish = done)));
      await boardReady(canvasElement);
      await userEvent.click(controlOf(canvasElement));
      await dialogNamed(nodeTitle(th, "identity-frame"));
      await userEvent.click(describeButton(th));
      for (const axis of PERSONALITY_AXES) {
        const scale = panelOf()?.querySelector(`[data-scale="${axis}"]`) as HTMLElement;
        await userEvent.click(scale.querySelectorAll<HTMLElement>('[role="radio"]')[2] as Element);
      }
      await userEvent.click(panelOf()?.querySelector('[data-choice="save"]') as HTMLElement);
      await userEvent.click(commandOf(canvasElement, "board.zoom-to-fit"));
      await settled(canvasElement);
      await userEvent.click(nodeEl(canvasElement, "positioning"));
      await dialogNamed(nodeTitle(th, "positioning"));
      const note = () => nodeEl(canvasElement, "identity-frame").querySelector("[data-unsaved]");
      await expect(note()).not.toBeNull();
      finish();
      await waitFor(() => expect(note()).toBeNull());
      await userEvent.click(nodeEl(canvasElement, "identity-frame"));
      const own = await dialogNamed(nodeTitle(th, "identity-frame"));
      await expect(own.querySelector("[data-editor]")).toBeNull();
    }),
};

/** A save that fails while the person is on another step (design 5). */
const failing = fn<() => Promise<void>>();
function FailingHost() {
  const [view] = useState(() => nextStepView("N4", "th"));
  const [pending, setPending] = useState<"saving" | null>(null);
  const [outcomes, setOutcomes] = useState<BoardFoundationControls["outcomes"]>({});
  return (
    <BusinessBoardScreen
      access="ready"
      signInHref="/account"
      listHref="/business"
      view={view}
      foundation={{
        pending,
        outcomes,
        onEnter: (_entry, from) => {
          setPending("saving");
          void failing().then(() => {
            setOutcomes({ [from]: { failure: RATE_LIMITED.th } });
            setPending(null);
          });
        },
        onDismiss: () => setOutcomes({}),
      }}
    />
  );
}
export const PanelFailedElsewhere: Story = {
  render: () => <FailingHost />,
  play: ({ canvasElement }) =>
    atSide(async () => {
      let finish: () => void = () => {};
      failing.mockImplementation(() => new Promise<void>((done) => (finish = done)));
      await boardReady(canvasElement);
      await userEvent.click(controlOf(canvasElement));
      await dialogNamed(nodeTitle(th, "identity-frame"));
      await userEvent.click(describeButton(th));
      for (const axis of PERSONALITY_AXES) {
        const scale = panelOf()?.querySelector(`[data-scale="${axis}"]`) as HTMLElement;
        await userEvent.click(scale.querySelectorAll<HTMLElement>('[role="radio"]')[2] as Element);
      }
      await userEvent.click(personField());
      await userEvent.paste(TYPED);
      await userEvent.click(panelOf()?.querySelector('[data-choice="save"]') as HTMLElement);
      // Another step while it runs: its save is inert and not loading.
      await userEvent.click(commandOf(canvasElement, "board.zoom-to-fit"));
      await settled(canvasElement);
      await userEvent.click(nodeEl(canvasElement, "architecture"));
      const other = await dialogNamed(nodeTitle(th, "architecture"));
      const save = other.querySelector('[data-choice="save"]') as HTMLElement;
      await expect(save).toHaveAttribute("aria-disabled", "true");
      await expect(save).not.toHaveAttribute("data-loading");
      finish();
      await waitFor(() => expect(save).not.toHaveAttribute("aria-disabled"));
      await expect(textOf(other)).not.toContain(RATE_LIMITED.th);
      await expect(
        nodeEl(canvasElement, "identity-frame").querySelector("[data-unsaved]"),
      ).not.toBeNull();
      await userEvent.click(nodeEl(canvasElement, "identity-frame"));
      const own = await dialogNamed(nodeTitle(th, "identity-frame"));
      await expect(textOf(own)).toContain(RATE_LIMITED.th);
      await expect(personField().value).toBe(TYPED);
    }),
};

// ----- ORV-367 sign-off F1 to F3: what the person has to read is in view -----

const openDialog = (m: Messages, id: BusinessNodeId | FoundationNodeId) =>
  dialogNamed(nodeTitle(m, id));
const regionIn = (dialog: ParentNode) => dialog.querySelector('[role="region"]') as HTMLElement;
/** The whole box of `el` stands inside the body's scroll region and above the window's lower edge. */
async function expectInBody(dialog: ParentNode, el: () => Element, what: string) {
  await waitFor(() => {
    const box = regionIn(dialog).getBoundingClientRect();
    const at = el().getBoundingClientRect();
    expect(at.height, `${what}: drawn`).toBeGreaterThan(0);
    expect(at.top, `${what}: top`).toBeGreaterThanOrEqual(box.top - 1);
    expect(at.bottom, `${what}: foot`).toBeLessThanOrEqual(box.bottom + 1);
    expect(at.bottom, `${what}: window`).toBeLessThanOrEqual(window.innerHeight + 1);
  });
}
/** The alert that says something: the empty ones are mounted all the time. */
const saidAlert = (dialog: ParentNode) => () => {
  const said = [...dialog.querySelectorAll('[role="alert"]')].find((el) => textOf(el) !== "");
  expect(said, "a failure line").toBeDefined();
  return said as Element;
};
const closeStep = async () => {
  await userEvent.keyboard("{Escape}");
  await noDialog();
};

/** F1: opened from the next step, the option the focused button agrees to is read from its top. */
const subjectAt = (width: number, height: number, m: Messages, root: HTMLElement) =>
  atWindow(width, height, async () => {
    await userEvent.click(controlOf(root));
    const dialog = await openDialog(m, "positioning");
    const action = () => dialog.querySelector("[data-next-action]") as HTMLElement;
    await focusedIs(action());
    const option = action().closest("li") as HTMLElement;
    const statement = () => option.querySelector("[data-option-statement]") as Element;
    await expectInBody(dialog, () => option.querySelector("h4") as Element, "option name");
    await expectInBody(dialog, statement, "statement");
    // Where the option is taller than the body its top wins: the body starts at the name.
    const top = () => (option.querySelector("h4") as Element).getBoundingClientRect().top;
    const body = regionIn(dialog).getBoundingClientRect();
    if (action().getBoundingClientRect().bottom - top() <= body.height)
      await expectInBody(dialog, action, "button");
    else await expect(Math.abs(top() - body.top)).toBeLessThanOrEqual(1);
    await closeStep();
  });
async function subjectPlay(root: HTMLElement, m: Messages) {
  forgetWidth();
  await boardReady(root);
  await subjectAt(1280, 800, m, root);
  await subjectAt(360, 640, m, root);
}
// In English alone: its statement and quotes are the longer ones, and every second a play holds the
// window is one another file's play waits for.
export const NextStepShowsOptionEnglish: Story = nextStory("N3", "en", subjectPlay);

/**
 * F2 and F5: a failed save, pick or agree of Positioning is read where it happens, with the pressed
 * button, focus left on it. A drafted option's line stands in that option's own tile.
 */
export const PositioningFailureInView: Story = {
  parameters: { fixtureDrafts: true },
  render: hosted("th", POSITIONING_VIEWS.th.drafted),
  play: async ({ canvasElement }) => {
    stubSaves();
    choose.mockImplementation(async () => ({ ok: false, failure: RATE_LIMITED.th }));
    forgetWidth();
    await boardReady(canvasElement);
    for (const [width, height, cases] of [
      [1280, 800, ["pick", "edit"]],
      [1024, 768, ["own", "pick", "edit"]],
      // Too short for the column's least height: the body's foot is under the window's edge.
      [1024, 700, ["pick"]],
      [360, 640, ["own", "pick", "edit"]],
    ] as const) {
      await atWindow(width, height, async () => {
        for (const kind of cases) {
          await userEvent.click(controlOf(canvasElement));
          const dialog = await openDialog(th, "positioning");
          let button: HTMLElement;
          if (kind === "pick") button = choiceButton(dialog, "pick", 1);
          else {
            await userEvent.click(
              kind === "own" ? choiceButton(dialog, "writeOwn") : choiceButton(dialog, "edit", 1),
            );
            if (kind === "own") await userEvent.paste(TYPED);
            button = choiceButton(dialog, "save");
          }
          await userEvent.click(button);
          await waitFor(() => saidAlert(dialog)());
          const what = `${kind} ${width}`;
          await expectInBody(dialog, saidAlert(dialog), `failure ${what}`);
          await expectInBody(dialog, () => button, `button ${what}`);
          await expect(document.activeElement).toBe(button);
          await expect(window.scrollX).toBe(0);
          await expect(dialog.querySelectorAll("[data-step-failure]")).toHaveLength(1);
          await expect(saidAlert(dialog)().closest('li[data-option="1"]') === null).toBe(
            kind === "own",
          );
          // An open editor keeps its text past a close, so it is cancelled first.
          if (kind !== "pick") await userEvent.click(choiceButton(dialog, "cancel"));
          await closeStep();
        }
      });
    }
    // Left for another step and come back to: the focused button is the one that failed.
    await atWindow(1280, 800, async () => {
      await userEvent.click(controlOf(canvasElement));
      const dialog = await openDialog(th, "positioning");
      await userEvent.click(choiceButton(dialog, "pick", 2));
      await waitFor(() => saidAlert(dialog)());
      await userEvent.click(nodeEl(canvasElement, "situation"));
      const other = await openDialog(th, "situation");
      await userEvent.click(other.querySelector("[data-next-pointer-open]") as HTMLElement);
      const again = await openDialog(th, "positioning");
      await focusedIs(choiceButton(again, "pick", 2));
      await expectInBody(again, saidAlert(again), "come back: failure");
      await expectInBody(again, () => choiceButton(again, "pick", 2), "come back: button");
      await closeStep();
    });
  },
};

/**
 * R5 (design 7): back in a step where a failed save still stands, the focus is never on a control out
 * of view, so no Enter agrees to an option the person cannot see. Here the line is at the foot and the
 * step's action is the first option's button at the top: the body takes the focus.
 */
async function positioningReopened(root: HTMLElement, m: Messages, lang: Lang) {
  stubSaves();
  forgetWidth();
  await boardReady(root);
  const failed = { ok: false, failure: RATE_LIMITED[lang] } as const;
  let finish: () => void = () => {};
  const expectKept = async (dialog: HTMLElement, what: string) => {
    await waitFor(() => saidAlert(dialog)());
    await expectInBody(dialog, saidAlert(dialog), `${what}: failure`);
    await waitFor(() => expect(document.activeElement, what).toBe(regionIn(dialog)));
    const sent = choose.mock.calls.length;
    await userEvent.keyboard("{Enter}");
    await expect(choose.mock.calls.length, `${what}: Enter sends nothing`).toBe(sent);
  };
  const press = async (dialog: HTMLElement, kind: "own" | "skip") => {
    if (kind === "skip") return userEvent.click(choiceButton(dialog, "skip"));
    if (dialog.querySelector('[data-choice="save"]') === null) {
      await userEvent.click(choiceButton(dialog, "writeOwn"));
      await userEvent.paste(TYPED);
    }
    await userEvent.click(choiceButton(dialog, "save"));
  };
  const leave = async (dialog: HTMLElement, kind: "own" | "skip") => {
    if (kind === "own") await userEvent.click(choiceButton(dialog, "cancel"));
    await closeStep();
  };
  for (const [width, height, cases] of [
    [
      1280,
      800,
      [
        ["own", "next"],
        ["skip", "next"],
        ["own", "list"],
      ],
    ],
    // The dialog, with the list beside the board and without it.
    [960, 768, [["own", "list"]]],
    [360, 640, [["own", "next"]]],
  ] as const) {
    await atWindow(width, height, async () => {
      for (const [kind, from] of cases) {
        // The save fails while the step is closed.
        choose.mockImplementationOnce(
          () => new Promise<StubResult>((done) => (finish = () => done(failed))),
        );
        await userEvent.click(controlOf(root));
        await press(await openDialog(m, "positioning"), kind);
        await closeStep();
        finish();
        await userEvent.click(
          from === "next"
            ? controlOf(root)
            : (root.querySelector('[data-path-node="positioning"]') as HTMLElement),
        );
        const again = await openDialog(m, "positioning");
        await expectKept(again, `${kind} by ${from} ${width}`);
        await leave(again, kind);
      }
    });
  }
  // The panel: the failure is in view, another node is looked at, and "next step" leads back.
  await atWindow(1280, 800, async () => {
    choose.mockImplementationOnce(async () => failed);
    await userEvent.click(controlOf(root));
    const dialog = await openDialog(m, "positioning");
    await press(dialog, "own");
    await waitFor(() => saidAlert(dialog)());
    await userEvent.click(nodeEl(root, "situation"));
    const other = await openDialog(m, "situation");
    await userEvent.click(other.querySelector("[data-next-pointer-open]") as HTMLElement);
    const again = await openDialog(m, "positioning");
    await expectKept(again, "own by another node");
    await leave(again, "own");
  });
}
export const PositioningFailureReopened: Story = {
  parameters: { fixtureDrafts: true },
  render: hosted("th", POSITIONING_VIEWS.th.drafted),
  play: ({ canvasElement }) => positioningReopened(canvasElement, th, "th"),
};
export const PositioningFailureReopenedEnglish: Story = {
  parameters: { fixtureDrafts: true },
  decorators: [inEnglish],
  render: hosted("en", POSITIONING_VIEWS.en.drafted),
  play: ({ canvasElement }) => positioningReopened(canvasElement, en, "en"),
};

/** F2: a foundation step's failure, when it arrives and when its step is opened again. */
export const FoundationFailureInView: Story = {
  render: () => <FailingHost />,
  play: async ({ canvasElement }) => {
    let finish: () => void = () => {};
    failing.mockImplementation(() => new Promise<void>((done) => (finish = done)));
    forgetWidth();
    await boardReady(canvasElement);
    const save = async () => {
      await userEvent.click(controlOf(canvasElement));
      const dialog = await openDialog(th, "identity-frame");
      if (dialog.querySelector("[data-editor]") === null)
        await userEvent.click(
          within(dialog).getByRole("button", { name: th.business.identity.describe }),
        );
      for (const axis of PERSONALITY_AXES) {
        const scale = dialog.querySelector(`[data-scale="${axis}"]`) as HTMLElement;
        await userEvent.click(scale.querySelectorAll<HTMLElement>('[role="radio"]')[2] as Element);
      }
      const button = choiceButton(dialog, "save");
      await userEvent.click(button);
      return { dialog, button };
    };
    for (const [width, height] of [
      [1024, 768],
      [360, 640],
    ] as const) {
      await atWindow(width, height, async () => {
        const { dialog, button } = await save();
        finish();
        await waitFor(() => saidAlert(dialog)());
        await expectInBody(dialog, saidAlert(dialog), `arrival ${width}`);
        await expectInBody(dialog, () => button, `arrival button ${width}`);
        await expect(document.activeElement).toBe(button);
        await closeStep();
        // The same, landing while the step is closed.
        await save();
        await closeStep();
        finish();
        await waitFor(() =>
          expect(
            nodeEl(canvasElement, "identity-frame").querySelector("[data-unsaved]"),
          ).not.toBeNull(),
        );
        await userEvent.click(controlOf(canvasElement));
        const again = await openDialog(th, "identity-frame");
        await waitFor(() => saidAlert(again)());
        // The save is over before the step is read.
        await waitFor(() =>
          expect(choiceButton(again, "save")).not.toHaveAttribute("data-loading"),
        );
        await expectInBody(again, saidAlert(again), `reopened ${width}`);
        await expectInBody(again, () => choiceButton(again, "save"), `reopened button ${width}`);
        await userEvent.click(choiceButton(again, "cancel"));
        await closeStep();
      });
    }
  },
};

/**
 * ORV-373: the steps of the brand draft under ORV-367's rule (design 5.1). A stopped draft, a failed
 * pick or edit of a drafted core idea and a failed save in the three editors are read beside what
 * failed, with the pressed button and the whole line in view.
 */
const entered = fn();
function FailingSteps({
  given,
  drafted,
  read = false,
  locale = "th",
}: {
  given: boolean;
  drafted: boolean;
  /** AI read the form: the board says so in its header. */
  read?: boolean;
  locale?: Locale;
}) {
  const [view] = useState(() => {
    const built = foundationProject(
      locale,
      "agreed",
      // With the three steps before it answered, the core idea is the next step.
      given
        ? [givenEntry(PERSONALITY_ANSWERS[locale]), answeredEntry(false), nameEntry("Kaew")]
        : [],
      undefined,
      drafted ? BRAND_DRAFTS[locale] : undefined,
    );
    return read ? { ...built, reading: THAI_READ_VIEW.reading } : built;
  });
  const [outcomes, setOutcomes] = useState<BoardFoundationControls["outcomes"]>({});
  const screen = (
    <BusinessBoardScreen
      access="ready"
      signInHref="/account"
      listHref="/business"
      view={view}
      foundation={{
        pending: null,
        outcomes,
        onDraft: (from) => setOutcomes({ [from]: { stopped: true } }),
        onEnter: (entry, from) => {
          entered(entry);
          setOutcomes({ [from]: { failure: RATE_LIMITED[locale] } });
        },
        onDismiss: () => setOutcomes({}),
      }}
    />
  );
  return locale === "th" ? screen : <LocaleProvider locale="en">{screen}</LocaleProvider>;
}
const SIZES = [
  [1280, 800],
  [1024, 768],
  [360, 640],
] as const;
const saidLine = (dialog: ParentNode) => () => {
  const line = dialog.querySelector("[data-step-failure]");
  expect(line, "a failure line").not.toBeNull();
  return line as Element;
};
/** The one line and the button it answers are whole in the body, and focus stays on the button. */
async function expectBeside(dialog: HTMLElement, button: HTMLElement, what: string) {
  await waitFor(() => expect(dialog.querySelector("[data-step-failure]"), what).not.toBeNull());
  await expectInBody(dialog, saidLine(dialog), `line ${what}`);
  await expectInBody(dialog, () => button, `button ${what}`);
  await expect(document.activeElement, what).toBe(button);
  await expect(dialog.querySelectorAll("[data-step-failure]"), what).toHaveLength(1);
}

const stoppedStepPlay =
  (id: "identity-frame" | "core-idea") =>
  async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    forgetWidth();
    await boardReady(canvasElement);
    for (const [width, height] of SIZES) {
      await atWindow(width, height, async () => {
        await userEvent.click(nodeEl(canvasElement, id));
        const dialog = await openDialog(th, id);
        const button = choiceButton(dialog, "draft");
        await userEvent.click(button);
        await expectBeside(dialog, button, `${id} draft ${width}`);
        await closeStep();
      });
    }
  };
export const DraftStoppedInView: Story = {
  render: () => <FailingSteps given={false} drafted={false} />,
  play: stoppedStepPlay("identity-frame"),
};
export const CoreIdeaDraftStoppedInView: Story = {
  render: () => <FailingSteps given drafted={false} />,
  play: stoppedStepPlay("core-idea"),
};

/**
 * ORV-373 R13: after a stopped draft the person's own form opens at its first question, with the
 * focused field in view and the old line gone, by mouse and by key.
 */
const ownAfterStop = (id: "identity-frame" | "core-idea", locale: Locale): Story => {
  const m = locale === "th" ? th : en;
  return {
    render: () => <FailingSteps given={id === "core-idea"} drafted={false} locale={locale} />,
    play: async ({ canvasElement }) => {
      forgetWidth();
      await boardReady(canvasElement);
      for (const [width, height] of SIZES) {
        await atWindow(width, height, async () => {
          for (const by of ["mouse", "key"] as const) {
            const what = `${id} ${by} ${width}`;
            await userEvent.click(nodeEl(canvasElement, id));
            const dialog = await openDialog(m, id);
            await userEvent.click(choiceButton(dialog, "draft"));
            await waitFor(() => saidLine(dialog)());
            const opener = choiceButton(dialog, id === "core-idea" ? "writeOwn" : "describe");
            if (by === "mouse") await userEvent.click(opener);
            else {
              opener.focus();
              await userEvent.keyboard("{Enter}");
            }
            const first = () =>
              dialog.querySelector("[data-editor] textarea") as HTMLTextAreaElement;
            await waitFor(() => expect(document.activeElement, what).toBe(first()));
            await expectInBody(dialog, first, `field ${what}`);
            await expectInBody(dialog, () => first().labels[0] as Element, `question ${what}`);
            await expect(dialog.querySelectorAll("[data-step-failure]"), what).toHaveLength(0);
            await userEvent.click(choiceButton(dialog, "cancel"));
            await closeStep();
          }
        });
      }
    },
  };
};
export const OwnPersonalityAfterStop: Story = ownAfterStop("identity-frame", "th");
export const OwnPersonalityAfterStopEnglish: Story = ownAfterStop("identity-frame", "en");
export const OwnCoreIdeaAfterStop: Story = ownAfterStop("core-idea", "th");
export const OwnCoreIdeaAfterStopEnglish: Story = ownAfterStop("core-idea", "en");

/** A project whose core idea is drafted; a pick is stored, as the page would build it again. */
function PickingHost({ locale }: { locale: Locale }) {
  const [saved, setSaved] = useState<ReturnType<typeof entryOf>[]>([]);
  const view = foundationProject(
    locale,
    "agreed",
    [givenEntry(PERSONALITY_ANSWERS[locale]), answeredEntry(false), nameEntry("Kaew"), ...saved],
    undefined,
    BRAND_DRAFTS[locale],
  );
  const screen = (
    <BusinessBoardScreen
      access="ready"
      signInHref="/account"
      listHref="/business"
      view={view}
      foundation={{
        pending: null,
        onEnter: (entry) => setSaved([entryOf(entry)]),
        onDismiss: () => {},
      }}
    />
  );
  return locale === "th" ? screen : <LocaleProvider locale="en">{screen}</LocaleProvider>;
}

/**
 * ORV-373 F11: while an editor is open in a step there is no "Next step" under it, so Save is the
 * button in view and nothing leaves without saving. Cancel brings the foot back.
 */
const editingHasNoFoot = (locale: Locale): Story => {
  const m = locale === "th" ? th : en;
  return {
    render: () => <PickingHost locale={locale} />,
    play: async ({ canvasElement }) => {
      forgetWidth();
      await boardReady(canvasElement);
      await atWindow(1280, 800, async () => {
        for (const id of ["core-idea", "identity-frame"] as const) {
          await userEvent.click(nodeEl(canvasElement, id));
          const dialog = await openDialog(m, id);
          const foot = () => dialog.querySelector("[data-next-pointer-open]");
          if (id === "core-idea") await userEvent.click(choiceButton(dialog, "pick", 1));
          await waitFor(() => expect(choiceButton(dialog, "change"), id).not.toBeNull());
          await expect(foot(), `${id}: saved`).not.toBeNull();
          await userEvent.click(choiceButton(dialog, "change"));
          await waitFor(() => expect(choiceButton(dialog, "save"), id).not.toBeNull());
          await expect(foot(), `${id}: editing`).toBeNull();
          if (id === "core-idea")
            await expectInBody(dialog, () => choiceButton(dialog, "save"), `${id}: save`);
          await userEvent.click(choiceButton(dialog, "cancel"));
          await waitFor(() => expect(foot(), `${id}: cancelled`).not.toBeNull());
          await expect(foot()).toHaveAttribute("data-variant", "primary");
          await closeStep();
        }
      });
    },
  };
};
export const EditingHasNoNextStep: Story = editingHasNoFoot("th");
export const EditingHasNoNextStepEnglish: Story = editingHasNoFoot("en");

export const DraftedStepsFailureInView: Story = {
  render: () => <FailingSteps given drafted />,
  play: async ({ canvasElement }) => {
    forgetWidth();
    await boardReady(canvasElement);
    const open = async (id: "core-idea") => {
      await userEvent.click(nodeEl(canvasElement, id));
      return openDialog(th, id);
    };
    for (const [width, height] of SIZES) {
      await atWindow(width, height, async () => {
        for (const kind of ["pick", "edit", "own"] as const) {
          const dialog = await open("core-idea");
          let button: HTMLElement;
          if (kind === "pick") button = choiceButton(dialog, "pick", 2);
          else {
            await userEvent.click(
              kind === "own" ? choiceButton(dialog, "writeOwn") : choiceButton(dialog, "edit", 2),
            );
            if (kind === "own") {
              await userEvent.click(within(dialog).getAllByRole("textbox")[1] as Element);
              await userEvent.paste(TYPED);
            }
            button = choiceButton(dialog, "save");
          }
          await userEvent.click(button);
          await expectBeside(dialog, button, `core ${kind} ${width}`);
          await expect(saidLine(dialog)().closest('li[data-option="2"]') === null).toBe(
            kind === "own",
          );
          if (kind !== "pick") await userEvent.click(choiceButton(dialog, "cancel"));
          await closeStep();
        }
      });
    }
    // Left for another step and come back to by the next step: focus is on the pick that failed.
    await atWindow(1280, 800, async () => {
      const dialog = await open("core-idea");
      await userEvent.click(choiceButton(dialog, "pick", 3));
      await waitFor(() => saidLine(dialog)());
      await userEvent.click(nodeEl(canvasElement, "situation"));
      const other = await openDialog(th, "situation");
      await userEvent.click(other.querySelector("[data-next-pointer-open]") as HTMLElement);
      const again = await openDialog(th, "core-idea");
      await focusedIs(choiceButton(again, "pick", 3));
      await expectBeside(again, choiceButton(again, "pick", 3), "come back");
      await closeStep();
    });
  },
};

/** The same for the save of the filled personality and of the name. */
export const EditorSaveFailureInView: Story = {
  render: () => <FailingSteps given={false} drafted />,
  play: async ({ canvasElement }) => {
    forgetWidth();
    await boardReady(canvasElement);
    for (const [width, height] of SIZES) {
      await atWindow(width, height, async () => {
        for (const [id, opener] of [
          ["identity-frame", "editDraft"],
          ["name", "give"],
        ] as const) {
          await userEvent.click(nodeEl(canvasElement, id));
          const dialog = await openDialog(th, id);
          // A stored draft fills the personality's fields on arrival; the name waits for its button.
          if (dialog.querySelector("[data-editor]") === null)
            await userEvent.click(choiceButton(dialog, opener));
          const name = dialog.querySelector<HTMLInputElement>("[data-editor] input[type=text]");
          if (id === "name" && name !== null && name.value === "")
            await userEvent.type(name, "Kaew");
          const button = choiceButton(dialog, "save");
          await userEvent.click(button);
          await expectBeside(dialog, button, `${id} ${width}`);
          await userEvent.click(choiceButton(dialog, "cancel"));
          await closeStep();
        }
      });
    }
  },
};

/**
 * ORV-373 sign-off F1: the line that AI read the form stands in the page header, after the saved
 * date, and takes no height, so a stopped draft's line and a finished step's foot stay in the window.
 */
export const AiReadTakesNoHeight: Story = {
  render: () => <FailingSteps given drafted={false} read />,
  play: async ({ canvasElement }) => {
    forgetWidth();
    await boardReady(canvasElement);
    for (const [width, height] of [
      [1280, 800],
      [1366, 768],
      [1440, 900],
      [1920, 1080],
    ] as const) {
      await atWindow(width, height, async () => {
        const note = canvasElement.querySelector("[data-ai-read]") as HTMLElement;
        const meta = note.closest(".ds-page-header__meta") as HTMLElement;
        await expect(meta, "the line is in the header's meta slot").not.toBeNull();
        await expect(textOf(note)).toBe(th.business.board.aiRead);
        const date = note.previousElementSibling as HTMLElement;
        const gap = note.getBoundingClientRect().left - date.getBoundingClientRect().right;
        await expect(gap, `${width}: after the date`).toBeCloseTo(16, 0);
        await expect(getComputedStyle(note).fontSize).toBe(getComputedStyle(date).fontSize);
        await expect(getComputedStyle(note).color).toBe(getComputedStyle(date).color);
        await expect(getComputedStyle(note).backgroundColor).toBe("rgba(0, 0, 0, 0)");
        const header = canvasElement.querySelector(".ds-page-header") as HTMLElement;
        const tall = header.getBoundingClientRect().height;
        note.style.display = "none";
        const without = header.getBoundingClientRect().height;
        note.style.display = "";
        await expect(tall, `${width}: the line adds no height`).toBeCloseTo(without, 0);

        await userEvent.click(nodeEl(canvasElement, "core-idea"));
        let dialog = await openDialog(th, "core-idea");
        const button = choiceButton(dialog, "draft");
        await userEvent.click(button);
        await expectBeside(dialog, button, `draft stopped ${width}`);
        await closeStep();
        await userEvent.click(nodeEl(canvasElement, "identity-frame"));
        dialog = await openDialog(th, "identity-frame");
        await waitFor(() => {
          const foot = dialog.querySelector("[data-next-pointer-open]") as HTMLElement;
          expect(foot.getBoundingClientRect().bottom, `${width}: foot`).toBeLessThanOrEqual(
            window.innerHeight + 1,
          );
        });
        await closeStep();
      });
    }
  },
};

/**
 * ORV-373 sign-off F2: a drafted personality opened from the next step has focus on the scroll
 * region, never on its save button, so no key press agrees to a draft nobody has read.
 */
export const DraftedPersonalityOpensUnagreed: Story = {
  render: () => <FailingSteps given={false} drafted />,
  play: async ({ canvasElement }) => {
    forgetWidth();
    await boardReady(canvasElement);
    for (const [width, height] of [
      [1280, 800],
      [360, 640],
    ] as const) {
      await atWindow(width, height, async () => {
        entered.mockClear();
        await userEvent.click(controlOf(canvasElement));
        const dialog = await openDialog(th, "identity-frame");
        await focusedIs(regionIn(dialog));
        const label = dialog.querySelector("[data-drafted-by]") as Element;
        await expectInBody(dialog, () => label, `drafted by ${width}`);
        const first = dialog.querySelector("textarea") as Element;
        await expectInBody(dialog, () => first, `first field ${width}`);
        await userEvent.keyboard(" ");
        await userEvent.keyboard("{Enter}");
        await expect(entered, `${width}: no key agrees`).toHaveBeenCalledTimes(0);
        await expect(dialog.querySelector("[data-next-action]")).toBeNull();
        await closeStep();
      });
    }
  },
};

/** ORV-373 sign-off F3: a drafted answer of three lines on its card keeps the cards apart. */
const DRAFTED_LONG = {
  th: "ร้านกาแฟที่ให้คุณได้นั่งพักจริง ๆ ริมคลองทุกเช้า พร้อมกาแฟที่คั่วสดให้เห็นกับตาและคนชงที่จำคุณได้",
  en: "The morning pause by the canal where the coffee is roasted in front of you and the person pouring it remembers you.",
};
function draftedCards(
  locale: Lang,
  as: "picked" | "edited" = "picked",
  words: { person?: string; never?: string } = PERSONALITY_ANSWERS[locale],
): BusinessView {
  const draft = { id: BRAND_DRAFTS[locale].id, as };
  const idea = coreIdeaEntry(DRAFTED_LONG[locale]);
  const personality = givenEntry(words);
  return foundationProject(
    locale,
    "agreed",
    [
      { ...personality, payload: { ...personality.payload, draft } } as typeof personality,
      answeredEntry(false),
      nameEntry("Kaew"),
      { ...idea, payload: { ...idea.payload, draft: { ...draft, option: 1 } } } as typeof idea,
    ],
    undefined,
    BRAND_DRAFTS[locale],
  );
}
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

/** F2: a failed pick and a stopped draw of the logo's drafts. */
export const LogoFailureInView: Story = nextStory("N10", "th", async (root, m) => {
  forgetWidth();
  await boardReady(root);
  for (const [width, height] of [
    [1024, 768],
    [360, 640],
  ] as const) {
    await atWindow(width, height, async () => {
      await userEvent.click(controlOf(root));
      let dialog = await openDialog(m, "logo-mark");
      const pickOfDraft = dialog.querySelector(
        '[data-draft="2"] button[aria-labelledby]',
      ) as HTMLElement;
      await userEvent.click(pickOfDraft);
      await waitFor(() => saidAlert(dialog)());
      await expectInBody(dialog, saidAlert(dialog), `pick ${width}`);
      await expectInBody(dialog, () => pickOfDraft, `pick button ${width}`);
      if (width === 1024) {
        await userEvent.click(nodeEl(root, "situation"));
        const other = await openDialog(m, "situation");
        await userEvent.click(other.querySelector("[data-next-pointer-open]") as HTMLElement);
        const again = await openDialog(m, "logo-mark");
        const answered = () =>
          again.querySelector('[data-draft="2"] button[aria-labelledby]') as HTMLElement;
        await focusedIs(answered());
        await expectInBody(again, saidAlert(again), "come back: failure");
        await expectInBody(again, answered, "come back: button");
        await closeStep();
        await userEvent.click(controlOf(root));
        dialog = await openDialog(m, "logo-mark");
      }
      const draw = choiceButton(dialog, "draw");
      await userEvent.click(draw);
      await waitFor(() => expect(dialog.querySelectorAll("[data-pick-failure] p")).toHaveLength(0));
      await waitFor(() => saidAlert(dialog)());
      await expectInBody(dialog, saidAlert(dialog), `draw ${width}`);
      await expect(document.activeElement).toBe(draw);
      await closeStep();
    });
  }
});

/**
 * R5: a stopped draw waits under the drafts, and the step's action is the first draft's button at the
 * top. Back in the step the body takes the focus, so no Enter picks a mark that is out of view.
 */
async function logoReopened(root: HTMLElement, m: Messages) {
  forgetWidth();
  resetNextSpies();
  await boardReady(root);
  let finish: () => void = () => {};
  const expectKept = async (dialog: HTMLElement, what: string) => {
    await waitFor(() => saidAlert(dialog)());
    await expectInBody(dialog, saidAlert(dialog), `${what}: failure`);
    await waitFor(() => expect(document.activeElement, what).toBe(regionIn(dialog)));
    await userEvent.keyboard("{Enter}");
    await expect(nextSpies.onPick, `${what}: Enter picks nothing`).toHaveBeenCalledTimes(0);
  };
  for (const [width, height, routes] of [
    [1280, 800, ["next", "list"]],
    [960, 768, ["list"]],
    [360, 640, ["next"]],
  ] as const) {
    await atWindow(width, height, async () => {
      for (const from of routes) {
        // The round fails while the step is closed.
        nextSpies.onDraw.mockImplementationOnce(
          () =>
            new Promise<LogoDrawAnswer>((done) => (finish = () => done({ kind: "unavailable" }))),
        );
        await userEvent.click(controlOf(root));
        await userEvent.click(choiceButton(await openDialog(m, "logo-mark"), "draw"));
        await closeStep();
        finish();
        await userEvent.click(
          from === "next"
            ? controlOf(root)
            : (root.querySelector('[data-path-node="logo-mark"]') as HTMLElement),
        );
        await expectKept(await openDialog(m, "logo-mark"), `by ${from} ${width}`);
        await closeStep();
      }
    });
  }
  // The panel: the line is in view, another node is looked at, and "next step" leads back.
  await atWindow(1280, 800, async () => {
    await userEvent.click(controlOf(root));
    const dialog = await openDialog(m, "logo-mark");
    await userEvent.click(choiceButton(dialog, "draw"));
    await waitFor(() => saidAlert(dialog)());
    await userEvent.click(nodeEl(root, "situation"));
    const other = await openDialog(m, "situation");
    await userEvent.click(other.querySelector("[data-next-pointer-open]") as HTMLElement);
    await expectKept(await openDialog(m, "logo-mark"), "by another node");
    await closeStep();
  });
}
export const LogoFailureReopened: Story = nextStory("N10", "th", logoReopened);
export const LogoFailureReopenedEnglish: Story = nextStory("N10", "en", logoReopened);

/**
 * R10 (design 7): the call still runs when the person comes back by "next step", so the focus is on
 * the step's action, and fails only then. The scroll to the line takes that button out of view: the
 * body takes the focus, so no Enter presses it. A dialog is closed to open another card.
 */
async function lateFailure(
  root: HTMLElement,
  m: Messages,
  node: "positioning" | "logo-mark",
  start: (dialog: HTMLElement) => Promise<() => void>,
  calls: () => number,
) {
  forgetWidth();
  await boardReady(root);
  for (const [width, height] of [
    [1280, 800],
    [360, 640],
  ] as const) {
    await atWindow(width, height, async () => {
      await userEvent.click(controlOf(root));
      const fail = await start(await openDialog(m, node));
      if (width === 360) await closeStep();
      await userEvent.click(nodeEl(root, "situation"));
      const other = await openDialog(m, "situation");
      await userEvent.click(other.querySelector("[data-next-pointer-open]") as HTMLElement);
      const again = await openDialog(m, node);
      await focusedIs(again.querySelector("[data-next-action]") as HTMLElement);
      const sent = calls();
      fail();
      await waitFor(() => saidAlert(again)());
      await expectInBody(again, saidAlert(again), `${width}: failure`);
      await waitFor(() => expect(document.activeElement, `${width}`).toBe(regionIn(again)));
      await userEvent.keyboard("{Enter}");
      await expect(calls(), `${width}: Enter sends nothing`).toBe(sent);
      // An open editor keeps its text past a close, so it is cancelled first.
      const cancel = again.querySelector<HTMLElement>('[data-choice="cancel"]');
      if (cancel) await userEvent.click(cancel);
      await closeStep();
    });
  }
}
export const PositioningFailureLands: Story = {
  parameters: { fixtureDrafts: true },
  render: hosted("th", POSITIONING_VIEWS.th.drafted),
  play: async ({ canvasElement }) => {
    stubSaves();
    await lateFailure(
      canvasElement,
      th,
      "positioning",
      async (dialog) => {
        let finish: () => void = () => {};
        choose.mockImplementationOnce(
          () =>
            new Promise<StubResult>(
              (done) => (finish = () => done({ ok: false, failure: RATE_LIMITED.th })),
            ),
        );
        await userEvent.click(choiceButton(dialog, "writeOwn"));
        await userEvent.paste(TYPED);
        await userEvent.click(choiceButton(dialog, "save"));
        return () => finish();
      },
      () => choose.mock.calls.length,
    );
  },
};
export const LogoFailureLands: Story = nextStory("N10", "th", async (root, m) => {
  resetNextSpies();
  await lateFailure(
    root,
    m,
    "logo-mark",
    async (dialog) => {
      let finish: () => void = () => {};
      nextSpies.onDraw.mockImplementationOnce(
        () => new Promise<LogoDrawAnswer>((done) => (finish = () => done({ kind: "unavailable" }))),
      );
      await userEvent.click(choiceButton(dialog, "draw"));
      return () => finish();
    },
    () => nextSpies.onPick.mock.calls.length,
  );
});

/** F3: a finished logo mark opened from the list reads the picked one first. */
export const PickedLogoOpensAtTop: Story = nextStory("D1", "th", (root, m) =>
  atSide(async () => {
    await boardReady(root);
    await userEvent.click(root.querySelector('[data-path-node="logo-mark"]') as HTMLElement);
    const dialog = await openDialog(m, "logo-mark");
    const region = regionIn(dialog);
    await focusedIs(region);
    await expect(region.scrollTop).toBe(0);
    await expect(dialog.querySelector("[data-next-action]")).toBeNull();
    const picked = dialog.querySelector("[data-picked] h3") as Element;
    await expectInBody(dialog, () => picked, "picked");
  }),
);

/** F6: the panel has its final width before the scroll, so the only action is whole. */
export const DrawOpensWhole: Story = nextStory("N9", "th", async (root, m) => {
  forgetWidth();
  await boardReady(root);
  await atWindow(1024, 768, async () => {
    await userEvent.click(controlOf(root));
    const dialog = await openDialog(m, "logo-mark");
    const draw = () => choiceButton(dialog, "draw");
    await focusedIs(draw());
    await expectInBody(dialog, draw, "draw");
    await closeStep();
  });
});

/** F6: a failure waiting in a step is read whole once the panel has its width (English is longer). */
const failingEnglish = fn<() => Promise<void>>();
function FailingEnglishHost({ id = "N4" }: { id?: NextFixtureId }) {
  const [view] = useState(() => nextStepView(id, "en"));
  const [outcomes, setOutcomes] = useState<BoardFoundationControls["outcomes"]>({});
  return (
    <BusinessBoardScreen
      access="ready"
      signInHref="/account"
      listHref="/business"
      view={view}
      foundation={{
        pending: null,
        outcomes,
        onEnter: (_entry, from) => {
          void failingEnglish().then(() => setOutcomes({ [from]: { failure: RATE_LIMITED.en } }));
        },
        onDismiss: () => setOutcomes({}),
      }}
    />
  );
}
export const WaitingFailureWhole: Story = {
  decorators: [inEnglish],
  render: () => <FailingEnglishHost />,
  play: async ({ canvasElement }) => {
    let finish: () => void = () => {};
    failingEnglish.mockImplementation(() => new Promise<void>((done) => (finish = done)));
    forgetWidth();
    await boardReady(canvasElement);
    await atWindow(1024, 768, async () => {
      await userEvent.click(controlOf(canvasElement));
      const dialog = await openDialog(en, "identity-frame");
      await userEvent.click(
        within(dialog).getByRole("button", { name: en.business.identity.describe }),
      );
      for (const axis of PERSONALITY_AXES) {
        const scale = dialog.querySelector(`[data-scale="${axis}"]`) as HTMLElement;
        await userEvent.click(scale.querySelectorAll<HTMLElement>('[role="radio"]')[2] as Element);
      }
      await userEvent.click(choiceButton(dialog, "save"));
      await closeStep();
      finish();
      await waitFor(() =>
        expect(
          nodeEl(canvasElement, "identity-frame").querySelector("[data-unsaved]"),
        ).not.toBeNull(),
      );
      await userEvent.click(controlOf(canvasElement));
      const again = await openDialog(en, "identity-frame");
      await waitFor(() => saidAlert(again)());
      await expectInBody(again, saidAlert(again), "waiting");
      await expectInBody(again, () => choiceButton(again, "save"), "waiting button");
      await userEvent.click(choiceButton(again, "cancel"));
      await closeStep();
    });
  },
};

/** R10: a text field being typed in keeps the focus, even where the scroll takes it partly away. */
export const FieldKeepsFocusOnFailure: Story = {
  render: () => <FailingHost />,
  play: async ({ canvasElement }) => {
    let finish: () => void = () => {};
    failing.mockImplementation(() => new Promise<void>((done) => (finish = done)));
    forgetWidth();
    await boardReady(canvasElement);
    await atWindow(360, 400, async () => {
      await userEvent.click(controlOf(canvasElement));
      const dialog = await openDialog(th, "identity-frame");
      await userEvent.click(
        within(dialog).getByRole("button", { name: th.business.identity.describe }),
      );
      for (const axis of PERSONALITY_AXES) {
        const scale = dialog.querySelector(`[data-scale="${axis}"]`) as HTMLElement;
        await userEvent.click(scale.querySelectorAll<HTMLElement>('[role="radio"]')[2] as Element);
      }
      await userEvent.click(choiceButton(dialog, "save"));
      await userEvent.click(personField());
      finish();
      await waitFor(() => saidAlert(dialog)());
      await expectInBody(dialog, saidAlert(dialog), "failure");
      // The clause is only tried where the field is not whole in view.
      await expect(personField().getBoundingClientRect().top).toBeLessThan(
        regionIn(dialog).getBoundingClientRect().top - 1,
      );
      await expect(document.activeElement).toBe(personField());
      await userEvent.click(choiceButton(dialog, "cancel"));
      await closeStep();
    });
  },
};

/**
 * R11: an own colour that was not saved while the lineup is still to give. The step's action stands
 * under the message and past the body's foot, so the body takes the focus.
 */
export const OwnColorFailureReopened: Story = {
  decorators: [inEnglish],
  render: () => <FailingEnglishHost id="N13" />,
  play: async ({ canvasElement }) => {
    let finish: () => void = () => {};
    failingEnglish.mockImplementation(() => new Promise<void>((done) => (finish = done)));
    forgetWidth();
    await boardReady(canvasElement);
    await atWindow(1280, 800, async () => {
      await userEvent.click(controlOf(canvasElement));
      const dialog = await openDialog(en, "color");
      await userEvent.click(choiceButton(dialog, "giveOwn"));
      await userEvent.paste("#7A22C7");
      await userEvent.click(choiceButton(dialog, "saveOwn"));
      await closeStep();
      finish();
      await waitFor(() =>
        expect(nodeEl(canvasElement, "color").querySelector("[data-unsaved]")).not.toBeNull(),
      );
      await userEvent.click(controlOf(canvasElement));
      const again = await openDialog(en, "color");
      await waitFor(() => saidAlert(again)());
      await expectInBody(again, saidAlert(again), "failure");
      // The action starts under the line: only its lower edge tells that it is not in view.
      const action = again.querySelector("[data-next-action]") as HTMLElement;
      await expect(action.getBoundingClientRect().top).toBeGreaterThan(
        saidAlert(again)().getBoundingClientRect().bottom,
      );
      await expect(action.getBoundingClientRect().bottom).toBeGreaterThan(
        regionIn(again).getBoundingClientRect().bottom + 1,
      );
      await waitFor(() => expect(document.activeElement).toBe(regionIn(again)));
      await userEvent.click(choiceButton(again, "cancelOwn"));
      await closeStep();
    });
  },
};

/** D1 whose newest round came back empty, as the engine views it. */
function emptiedRound(): BusinessView {
  const view = nextStepView("D1", "th");
  return {
    ...view,
    foundation: view.foundation.map((n) =>
      n.id !== "logo-mark" || n.round === null
        ? n
        : {
            ...n,
            round: { ...n.round, id: "round-2", returned: 0, drafts: [] },
            controls: ["draw" as const],
          },
    ),
  };
}

/** F7: the stored line of an empty newer round does not take a finished logo off its top. */
export const PickedLogoEmptyRoundOpensAtTop: Story = {
  render: () => (
    <BusinessBoardScreen
      access="ready"
      signInHref="/account"
      listHref="/business"
      view={emptiedRound()}
      logo={{ sources: {}, onDraw: nextSpies.onDraw, onPick: nextSpies.onPick }}
    />
  ),
  play: ({ canvasElement }) =>
    atSide(async () => {
      await boardReady(canvasElement);
      await userEvent.click(
        canvasElement.querySelector('[data-path-node="logo-mark"]') as HTMLElement,
      );
      const dialog = await openDialog(th, "logo-mark");
      const region = regionIn(dialog);
      await focusedIs(region);
      await expect(textOf(saidAlert(dialog)())).not.toBe("");
      await expect(region.scrollTop).toBe(0);
      await expectInBody(dialog, () => dialog.querySelector("[data-picked] h3") as Element, "pick");
      // The answer of a draw made now is read where it lands.
      await userEvent.click(choiceButton(dialog, "draw"));
      await waitFor(() => expect(region.scrollTop).toBeGreaterThan(0));
      await expectInBody(dialog, saidAlert(dialog), "this visit");
      await closeStep();
    }),
};

// ----- ORV-373 first review: what a landing draft, a held key and a changed draft may not do -----

/** The held host's two triggers: the draft lands, or the call stops. */
const arrival = { draft: () => {}, stop: () => {} };
const draftAsked = fn();

/** The board with no draft stored; the story says when one lands. */
function ArrivingHost({ given }: { given: boolean }) {
  const [drafted, setDrafted] = useState(false);
  const [outcomes, setOutcomes] = useState<BoardFoundationControls["outcomes"]>({});
  const view = foundationProject(
    "th",
    "agreed",
    given ? [givenEntry(PERSONALITY_ANSWERS.th), answeredEntry(false), nameEntry("Kaew")] : [],
    undefined,
    drafted ? BRAND_DRAFTS.th : undefined,
  );
  useEffect(() => {
    arrival.draft = () => setDrafted(true);
    arrival.stop = () => setOutcomes({ "identity-frame": { stopped: true } });
  });
  return (
    <BusinessBoardScreen
      access="ready"
      signInHref="/account"
      listHref="/business"
      view={view}
      foundation={{
        pending: null,
        outcomes,
        onDraft: draftAsked,
        onEnter: entered,
        onDismiss: () => setOutcomes({}),
      }}
    />
  );
}
const twoFrames = () =>
  new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));

/** R1: a draft that lands while the person types their own answer changes neither text nor caret. */
export const DraftLandsBesideOwnWords: Story = {
  render: () => <ArrivingHost given={false} />,
  play: async ({ canvasElement }) => {
    forgetWidth();
    await boardReady(canvasElement);
    await atWindow(1280, 800, async () => {
      await userEvent.click(controlOf(canvasElement));
      const dialog = await openDialog(th, "identity-frame");
      await userEvent.click(
        within(dialog).getByRole("button", { name: th.business.identity.describe }),
      );
      const [person, never] = [...dialog.querySelectorAll("textarea")] as [
        HTMLTextAreaElement,
        HTMLTextAreaElement,
      ];
      await focusedIs(person);
      await userEvent.paste("Calm");
      await userEvent.click(never);
      await userEvent.paste("Never loud");
      // A stop that arrives beside the person's own editor is said there too.
      arrival.stop();
      await waitFor(() => expect(textOf(dialog)).toContain(th.business.draft.failed));
      arrival.draft();
      await twoFrames();
      await expect(document.activeElement).toBe(never);
      await expect([person.value, never.value]).toEqual(["Calm", "Never loud"]);
      await userEvent.click(choiceButton(dialog, "cancel"));
      await waitFor(() => expect(choiceButton(dialog, "editDraft")).not.toBeNull());
      await expect(textOf(choiceButton(dialog, "editDraft"))).toBe(th.business.draft.see);
      await closeStep();
    });
  },
};

/** R1: with an editor of one's own open, a landing draft moves nothing, caret in it or not. */
export const DraftLandsBesideAnEditorLeft: Story = {
  render: () => <ArrivingHost given={false} />,
  play: async ({ canvasElement }) => {
    forgetWidth();
    await boardReady(canvasElement);
    await atWindow(1280, 800, async () => {
      await userEvent.click(controlOf(canvasElement));
      const dialog = await openDialog(th, "identity-frame");
      await userEvent.click(
        within(dialog).getByRole("button", { name: th.business.identity.describe }),
      );
      await focusedIs(dialog.querySelector("textarea") as Element);
      const region = regionIn(dialog);
      region.focus();
      arrival.stop();
      arrival.draft();
      await twoFrames();
      await expect(document.activeElement).toBe(region);
      await closeStep();
    });
  },
};

/** R1: focus on a card stays there when a draft lands; on the pressed button it goes to the draft. */
const landsOn = (id: "identity-frame" | "core-idea"): Story => ({
  render: () => <ArrivingHost given={id === "core-idea"} />,
  play: async ({ canvasElement }) => {
    forgetWidth();
    await boardReady(canvasElement);
    await atWindow(1280, 800, async () => {
      await userEvent.click(controlOf(canvasElement));
      const dialog = await openDialog(th, id);
      await focusedIs(choiceButton(dialog, "draft"));
      const card = nodeEl(canvasElement, "audience");
      card.focus();
      // A card that is hidden while the board measures it again drops the focus (the browser's own
      // timing), so it is never hidden at all.
      const hidden: string[] = [];
      const seen = new MutationObserver(() => {
        if (card.style.visibility === "hidden") hidden.push(card.style.visibility);
      });
      seen.observe(card, { attributes: true, attributeFilter: ["style"] });
      arrival.draft();
      await waitFor(() => expect(dialog.querySelector('[data-choice="draft"]')).toBeNull());
      await twoFrames();
      await expect(document.activeElement).toBe(card);
      seen.disconnect();
      await expect(hidden).toEqual([]);
      await closeStep();
    });
  },
});
export const DraftLandsOffTheCard: Story = landsOn("identity-frame");
export const CoreIdeaDraftLandsOffTheCard: Story = landsOn("core-idea");

export const DraftLandsOnTheButton: Story = {
  render: () => <ArrivingHost given={false} />,
  play: async ({ canvasElement }) => {
    forgetWidth();
    await boardReady(canvasElement);
    await atWindow(360, 640, async () => {
      await userEvent.click(controlOf(canvasElement));
      const dialog = await openDialog(th, "identity-frame");
      await userEvent.click(choiceButton(dialog, "draft"));
      arrival.draft();
      await waitFor(() =>
        expect(document.activeElement).toBe(dialog.querySelector("[data-editor] textarea")),
      );
      // R9: the filled fields are grouped under the line that says who wrote them.
      const group = within(dialog).getByRole("group", { name: th.business.draft.by });
      await expect(group.contains(document.activeElement)).toBe(true);
      await closeStep();
    });
  },
};

/**
 * The browser's own keyboard, whose held key repeats and clicks as a person's does: `storybook/test`
 * never marks a key as repeated. Outside Vitest there is no such keyboard and nothing is pressed.
 */
async function holdKey(keys: string) {
  if (!inVitest) return;
  const { userEvent: real } = await import("vitest/browser");
  await real.keyboard(keys);
  await twoFrames();
}
/** R2: one Enter held on `control` presses nothing in the step it opened. */
async function holdEnter(control: HTMLElement) {
  control.focus();
  await holdKey("{Enter>4/}");
}
const heldPlay = async (root: HTMLElement, m: Messages, id: FoundationNodeId | "positioning") => {
  forgetWidth();
  resetNextSpies();
  await boardReady(root);
  for (const [width, height] of [
    [1280, 800],
    [360, 640],
  ] as const) {
    await atWindow(width, height, async () => {
      await holdEnter(controlOf(root));
      await openDialog(m, id);
      await expectNoCalls();
      await closeStep();
    });
  }
};
/** Positioning's draft, its "Use this one", the name's save, the core idea and the logo's paid draw. */
export const HeldEnterDraftsNothing: Story = nextStory("N1", "th", (root, m) =>
  heldPlay(root, m, "positioning"),
);
export const HeldEnterPicksNoPositioning: Story = nextStory("N3", "th", (root, m) =>
  heldPlay(root, m, "positioning"),
);
export const HeldEnterSavesNoName: Story = nextStory("N6", "th", (root, m) =>
  heldPlay(root, m, "name"),
);
export const HeldEnterDrawsNothing: Story = nextStory("N9", "th", (root, m) =>
  heldPlay(root, m, "logo-mark"),
);

/** R2: the core idea by the next step and by the foot, the three ideas still on screen. */
export const HeldEnterKeepsTheIdeas: Story = {
  render: () => <FailingSteps given drafted />,
  play: async ({ canvasElement }) => {
    forgetWidth();
    entered.mockClear();
    await boardReady(canvasElement);
    for (const [width, height] of [
      [1280, 800],
      [360, 640],
    ] as const) {
      await atWindow(width, height, async () => {
        for (const from of ["next", "foot"] as const) {
          let control = controlOf(canvasElement);
          if (from === "foot") {
            await userEvent.click(nodeEl(canvasElement, "name"));
            const before = await openDialog(th, "name");
            control = before.querySelector("[data-next-pointer-open]") as HTMLElement;
          }
          await holdEnter(control);
          const dialog = await openDialog(th, "core-idea");
          await expect(entered, `${from} ${width}`).toHaveBeenCalledTimes(0);
          await expect(dialog.querySelectorAll("[data-option-statement]")).toHaveLength(3);
          await closeStep();
        }
      });
    }
    // In a text box a held Enter still writes its lines.
    await atWindow(1280, 800, async () => {
      await userEvent.click(controlOf(canvasElement));
      const dialog = await openDialog(th, "core-idea");
      await userEvent.click(choiceButton(dialog, "writeOwn"));
      const box = dialog.querySelector("textarea") as HTMLTextAreaElement;
      await focusedIs(box);
      await holdKey("{Enter>3/}");
      if (inVitest) await expect(box.value).toBe("\n\n\n");
      await userEvent.click(choiceButton(dialog, "cancel"));
      await closeStep();
    });
  },
};

/** The second click of a double click lands on what the first one opened: it presses nothing. */
export const DoubleClickPressesOnce: Story = {
  render: () => <FailingSteps given drafted />,
  play: async ({ canvasElement }) => {
    forgetWidth();
    entered.mockClear();
    await boardReady(canvasElement);
    await atWindow(1280, 800, async () => {
      await fireEvent.click(controlOf(canvasElement), { detail: 1 });
      const dialog = await openDialog(th, "core-idea");
      await fireEvent.click(choiceButton(dialog, "pick", 1), { detail: 2 });
      await expect(entered).toHaveBeenCalledTimes(0);
      await fireEvent.click(choiceButton(dialog, "pick", 1), { detail: 1 });
      await expect(entered).toHaveBeenCalledTimes(1);
      await closeStep();
    });
  },
};

/** R4 and R10: a changed draft says so on its card and in its step, with or without the words. */
const editedPlay = async (root: HTMLElement, m: Messages) => {
  forgetWidth();
  await boardReady(root);
  await atWindow(1280, 800, async () => {
    for (const id of ["identity-frame", "core-idea"] as const) {
      const line = nodeEl(root, id).querySelector("[data-node-state]") as HTMLElement;
      await expect(textOf(line), `${id}: card`).toBe(m.business.draft.edited);
      await userEvent.click(nodeEl(root, id));
      const dialog = await openDialog(m, id);
      await expect(textOf(dialog), `${id}: step`).toContain(m.business.draft.edited);
      await expect(textOf(dialog)).not.toContain(m.business.draft.chosen);
      if (id === "core-idea") {
        await userEvent.click(choiceButton(dialog, "change"));
        await expect(textOf(dialog.querySelector("[data-drafted-by]") as Element)).toBe(
          m.business.draft.edited,
        );
        await userEvent.click(choiceButton(dialog, "cancel"));
      }
      await closeStep();
    }
  });
};
const editedStory = (locale: Lang, words?: { person?: string }): Story => ({
  decorators: locale === "en" ? [inEnglish] : [],
  render: () => (
    <BusinessBoardScreen
      access="ready"
      signInHref="/account"
      listHref="/business"
      view={draftedCards(locale, "edited", words)}
      foundation={{ pending: null, onEnter: entered }}
    />
  ),
  play: ({ canvasElement }) => editedPlay(canvasElement, locale === "th" ? th : en),
});
export const EditedDraftsSaySo: Story = editedStory("th");
export const EditedDraftsSaySoEnglish: Story = editedStory("en");
export const EditedScalesSaySoWithNoWords: Story = editedStory("th", {});

/** R6: a saved idea of three lines with an unsaved edit keeps its card clear of the next. */
export const UnsavedDraftedCardsApart: Story = {
  render: () => (
    <BusinessBoardScreen
      access="ready"
      signInHref="/account"
      listHref="/business"
      view={draftedCards("th")}
      foundation={{ pending: null, onEnter: entered }}
    />
  ),
  play: async ({ canvasElement }) => {
    forgetWidth();
    await boardReady(canvasElement);
    for (const [width, height] of [
      [1280, 800],
      [1440, 900],
    ] as const) {
      await atWindow(width, height, async () => {
        for (const id of ["identity-frame", "core-idea"] as const) {
          await userEvent.click(nodeEl(canvasElement, id));
          const dialog = await openDialog(th, id);
          await userEvent.click(choiceButton(dialog, "change"));
          await userEvent.click(dialog.querySelector("textarea") as Element);
          await userEvent.paste(" more");
          await closeStep();
          await settled(canvasElement);
          const card = nodeEl(canvasElement, id);
          await expect(card.querySelector("[data-unsaved]")).not.toBeNull();
          await expect(card.offsetHeight, `${id}: card height`).toBeLessThanOrEqual(169);
          await expectCardsApart(canvasElement);
          await userEvent.click(card);
          await userEvent.click(choiceButton(await openDialog(th, id), "cancel"));
          await closeStep();
        }
      });
    }
  },
};

/** A save that failed, then a draft that runs: what each button says is what it does. */
function SkipThenDraftHost() {
  const [pending, setPending] = useState<"drafting" | null>(null);
  const [outcomes, setOutcomes] = useState<BoardFoundationControls["outcomes"]>({});
  const [view] = useState(() => foundationProject("th", "agreed"));
  return (
    <BusinessBoardScreen
      access="ready"
      signInHref="/account"
      listHref="/business"
      view={view}
      foundation={{
        pending,
        outcomes,
        onDraft: () => setPending("drafting"),
        onEnter: (_entry, from) => setOutcomes({ [from]: { failure: RATE_LIMITED.th } }),
      }}
    />
  );
}
export const SkipDoesNotSpinForADraft: Story = {
  render: () => <SkipThenDraftHost />,
  play: async ({ canvasElement }) => {
    forgetWidth();
    await boardReady(canvasElement);
    await atWindow(1280, 800, async () => {
      await userEvent.click(nodeEl(canvasElement, "identity-frame"));
      const dialog = await openDialog(th, "identity-frame");
      await userEvent.click(choiceButton(dialog, "skip"));
      await userEvent.click(choiceButton(dialog, "draft"));
      await expect(choiceButton(dialog, "draft")).toHaveAttribute("aria-busy", "true");
      await expect(choiceButton(dialog, "skip")).not.toHaveAttribute("aria-busy", "true");
      await closeStep();
    });
  },
};

/** R8: a failed pick is not repeated under the editor for one's own words. */
export const FailedPickStaysWithItsIdea: Story = {
  render: () => <FailingSteps given drafted />,
  play: async ({ canvasElement }) => {
    forgetWidth();
    await boardReady(canvasElement);
    await atWindow(1280, 800, async () => {
      await userEvent.click(nodeEl(canvasElement, "core-idea"));
      const dialog = await openDialog(th, "core-idea");
      await userEvent.click(choiceButton(dialog, "pick", 2));
      await waitFor(() => saidAlert(dialog)());
      await userEvent.click(choiceButton(dialog, "writeOwn"));
      await expect(dialog.querySelectorAll("[data-step-failure]")).toHaveLength(0);
      await userEvent.click(choiceButton(dialog, "cancel"));
      await closeStep();
    });
  },
};

/** R5: the longer English line takes no height in a 1024 px window either. */
export const AiReadTakesNoHeightEnglish: Story = {
  decorators: [inEnglish],
  render: () => (
    <BusinessBoardScreen
      access="ready"
      signInHref="/account"
      listHref="/business"
      guidebookHref={GUIDEBOOK_HREF}
      view={{ ...nextStepView("N8", "en"), reading: THAI_READ_VIEW.reading }}
    />
  ),
  play: async ({ canvasElement }) => {
    forgetWidth();
    await boardReady(canvasElement);
    await atWindow(1024, 768, async () => {
      const note = canvasElement.querySelector("[data-ai-read]") as HTMLElement;
      const header = canvasElement.querySelector(".ds-page-header") as HTMLElement;
      await twoFrames();
      // Not inside `waitFor`: hiding the note is a mutation, which would call it again for ever.
      const tall = header.getBoundingClientRect().height;
      note.style.display = "none";
      const without = header.getBoundingClientRect().height;
      note.style.display = "";
      await expect(tall).toBeCloseTo(without, 0);
    });
  },
};

/** R1 for the other drafts, the positioning's options and the logo's round: a card keeps the focus. */
function RoundLandsHost({ from, to }: { from: NextFixtureId; to: NextFixtureId }) {
  const [view, setView] = useState(() => nextStepView(from, "th"));
  useEffect(() => {
    arrival.draft = () => setView(nextStepView(to, "th"));
  });
  return (
    <BusinessBoardScreen
      access="ready"
      signInHref="/account"
      listHref="/business"
      view={view}
      positioning={{ pending: null, onDraft: draftAsked, onChoose: nextSpies.onChoose }}
      foundation={{ pending: null, onEnter: entered }}
      logo={{ sources: sourcesOf(view), onDraw: nextSpies.onDraw, onPick: nextSpies.onPick }}
    />
  );
}
const roundLandsOn = (
  from: NextFixtureId,
  to: NextFixtureId,
  id: "positioning" | "logo-mark",
): Story => ({
  render: () => <RoundLandsHost from={from} to={to} />,
  play: async ({ canvasElement }) => {
    forgetWidth();
    await boardReady(canvasElement);
    await atWindow(1280, 800, async () => {
      await userEvent.click(controlOf(canvasElement));
      const dialog = await openDialog(th, id);
      await waitFor(() => expect(document.activeElement).not.toBe(document.body));
      await twoFrames();
      const card = nodeEl(canvasElement, "audience");
      card.focus();
      const before = dialog.textContent;
      arrival.draft();
      await waitFor(() => expect(dialog.textContent).not.toBe(before));
      await twoFrames();
      await expect(document.activeElement).toBe(card);
      await closeStep();
    });
  },
});
export const PositioningOptionsLandOffTheCard: Story = roundLandsOn("N1", "N3", "positioning");
export const LogoRoundLandsOffTheCard: Story = roundLandsOn("N9", "N10", "logo-mark");
