import type { BusinessView, FoundationNode, LogoDraftVariation } from "@orivilo/intent-engine";
import { guidebookOf } from "@orivilo/intent-engine";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { expect, fireEvent, fn, userEvent, waitFor, within } from "storybook/test";
import { Panel, ScrollArea } from "../components/index";
import { Under } from "../components/matrix";
import { useMessages } from "../i18n/LocaleProvider";
import { fill, type Messages } from "../i18n/messages/index";
import {
  expectEdgeColour,
  expectFocusBorderForm,
  expectNoGlyphClip,
  expectSameHeight,
  inVitest,
  lastShadowColor,
  resolvedColor,
} from "../testing/visual-asserts";
import {
  atWindow,
  en,
  expectFitsAt360,
  FixtureNote,
  inEnglish,
  textOf,
  th,
} from "./business-story-helpers";
import { foundationFieldLabel, nodeTitle } from "./business-text";
import { BusinessBoardScreen } from "./business-board";
import { FoundationNodeView } from "./foundation-view";
import { GuidebookScreen } from "./guidebook";
import {
  fixtureImage,
  hostileRoundView,
  LOGO_MODEL,
  LOGO_NAME,
  logoView,
  pickedAfterColourView,
  pickedOlderRoundView,
  roundAfterColourView,
  pickedView,
  readyFrameOf,
  roundView,
  sourcesOf,
} from "./logo-mark-fixtures";
import {
  expectLogoHonesty,
  expectModelIdWhole,
  expectPhrasesAtEveryWidth,
} from "./logo-mark-story-helpers";
import {
  type LogoDrawAnswer,
  type LogoDrawOutcome,
  logoDraftAlt,
  logoDrawAnswerOf,
  logoEstimateLines,
  logoFrameRows,
  type LogoPickAnswer,
  logoPickAnswerOf,
} from "./logo-mark-text";
import { DraftImageBox, type LogoMarkControls } from "./logo-mark-view";

type Lang = "th" | "en";
type Project = Parameters<typeof logoView>[1];

/** Shared by every story below; each play resets them first. */
const draw = fn<() => Promise<LogoDrawAnswer>>();
const pick = fn<(draftId: string) => Promise<LogoPickAnswer>>();

const variationOf = (draftId: string): LogoDraftVariation =>
  Number(draftId.slice(-1)) as LogoDraftVariation;

/** The event a play sends so the host swaps in `later`, as a refresh from elsewhere would. */
const LATER_NODE = "fixture:later-node";

/**
 * What the page does around the view, with stub actions in place of the server: it holds the view,
 * calls the stub draw and pick, and swaps in the view the page would build again once a round came
 * back or a draft was picked. Nothing is drawn, stored or sent anywhere. The view sits in the
 * viewer's scroll region, as it does on the board, so focus can land there. `narrow` puts it in the
 * 314 px column the viewer gives it at 360, with the viewer's own 17 px start edge.
 */
function Host({
  initial,
  drawn,
  picked,
  later,
  narrow = false,
  label,
  tall = true,
}: {
  initial: BusinessView;
  /** The view once a draw answered `drawn`. */
  drawn?: BusinessView | undefined;
  /** The view once a draft is picked. */
  picked?: ((draftId: string) => BusinessView) | undefined;
  /** The view the page builds when the node changes with no press in this view (`LATER_NODE`). */
  later?: BusinessView | undefined;
  narrow?: boolean;
  /** The region's name when a story holds several. */
  label?: string | undefined;
  tall?: boolean;
}) {
  const m = useMessages();
  const [view, setView] = useState(initial);
  const node = view.foundation.find((n) => n.id === "logo-mark") as FoundationNode;
  const sources = useMemo(
    () => ({
      ...sourcesOf(initial),
      ...(drawn === undefined ? {} : sourcesOf(drawn)),
      ...(picked === undefined ? {} : sourcesOf(picked("round-1-draft-1"))),
    }),
    [initial, drawn, picked],
  );
  useEffect(() => {
    if (later === undefined) return;
    const change = () => setView(later);
    window.addEventListener(LATER_NODE, change);
    return () => window.removeEventListener(LATER_NODE, change);
  }, [later]);
  const logo: LogoMarkControls = {
    sources: { ...sources, ...(later === undefined ? {} : sourcesOf(later)) },
    onDraw: async () => {
      const answer = await draw();
      if (answer.kind === "drawn" && drawn !== undefined) setView(drawn);
      return answer;
    },
    onPick: async (draftId) => {
      const answer = await pick(draftId);
      if (answer.kind === "picked" && picked !== undefined) setView(picked(draftId));
      return answer;
    },
  };
  return (
    <div
      {...(narrow ? { "data-narrow": "" } : {})}
      className={
        narrow ? "w-[360px] max-w-full overflow-hidden ps-[17px] pe-[29px]" : "overflow-hidden p-4"
      }
    >
      <div className={`flex min-h-0 flex-col ${tall ? "h-[56rem]" : "h-[20rem]"}`}>
        <ScrollArea label={label ?? nodeTitle(m, "logo-mark")} className="min-h-0 flex-1">
          <div className={narrow ? "" : "pe-3"}>
            <FoundationNodeView node={node} heading={false} logo={logo} />
          </div>
        </ScrollArea>
      </div>
    </div>
  );
}

