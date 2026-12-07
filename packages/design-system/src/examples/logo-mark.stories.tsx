import type { BusinessView, FoundationNode, LogoDraftVariation } from "@orivilo/intent-engine";
import { guidebookOf } from "@orivilo/intent-engine";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactNode, useMemo, useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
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
  roundView,
  sourcesOf,
} from "./logo-mark-fixtures";
import { expectLogoHonesty } from "./logo-mark-story-helpers";
import {
  type LogoDrawAnswer,
  logoDraftAlt,
  logoEstimateLines,
  logoFrameRows,
} from "./logo-mark-text";
import { DraftImageBox, type LogoMarkControls } from "./logo-mark-view";

type Lang = "th" | "en";
type Project = Parameters<typeof logoView>[1];

/** Shared by every story below; each play resets them first. */
const draw = fn<() => Promise<LogoDrawAnswer>>();
const pick = fn<(draftId: string) => Promise<void>>();

const variationOf = (draftId: string): LogoDraftVariation =>
  Number(draftId.slice(-1)) as LogoDraftVariation;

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
  narrow = false,
  label,
  tall = true,
}: {
  initial: BusinessView;
  /** The view once a draw answered `drawn`. */
  drawn?: BusinessView | undefined;
  /** The view once a draft is picked. */
  picked?: ((draftId: string) => BusinessView) | undefined;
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
  const logo: LogoMarkControls = {
    sources,
    onDraw: async () => {
      const answer = await draw();
      if (answer.kind === "drawn" && drawn !== undefined) setView(drawn);
      return answer;
    },
    onPick: async (draftId) => {
      await pick(draftId);
      if (picked !== undefined) setView(picked(draftId));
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

const localeOf = (m: Messages): Lang => (m === th ? "th" : "en");

/** Holds a story's two cases in one frame, each with its own label (story-only copy). */
function Cases({ children }: { children: ReactNode }) {
  return <div className="flex flex-col">{children}</div>;
}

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
  // The logo type, the working name, the core idea, the colour row and the headlines, in order.
  await expect(rows(frame)).toEqual([
    "logoType",
    "workingName",
    "coreIdea",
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

/** The five answers of row 24, each with the alert it must show. */
const STOPS = (m: Messages) => {
  const errors = m.business.logoMark.errors;
  const stop = (
    answer: LogoDrawAnswer,
    variant: "danger" | "info",
    title: string,
    description = "",
  ) => ({ answer, variant, title, description });
  return [
    stop({ kind: "failed" }, "danger", errors.aiFailed, m.business.logoMark.counted),
    stop({ kind: "ai-not-configured" }, "info", errors.aiNotConfigured),
    stop(
      { kind: "ai-rate-limited", retryAt: "2026-12-07T07:00:00.000Z" },
      "info",
      fill(errors.aiRateLimited, { time: "14:00" }),
    ),
    stop({ kind: "ai-spend-cap" }, "info", errors.aiSpendCap),
    stop({ kind: "unavailable" }, "danger", errors.unavailable),
  ];
};

async function stoppedPlay(canvasElement: HTMLElement, m: Messages) {
  const v = rootOf(canvasElement);
  const locale = localeOf(m);
  for (const { answer, variant, title, description } of STOPS(m)) {
    draw.mockReset();
    draw.mockResolvedValue(answer);
    const before = draw.mock.calls.length;
    await userEvent.click(drawButton(v, m));
    await waitFor(() => expect(draw.mock.calls.length).toBe(before + 1));
    await waitFor(() => expect(v.querySelector(".ds-alert__title")?.textContent).toBe(title));
    const alert = must(v.querySelector<HTMLElement>(".ds-alert"), "alert");
    await expect(v.querySelectorAll(".ds-alert")).toHaveLength(1);
    await expect(alert).toHaveAttribute("data-variant", variant);
    await expect(textOf(must(alert.querySelector(".ds-alert__title"), "title"))).toBe(title);
    await expect(textOf(must(alert.querySelector(".ds-alert__description"), "description"))).toBe(
      description,
    );
    // Danger in the alert region, info in the status region; neither alert speaks by itself.
    await expect(alert.parentElement?.parentElement?.getAttribute("role")).toBe(
      variant === "danger" ? "alert" : "status",
    );
    await expect(alert).not.toHaveAttribute("role");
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
  pick.mockResolvedValue(undefined);
  const v = rootOf(canvasElement);
  const locale = localeOf(m);
  await userEvent.click(buttonOf(v, pickName(m, 2)));
  await expect(pick).toHaveBeenCalledTimes(1);
  await expect(pick).toHaveBeenCalledWith("round-1-draft-1");
  await waitFor(() => expect(stateOf(v).dataset["nodeState"]).toBe("picked"));
  await expect(textOf(stateOf(v))).toBe(m.business.state.picked);
  // The pick is the first panel of the fields, with no button, and it is alone in its row.
  const fields = must(v.querySelector<HTMLElement>("[data-fields]"), "fields");
  const first = must(fields.querySelector<HTMLElement>(".ds-panel"), "first panel");
  const picked = must(v.querySelector<HTMLElement>("[data-picked]"), "picked");
  await expect(first).toBe(picked);
  await expect(picked.querySelectorAll("button")).toHaveLength(0);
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
  pick.mockResolvedValue(undefined);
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
      const labels = must(tile.querySelector<HTMLElement>("[data-labels]"), "labels");
      await expect(rect(labels).left).toBeGreaterThanOrEqual(rect(box).right - 0.5);
    }
    const first = must(tilesOf(round)[0], "tile 1");
    const label = must(first.querySelector<HTMLElement>("[data-draft-label]"), "label");
    label.scrollIntoView({ block: "nearest" });
    if (locale === "th") expectNoGlyphClip(label, region);
    // Tab order: each "Use this draft" in draft order, then Draw again.
    for (const n of [1, 2, 3, 4]) {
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
    onPick: async () => {},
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
    <BusinessBoardScreen
      access="ready"
      signInHref="/account"
      listHref="/business"
      view={view}
      logo={logo}
    />
  );
}

async function onBoardPlay(canvasElement: HTMLElement, m: Messages) {
  pick.mockReset();
  pick.mockResolvedValue(undefined);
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