const meta = {
  title: "Examples/Application: Logo mark",
  decorators: [
    (Story) => (
      <>
        <FixtureNote drafts />
        <Story />
      </>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "The Logo mark node (ORV-339): the frame a round is drawn from, the estimate and the one button that draws four logo drafts, the drafts of the newest round side by side and, after a pick, the pick above the rest. Every draft is an AI draft for exploring a direction and carries its own label and its model line. The drafts here are small fixture pictures that say they are fixtures, and the draw and pick are stubs: nothing is drawn by a model and nothing is stored.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

// ----- helpers -----

const must = <T extends Element>(el: T | null | undefined, what: string): T => {
  if (el === null || el === undefined) throw new Error(`no ${what}`);
  return el;
};
const rootOf = (scope: ParentNode, at = 0) => {
  const roots = [...scope.querySelectorAll<HTMLElement>('[data-node="logo-mark"]')];
  return must(roots[at], `logo mark view ${at}`);
};
const regionOf = (scope: ParentNode, at = 0) =>
  must([...scope.querySelectorAll<HTMLElement>('[role="region"]')][at], "scroll region");
const stateOf = (v: HTMLElement) =>
  must(v.querySelector<HTMLElement>("[data-node-state]"), "state");
const tilesOf = (v: HTMLElement) => [
  ...v.querySelectorAll<HTMLElement>("[data-drafts] [data-draft]"),
];
const imageBoxOf = (tile: HTMLElement) =>
  must(tile.querySelector<HTMLElement>("[data-swatch=image]"), "image box");
const buttonOf = (scope: HTMLElement, name: string) => within(scope).getByRole("button", { name });
const drawButton = (v: HTMLElement, m: Messages) => buttonOf(v, m.business.logoMark.draw);
const rows = (v: HTMLElement) =>
  [...v.querySelectorAll<HTMLElement>("[data-frame-row]")].map((r) => r.dataset["frameRow"]);
const estimateText = (v: HTMLElement) =>
  textOf(must(v.querySelector("[data-estimate]"), "estimate"));
const draftName = (m: Messages, n: number) => fill(m.business.logoMark.draft, { n });
const pickName = (m: Messages, n: number) => `${m.business.logoMark.pick} ${draftName(m, n)}`;
const withoutStatus = (el: Element) => {
  const clone = el.cloneNode(true) as Element;
  for (const status of clone.querySelectorAll("[role=status]")) status.remove();
  return textOf(clone);
};
const near = (actual: number, want: number, what: string) =>
  expect(Math.abs(actual - want), `${what}: ${actual} against ${want}`).toBeLessThanOrEqual(0.5);
const rect = (el: Element) => el.getBoundingClientRect();
/** The model line of a draft, as the view fills it. */
const modelLine = (m: Messages) => fill(m.business.logoMark.model, { model: LOGO_MODEL });
/** The frame values that are the catalog's words, not the person's text (design 7.2, A15 and A16). */
const frameWords = (m: Messages, locale: Lang) =>
  logoFrameRows(m, roundOfFrame(locale))
    .filter((row) => !row.own)
    .map((row) => row.text);

/**
 * Where the model line sits in a grid tile (design P3 e). Under 34 rem of container, at the three
 * phone windows, the label stays beside the image and the model line runs under both on the tile's
 * start edge, at the width of both columns; wider, the model line sits under the label.
 */
function expectModelLineSeat(v: HTMLElement, width: number) {
  for (const tile of tilesOf(v)) {
    const box = imageBoxOf(tile);
    const body = must(tile.querySelector<HTMLElement>("[data-draft-body]"), "body");
    const label = must(tile.querySelector<HTMLElement>("[data-draft-label]"), "label");
    const model = must(tile.querySelector<HTMLElement>("[data-draft-model]"), "model");
    const at = `draft ${tile.dataset["draft"]} at ${width}`;
    if (width < 1000) {
      expect(rect(label).left, `label beside the image, ${at}`).toBeGreaterThanOrEqual(
        rect(box).right - 0.5,
      );
      expect(rect(model).top, `model under the image, ${at}`).toBeGreaterThanOrEqual(
        rect(box).bottom - 0.5,
      );
      expect(rect(model).top, `model under the label, ${at}`).toBeGreaterThanOrEqual(
        rect(label).bottom - 0.5,
      );
      near(rect(model).left, rect(box).left, `model on the start edge, ${at}`);
      near(rect(model).width, rect(body).width, `model at the width of both columns, ${at}`);
    } else {
      expect(rect(model).top, `model under the label, ${at}`).toBeGreaterThanOrEqual(
        rect(label).bottom - 0.5,
      );
      near(rect(model).left, rect(label).left, `model under the label's edge, ${at}`);
    }
  }
}

const localeOf = (m: Messages): Lang => (m === th ? "th" : "en");

/** Holds a story's two cases in one frame, each with its own label (story-only copy). */
function Cases({ children }: { children: ReactNode }) {
  return <div className="flex flex-col">{children}</div>;
}

// ----- the large picture (ORV-367 design section 8, row 6) -----

const largeName = (m: Messages, n: number) => fill(m.business.panel.enlarge, { n });
const viewerNow = () => document.querySelector<HTMLElement>('.ds-dialog[data-size="viewer"]');

/** The picture opens large, for looking only, whole inside the window; Escape gives focus back. */
async function expectOpensLarge(picture: HTMLElement, m: Messages, n: number) {
  await expect(getComputedStyle(picture).cursor).toBe("zoom-in");
  const small = must(picture.parentElement?.querySelector("img"), "picture");
  await expect(rect(picture).width).toBeCloseTo(rect(small).width, 0);
  await expect(rect(picture).height).toBeCloseTo(rect(small).height, 0);
  picture.focus();
  // The focus line and its halo stand on the picture's edge: the button covers the picture exactly.
  const look = getComputedStyle(picture);
  await expect(look.outlineStyle).toBe("solid");
  await expect(look.outlineColor).toBe(resolvedColor(picture, "--ds-focus-ring"));
  await expect(look.outlineOffset).toBe("0px");
  await expect(look.boxShadow).toMatch(/ 0px 0px 0px 4px$/);
  await userEvent.keyboard("{Enter}");
  const viewer = await waitFor(() => must(viewerNow(), "viewer"));
  await expect(viewer).toHaveAccessibleName(draftName(m, n));
  // The label is set in phrases, so it is read as the text of the element that describes the dialog.
  const described = document.getElementById(viewer.getAttribute("aria-describedby") ?? "");
  await expect(textOf(must(described, "description"))).toBe(m.business.logoMark.draftLabel);
  const image = must(viewer.querySelector("img"), "large picture");
  await expect(image.getAttribute("src")).toBe(small.getAttribute("src"));
  await expect(image.getAttribute("alt")).toBe(small.getAttribute("alt"));
  await expect(image.closest(".ds-panel")).not.toBeNull();
  const panel = rect(must(image.closest(".ds-panel"), "ground"));
  await waitFor(() => expect(rect(image).width).toBeGreaterThan(rect(small).width));
  const at = rect(image);
  near(at.width, at.height, "square");
  await expect(at.left).toBeGreaterThanOrEqual(panel.left - 0.5);
  await expect(at.right).toBeLessThanOrEqual(panel.right + 0.5);
  await expect(at.bottom).toBeLessThanOrEqual(panel.bottom + 0.5);
  await expect(panel.bottom).toBeLessThanOrEqual(window.innerHeight + 0.5);
  await expect(panel.right).toBeLessThanOrEqual(window.innerWidth + 0.5);
  // Looking only: the close control is the one control.
  await expect(viewer.querySelectorAll("button, a, input, textarea")).toHaveLength(1);
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(viewerNow()).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(picture));
}

async function largePlay(canvasElement: HTMLElement, m: Messages) {
  const v = rootOf(canvasElement);
  for (const [width, height] of [
    [1280, 800],
    [360, 640],
  ] as const) {
    await atWindow(width, height, async () => {
      const picked = must(v.querySelector<HTMLElement>("[data-picked]"), "picked");
      await expectOpensLarge(buttonOf(picked, largeName(m, 2)), m, 2);
      const first = must(tilesOf(v)[0], "tile 1");
      await expectOpensLarge(buttonOf(first, largeName(m, 1)), m, 1);
    });
  }
  // A picture that did not load is not a button.
  const tile = must(tilesOf(v)[0], "tile 1");
  fireEvent.error(must(tile.querySelector("img"), "picture"));
  await waitFor(() =>
    expect(tile.querySelector("[data-draft-image]")).toHaveAttribute("data-draft-image", "failed"),
  );
  await expect(within(tile).queryByRole("button", { name: largeName(m, 1) })).toBeNull();
}

export const LogoMarkLarge: Story = {
  render: () => <Host initial={pickedView("th", "one-colour", 1)} />,
  play: ({ canvasElement }) => largePlay(canvasElement, th),
};
export const LogoMarkLargeEnglish: Story = {
  decorators: [inEnglish],
  render: () => <Host initial={pickedView("en", "one-colour", 1)} />,
  play: ({ canvasElement }) => largePlay(canvasElement, en),
};

// ----- row 19: waiting -----

const waitingLine = (m: Messages, ref: "logo-type" | "core-idea") =>
  fill(m.business.state.waiting, { nodes: nodeTitle(m, ref) });

async function waitingPlay(canvasElement: HTMLElement, m: Messages) {
  const views = [...canvasElement.querySelectorAll<HTMLElement>('[data-node="logo-mark"]')];
  await expect(views).toHaveLength(2);
  const [type, idea] = views as [HTMLElement, HTMLElement];
  await expect(textOf(stateOf(type))).toBe(waitingLine(m, "logo-type"));
  await expect(textOf(stateOf(idea))).toBe(waitingLine(m, "core-idea"));
  for (const v of views) {
    await expect(stateOf(v).dataset["nodeState"]).toBe("waiting");
    await expect(v.querySelector("[data-fields]")).toBeNull();
    await expect(v.querySelector("[data-estimate]")).toBeNull();
    await expect(v.querySelectorAll("button")).toHaveLength(0);
    await expect(within(v).queryByText(m.business.logoMark.draw)).toBeNull();
  }
  await expectLogoHonesty(canvasElement, m, localeOf(m));
}

const waitingCases = (locale: Lang) => (
  <Cases>
    <Host initial={logoView(locale, "waiting-type")} label="waiting-type" tall={false} />
    <Host initial={logoView(locale, "waiting-idea")} label="waiting-idea" tall={false} />
  </Cases>
);

export const LogoMarkWaiting: Story = {
  render: () => waitingCases("th"),
  play: ({ canvasElement }) => waitingPlay(canvasElement, th),
};
export const LogoMarkWaitingEnglish: Story = {
  decorators: [inEnglish],
  render: () => waitingCases("en"),
  play: ({ canvasElement }) => waitingPlay(canvasElement, en),
};

// ----- row 20: ready -----

async function readyPlay(canvasElement: HTMLElement, m: Messages, project: Project) {
  const v = rootOf(canvasElement);
  const locale = localeOf(m);
  await expect(stateOf(v).dataset["nodeState"]).toBe("empty");
  await expect(textOf(stateOf(v))).toBe(m.business.state.empty);
  const frame = must(v.querySelector<HTMLElement>("[data-frame]"), "frame");
  await expect(textOf(must(frame.querySelector(".ds-panel__title"), "frame title"))).toBe(
    m.business.logoMark.frame.title,
  );
  // The logo type, the working name, the core idea (when skipped, then what the person sells), the
  // colour row and the headlines, in order.
  await expect(rows(frame)).toEqual([
    "logoType",
    "workingName",
    "coreIdea",
    ...(project === "skipped" ? ["offer"] : []),
    "signature",
    "displayFace",
  ]);
  const row = (id: string) =>
    must(frame.querySelector<HTMLElement>(`[data-frame-row="${id}"]`), id);
  await expect(textOf(row("logoType"))).toContain(m.business.logoType.wordmark);
  await expect(textOf(row("workingName"))).toContain(LOGO_NAME);
  if (project === "one-colour") {
    await expect(textOf(must(row("signature").querySelector("dd"), "colour dd"))).toBe(
      m.business.logoMark.frame.oneColour,
    );
    await expect(v.querySelector("[data-marks=provisional]")).toBeNull();
  } else {
    await expect(textOf(must(row("coreIdea").querySelector("dd"), "idea dd"))).toBe(
      m.business.state.skipped,
    );
    await expect(textOf(must(row("offer").querySelector("dt"), "offer dt"))).toBe(
      m.business.field.offer,
    );
    await expect(textOf(must(row("offer").querySelector("dd"), "offer dd"))).toBe(
      readyFrameOf(locale, project).offer ?? "no offer in the frame",
    );
    await expect(textOf(must(row("signature").querySelector("dt"), "colour dt"))).toBe(
      m.business.logoMark.frame.colour,
    );
    await expect(textOf(must(row("signature").querySelector("dd"), "colour dd"))).toBe(
      readyFrameOf(locale, project).colour ?? "no colour in the frame",
    );
    // The colour itself, 40 by 24, 8 px in front of its code and not read aloud.
    const swatch = must(row("signature").querySelector<HTMLElement>("[data-swatch]"), "swatch");
    await expect(swatch).toHaveAttribute("aria-hidden", "true");
    const box = swatch.getBoundingClientRect();
    await expect([box.width, box.height]).toEqual([40, 24]);
    const hex = must(swatch.nextElementSibling as HTMLElement | null, "hex");
    await expect(Math.abs(hex.getBoundingClientRect().left - box.right - 8)).toBeLessThanOrEqual(
      0.5,
    );
    await expect(getComputedStyle(swatch).backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
    const mark = must(v.querySelector<HTMLElement>("[data-marks=provisional]"), "provisional");
    await expect([...mark.querySelectorAll("p")].map(textOf)).toEqual([
      m.strategy.provisional,
      fill(m.business.marks.restsOn, { nodes: nodeTitle(m, "core-idea") }),
    ]);
  }
  // The estimate, in two lines, is the Draw button's description and sits above it.
  const estimate = logoEstimateLines(m, locale);
  await expect(
    [...must(v.querySelector("[data-estimate]"), "estimate").querySelectorAll("p")].map(textOf),
  ).toEqual([estimate.line, estimate.note]);
  // The note is set in phrases (design R3, P3): each child a span that does not break inside itself.
  const note = must(v.querySelector<HTMLElement>("[data-estimate-note]"), "estimate note");
  await expect(textOf(note)).toBe(estimate.note);
  await expect(note.children.length).toBeGreaterThan(1);
  for (const phrase of note.children) {
    await expect(phrase.tagName).toBe("SPAN");
    await expect(getComputedStyle(phrase).display).toBe("inline-block");
  }
  if (locale === "th") {
    // At 360 the Thai note breaks at its one space, so its two phrases sit on two lines of one height.
    await atWindow(360, 800, async () => {
      const [first, second] = [...note.children] as [HTMLElement, HTMLElement];
      await expect(note.children).toHaveLength(2);
      await expect(rect(second).top).toBeGreaterThan(rect(first).top);
      const line = parseFloat(getComputedStyle(note).lineHeight);
      near(rect(first).height, line, "first phrase height");
      near(rect(second).height, line, "second phrase height");
    });
  }
  const button = drawButton(v, m);
  await expect(button.getAttribute("aria-describedby")).toBe(
    must(v.querySelector("[data-estimate]"), "estimate").id,
  );
  await expect(
    rect(must(v.querySelector("[data-estimate]"), "estimate")).bottom,
  ).toBeLessThanOrEqual(rect(button).top);
  await expect(v.querySelectorAll("img")).toHaveLength(0);
  await expectLogoHonesty(canvasElement, m, locale);
}

export const LogoMarkReady: Story = {
  render: () => <Host initial={logoView("th", "one-colour")} tall={false} />,
  play: ({ canvasElement }) => readyPlay(canvasElement, th, "one-colour"),
};
export const LogoMarkReadyEnglish: Story = {
  decorators: [inEnglish],
  render: () => <Host initial={logoView("en", "one-colour")} tall={false} />,
  play: ({ canvasElement }) => readyPlay(canvasElement, en, "one-colour"),
};
export const LogoMarkReadyProvisional: Story = {
  render: () => <Host initial={logoView("th", "skipped")} tall={false} />,
  play: ({ canvasElement }) => readyPlay(canvasElement, th, "skipped"),
};
export const LogoMarkReadyProvisionalEnglish: Story = {
  decorators: [inEnglish],
  render: () => <Host initial={logoView("en", "skipped")} tall={false} />,
  play: ({ canvasElement }) => readyPlay(canvasElement, en, "skipped"),
};

// ----- row 21: drawing -----

async function drawingPlay(canvasElement: HTMLElement, m: Messages) {
  draw.mockReset();
  let release: (answer: LogoDrawAnswer) => void = () => {};
  draw.mockImplementation(
    () =>
      new Promise<LogoDrawAnswer>((resolve) => {
        release = resolve;
      }),
  );
  const v = rootOf(canvasElement);
  const button = drawButton(v, m);
  await expect(v.getAttribute("aria-busy")).toBeNull();
  await userEvent.click(button);
  await waitFor(() => expect(button).toHaveAttribute("data-loading"));
  await expect(button).toHaveAttribute("aria-disabled", "true");
  // The button keeps its name; its status, inside it, says what is happening.
  await expect(withoutStatus(button)).toBe(m.business.logoMark.draw);
  await expect(textOf(must(button.querySelector("[role=status]"), "status"))).toBe(
    m.business.logoMark.drawing,
  );
  await expect(v).toHaveAttribute("aria-busy", "true");
  // A second press does nothing: one call.
  await userEvent.click(button);
  await expect(draw).toHaveBeenCalledTimes(1);
  release({ kind: "drawn" });
  await waitFor(() => expect(v.getAttribute("aria-busy")).toBeNull());
  await waitFor(() => expect(buttonOf(v, m.business.logoMark.drawAgain)).toBeVisible());
  await expect(draw).toHaveBeenCalledTimes(1);
  await expectLogoHonesty(canvasElement, m, localeOf(m));
}

export const LogoMarkDrawing: Story = {
  render: () => (
    <Host initial={logoView("th", "one-colour")} drawn={roundView("th", "one-colour")} />
  ),
  play: ({ canvasElement }) => drawingPlay(canvasElement, th),
};
export const LogoMarkDrawingEnglish: Story = {
  decorators: [inEnglish],
  render: () => (
    <Host initial={logoView("en", "one-colour")} drawn={roundView("en", "one-colour")} />
  ),
  play: ({ canvasElement }) => drawingPlay(canvasElement, en),
};

// ----- row 22: four drafts -----

async function draftsPlay(canvasElement: HTMLElement, m: Messages) {
  pick.mockReset();
  const v = rootOf(canvasElement);
  const locale = localeOf(m);
  await expect(stateOf(v).dataset["nodeState"]).toBe("awaitingChoice");
  await expect(textOf(stateOf(v))).toBe(m.business.state.awaitingChoice);
  const tiles = tilesOf(v);
  await expect(tiles).toHaveLength(4);
  const images = [...v.querySelectorAll("img")];
  await expect(images).toHaveLength(4);
  for (const [i, tile] of tiles.entries()) {
    const n = i + 1;
    await expect(textOf(must(tile.querySelector("h3"), "name"))).toBe(draftName(m, n));
    await expect(must(tile.querySelector("img"), "img").getAttribute("alt")).toBe(
      fill(m.business.logoMark.alt, { n, name: LOGO_NAME }),
    );
    await expect(textOf(must(tile.querySelector("[data-draft-label]"), "label"))).toBe(
      m.business.logoMark.draftLabel,
    );
    await expect(textOf(must(tile.querySelector("[data-draft-model]"), "model"))).toBe(
      fill(m.business.logoMark.model, { model: LOGO_MODEL }),
    );
    await expect(buttonOf(tile, pickName(m, n))).toBeVisible();
  }
  // A round of four has nothing to warn about.
  await expect(v.querySelectorAll(".ds-alert")).toHaveLength(0);
  // The frame lines once, then the estimate and the button of a further round.
  await expect(v.querySelectorAll("[data-frame]")).toHaveLength(1);
  await expect(buttonOf(v, m.business.logoMark.drawAgain)).toBeVisible();
  await expect(estimateText(v)).toContain(logoEstimateLines(m, locale).line);
  await atWindow(1440, 1000, async () => {
    // The view is 60 rem wide at most (design V1).
    near(rect(v).width, 960, "view width");
    const now = tilesOf(v);
    expectSameHeight(now[0] as Element, ...now.slice(1));
    const buttons = now.map((t) => buttonOf(t, pickName(m, now.indexOf(t) + 1)));
    for (const b of buttons) near(rect(b).top, rect(buttons[0] as Element).top, "button tops");
    const boxes = now.map(imageBoxOf);
    for (const b of boxes) near(rect(b).top, rect(boxes[0] as Element).top, "image tops");
    // One row of four: the tiles share a top.
    for (const t of now) near(rect(t).top, rect(now[0] as Element).top, "tile tops");
  });
  // P3: every copy line is set in phrases, breaks only between them, and the model id only at its slash.
  await expectPhrasesAtEveryWidth(
    v,
    [m.business.logoMark.draftLabel, modelLine(m), ...frameWords(m, locale)],
    async (width) => expectModelLineSeat(v, width),
  );
  await expectModelIdWhole(v, LOGO_MODEL);
  // Drawing again over a round: the view is busy and every "Use this draft" is inert (design V9).
  draw.mockReset();
  let release: (answer: LogoDrawAnswer) => void = () => {};
  draw.mockImplementation(
    () =>
      new Promise<LogoDrawAnswer>((resolve) => {
        release = resolve;
      }),
  );
  await userEvent.click(buttonOf(v, m.business.logoMark.drawAgain));
  await waitFor(() => expect(v).toHaveAttribute("aria-busy", "true"));
  for (const [i, tile] of tilesOf(v).entries()) {
    await expect(buttonOf(tile, pickName(m, i + 1))).toHaveAttribute("aria-disabled", "true");
  }
  await userEvent.click(buttonOf(tilesOf(v)[0] as HTMLElement, pickName(m, 1)));
  await expect(pick).not.toHaveBeenCalled();
  release({ kind: "unavailable" });
  await waitFor(() => expect(v.getAttribute("aria-busy")).toBeNull());
  await expectLogoHonesty(canvasElement, m, locale);
}

export const LogoMarkDrafts: Story = {
  render: () => <Host initial={roundView("th", "ready")} />,
  play: ({ canvasElement }) => draftsPlay(canvasElement, th),
};
export const LogoMarkDraftsEnglish: Story = {
  decorators: [inEnglish],
  render: () => <Host initial={roundView("en", "ready")} />,
  play: ({ canvasElement }) => draftsPlay(canvasElement, en),
};

// ----- row 23: partial -----

async function partialPlay(canvasElement: HTMLElement, m: Messages) {
  const v = rootOf(canvasElement);
  const alert = must(
    v.querySelector<HTMLElement>("[data-fields] > [role=status] .ds-alert"),
    "alert",
  );
  await expect(alert).toHaveAttribute("data-variant", "warning");
  await expect(textOf(must(alert.querySelector(".ds-alert__title"), "title"))).toBe(
    fill(m.business.logoMark.partial, { count: 2, total: 4 }),
  );
  await expect(textOf(must(alert.querySelector(".ds-alert__description"), "description"))).toBe(
    m.business.logoMark.counted,
  );
  await expect(alert).not.toHaveAttribute("role");
  const tiles = tilesOf(v);
  await expect(tiles.map((t) => textOf(must(t.querySelector("h3"), "name")))).toEqual([
    draftName(m, 1),
    draftName(m, 2),
  ]);
  await expect(v.querySelectorAll("img")).toHaveLength(2);
  for (const t of tiles) {
    await expect(t.querySelectorAll("[data-draft-label]")).toHaveLength(1);
    await expect(t.querySelectorAll("[data-draft-model]")).toHaveLength(1);
  }
  // A failed draft leaves no empty tile: the two keep the width of a row of four.
  await atWindow(1440, 1000, async () => {
    const grid = must(v.querySelector<HTMLElement>("[data-drafts]"), "grid");
    const gap = parseFloat(getComputedStyle(grid).columnGap);
    const fourUp = (rect(grid).width - 3 * gap) / 4;
    for (const t of tilesOf(v)) near(rect(t).width, fourUp, "tile width");
  });
  // P3 (d, C8): in Thai the count keeps its unit, "2 จาก 4 ภาพ" in one phrase (the English line has no unit).
  if (localeOf(m) === "th") {
    await expectOnePhrase(
      must(alert.querySelector(".ds-alert__title"), "title"),
      unitPartOf(m.business.logoMark.partial, /\{count\}.*?\{total\}\u00a0\S+/, {
        count: 2,
        total: 4,
      }),
    );
  }
  // P3: the warning's title and description, the labels and the model lines, whole at four windows.
  await expectPhrasesAtEveryWidth(v, [
    fill(m.business.logoMark.partial, { count: 2, total: 4 }),
    m.business.logoMark.counted,
    m.business.logoMark.draftLabel,
    modelLine(m),
  ]);
  await expectModelIdWhole(v, LOGO_MODEL);
  await expectLogoHonesty(canvasElement, m, localeOf(m));
}

export const LogoMarkPartial: Story = {
  render: () => <Host initial={roundView("th", "ready", 2)} />,
  play: ({ canvasElement }) => partialPlay(canvasElement, th),
};
export const LogoMarkPartialEnglish: Story = {
  decorators: [inEnglish],
  render: () => <Host initial={roundView("en", "ready", 2)} />,
  play: ({ canvasElement }) => partialPlay(canvasElement, en),
};

// ----- row 24: stopped -----

/**
 * The answers of row 24 a draw call can still give, each with the alert it must show. The play runs
 * each through `logoDrawAnswerOf`, the map the board runs, so a refusal the map does not name reaches
 * the view as the unavailable line and not as a counted round.
 */
const STOPS = (m: Messages) => {
  const errors = m.business.logoMark.errors;
  const stop = (outcome: LogoDrawOutcome, title: string, description = "") => ({
    outcome,
    title,
    description,
  });
  return [
    stop({ ok: true, value: { status: "failed" } }, errors.aiFailed, m.business.logoMark.counted),
    stop({ ok: false, error: "failed" }, errors.unavailable),
    stop({ ok: false, error: "unavailable" }, errors.unavailable),
    stop({ ok: false, error: "rate-limited" }, errors.unavailable),
  ];
};

/**
 * The words a catalog string joins with U+00A0 around one slot (design P3 d, C7 and C8), filled: the
 * part of the line that must stand in one phrase, so a time keeps its unit and a count its unit.
 */
const unitPartOf = (template: string, pattern: RegExp, values: Record<string, string | number>) => {
  const found = pattern.exec(template)?.[0];
  if (found === undefined) throw new Error(`no ${pattern} in ${template}`);
  return fill(found, values);
};

/** Exactly one phrase of the line's element reads `part`: the part is not cut in two. */
const expectOnePhrase = async (scope: Element, part: string) => {
  const spans = [...scope.querySelectorAll("span.inline-block")].filter(
    (span) => span.textContent === part,
  );
  await expect(spans, `"${part}" stands in one phrase`).toHaveLength(1);
};

async function stoppedPlay(canvasElement: HTMLElement, m: Messages) {
  const v = rootOf(canvasElement);
  const locale = localeOf(m);
  const stops = STOPS(m);
  await expect(stops).toHaveLength(4);
  for (const { outcome, title, description } of stops) {
    draw.mockReset();
    draw.mockResolvedValue(logoDrawAnswerOf(outcome));
    const before = draw.mock.calls.length;
    await userEvent.click(drawButton(v, m));
    await waitFor(() => expect(draw.mock.calls.length).toBe(before + 1));
    await waitFor(() => expect(v.querySelector(".ds-alert__title")?.textContent).toBe(title));
    const alert = must(v.querySelector<HTMLElement>(".ds-alert"), "alert");
    await expect(v.querySelectorAll(".ds-alert")).toHaveLength(1);
    await expect(alert).toHaveAttribute("data-variant", "danger");
    await expect(textOf(must(alert.querySelector(".ds-alert__title"), "title"))).toBe(title);
    await expect(textOf(must(alert.querySelector(".ds-alert__description"), "description"))).toBe(
      description,
    );
    // The counted line is said for the round that was counted and for no other.
    await expect(textOf(v).includes(m.business.logoMark.counted)).toBe(description !== "");
    // In the alert region; the alert does not speak by itself.
    await expect(alert.parentElement?.parentElement?.getAttribute("role")).toBe("alert");
    await expect(alert).not.toHaveAttribute("role");
    // The title is set in phrases: one phrasing element holding the parts (design R5, P3).
    const heading = must(alert.querySelector(".ds-alert__title"), "title");
    await expect(heading.children).toHaveLength(1);
    await expect(heading.firstElementChild?.tagName).toBe("SPAN");
    const parts = [...(heading.firstElementChild?.children ?? [])];
    await expect(parts.length).toBeGreaterThan(1);
    for (const part of parts) await expect(getComputedStyle(part).display).toBe("inline-block");
    // P3 (a, d): the counted line under the failed round's title is whole at four windows.
    if (description !== "") await expectPhrasesAtEveryWidth(v, [title, description]);
    // No image, no label line, and the button is still offered.
    await expect(v.querySelectorAll("img")).toHaveLength(0);
    await expect(v.querySelectorAll("[data-draft-label], [data-draft-model]")).toHaveLength(0);
    const button = drawButton(v, m);
    await expect(button).not.toHaveAttribute("aria-disabled");
    await expect(button).not.toHaveAttribute("data-loading");
    await expect(v.getAttribute("aria-busy")).toBeNull();
  }
  // A call that threw is `unavailable` to the view, and the button is offered again.
  draw.mockReset();
  draw.mockRejectedValue(new Error("the action threw"));
  await userEvent.click(drawButton(v, m));
  await waitFor(() =>
    expect(v.querySelector(".ds-alert__title")?.textContent).toBe(
      m.business.logoMark.errors.unavailable,
    ),
  );
  await expect(v.querySelector(".ds-alert")).toHaveAttribute("data-variant", "danger");
  await expect(drawButton(v, m)).not.toHaveAttribute("aria-disabled");
  await expectLogoHonesty(canvasElement, m, locale);
}

export const LogoMarkStopped: Story = {
  render: () => <Host initial={logoView("th", "one-colour")} tall={false} />,
  play: ({ canvasElement }) => stoppedPlay(canvasElement, th),
};
export const LogoMarkStoppedEnglish: Story = {
  decorators: [inEnglish],
  render: () => <Host initial={logoView("en", "one-colour")} tall={false} />,
  play: ({ canvasElement }) => stoppedPlay(canvasElement, en),
};

// ----- row 25: picked -----

const pickedFor = (locale: Lang, project: Project) => (draftId: string) =>
  project === "one-colour"
    ? pickedAfterColourView(locale, variationOf(draftId))
    : pickedView(locale, project, variationOf(draftId));

async function pickedPlay(canvasElement: HTMLElement, m: Messages, afterColour: boolean) {
  pick.mockReset();
  draw.mockReset();
  const v = rootOf(canvasElement);
  const locale = localeOf(m);
  // `logo-pick-1`: while the pick is in flight, Draw is inert and a press of it, by mouse or by
  // keyboard, starts nothing; once the pick answers, Draw takes presses again.
  const answer = heldPick();
  await userEvent.click(buttonOf(v, pickName(m, 2)));
  await expect(pick).toHaveBeenCalledTimes(1);
  await expect(pick).toHaveBeenCalledWith("round-1-draft-1");
  const again = buttonOf(v, m.business.logoMark.drawAgain);
  await expect(again).toHaveAttribute("aria-disabled", "true");
  await userEvent.click(again);
  again.focus();
  await userEvent.keyboard("{Enter}");
  await expect(draw).not.toHaveBeenCalled();
  answer(logoPickAnswerOf({ ok: true }));
  await waitFor(() => expect(stateOf(v).dataset["nodeState"]).toBe("picked"));
  await expect(textOf(stateOf(v))).toBe(m.business.state.picked);
  await expect(buttonOf(v, m.business.logoMark.drawAgain)).not.toHaveAttribute("aria-disabled");
  // The pick is the first panel of the fields, with no button, and it is alone in its row.
  const fields = must(v.querySelector<HTMLElement>("[data-fields]"), "fields");
  const first = must(fields.querySelector<HTMLElement>(".ds-panel"), "first panel");
  const picked = must(v.querySelector<HTMLElement>("[data-picked]"), "picked");
  await expect(first).toBe(picked);
  // The picture is the pick's one control: it opens large (ORV-367 row 6).
  await expect(picked.querySelectorAll("button")).toHaveLength(1);
  await expect(buttonOf(picked, largeName(m, 2))).toBeVisible();
  await expect(textOf(must(picked.querySelector("h3"), "name"))).toBe(draftName(m, 2));
  const text = textOf(picked);
  await expect(text).toContain(m.business.logoMark.picked);
  await expect(text).toContain(m.business.logoMark.direction);
  await expect(textOf(must(picked.querySelector("[data-direction]"), "direction line"))).toBe(
    m.business.logoMark.direction,
  );
  await expect(text).toContain(m.business.logoMark.draftLabel);
  await expect(text).toContain(fill(m.business.logoMark.model, { model: LOGO_MODEL }));
  // The three others stay below, each with its label and "Use this draft".
  const rest = tilesOf(v);
  await expect(rest.map((t) => textOf(must(t.querySelector("h3"), "name")))).toEqual([
    draftName(m, 1),
    draftName(m, 3),
    draftName(m, 4),
  ]);
  for (const [i, t] of rest.entries()) {
    const n = [1, 3, 4][i] as number;
    await expect(t.querySelectorAll("[data-draft-label]")).toHaveLength(1);
    await expect(buttonOf(t, pickName(m, n))).toBeVisible();
  }
  await expect(v.querySelectorAll("[data-frame]")).toHaveLength(1);
  // Colour decided after a one-colour round: one line above the estimate invites another round.
  const after = v.querySelector<HTMLElement>("[data-colour-after]");
  if (afterColour) {
    await expect(textOf(must(after, "colour after"))).toBe(m.business.logoMark.frame.colourAfter);
    await expect(after).toBe(
      must(v.querySelector("[data-round-controls]"), "controls").firstElementChild,
    );
  } else {
    await expect(after).toBeNull();
  }
  // The image of the pick is larger than a draft's (240 against about 199 at 1440).
  await atWindow(1440, 1000, async () => {
    const wide = rect(imageBoxOf(picked)).width;
    for (const t of tilesOf(v)) {
      await expect(wide, "the pick's image is wider than a tile's").toBeGreaterThan(
        rect(imageBoxOf(t)).width,
      );
    }
  });
  // P3: the pick's lines, the labels and the model lines, whole at four windows.
  await expectPhrasesAtEveryWidth(
    v,
    [
      m.business.logoMark.picked,
      m.business.logoMark.direction,
      m.business.logoMark.draftLabel,
      modelLine(m),
      ...(afterColour
        ? [m.business.logoMark.frame.colourAfter, m.business.logoMark.frame.oneColour]
        : []),
    ],
    async (width) => expectModelLineSeat(v, width),
  );
  await expectModelIdWhole(v, LOGO_MODEL);
  await expectLogoHonesty(canvasElement, m, locale);
}

export const LogoMarkPicked: Story = {
  render: () => <Host initial={roundView("th", "ready")} picked={pickedFor("th", "ready")} />,
  play: ({ canvasElement }) => pickedPlay(canvasElement, th, false),
};
export const LogoMarkPickedEnglish: Story = {
  decorators: [inEnglish],
  render: () => <Host initial={roundView("en", "ready")} picked={pickedFor("en", "ready")} />,
  play: ({ canvasElement }) => pickedPlay(canvasElement, en, false),
};
export const LogoMarkPickedAfterColour: Story = {
  render: () => (
    <Host initial={roundAfterColourView("th")} picked={pickedFor("th", "one-colour")} />
  ),
  play: ({ canvasElement }) => pickedPlay(canvasElement, th, true),
};
export const LogoMarkPickedAfterColourEnglish: Story = {
  decorators: [inEnglish],
  render: () => (
    <Host initial={roundAfterColourView("en")} picked={pickedFor("en", "one-colour")} />
  ),
  play: ({ canvasElement }) => pickedPlay(canvasElement, en, true),
};

// ----- row 25: a pick that is not stored (`logo-pick-1`, design 7.1) -----

/** The four answers of row 25 that store no pick, as `pickLogoDraft` gives them. */
const PICK_REFUSALS = ["signed-out", "forbidden", "invalid-input", "unavailable"] as const;

/** A pick call that answers only when released, so the play reads the view while it is pending. */
const heldPick = () => {
  let release: (answer: LogoPickAnswer) => void = () => {};
  pick.mockImplementation(
    () =>
      new Promise<LogoPickAnswer>((resolve) => {
        release = resolve;
      }),
  );
  return (answer: LogoPickAnswer) => release(answer);
};

const failureOf = (tile: HTMLElement) =>
  must(tile.querySelector<HTMLElement>("[data-pick-failure]"), "pick failure container");

async function pickFailedPlay(canvasElement: HTMLElement, m: Messages) {
  const v = rootOf(canvasElement);
  const locale = localeOf(m);
  const line = m.business.logoMark.errors.pickFailed;
  const region = regionOf(canvasElement);
  // Every tile holds its own empty alert container, mounted before any answer (P1, P4).
  for (const tile of tilesOf(v)) {
    await expect(failureOf(tile)).toHaveAttribute("role", "alert");
    await expect(failureOf(tile).childElementCount).toBe(0);
    await expect(rect(failureOf(tile)).height).toBe(0);
  }
  /** The view as it was before the press (P5, spec row 25). */
  const expectViewAsBefore = async () => {
    await expect(textOf(stateOf(v))).toBe(m.business.state.awaitingChoice);
    await expect(tilesOf(v).map((t) => t.dataset["draft"])).toEqual(["1", "2", "3", "4"]);
    await expect(v.querySelector("[data-picked]")).toBeNull();
    await expect(textOf(v)).not.toContain(m.business.logoMark.picked);
    for (const [i, tile] of tilesOf(v).entries())
      await expect(buttonOf(tile, pickName(m, i + 1))).toBeVisible();
  };
  // Four refusals in turn, each a press of "Use this draft" on draft 2.
  for (const error of PICK_REFUSALS) {
    pick.mockReset();
    const answer = heldPick();
    const tile = must(tilesOf(v)[1], "draft 2");
    const button = buttonOf(tile, pickName(m, 2));
    await userEvent.click(button);
    await expect(pick).toHaveBeenCalledTimes(1);
    // The press cleared the last line before the answer is in, so a second failure is spoken again.
    await expect(failureOf(tile).childElementCount).toBe(0);
    const refusal = { ok: false, error };
    answer(logoPickAnswerOf(refusal));
    await waitFor(() => expect(textOf(failureOf(tile))).toBe(line));
    // P1: the line sits in draft 2's container on its start edge; the other three are empty, 0 tall.
    const text = must(failureOf(tile).querySelector("p"), "line");
    await expect(failureOf(tile).querySelectorAll("p")).toHaveLength(1);
    await expect(text).not.toHaveAttribute("role");
    near(rect(text).left, rect(must(tile.querySelector("h3"), "name")).left, "line start edge");
    for (const other of tilesOf(v).filter((t) => t !== tile)) {
      await expect(textOf(failureOf(other))).toBe("");
      await expect(rect(failureOf(other)).height).toBe(0);
    }
    // P3: the line is set in phrases: each child a span that does not break inside itself.
    for (const phrase of text.children) {
      await expect(phrase.tagName).toBe("SPAN");
      await expect(getComputedStyle(phrase).display).toBe("inline-block");
    }
    await expect(text.children.length).toBeGreaterThan(0);
    // P2: the danger ink of the token, a line with no surface and no edge of its own.
    await expect(getComputedStyle(text).color).toBe(resolvedColor(text, "--ds-feedback-danger-fg"));
    await expect(getComputedStyle(text).backgroundColor).toBe("rgba(0, 0, 0, 0)");
    // P4: focus stays on the pressed button, which takes presses again.
    await expect(document.activeElement).toBe(button);
    await expect(button).not.toHaveAttribute("aria-disabled");
    await expectViewAsBefore();
  }
  // A call that threw is a failed pick too.
  pick.mockReset();
  pick.mockRejectedValue(new Error("the action threw"));
  const second = must(tilesOf(v)[1], "draft 2");
  await userEvent.click(buttonOf(second, pickName(m, 2)));
  await waitFor(() => expect(textOf(failureOf(second))).toBe(line));
  await expect(pick).toHaveBeenCalledTimes(1);
  // One line in the view at most: a failure on another draft moves it there (P1).
  pick.mockReset();
  pick.mockResolvedValue(logoPickAnswerOf({ ok: false }));
  const third = must(tilesOf(v)[2], "draft 3");
  await userEvent.click(buttonOf(third, pickName(m, 3)));
  await waitFor(() => expect(textOf(failureOf(third))).toBe(line));
  await expect(textOf(failureOf(second))).toBe("");
  await expect(v.querySelectorAll("[data-pick-failure] p")).toHaveLength(1);
  await expectViewAsBefore();
  // P5: a press of Draw clears the line (the draw stub answers a stop, so the node does not change).
  draw.mockReset();
  draw.mockResolvedValue({ kind: "unavailable" });
  await userEvent.click(buttonOf(v, m.business.logoMark.drawAgain));
  await waitFor(() => expect(draw).toHaveBeenCalledTimes(1));
  await expect(v.querySelectorAll("[data-pick-failure] p")).toHaveLength(0);
  await userEvent.click(buttonOf(third, pickName(m, 3)));
  await waitFor(() => expect(textOf(failureOf(third))).toBe(line));
  // P1, P6: at 1440 and at the smallest width, the line sits inside its own tile, under its own
  // button, on the tile's start edge; at 1440 the four tiles stay one height and their buttons on
  // one line with the line shown.
  for (const [width, height] of [
    [1440, 1000],
    [360, 800],
  ] as const) {
    await atWindow(width, height, async () => {
      const now = tilesOf(v);
      const tile = third;
      const text = must(failureOf(tile).querySelector<HTMLElement>("p"), "line");
      const button = buttonOf(tile, pickName(m, 3));
      const at = `at ${width}`;
      await expect(rect(text).left, `line start edge ${at}`).toBeGreaterThanOrEqual(
        rect(tile).left - 0.5,
      );
      near(rect(text).left, rect(must(tile.querySelector("h3"), "name")).left, `line left ${at}`);
      await expect(rect(text).right, `line inside the tile ${at}`).toBeLessThanOrEqual(
        rect(tile).right + 0.5,
      );
      await expect(rect(text).bottom, `line inside the tile ${at}`).toBeLessThanOrEqual(
        rect(tile).bottom + 0.5,
      );
      await expect(rect(text).top, `line under its button ${at}`).toBeGreaterThanOrEqual(
        rect(button).bottom - 0.5,
      );
      for (const other of now.filter((t) => t !== tile)) {
        await expect(rect(failureOf(other)).height, `other containers empty ${at}`).toBe(0);
      }
      if (width === 1440) {
        expectSameHeight(now[0] as Element, ...now.slice(1));
        const buttons = now.map((t, i) => buttonOf(t, pickName(m, i + 1)));
        for (const b of buttons) near(rect(b).top, rect(buttons[0] as Element).top, "button tops");
      } else {
        await expect(
          document.documentElement.scrollWidth,
          "no horizontal scroll at 360",
        ).toBeLessThanOrEqual(360);
      }
      text.scrollIntoView({ block: "nearest" });
      if (locale === "th") expectNoGlyphClip(text, region);
    });
  }
  // P5: a node that arrives with no press here (a new pick) clears the line, though draft 3 is still there.
  window.dispatchEvent(new Event(LATER_NODE));
  await waitFor(() => expect(stateOf(v).dataset["nodeState"]).toBe("picked"));
  await expect(v.querySelectorAll("[data-pick-failure] p")).toHaveLength(0);
  await expect(tilesOf(v).map((t) => t.dataset["draft"])).toEqual(["1", "3", "4"]);
  await expectLogoHonesty(canvasElement, m, locale);
}

export const LogoMarkPickFailed: Story = {
  render: () => (
    <Host initial={roundView("th", "ready")} later={pickedFor("th", "ready")("round-1-draft-1")} />
  ),
  play: ({ canvasElement }) => pickFailedPlay(canvasElement, th),
};
export const LogoMarkPickFailedEnglish: Story = {
  decorators: [inEnglish],
  render: () => (
    <Host initial={roundView("en", "ready")} later={pickedFor("en", "ready")("round-1-draft-1")} />
  ),
  play: ({ canvasElement }) => pickFailedPlay(canvasElement, en),
};

// ----- design D8: a pick from an older round -----

async function olderRoundPlay(canvasElement: HTMLElement, m: Messages) {
  const v = rootOf(canvasElement);
  const picked = must(v.querySelector<HTMLElement>("[data-picked]"), "picked");
  // The pick is from round 1, so it carries its own frame lines; the panel below describes round 2.
  await expect(picked.querySelectorAll("[data-frame-lines]")).toHaveLength(1);
  const own = must(picked.querySelector<HTMLElement>("[data-frame-lines]"), "own frame");
  await expect(textOf(own)).toContain(m.business.logoMark.frame.title);
  await expect(textOf(own)).toContain(m.business.logoMark.frame.oneColour);
  await expect(v.querySelectorAll("[data-frame]")).toHaveLength(1);
  // Round 2's four drafts are all still offered, the picked one not among them.
  await expect(tilesOf(v)).toHaveLength(4);
  await expectLogoHonesty(canvasElement, m, localeOf(m));
}

export const LogoMarkPickedOlderRound: Story = {
  render: () => <Host initial={pickedOlderRoundView("th")} />,
  play: ({ canvasElement }) => olderRoundPlay(canvasElement, th),
};
export const LogoMarkPickedOlderRoundEnglish: Story = {
  decorators: [inEnglish],
  render: () => <Host initial={pickedOlderRoundView("en")} />,
  play: ({ canvasElement }) => olderRoundPlay(canvasElement, en),
};

// ----- row 28: the keyboard at 360 px -----

async function narrowPlay(canvasElement: HTMLElement, m: Messages) {
  draw.mockReset();
  draw.mockResolvedValue({ kind: "drawn" });
  pick.mockReset();
  pick.mockResolvedValue(logoPickAnswerOf({ ok: true }));
  const locale = localeOf(m);
  await atWindow(360, 800, async () => {
    await expectFitsAt360(canvasElement);
    const v = rootOf(canvasElement);
    const region = regionOf(canvasElement);
    const inside = (el: HTMLElement) => {
      el.scrollIntoView({ block: "nearest" });
      const box = rect(region);
      const at = rect(el);
      expect(at.top, `${textOf(el)} starts inside the region`).toBeGreaterThanOrEqual(
        box.top - 0.5,
      );
      expect(at.bottom, `${textOf(el)} ends inside the region`).toBeLessThanOrEqual(
        box.bottom + 0.5,
      );
    };
    // Tab reaches the region, then Draw; Enter draws.
    const button = drawButton(v, m);
    await userEvent.tab();
    await expect(document.activeElement).toBe(region);
    await userEvent.tab();
    await expect(document.activeElement).toBe(button);
    inside(button);
    await expectFocusBorderForm(button);
    await userEvent.keyboard("{Enter}");
    await expect(draw).toHaveBeenCalledTimes(1);
    // A round that returned drafts: focus is on the scroll region at its top, so the state line is read first.
    await waitFor(() => expect(tilesOf(rootOf(canvasElement))).toHaveLength(4));
    await waitFor(() => expect(document.activeElement).toBe(region));
    await expect(region.scrollTop).toBe(0);
    await expect(document.activeElement?.closest("[data-node-state]")).toBeNull();
    const round = rootOf(canvasElement);
    await expect(textOf(stateOf(round))).toBe(m.business.state.awaitingChoice);
    // Colour is still not decided on this project, so no line invites a round in the brand colour.
    await expect(round.querySelector("[data-colour-after]")).toBeNull();
    // Each tile: the image in a 120 px column, the text to its right.
    for (const tile of tilesOf(round)) {
      const box = imageBoxOf(tile);
      await expect(Math.abs(rect(box).width - 120)).toBeLessThanOrEqual(1);
    }
    // P3 e: the label stays beside the image and the model line runs under both, on the start edge.
    expectModelLineSeat(round, 360);
    const first = must(tilesOf(round)[0], "tile 1");
    const label = must(first.querySelector<HTMLElement>("[data-draft-label]"), "label");
    label.scrollIntoView({ block: "nearest" });
    if (locale === "th") expectNoGlyphClip(label, region);
    // Tab order: each picture and its "Use this draft" in draft order, then Draw again.
    for (const n of [1, 2, 3, 4]) {
      await userEvent.tab();
      await expect(document.activeElement).toBe(buttonOf(round, largeName(m, n)));
      await userEvent.tab();
      const focused = document.activeElement as HTMLElement;
      await expect(focused).toBe(buttonOf(round, pickName(m, n)));
      inside(focused);
      if (n === 1) await expectFocusBorderForm(focused);
    }
    await userEvent.tab();
    const again = buttonOf(round, m.business.logoMark.drawAgain);
    await expect(document.activeElement).toBe(again);
    inside(again);
    await expectFocusBorderForm(again);
    await expectFitsAt360(canvasElement);
    // Shift+Tab goes back through the drafts, 4 to 1, each in view.
    for (const n of [4, 3, 2, 1]) {
      await userEvent.tab({ shift: true });
      const focused = document.activeElement as HTMLElement;
      await expect(focused).toBe(buttonOf(round, pickName(m, n)));
      inside(focused);
      await userEvent.tab({ shift: true });
      await expect(document.activeElement).toBe(buttonOf(round, largeName(m, n)));
    }
    // Enter on a draft picks it: one call from the keyboard.
    const second = buttonOf(round, pickName(m, 2));
    region.scrollTop = 400;
    second.focus();
    await userEvent.keyboard("{Enter}");
    await expect(pick).toHaveBeenCalledTimes(1);
    await expect(pick).toHaveBeenCalledWith("round-1-draft-1");
    // A pick moves focus to the region too, back at its top (design V10).
    await waitFor(() => expect(document.activeElement).toBe(region));
    await expect(region.scrollTop).toBe(0);
  });
  await expectLogoHonesty(canvasElement, m, locale);
}

export const LogoMarkNarrow: Story = {
  render: () => (
    <Host
      initial={logoView("th", "one-colour")}
      drawn={roundView("th", "one-colour")}
      picked={pickedFor("th", "one-colour")}
      narrow
    />
  ),
  play: ({ canvasElement }) => narrowPlay(canvasElement, th),
};
export const LogoMarkNarrowEnglish: Story = {
  decorators: [inEnglish],
  render: () => (
    <Host
      initial={logoView("en", "one-colour")}
      drawn={roundView("en", "one-colour")}
      picked={pickedFor("en", "one-colour")}
      narrow
    />
  ),
  play: ({ canvasElement }) => narrowPlay(canvasElement, en),
};

// ----- row 28: the keyboard at desktop width -----

/**
 * The same walk at 1440 (row 28, "at desktop width"): Tab reaches the region, Draw, each "Use this
 * draft" in draft order, then "Draw four more drafts", each in view with its focus ring; Shift+Tab
 * goes back from the last control through draft 4 to draft 1; Enter on a draft picks it.
 */
async function keyboardDesktopPlay(canvasElement: HTMLElement, m: Messages) {
  draw.mockReset();
  draw.mockResolvedValue({ kind: "drawn" });
  pick.mockReset();
  pick.mockResolvedValue(logoPickAnswerOf({ ok: true }));
  await atWindow(1440, 1000, async () => {
    const v = rootOf(canvasElement);
    const region = regionOf(canvasElement);
    /** The control is inside the scroll region and inside the window once scrolled to. */
    const inView = (el: HTMLElement) => {
      el.scrollIntoView({ block: "nearest" });
      const box = rect(region);
      const at = rect(el);
      const what = textOf(el);
      expect(at.top, `${what} starts inside the region`).toBeGreaterThanOrEqual(box.top - 0.5);
      expect(at.bottom, `${what} ends inside the region`).toBeLessThanOrEqual(box.bottom + 0.5);
      expect(at.top, `${what} starts inside the window`).toBeGreaterThanOrEqual(-0.5);
      expect(at.bottom, `${what} ends inside the window`).toBeLessThanOrEqual(
        window.innerHeight + 0.5,
      );
    };
    const button = drawButton(v, m);
    await userEvent.tab();
    await expect(document.activeElement).toBe(region);
    await userEvent.tab();
    await expect(document.activeElement).toBe(button);
    inView(button);
    await expectFocusBorderForm(button);
    await userEvent.keyboard("{Enter}");
    await expect(draw).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(tilesOf(rootOf(canvasElement))).toHaveLength(4));
    await waitFor(() => expect(document.activeElement).toBe(region));
    const round = rootOf(canvasElement);
    // Tab: each picture and its "Use this draft" in draft order, then Draw again.
    for (const n of [1, 2, 3, 4]) {
      await userEvent.tab();
      await expect(document.activeElement).toBe(buttonOf(round, largeName(m, n)));
      inView(document.activeElement as HTMLElement);
      await userEvent.tab();
      const focused = document.activeElement as HTMLElement;
      await expect(focused).toBe(buttonOf(round, pickName(m, n)));
      inView(focused);
      await expectFocusBorderForm(focused);
    }
    await userEvent.tab();
    const again = buttonOf(round, m.business.logoMark.drawAgain);
    await expect(document.activeElement).toBe(again);
    inView(again);
    await expectFocusBorderForm(again);
    // Shift+Tab: back from Draw again through draft 4 to draft 1.
    for (const n of [4, 3, 2, 1]) {
      await userEvent.tab({ shift: true });
      const focused = document.activeElement as HTMLElement;
      await expect(focused).toBe(buttonOf(round, pickName(m, n)));
      inView(focused);
      await expectFocusBorderForm(focused);
      // The first control back through is draft 4's button; its picture is one stop before it.
      if (n > 1) {
        await userEvent.tab({ shift: true });
        await expect(document.activeElement).toBe(buttonOf(round, largeName(m, n)));
      }
    }
    // Enter on draft 1 picks it: one call from the keyboard.
    await userEvent.keyboard("{Enter}");
    await expect(pick).toHaveBeenCalledTimes(1);
    await expect(pick).toHaveBeenCalledWith("round-1-draft-0");
    await waitFor(() => expect(document.activeElement).toBe(region));
  });
}

export const LogoMarkKeyboard: Story = {
  render: () => (
    <Host
      initial={logoView("th", "one-colour")}
      drawn={roundView("th", "one-colour")}
      picked={pickedFor("th", "one-colour")}
    />
  ),
  play: ({ canvasElement }) => keyboardDesktopPlay(canvasElement, th),
};
export const LogoMarkKeyboardEnglish: Story = {
  decorators: [inEnglish],
  render: () => (
    <Host
      initial={logoView("en", "one-colour")}
      drawn={roundView("en", "one-colour")}
      picked={pickedFor("en", "one-colour")}
    />
  ),
  play: ({ canvasElement }) => keyboardDesktopPlay(canvasElement, en),
};

// ----- row 29: the frame's name is markup -----

const HOSTILE = "<img src=x onerror=alert(1)>";

async function untrustedPlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  const v = rootOf(canvasElement);
  const row = must(v.querySelector<HTMLElement>('[data-frame-row="workingName"]'), "name row");
  await expect(textOf(must(row.querySelector("dd"), "name"))).toBe(HOSTILE);
  // Only the four draft pictures are images; the name made no element and no handler.
  const images = [...v.querySelectorAll("img")];
  await expect(images).toHaveLength(4);
  const sources = sourcesOf(hostileRoundView(locale, false));
  for (const [i, img] of images.entries()) {
    await expect(img.getAttribute("alt")).toBe(
      fill(m.business.logoMark.alt, { n: i + 1, name: HOSTILE }),
    );
    await expect(img.getAttribute("src")).toBe(sources[`round-1-draft-${i}`]);
    await expect(img.hasAttribute("onerror")).toBe(false);
  }
  await expect(canvasElement.querySelector("[onerror]")).toBeNull();
  await expect(canvasElement.querySelectorAll("img[src='x']")).toHaveLength(0);
  // The guidebook of the same project shows the name as text too.
  const item = must(canvasElement.querySelector<HTMLElement>("[data-item=logo-mark]"), "item");
  await expect(textOf(item)).toContain(HOSTILE);
  await expect(item.querySelectorAll("img")).toHaveLength(1);
  await expect(item.querySelector("img")?.getAttribute("alt")).toBe(
    fill(m.business.logoMark.alt, { n: 2, name: HOSTILE }),
  );
  await expect(item.querySelector("img")?.getAttribute("src")).toBe(sources["round-1-draft-1"]);
  await expect(item.querySelector("[onerror]")).toBeNull();
}

function Untrusted({ locale }: { locale: Lang }) {
  const picked = hostileRoundView(locale, true);
  const sources = sourcesOf(picked);
  return (
    <>
      <Host initial={hostileRoundView(locale, false)} tall={false} label="board" />
      <GuidebookScreen
        access="ready"
        guidebook={guidebookOf(picked)}
        boardHref="/business/fixture"
        signInHref="/account"
        logo={{ src: sources["round-1-draft-1"] as string, draftNumber: 2 }}
      />
    </>
  );
}

export const LogoMarkUntrustedText: Story = {
  render: () => <Untrusted locale="th" />,
  play: ({ canvasElement }) => untrustedPlay(canvasElement, th, "th"),
};
export const LogoMarkUntrustedTextEnglish: Story = {
  decorators: [inEnglish],
  render: () => <Untrusted locale="en" />,
  play: ({ canvasElement }) => untrustedPlay(canvasElement, en, "en"),
};

// ----- the image states and the edge (design 5.2, I3 to I5) -----

/** A picture no browser can decode: its tile fails to load, as a draft the route refused would. */
const BROKEN = "data:image/png;base64,AAAA";

function ImageStates({ locale }: { locale: Lang }) {
  const m = useMessages();
  const view = roundView(locale, "ready");
  const node = view.foundation.find((n) => n.id === "logo-mark") as FoundationNode;
  const sources = sourcesOf(view);
  const logo: LogoMarkControls = {
    sources: { ...sources, "round-1-draft-2": BROKEN },
    onDraw: async () => ({ kind: "unavailable" }),
    onPick: async () => ({ kind: "picked" }),
  };
  const states = ["loaded", "loading", "failed", "loaded"] as const;
  return (
    <div className="overflow-hidden p-4">
      <ScrollArea label={nodeTitle(m, "logo-mark")} className="h-[56rem]">
        <FoundationNodeView node={node} heading={false} logo={logo} />
      </ScrollArea>
      <Panel data-states>
        <ul className="grid grid-cols-4 gap-3">
          {states.map((status, i) => (
            <li key={`${status}-${i}`}>
              <DraftImageBox
                status={status}
                src={status === "failed" ? undefined : fixtureImage(i)}
                alt={logoDraftAlt(m, i + 1, LOGO_NAME)}
              />
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

async function imageStatesPlay(canvasElement: HTMLElement, m: Messages) {
  const v = rootOf(canvasElement);
  // In the view: the draft whose picture the route refused keeps its draft, its label, its model line and its button.
  await waitFor(() =>
    expect(tilesOf(v).map((t) => imageBoxOf(t).dataset["draftImage"])).toEqual([
      "loaded",
      "loaded",
      "failed",
      "loaded",
    ]),
  );
  const failed = must(tilesOf(v)[2], "tile 3");
  await expect(textOf(imageBoxOf(failed))).toBe(m.business.logoMark.imageFailed);
  await expect(failed.querySelectorAll("img")).toHaveLength(0);
  await expect(failed.querySelectorAll("[data-draft-label]")).toHaveLength(1);
  await expect(failed.querySelectorAll("[data-draft-model]")).toHaveLength(1);
  await expect(buttonOf(failed, pickName(m, 3))).toBeVisible();
  await expect(rect(imageBoxOf(failed)).width).toBeGreaterThan(0);
  // P3: the failed line in the view's own tile breaks only between its phrases at four windows (the
  // extra states Panel below is story scaffolding and is not read).
  await expectPhrasesAtEveryWidth(v, [m.business.logoMark.imageFailed]);
  // Each state of the box: one loading, one failed, two loaded.
  const boxes = [
    ...must(canvasElement.querySelector("[data-states]"), "states").querySelectorAll<HTMLElement>(
      "[data-swatch=image]",
    ),
  ];
  await expect(boxes.map((b) => b.dataset["draftImage"])).toEqual([
    "loaded",
    "loading",
    "failed",
    "loaded",
  ]);
  const group = must(boxes[1]?.querySelector(".ds-skeleton-group"), "skeleton group");
  await expect(group).toHaveAttribute("aria-busy", "true");
  await expect(boxes[1]?.querySelectorAll("img")).toHaveLength(1);
  await expect(textOf(must(boxes[2], "failed box"))).toBe(m.business.logoMark.imageFailed);
  await expect(boxes[0]?.querySelector(".ds-skeleton-group")).toBeNull();
  // The edge of I3: every image box draws the swatch edge over its picture.
  for (const box of canvasElement.querySelectorAll<HTMLElement>("[data-swatch=image]")) {
    const after = getComputedStyle(box, "::after");
    await expect(after.boxShadow, "the edge over the image").not.toBe("none");
    await expect(after.position).toBe("absolute");
  }
}

export const LogoMarkImageStates: Story = {
  render: () => <ImageStates locale="th" />,
  play: ({ canvasElement }) => imageStatesPlay(canvasElement, th),
};
export const LogoMarkImageStatesEnglish: Story = {
  decorators: [inEnglish],
  render: () => <ImageStates locale="en" />,
  play: ({ canvasElement }) => imageStatesPlay(canvasElement, en),
};

/**
 * The edge of I3 read from pixels (L-0018): a draft whose ground is close to the card keeps a 1 px
 * edge on both sides, in the colour the recipe gives it, painted over the draft's own ground. In
 * light the white drafts (1 and 3) sit on the grey panel; in dark the near-black one (4, the colour
 * of the dark card) sits on gray.750. `expectEdgeInk` cannot see a 16 percent edge beside a near
 * white ground (a gap of 45 against its threshold of 48), so the colour is named instead.
 */
async function edgePlay(
  canvasElement: HTMLElement,
  drafts: Array<[draft: string, ground: string]>,
) {
  if (!inVitest) return;
  const v = rootOf(canvasElement);
  for (const tile of tilesOf(v)) {
    const ground = drafts.find(([draft]) => draft === tile.dataset["draft"])?.[1];
    if (ground === undefined) continue;
    const box = imageBoxOf(tile);
    box.scrollIntoView({ block: "center" });
    const edge = lastShadowColor(getComputedStyle(box, "::after").boxShadow);
    await expectEdgeColour(box, ["left", "right", "top", "bottom"], edge, 1, ground);
  }
}

export const LogoMarkEdgeLight: Story = {
  render: () => <Host initial={roundView("th", "ready")} />,
  play: ({ canvasElement }) =>
    edgePlay(canvasElement, [
      ["1", "#FFFFFF"],
      ["3", "#FFFFFF"],
    ]),
};
export const LogoMarkEdgeDark: Story = {
  render: () => (
    <Under profile="neutral" mode="dark">
      <Host initial={roundView("th", "ready")} />
    </Under>
  ),
  play: ({ canvasElement }) => edgePlay(canvasElement, [["4", "#1E1D26"]]),
};

// ----- row 27: honesty on every state -----

function EveryState({ locale }: { locale: Lang }) {
  const labelled = (key: string, view: BusinessView) => (
    <Host key={key} initial={view} label={key} tall={false} />
  );
  return (
    <>
      {labelled("waiting", logoView(locale, "waiting-type"))}
      {labelled("ready", logoView(locale, "one-colour"))}
      {labelled("round", roundView(locale, "ready"))}
      {labelled("partial", roundView(locale, "ready", 2))}
      {labelled("failed round", roundView(locale, "ready", 0))}
      {labelled("picked", pickedView(locale, "ready"))}
      {labelled("after colour", pickedAfterColourView(locale))}
      {labelled("older round", pickedOlderRoundView(locale))}
    </>
  );
}

async function honestyPlay(canvasElement: HTMLElement, m: Messages) {
  const locale = localeOf(m);
  // Every view of every state in one page: the images each have their lines, and no line says done.
  await expect(canvasElement.querySelectorAll('[data-node="logo-mark"]')).toHaveLength(8);
  // 4 + 2 + 4 + 4 + 5 images: a round, a partial round, a pick with three more, the same after colour, and a pick with a newer round.
  await expect(canvasElement.querySelectorAll("img")).toHaveLength(19);
  for (const v of canvasElement.querySelectorAll<HTMLElement>('[data-node="logo-mark"]')) {
    await expectLogoHonesty(v, m, locale);
  }
  // A stored round that returned nothing reads as a failed round after a reload (the fifth view).
  const failedRound = canvasElement.querySelectorAll<HTMLElement>('[data-node="logo-mark"]')[4];
  await expect(failedRound?.querySelectorAll("img")).toHaveLength(0);
  await expect(textOf(must(failedRound?.querySelector(".ds-alert__title"), "failed title"))).toBe(
    m.business.logoMark.errors.aiFailed,
  );
  await expect(failedRound?.querySelector(".ds-alert")).toHaveAttribute("data-variant", "danger");
  // The words themselves, in the lines that name them, are the catalog's.
  const labels = canvasElement.querySelectorAll("[data-draft-label]");
  for (const label of labels) await expect(textOf(label)).toBe(m.business.logoMark.draftLabel);
  // The frame rows hold the person's words and the catalog's, nothing about a finished logo.
  await expect(logoFrameRows(m, { ...roundOfFrame(locale) }).length).toBeGreaterThan(0);
  await expect(foundationFieldLabel(m, "logoType")).not.toBe("");
}

const roundOfFrame = (locale: Lang) => {
  const node = roundView(locale, "ready").foundation.find((n) => n.id === "logo-mark");
  if (node === undefined || node.id !== "logo-mark" || node.round === null)
    throw new Error("no round");
  return node.round.frame;
};

export const LogoMarkHonesty: Story = {
  render: () => <EveryState locale="th" />,
  play: ({ canvasElement }) => honestyPlay(canvasElement, th),
};
export const LogoMarkHonestyEnglish: Story = {
  decorators: [inEnglish],
  render: () => <EveryState locale="en" />,
  play: ({ canvasElement }) => honestyPlay(canvasElement, en),
};

// ----- on the board: the viewer holds the view with the caller's draw and pick -----

function OnBoard({ locale }: { locale: Lang }) {
  const view = roundView(locale, "ready");
  const logo: LogoMarkControls = {
    sources: sourcesOf(view),
    onDraw: async () => draw(),
    onPick: async (draftId) => pick(draftId),
  };
  return (
    <div className="h-dvh">
      <BusinessBoardScreen
        access="ready"
        signInHref="/account"
        listHref="/business"
        view={view}
        logo={logo}
      />
    </div>
  );
}

async function onBoardPlay(canvasElement: HTMLElement, m: Messages) {
  pick.mockReset();
  pick.mockResolvedValue(logoPickAnswerOf({ ok: true }));
  await waitFor(() =>
    expect(canvasElement.querySelector('.react-flow__node[data-id="logo-mark"]')).not.toBeNull(),
  );
  await userEvent.click(
    must(
      canvasElement.querySelector<HTMLElement>('.react-flow__node[data-id="logo-mark"]'),
      "logo mark card",
    ),
  );
  const dialog = await within(document.body).findByRole("dialog", {
    name: nodeTitle(m, "logo-mark"),
  });
  const v = rootOf(dialog);
  // The images are the paths the caller gave, and the buttons are the caller's.
  const expected = sourcesOf(roundView(localeOf(m), "ready"));
  await expect([...v.querySelectorAll("img")].map((img) => img.getAttribute("src"))).toEqual(
    tilesOf(v).map((tile) => expected[String(tile.dataset["draftId"])]),
  );
  await userEvent.click(buttonOf(v, pickName(m, 3)));
  await expect(pick).toHaveBeenCalledWith("round-1-draft-2");
  await expect(buttonOf(v, m.business.logoMark.drawAgain)).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(document.body.querySelector('[role="dialog"]')).toBeNull());
}

export const LogoMarkOnBoard: Story = {
  render: () => <OnBoard locale="th" />,
  play: ({ canvasElement }) => onBoardPlay(canvasElement, th),
};
export const LogoMarkOnBoardEnglish: Story = {
  decorators: [inEnglish],
  render: () => <OnBoard locale="en" />,
  play: ({ canvasElement }) => onBoardPlay(canvasElement, en),
};

/** A round costs money: leaving the step and coming back shows it still running, with no second one. */
export const LogoMarkDrawingKept: Story = {
  render: () => <OnBoard locale="th" />,
  play: async ({ canvasElement }) => {
    draw.mockReset();
    let finish: (answer: LogoDrawAnswer) => void = () => {};
    draw.mockImplementation(() => new Promise<LogoDrawAnswer>((done) => (finish = done)));
    const card = () =>
      must(
        canvasElement.querySelector<HTMLElement>('.react-flow__node[data-id="logo-mark"]'),
        "logo mark card",
      );
    const open = async () => {
      await userEvent.click(card());
      return rootOf(
        await within(document.body).findByRole("dialog", { name: nodeTitle(th, "logo-mark") }),
      );
    };
    const drawing = (v: HTMLElement) =>
      must(v.querySelector<HTMLElement>('[data-choice="draw"]'), "draw button");
    await waitFor(() => expect(card()).toBeVisible());
    let v = await open();
    await userEvent.click(drawing(v));
    await expect(drawing(v)).toHaveAttribute("data-loading");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(document.body.querySelector('[role="dialog"]')).toBeNull());
    v = await open();
    await expect(drawing(v)).toHaveAttribute("data-loading");
    await userEvent.click(drawing(v));
    await expect(draw).toHaveBeenCalledTimes(1);
    finish({ kind: "unavailable" });
    await waitFor(() => expect(drawing(v)).not.toHaveAttribute("data-loading"));
  },
};
