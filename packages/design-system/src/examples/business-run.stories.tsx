import type { BusinessView, RunStepId } from "@orivilo/intent-engine";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { atWindow } from "../testing/window";
import { useLocale } from "../i18n/LocaleProvider";
import type { Locale } from "../i18n/locale";
import { fill, type Messages } from "../i18n/messages/index";
import { BusinessBoardScreen } from "./business-board";
import {
  en,
  expectFitsAt360,
  FixtureNote,
  inEnglish,
  openTheList,
  textOf,
  th,
} from "./business-story-helpers";
import { NODE_BOXES } from "./business-graph";
import { nodeTitle } from "./business-text";
import { GLIDE_AFTER_MS, GLIDE_MS } from "./run-frame";
import { sourcesOf } from "./logo-mark-fixtures";
import { retryLabel, type RunHeld } from "./node-mark";
import { FLOATING } from "./stage-lines";
import { runFixture, type RunMoment } from "./run-fixtures";

interface HostProps {
  moment: RunMoment;
  held?: RunHeld | undefined;
  /** The moments the run goes through by itself, each after `every` ms, as the hook would bring them. */
  then?: readonly RunMoment[] | undefined;
  every?: number | undefined;
  onStop?: (() => void) | undefined;
  onGo?: (() => void) | undefined;
  onOffer?: ((steps: RunStepId[]) => void) | undefined;
  onStep?: ((step: RunStepId) => void) | undefined;
  narrow?: boolean | undefined;
  /** Why a press was not taken, as the page would say it. */
  failure?: { step: RunStepId; line: string } | undefined;
  onEnter?: ((entry: unknown) => void) | undefined;
  /** AI did not read the form, while the run drafts all the same. */
  unread?: boolean | undefined;
}

const FREE: RunHeld = { halted: null, pending: null };

/**
 * The board on a sample run. Every moment comes out of the engine's own view; nobody gave these
 * answers, no model wrote a draft and no AI drew a picture.
 */
function Host({
  moment,
  held = FREE,
  then = [],
  every = 3_000,
  onStop = () => {},
  onGo = () => {},
  onOffer = () => {},
  onStep = () => {},
  narrow = false,
  failure,
  onEnter = () => {},
  unread = false,
}: HostProps) {
  const locale: Locale = useLocale();
  const [at, setAt] = useState(0);
  // A press of a step is under way until the next moment arrives, as the page keeps it.
  const [busy, setBusy] = useState<RunStepId | null>(null);
  const now = at === 0 ? moment : (then[at - 1] ?? moment);
  const built: BusinessView = runFixture(locale, now);
  const view: BusinessView = unread
    ? { ...built, reading: { status: "rule-based", reason: "ai-failed" } }
    : built;
  const next = at < then.length;
  return (
    <div className={narrow ? "w-[360px] max-w-full" : undefined} data-narrow={narrow || undefined}>
      {/* The screen takes the whole window, as in the app; the note stands after it. */}
      <div className="h-dvh">
        <BusinessBoardScreen
          access="ready"
          view={view}
          signInHref="/account"
          listHref="/business"
          guidebookHref="/business/fixture/guidebook"
          logo={{
            sources: sourcesOf(view),
            onDraw: async () => ({ kind: "drawn" }),
            onPick: async () => ({ kind: "picked" }),
          }}
          foundation={{ pending: null, onEnter, onDraft: () => onStep("brand") }}
          positioning={{ pending: null, onChoose: () => {}, onDraft: () => onStep("positioning") }}
          run={{
            held,
            failure,
            busy,
            onStop,
            onGo,
            onOffer,
            onStep: (step) => {
              if (then.length > 0) setBusy(step);
              onStep(step);
            },
          }}
        />
      </div>
      <FixtureNote drafts />
      {then.length === 0 ? null : (
        <button
          type="button"
          className="sr-only"
          data-advance=""
          data-every={every}
          onClick={() => {
            setBusy(null);
            setAt((i) => Math.min(then.length, i + 1));
          }}
        >
          {next ? "Next moment" : "Last moment"}
        </button>
      )}
    </div>
  );
}

const meta = {
  title: "Examples/Application: Business run",
  component: Host,
  args: { moment: "start", onStop: fn(), onGo: fn(), onOffer: fn(), onStep: fn() },
  // The plays read the rows of the list, which is closed at first under 1240 px.
  beforeEach: openTheList,
  parameters: {
    docs: {
      description: {
        component:
          "The run after the form on the board (ORV-374): the region that takes the place of the next step, how each node stands on its card, in the list and in the step's slot, the floating line beside an open step, and the offer on an older board. Every project is a labelled fixture; no model wrote these drafts and no AI drew these pictures. The page that renders it owns the one `main`.",
      },
    },
  },
} satisfies Meta<typeof Host>;

export default meta;
type Story = StoryObj<typeof meta>;

// ----- helpers -----

const card = (root: ParentNode, id: string) =>
  root.querySelector<HTMLElement>(`.react-flow__node[data-id="${id}"]`) as HTMLElement;
const markOf = (root: ParentNode, id: string) =>
  card(root, id).querySelector<HTMLElement>(".ds-node") as HTMLElement;
const row = (root: ParentNode, id: string) =>
  root.querySelector<HTMLElement>(`[data-path-node="${id}"]`) as HTMLElement;
const region = (root: ParentNode) => root.querySelector<HTMLElement>("[data-run-region]");
const ringed = (root: ParentNode) =>
  [...root.querySelectorAll<HTMLElement>('.ds-node[data-status="running"]')].map(
    (el) => el.closest(".react-flow__node")?.getAttribute("data-id") ?? "",
  );

async function ready(root: HTMLElement) {
  await waitFor(() => {
    expect(root.querySelectorAll(".react-flow__node")).toHaveLength(14);
    for (const n of root.querySelectorAll<HTMLElement>(".react-flow__node"))
      expect(n.style.visibility).not.toBe("hidden");
  });
}

const viewport = (root: HTMLElement) =>
  (root.querySelector(".react-flow__viewport") as HTMLElement).style.transform;
const zoomOf = (root: HTMLElement) => new DOMMatrix(viewport(root)).a;

/** The board's view has been moved off its first place and has stayed there. */
async function framed(root: HTMLElement) {
  let last = "";
  await waitFor(
    async () => {
      const now = viewport(root);
      const same = now === last && !now.startsWith("translate(0px, 0px) scale(1)");
      last = now;
      await new Promise((done) => setTimeout(done, 150));
      expect(same).toBe(true);
    },
    { timeout: 6_000, interval: 0 },
  );
}

/** Whether a node's card stands wholly inside the board. */
const seen = (root: ParentNode, id: string) => {
  const pane = (root.querySelector(".react-flow") as HTMLElement).getBoundingClientRect();
  const box = card(root, id).getBoundingClientRect();
  return (
    box.left >= pane.left - 0.5 &&
    box.right <= pane.right + 0.5 &&
    box.top >= pane.top - 0.5 &&
    box.bottom <= pane.bottom + 0.5
  );
};

/**
 * No card's title is cut while the run is on (design D1): near, the header's name is no wider than
 * its box; from far, the name over the card shows. A far name may be cut: it ends before the next
 * column with an ellipsis (ORV-380 design section 3), and the card's own name says it whole.
 */
async function noCutTitles(root: HTMLElement) {
  const far = root.querySelector(".ds-board")?.hasAttribute("data-far") ?? false;
  const names = [
    ...root.querySelectorAll<HTMLElement>(
      far ? ".react-flow__node .ds-node__far-name" : ".react-flow__node .ds-node__name",
    ),
  ];
  await expect(names).toHaveLength(Object.keys(NODE_BOXES).length);
  await expect(
    names
      .filter((el) =>
        far ? el.getBoundingClientRect().width === 0 : el.scrollWidth > el.clientWidth,
      )
      .map((el) => textOf(el)),
  ).toEqual([]);
}

/** A body never takes a card over its room (design section 11). */
async function expectRooms(root: HTMLElement) {
  for (const [id, { room }] of Object.entries(NODE_BOXES)) {
    const node = card(root, id).querySelector(".ds-node") ?? card(root, id);
    await expect((node as HTMLElement).offsetHeight, `${id} stays in its room`).toBeLessThanOrEqual(
      room,
    );
  }
}

async function startPlay(root: HTMLElement, m: Messages, onStop: unknown) {
  await ready(root);
  const plane = within(region(root) as HTMLElement);
  await expect(region(root)).toHaveAttribute("data-run-region", "on");
  await expect(plane.getByRole("status")).toHaveTextContent(
    fill(m.business.run.lineOn, { filled: "0", total: "10" }),
  );

  // Positioning looks started from the first paint, and no next step stands anywhere.
  await expect(ringed(root)).toEqual(["positioning"]);
  await expect(textOf(markOf(root, "positioning"))).toContain(m.business.next.rail.drafting);
  await expect(card(root, "positioning").querySelector("[data-shape]")).not.toBeNull();
  await expect(textOf(row(root, "positioning"))).toContain(m.business.next.rail.drafting);
  await expect(row(root, "positioning")).not.toHaveAttribute("aria-current");
  await expect(root.querySelector("[data-next-step]")).toBeNull();
  await expect(root.querySelector("[data-next-tile]")).toBeNull();
  await framed(root);
  await noCutTitles(root);
  await userEvent.click(plane.getByRole("button", { name: m.business.run.stop }));
  await expect(onStop).toHaveBeenCalledTimes(1);
}

export const Start: Story = {
  play: async ({ canvasElement, args }) => {
    await startPlay(canvasElement, th, args.onStop);
  },
};

export const StartEnglish: Story = {
  decorators: [inEnglish],
  play: async ({ canvasElement, args }) => {
    await startPlay(canvasElement, en, args.onStop);
  },
};

/** Row 3: what AI drafted, what rules worked out and the form's name never look like a decision. */
async function brandPlay(root: HTMLElement, m: Messages) {
  await ready(root);
  await expect(textOf(markOf(root, "positioning"))).toContain(m.business.draft.by);
  await expect(textOf(markOf(root, "positioning"))).toContain(m.business.mark.choose);
  await expect(textOf(markOf(root, "architecture"))).toContain(m.business.mark.rules);
  await expect(textOf(markOf(root, "name"))).toContain(m.business.mark.form);
  await expect(ringed(root).sort()).toEqual(["core-idea", "identity-frame"]);
  for (const id of ["positioning", "architecture", "name"]) {
    await expect(markOf(root, id)).toHaveAttribute("data-state", "waiting");
  }
  // The list reads the card's own word: a drafted node is quiet, the person's turn is not.
  for (const id of ["architecture", "name"]) {
    await expect(row(root, id).querySelector("[data-faint]")).not.toBeNull();
    await expect(textOf(row(root, id))).toContain(m.business.next.rail.drafted);
  }
  await expect(textOf(row(root, "positioning"))).toContain(m.business.mark.choose);
  await noCutTitles(root);
}

export const Brand: Story = {
  args: { moment: "brand" },
  play: async ({ canvasElement }) => {
    await brandPlay(canvasElement, th);
  },
};

export const BrandEnglish: Story = {
  args: { moment: "brand" },
  decorators: [inEnglish],
  play: async ({ canvasElement }) => {
    await brandPlay(canvasElement, en);
  },
};

export const Logo: Story = {
  args: { moment: "logo" },
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await expect(ringed(canvasElement)).toEqual(["logo-mark"]);
    await expect(textOf(markOf(canvasElement, "logo-mark"))).toContain(
      th.business.next.rail.drawing,
    );
    await expect(textOf(row(canvasElement, "logo-mark"))).toContain(th.business.next.rail.drawing);
    // Row 8: the gates do not stop the run; what follows says what it waits for.
    await expect(textOf(markOf(canvasElement, "core-idea"))).toContain(
      fill(th.business.mark.waits, { gates: nodeTitle(th, "positioning") }),
    );
    await noCutTitles(canvasElement);
  },
};

/** The end: the plane hands over, and the carried picture and colour are marked as drafts. */
async function donePlay(root: HTMLElement, m: Messages) {
  await ready(root);
  await expect(region(root)).toHaveAttribute("data-run-region", "done");
  await expect(textOf(region(root) as HTMLElement)).toContain(m.business.run.doneTitle);
  await expect(ringed(root)).toEqual([]);
  await expect(card(root, "logo-mark").querySelector("[data-carried]")).not.toBeNull();
  await expect(card(root, "logo-mark").querySelectorAll("[data-draft-image]")).toHaveLength(4);
  await expect(markOf(root, "color")).toHaveAttribute("data-state", "waiting");
  await framed(root);
  await noCutTitles(root);
  await expectRooms(root);
  const open = within(region(root) as HTMLElement).getByRole("button", {
    name: fill(m.business.next.open, { node: nodeTitle(m, "positioning") }),
  });
  await expect(open).toBeVisible();
  // R6: the card's own button holds its card, the seen words first.
  const action = card(root, "positioning").querySelector<HTMLElement>(".ds-node__act");
  await expect(action).toHaveAccessibleName(
    fill(m.node.actionName, {
      action: textOf(action as HTMLElement),
      title: nodeTitle(m, "positioning"),
    }),
  );
  await expect(card(root, "positioning")).toHaveAccessibleName(
    new RegExp(`, ${m.graph.nodeTurnLabel.split(", ").at(-1)}$`),
  );
}

/** F1: at the end of a run the card whose turn it is stands whole beside the brand. */
const endHolds = async (root: HTMLElement) => {
  for (const [width, height] of [
    [1440, 900],
    [1280, 800],
  ] as const) {
    await atWindow(width, height, async () => {
      await waitFor(async () => {
        for (const id of ["positioning", "core-idea", "logo-mark", "color", "typography"])
          await expect(seen(root, id), `${id} is whole at ${width}`).toBe(true);
      });
    });
  }
};

export const DoneHoldsTheTurn: Story = {
  args: { moment: "done" },
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await endHolds(canvasElement);
  },
};

/** The same when the run ends while the person watches: the view glides to it. */
export const LiveRunEndsOnTheTurn: Story = {
  args: { moment: "logo", then: ["done"] },
  play: async ({ canvasElement }) => {
    await atWindow(1440, 900, async () => {
      await ready(canvasElement);
      await framed(canvasElement);
      await advance(canvasElement);
      await waitFor(() => expect(seen(canvasElement, "positioning")).toBe(true), {
        timeout: 4_000,
      });
    });
  },
};

export const Done: Story = {
  args: { moment: "done" },
  play: async ({ canvasElement }) => {
    await donePlay(canvasElement, th);
  },
};

export const DoneEnglish: Story = {
  args: { moment: "done" },
  decorators: [inEnglish],
  play: async ({ canvasElement }) => {
    await donePlay(canvasElement, en);
  },
};

export const Stopped: Story = {
  args: { moment: "stopped" },
  play: async ({ canvasElement, args }) => {
    await ready(canvasElement);
    await expect(ringed(canvasElement)).toEqual([]);
    const plane = within(region(canvasElement) as HTMLElement);
    await expect(plane.getByRole("status")).toHaveTextContent(th.business.run.kept);
    await userEvent.click(plane.getByRole("button", { name: th.business.run.go }));
    await expect(args.onGo).toHaveBeenCalledTimes(1);
  },
};

export const Offline: Story = {
  args: { moment: "brand", held: { halted: "unreachable", pending: null } },
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    // Nothing on the page claims to be working.
    await expect(ringed(canvasElement)).toEqual([]);
    await expect(canvasElement.querySelector("[data-making]")).toBeNull();
    await expect(textOf(region(canvasElement) as HTMLElement)).toContain(th.business.run.offline);
  },
};

/** D26 on the framed cards: after a refusal no card says the server cannot be reached. */
export const RefusedIsNotALostServer: Story = {
  args: { moment: "brand", held: { halted: "refused", pending: null, again: "go" } },
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    await expect(ringed(canvasElement)).toEqual([]);
    for (const id of ["identity-frame", "core-idea"])
      await expect(textOf(markOf(canvasElement, id))).not.toContain(th.business.run.offline);
  },
};

/** Row 12: an older board holds what it held, and one button offers the run with its cost. */
async function offerPlay(root: HTMLElement, m: Messages, onOffer: unknown) {
  await ready(root);
  await expect(region(root)).toBeNull();
  await expect(root.querySelector("[data-next-step]")).not.toBeNull();
  await expect(ringed(root)).toEqual([]);
  const offer = root.querySelector<HTMLElement>("[data-run-offer]") as HTMLElement;
  await expect(textOf(offer)).toContain("$0.");
  await userEvent.click(within(offer).getByRole("button", { name: m.business.run.offer }));
  await expect(onOffer).toHaveBeenCalledTimes(1);
  await expect(onOffer).toHaveBeenCalledWith(runFixture("th", "offer").run?.offer?.steps);
}

export const Offer: Story = {
  args: { moment: "offer" },
  play: async ({ canvasElement, args }) => {
    await offerPlay(canvasElement, th, args.onOffer);
  },
};

export const OfferEnglish: Story = {
  args: { moment: "offer" },
  decorators: [inEnglish],
  play: async ({ canvasElement, args }) => {
    await offerPlay(canvasElement, en, args.onOffer);
  },
};

// ----- a step open beside the board -----

const openStep = async (root: HTMLElement, id: string) => {
  await userEvent.click(row(root, id));
  return await waitFor(() => {
    const panel = root.querySelector<HTMLElement>("[data-step-panel]");
    expect(panel).not.toBeNull();
    return panel as HTMLElement;
  });
};

/** Row 6: the panel works as always while the run goes on; the slot says the state. */
export const StepBesideTheRun: Story = {
  args: { moment: "brand" },
  play: async ({ canvasElement }) => {
    await atWindow(1440, 900, async () => {
      await ready(canvasElement);
      await framed(canvasElement);
      const panel = await openStep(canvasElement, "positioning");
      const slot = panel.querySelector<HTMLElement>("[data-node-slot]") as HTMLElement;
      await expect(textOf(slot)).toContain(th.business.draft.by);
      // One state line, in the slot, and option 1 goes on for now.
      await expect(panel.querySelectorAll("[data-node-state]")).toHaveLength(1);
      const first = panel.querySelector<HTMLElement>('[data-option="1"]') as HTMLElement;
      await expect(textOf(first)).toContain(th.business.mark.carried);
    });
  },
};

/** Row 6: the run says its line at the board's top, and the opened card stands clear of it. */
export const LineOverTheBoard: Story = {
  args: { moment: "brand" },
  play: async ({ canvasElement, args }) => {
    await atWindow(1440, 900, async () => {
      await ready(canvasElement);
      await framed(canvasElement);
      await openStep(canvasElement, "positioning");
      const float = await waitFor(() => {
        const line = canvasElement.querySelector<HTMLElement>("[data-run-float]");
        expect(line).not.toBeNull();
        return line as HTMLElement;
      });
      const board = (
        canvasElement.querySelector("[data-board-box]") as HTMLElement
      ).getBoundingClientRect();
      const box = float.getBoundingClientRect();
      // 12 under the top row (ORV-379 design section 2).
      await expect(Math.round(box.top - board.top)).toBe(68);
      await expect(box.left).toBeGreaterThanOrEqual(board.left);
      await expect(box.right).toBeLessThanOrEqual(board.right);
      await waitFor(() =>
        expect(
          card(canvasElement, "positioning").getBoundingClientRect().top,
        ).toBeGreaterThanOrEqual(box.bottom),
      );
      await userEvent.click(within(float).getByRole("button", { name: th.business.run.stop }));
      await expect(args.onStop).toHaveBeenCalledTimes(1);
    });
  },
};

/** Row 7: a step that could not be made says why on its node and offers to try again. */
export const Limit: Story = {
  args: { moment: "limit" },
  play: async ({ canvasElement, args }) => {
    await atWindow(1440, 900, async () => {
      await ready(canvasElement);
      await expect(markOf(canvasElement, "core-idea")).toHaveAttribute("data-state", "failed");
      await expect(textOf(markOf(canvasElement, "core-idea"))).toContain(
        th.business.mark.notDrafted,
      );
      // Nodes that do not rest on the step still hold a value.
      await expect(markOf(canvasElement, "architecture")).toHaveAttribute("data-state", "waiting");
      const panel = await openStep(canvasElement, "core-idea");
      const slot = panel.querySelector<HTMLElement>("[data-node-slot]") as HTMLElement;
      await expect(textOf(slot)).toContain("14:40");
      // D33: the button names the price, and the step holds no other AI button.
      await expect(panel.querySelector('[data-choice="draft"]')).toBeNull();
      const retry = fill(th.business.run.retryCost, { amount: "US$0.02" });
      await userEvent.click(within(slot).getByRole("button", { name: retry }));
      await expect(args.onStep).toHaveBeenCalledWith("brand");
    });
  },
};

export const NotSetUp: Story = {
  args: { moment: "notSetUp" },
  play: async ({ canvasElement }) => {
    await atWindow(1440, 900, async () => {
      await ready(canvasElement);
      await expect(textOf(markOf(canvasElement, "core-idea"))).toContain(th.business.mark.open);
      const panel = await openStep(canvasElement, "core-idea");
      const slot = panel.querySelector<HTMLElement>("[data-node-slot]") as HTMLElement;
      await expect(textOf(slot)).toContain(th.business.run.notSetUp);
      await expect(within(slot).queryByRole("button")).toBeNull();
    });
  },
};

/** Row 10: a changed value marks what rests on it, and nothing is drawn again by itself. */
export const LogoOutOfDate: Story = {
  args: { moment: "logoChanged" },
  play: async ({ canvasElement, args }) => {
    await atWindow(1440, 900, async () => {
      await ready(canvasElement);
      await expect(markOf(canvasElement, "logo-mark")).toHaveAttribute("data-state", "changed");
      await expect(textOf(markOf(canvasElement, "logo-mark"))).toContain(
        th.business.mark.drawAgain,
      );
      await expect(args.onStep).not.toHaveBeenCalled();
      const panel = await openStep(canvasElement, "logo-mark");
      const slot = panel.querySelector<HTMLElement>("[data-node-slot]") as HTMLElement;
      // AI wrote what stands there, so the line says who.
      await expect(textOf(slot)).toContain(th.business.panel.draftChanged);
      const again = within(slot).getByRole("button");
      await expect(textOf(again)).toContain("US$");
      // One button for one act: the logo view draws none of its own.
      await expect(panel.querySelector('[data-choice="draw"]')).toBeNull();
      await userEvent.click(again);
      await expect(args.onStep).toHaveBeenCalledWith("logo");
    });
  },
};

/** The draft button in a step claims the step: the wrapper's `onDraft`. */
export const DraftedPictureGoesOn: Story = {
  args: { moment: "done" },
  play: async ({ canvasElement }) => {
    await atWindow(1440, 900, async () => {
      await ready(canvasElement);
      const panel = await openStep(canvasElement, "logo-mark");
      const first = panel.querySelector<HTMLElement>('[data-draft="1"]') as HTMLElement;
      await expect(textOf(first)).toContain(th.business.mark.carried);
      await expect(
        [...panel.querySelectorAll("[data-draft]")].filter((el) =>
          textOf(el).includes(th.business.mark.carried),
        ),
      ).toHaveLength(1);
    });
  },
};

// ----- the order of a fill and whose the view is -----

const advance = (root: HTMLElement) =>
  userEvent.click(root.querySelector("[data-advance]") as HTMLElement);
const fadesOf = (root: ParentNode, id: string) =>
  (card(root, id).querySelector("[data-card-rest]") as HTMLElement)
    .getAnimations()
    .filter((a) => a.id === "run-fill")
    .map((a) => a.effect?.getTiming().delay);
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Row 2: the cards of one fill fade in left to right, and the view glides two seconds after it. */
export const FillsLeftToRight: Story = {
  args: { moment: "start", then: ["brand", "color", "logo", "done"] },
  play: async ({ canvasElement }) => {
    await atWindow(1280, 800, async () => {
      await ready(canvasElement);
      await framed(canvasElement);
      await expect(seen(canvasElement, "positioning"), "positioning is framed").toBe(true);
      // What feeds Positioning, as far as it fits at a size to read.
      await expect(seen(canvasElement, "business-core"), "business-core is framed").toBe(true);
      const first = viewport(canvasElement);
      await advance(canvasElement);
      if (!still()) await expect(fadesOf(canvasElement, "positioning")).toEqual([0]);
      // The work never waits for the view: it moves only later.
      await expect(viewport(canvasElement)).toBe(first);
      await waitFor(() => expect(viewport(canvasElement)).not.toBe(first), { timeout: 4_000 });
      await framed(canvasElement);
      // The card being made and what feeds it: Core idea comes too where the board is wide enough.
      for (const id of ["identity-frame", "positioning"])
        await expect(seen(canvasElement, id), `${id} is framed`).toBe(true);
    });
  },
};

/** A board the person moved stays where they put it to the end of the run. */
export const ThePersonsView: Story = {
  args: { moment: "start", then: ["brand", "color", "logo", "done"] },
  play: async ({ canvasElement }) => {
    await atWindow(1280, 800, async () => {
      await ready(canvasElement);
      await framed(canvasElement);
      const pane = canvasElement.querySelector<HTMLElement>(".react-flow__pane") as HTMLElement;
      // Two fingers, then a step of a mouse wheel: each is the person's move.
      for (const deltaY of [40, 120]) {
        pane.dispatchEvent(new WheelEvent("wheel", { deltaY, bubbles: true, cancelable: true }));
      }
      await framed(canvasElement);
      const theirs = viewport(canvasElement);
      await advance(canvasElement);
      await new Promise((done) => setTimeout(done, 3_200));
      await expect(viewport(canvasElement)).toBe(theirs);
    });
  },
};

/**
 * Two quick presses on the small map's button while the board glides move nothing of the person's:
 * the glide goes on, and the run keeps its say over the view (ORV-394 row 5).
 */
export const TheMapsButtonIsNoMove: Story = {
  args: { moment: "start", then: ["brand", "logo", "done"] },
  play: async ({ canvasElement }) => {
    await atWindow(1280, 800, async () => {
      await ready(canvasElement);
      await framed(canvasElement);
      const map = part(canvasElement, '[data-command="board.toggle-minimap"]');
      const before = viewport(canvasElement);
      await advance(canvasElement);
      await waitFor(() => expect(viewport(canvasElement)).not.toBe(before), {
        timeout: 4_000,
        interval: 10,
      });
      await userEvent.dblClick(map);
      await expect(document.activeElement).toBe(map);
      await framed(canvasElement);
      const first = viewport(canvasElement);
      await advance(canvasElement);
      await waitFor(() => expect(viewport(canvasElement)).not.toBe(first), { timeout: 4_000 });
    });
  },
};

/**
 * A run that goes on from the end view is followed again: the end stands under a size that reads,
 * so all cards in view stop no glide there (ORV-394, ORV-368 design section 4).
 */
export const ARunThatGoesOnFromTheEndIsFollowed: Story = {
  args: { moment: "failed", then: ["retriedRunOn"] },
  play: async ({ canvasElement }) => {
    await atWindow(1440, 900, async () => {
      await ready(canvasElement);
      await framed(canvasElement);
      await expect(zoomOf(canvasElement)).toBeLessThan(0.6);
      await advance(canvasElement);
      await waitFor(() => expect(zoomOf(canvasElement)).toBeGreaterThanOrEqual(0.7), {
        timeout: 5_000,
      });
    });
  },
};

/** Where the fourteen do not fit, "whole board" says the number it frames (ORV-394). */
export const TheWholeBoardSaysWhatItFrames: Story = {
  args: { moment: "done" },
  play: async ({ canvasElement }) => {
    await atWindow(1180, 800, async () => {
      await ready(canvasElement);
      await framed(canvasElement);
      await userEvent.click(part(canvasElement, '[data-command="board.zoom-to-fit"]'));
      await waitFor(() =>
        expect(textOf(canvasElement)).toContain(fill(th.board.fitAll, { count: 10 })),
      );
    });
  },
};

// ----- the board never moves by itself under a person's hands (ORV-380 R1, N1) -----

const glided = () => new Promise((done) => setTimeout(done, GLIDE_AFTER_MS + GLIDE_MS + 200));

type Hand = "mouse" | "touch" | "key";

/** A press of the mouse or of a finger; an open menu turns pointer events off under it. */
async function press(hand: "mouse" | "touch", target: Element) {
  // A finger made by script is no live pointer of the browser, so React Flow's release of it throws.
  const release = Element.prototype.releasePointerCapture;
  Element.prototype.releasePointerCapture = function (id) {
    if (this.hasPointerCapture(id)) release.call(this, id);
  };
  try {
    await userEvent
      .setup({ pointerEventsCheck: 0 })
      .pointer({ keys: hand === "mouse" ? "[MouseLeft]" : "[TouchA]", target });
  } finally {
    Element.prototype.releasePointerCapture = release;
  }
}

const inCard = () => document.activeElement?.closest(".react-flow__node") ?? null;

/**
 * Focus on Positioning's card as a key brings it, and no other card passed on the way: a Tab that
 * pans to a card out of sight makes the view the person's (ORV-379 design section 5).
 */
async function tabToCard(root: HTMLElement) {
  await userEvent.keyboard("a");
  card(root, "positioning").focus({ preventScroll: true });
  await expect(document.activeElement).toBe(card(root, "positioning"));
}

/** The focus leaves the cards by key, for the zoom bar. */
async function tabAway() {
  await userEvent.keyboard("a");
  (document.querySelector('[data-command="board.zoom-in"]') as HTMLElement).focus();
  await expect(inCard()).toBeNull();
}

async function openMenu(root: HTMLElement, hand: Hand) {
  if (hand === "key") {
    await tabToCard(root);
    await userEvent.keyboard("{Shift>}{F10}{/Shift}");
  } else {
    await press(hand, card(root, "positioning").querySelector(".ds-node__menu") as Element);
  }
  await waitFor(() => expect(document.querySelector("[data-node-menu]")).not.toBeNull());
}

type Close = "outside" | "button" | "escape";

async function closeMenu(root: HTMLElement, how: Close, hand: "mouse" | "touch" = "mouse") {
  if (how === "escape") await userEvent.keyboard("{Escape}");
  else
    await press(
      hand,
      how === "outside"
        ? (root.querySelector(".react-flow__pane") as Element)
        : (card(root, "positioning").querySelector(".ds-node__menu") as Element),
    );
  await waitFor(() => expect(document.querySelector("[data-node-menu]")).toBeNull());
}

/** The person takes hold of a card and the next step lands: the view stays while they hold it. */
async function holds(root: HTMLElement, take: () => Promise<void>) {
  await ready(root);
  await framed(root);
  const next = root.querySelector<HTMLElement>("[data-advance]") as HTMLElement;
  await take();
  await framed(root);
  const theirs = viewport(root);
  // Pressed by script: the run moves on its own and takes neither the menu nor the focus.
  next.click();
  await glided();
  await expect(viewport(root), "held").toBe(theirs);
}

/** They let go: the view goes to the run within one look. */
async function letsGo(root: HTMLElement, letGo: () => Promise<void>) {
  await letGo();
  const then = viewport(root);
  await waitFor(() => expect(viewport(root), "let go").not.toBe(then), { timeout: 3_500 });
}

const handsStory = (
  take: (root: HTMLElement) => Promise<void>,
  letGo: (root: HTMLElement) => Promise<void>,
): Story => ({
  args: { moment: "start", then: ["brand"] },
  play: async ({ canvasElement }) => {
    await atWindow(1280, 800, async () => {
      await holds(canvasElement, () => take(canvasElement));
      await letsGo(canvasElement, () => letGo(canvasElement));
    });
  },
});

/** A menu opened and closed by a press is let go at once: the view follows the run. */
const pressedStory = (hand: "mouse" | "touch", how: Close): Story => ({
  args: { moment: "start", then: ["brand"] },
  play: async ({ canvasElement }) => {
    await atWindow(1280, 800, async () => {
      await ready(canvasElement);
      await framed(canvasElement);
      await openMenu(canvasElement, hand);
      const first = viewport(canvasElement);
      (canvasElement.querySelector("[data-advance]") as HTMLElement).click();
      // Past the wait before a glide: the open menu has held it.
      await glided();
      await expect(viewport(canvasElement), "held").toBe(first);
      await letsGo(canvasElement, () => closeMenu(canvasElement, how, hand));
    });
  },
});

export const MouseMenuClosedOutside: Story = pressedStory("mouse", "outside");
export const MouseMenuClosedByItsButton: Story = pressedStory("mouse", "button");
export const MouseMenuClosedByEscape: Story = pressedStory("mouse", "escape");
export const TouchMenuClosedOutside: Story = pressedStory("touch", "outside");
export const TouchMenuClosedByItsButton: Story = pressedStory("touch", "button");
export const TouchMenuClosedByEscape: Story = pressedStory("touch", "escape");

/** A card come to by key is held, and let go when Tab leaves the cards. */
export const AFocusedCardHoldsTheView: Story = handsStory(tabToCard, tabAway);

export const KeyMenuClosedByEscape: Story = handsStory(async (root) => {
  await openMenu(root, "key");
  await closeMenu(root, "escape");
  await expect(document.activeElement).toBe(card(root, "positioning"));
}, tabAway);

export const KeyMenuClosedOutside: Story = handsStory(
  (root) => openMenu(root, "key"),
  (root) => closeMenu(root, "outside"),
);

export const KeyMenuClosedByItsButton: Story = handsStory(
  (root) => openMenu(root, "key"),
  (root) => closeMenu(root, "button"),
);

/** Once a step was opened the view is the person's: closing it gives the run no say again. */
const stepStory = (hand: Hand): Story => ({
  args: { moment: "start", then: ["brand"] },
  play: async ({ canvasElement }) => {
    await atWindow(1280, 800, async () => {
      await ready(canvasElement);
      await framed(canvasElement);
      if (hand === "key") {
        await tabToCard(canvasElement);
        await userEvent.keyboard("{Enter}");
      } else
        await press(hand, card(canvasElement, "positioning").querySelector(".ds-node") as Element);
      const panel = await waitFor(() => {
        const found = canvasElement.querySelector<HTMLElement>("[data-step-panel]");
        expect(found).not.toBeNull();
        return found as HTMLElement;
      });
      if (hand === "key") await userEvent.keyboard("{Escape}");
      else await press(hand, panel.querySelector("[data-step-close]") as Element);
      await waitFor(() => expect(canvasElement.querySelector("[data-step-panel]")).toBeNull());
      await framed(canvasElement);
      const theirs = viewport(canvasElement);
      (canvasElement.querySelector("[data-advance]") as HTMLElement).click();
      await glided();
      await expect(viewport(canvasElement)).toBe(theirs);
    });
  },
});

export const AStepOpenedByMouseLeavesTheView: Story = stepStory("mouse");
export const AStepOpenedByTouchLeavesTheView: Story = stepStory("touch");
export const AStepOpenedByKeyLeavesTheView: Story = stepStory("key");

// ----- the words being drafted: their card stands whole (ORV-376 sign-off V1) -----

const wordsAreFramed = (
  width: number,
  height: number,
  ids: readonly string[],
  english = false,
): Story => ({
  args: { moment: "words", narrow: width === 360 },
  ...(english ? { decorators: [inEnglish] } : {}),
  play: async ({ canvasElement }) => {
    await atWindow(width, height, async () => {
      await ready(canvasElement);
      await framed(canvasElement);
      await expect(ringed(canvasElement)).toEqual(["verbal"]);
      await waitFor(async () => {
        for (const id of ids) await expect(seen(canvasElement, id), `${id} is whole`).toBe(true);
      });
    });
  },
});

// ----- the colour being made, and failed: its card stands whole (ORV-363 review R6, R7) -----

/** The words of every line over the board. */
const lines = (root: ParentNode) =>
  [...root.querySelectorAll("[data-board-line]")].map(textOf).join(" ");

/** The card is read, not only seen: at 0.7 or more (ORV-380 decision 5), under no floating part. */
async function readableAndClear(root: HTMLElement, id: string) {
  const zoom = Number(/scale\(([\d.]+)\)/.exec(viewport(root))?.[1]);
  await expect(zoom).toBeGreaterThanOrEqual(0.7 - 1e-6);
  const box = card(root, id).getBoundingClientRect();
  const parts = [...root.querySelectorAll(FLOATING)];
  await expect(parts.length).toBeGreaterThan(0);
  const over = parts.filter((part) => {
    const at = part.getBoundingClientRect();
    return at.left < box.right && at.right > box.left && at.top < box.bottom && at.bottom > box.top;
  });
  await expect(over.map((part) => textOf(part as HTMLElement))).toEqual([]);
}

const colourStory = (
  moment: "colorMakingRuled" | "colorFailed",
  width: 1280 | 360,
  english = false,
): Story => ({
  args: { moment, narrow: width === 360 },
  ...(english ? { decorators: [inEnglish] } : {}),
  play: async ({ canvasElement }) => {
    const m = english ? en : th;
    const node = nodeTitle(m, "color");
    await atWindow(width, width === 360 ? 640 : 800, async () => {
      await ready(canvasElement);
      await framed(canvasElement);
      // The step's frame (`FRAMES.color`): its own card, and the two it rests on only where they fit
      // at a zoom a person can read. Being made, the run frames Colour, and the words' column stands
      // between: at 1280 the three do not fit.
      const making = moment === "colorMakingRuled";
      const framedIds =
        width === 360 || making ? ["color"] : ["color", "identity-frame", "core-idea"];
      await waitFor(async () => {
        for (const id of framedIds)
          await expect(seen(canvasElement, id), `${id} is whole`).toBe(true);
      });
      if (making) await readableAndClear(canvasElement, "color");
      if (moment === "colorMakingRuled") {
        await expect(ringed(canvasElement)).toEqual(["color"]);
        await expect(lines(canvasElement)).toContain(
          fill(m.business.run.drafting, { nodes: node }),
        );
      } else {
        await expect(ringed(canvasElement)).toEqual([]);
        await expect(textOf(card(canvasElement, "color"))).toContain(m.business.mark.notDrafted);
        await expect(lines(canvasElement)).toContain(
          fill(m.business.run.notDrafted, { nodes: node }),
        );
        const price = retryLabel(m, english ? "en" : "th", "color") as string;
        await expect(lines(canvasElement)).toContain(price);
      }
    });
  },
});

export const WordsBeingDrafted: Story = wordsAreFramed(1280, 800, ["verbal"]);
export const WordsBeingDraftedEnglish: Story = wordsAreFramed(1440, 900, ["verbal"], true);
export const WordsBeingDraftedOnAPhone: Story = wordsAreFramed(360, 640, ["verbal"]);
export const ColourBeingMade: Story = colourStory("colorMakingRuled", 1280);
export const ColourBeingMadeEnglish: Story = colourStory("colorMakingRuled", 1280, true);
export const ColourBeingMadeOnAPhone: Story = colourStory("colorMakingRuled", 360);
export const ColourBeingMadeOnAPhoneEnglish: Story = colourStory("colorMakingRuled", 360, true);
export const ColourFailed: Story = colourStory("colorFailed", 1280);
export const ColourFailedEnglish: Story = colourStory("colorFailed", 1280, true);
export const ColourFailedOnAPhone: Story = colourStory("colorFailed", 360);
export const ColourFailedOnAPhoneEnglish: Story = colourStory("colorFailed", 360, true);

// ----- a run that ended shows the card the page speaks of (ORV-380 N2) -----

const endsOn = (moment: RunMoment, width: 360 | 1280, ids: readonly string[]): Story => ({
  args: { moment, narrow: width === 360 },
  play: async ({ canvasElement }) => {
    await atWindow(width, 800, async () => {
      await ready(canvasElement);
      await framed(canvasElement);
      for (const id of ids) await expect(seen(canvasElement, id), `${id} is framed`).toBe(true);
    });
  },
});

export const EndsDoneOnAPhone: Story = endsOn("done", 360, ["logo-mark"]);
export const EndsDoneWide: Story = endsOn("done", 1280, ["positioning", "logo-mark"]);
export const EndsBrandFailedOnAPhone: Story = endsOn("failed", 360, ["identity-frame"]);
export const EndsBrandFailedWide: Story = endsOn("failed", 1280, ["identity-frame", "core-idea"]);
export const EndsLogoFailedOnAPhone: Story = endsOn("logoFailed", 360, ["logo-mark"]);
export const EndsLogoFailedWide: Story = endsOn("logoFailed", 1280, ["logo-mark"]);
export const EndsAtTheLimitOnAPhone: Story = endsOn("limit", 360, ["identity-frame"]);
export const EndsAtTheLimitWide: Story = endsOn("limit", 1280, ["identity-frame", "core-idea"]);
export const EndsOutOfBudgetOnAPhone: Story = endsOn("budget", 360, ["identity-frame"]);
export const EndsOutOfBudgetWide: Story = endsOn("budget", 1280, ["identity-frame", "core-idea"]);
export const EndsNotSetUpOnAPhone: Story = endsOn("notSetUp", 360, ["identity-frame"]);
export const EndsNotSetUpWide: Story = endsOn("notSetUp", 1280, ["identity-frame", "core-idea"]);
export const EndsStoppedOnAPhone: Story = endsOn("stopped", 360, ["identity-frame"]);
export const EndsStoppedWide: Story = endsOn("stopped", 1280, ["identity-frame"]);

/** On a phone a step that fails while the page is open is framed under the lines, as on a load. */
export const AFailureOnAPhoneStandsUnderTheLines: Story = {
  args: { moment: "brand", then: ["failed"], narrow: true },
  play: async ({ canvasElement }) => {
    await atWindow(360, 640, async () => {
      await ready(canvasElement);
      await framed(canvasElement);
      (canvasElement.querySelector("[data-advance]") as HTMLElement).click();
      await waitFor(
        () => {
          const lines = [
            ...canvasElement.querySelectorAll("[data-board-line] .ds-card:not([data-line-empty])"),
          ].map((el) => el.getBoundingClientRect().bottom);
          expect(lines.length).toBeGreaterThan(1);
          expect(
            card(canvasElement, "identity-frame").getBoundingClientRect().top,
          ).toBeGreaterThanOrEqual(Math.max(...lines));
          expect(seen(canvasElement, "identity-frame")).toBe(true);
        },
        { timeout: 5_000 },
      );
    });
  },
};

/**
 * A glide the person cuts off never says it ended: a double click, or a press of a dock button that
 * had focus before it began, still makes the view theirs (ORV-374 R3).
 */
async function cutGlidePlay(
  root: HTMLElement,
  cut: (root: HTMLElement) => Promise<void>,
  before: (root: HTMLElement) => void = () => {},
) {
  await atWindow(1280, 800, async () => {
    await ready(root);
    await framed(root);
    before(root);
    const first = viewport(root);
    // Pressed by script: the focus stays where the person left it.
    const next = root.querySelector<HTMLElement>("[data-advance]") as HTMLElement;
    next.click();
    await waitFor(() => expect(viewport(root)).not.toBe(first), { timeout: 4_000, interval: 10 });
    await cut(root);
    await framed(root);
    const theirs = viewport(root);
    next.click();
    await new Promise((done) => setTimeout(done, 3_200));
    await expect(viewport(root)).toBe(theirs);
  });
}
const zoomButton = (root: HTMLElement) =>
  root.querySelector<HTMLElement>('[data-command="board.zoom-in"]') as HTMLElement;

export const ADoubleClickCutsAGlide: Story = {
  args: { moment: "start", then: ["brand", "logo"] },
  play: async ({ canvasElement }) => {
    await cutGlidePlay(canvasElement, async (root) => {
      await userEvent.dblClick(root.querySelector(".react-flow__pane") as HTMLElement);
    });
  },
};

export const ADockKeyCutsAGlide: Story = {
  args: { moment: "start", then: ["brand", "logo"] },
  play: async ({ canvasElement }) => {
    await cutGlidePlay(
      canvasElement,
      async (root) => {
        await expect(document.activeElement).toBe(zoomButton(root));
        await userEvent.keyboard("{Enter}");
      },
      // The dock's first button has the focus before the glide begins, so no `focusin` follows.
      (root) => zoomButton(root).focus(),
    );
  },
};

// ----- a draft the run lands takes nothing from a person who types (ORV-373 R1) -----

/**
 * The person opens their own editor on a node while the run is stopped before its step, the run goes
 * on, and they are still typing when the run's draft lands, with no press of theirs: text, caret and focus stay where they are.
 */
async function typingPlay(
  root: HTMLElement,
  m: Messages,
  id: "identity-frame" | "core-idea",
  opener: string,
) {
  await ready(root);
  // On a narrow window the list covers the board, at the list button.
  if (row(root, id) === null) {
    await userEvent.click(root.querySelector("[data-board-parts] [aria-expanded]") as HTMLElement);
    await waitFor(() => expect(row(document.body, id)).not.toBeNull());
  }
  await userEvent.click(row(document.body, id));
  const panel = await waitFor(() => {
    const found = document.querySelector<HTMLElement>('[data-step-panel], [role="dialog"]');
    expect(found).not.toBeNull();
    return found as HTMLElement;
  });
  await userEvent.click(within(panel).getByRole("button", { name: opener }));
  const box = [...panel.querySelectorAll("textarea")].at(-1) as HTMLTextAreaElement;
  await userEvent.click(box);
  await userEvent.paste("Never loud");
  box.setSelectionRange(5, 5);
  // The run claims the step, then its draft lands.
  // Pressed by script: the run moves on its own, so nothing may take the focus from the box.
  const next = root.querySelector<HTMLElement>("[data-advance]") as HTMLElement;
  next.click();
  await waitFor(() => expect(textOf(markOf(root, id))).toContain(m.business.next.rail.drafting));
  await expect(document.activeElement).toBe(box);
  next.click();
  await waitFor(() =>
    expect(textOf(markOf(root, "architecture"))).toContain(m.business.mark.rules),
  );
  await waitFor(() => expect(textOf(markOf(root, id))).toContain(m.business.draft.by));
  await settle();
  await expect(box.isConnected).toBe(true);
  await expect(document.activeElement).toBe(box);
  await expect([box.value, box.selectionStart]).toEqual(["Never loud", 5]);
  await userEvent.keyboard("ly");
  await expect(box.value).toBe("Neverly loud");
}
export const TypingWhileThePersonalityLands: Story = {
  args: { moment: "stopped", then: ["brand", "color", "logo"] },
  play: async ({ canvasElement }) => {
    await atWindow(1440, 900, () =>
      typingPlay(canvasElement, th, "identity-frame", th.business.identity.describe),
    );
  },
};
export const TypingWhileTheCoreIdeaLands: Story = {
  // The core idea can be written before its draft only once the personality is given.
  args: { moment: "stoppedAnswered", then: ["brandAnswered", "logoAnswered"] },
  play: async ({ canvasElement }) => {
    await atWindow(1440, 900, () =>
      typingPlay(canvasElement, th, "core-idea", th.business.positioning.writeOwn),
    );
  },
};
export const TypingInTheDialogWhileTheDraftLands: Story = {
  args: { moment: "stopped", then: ["brand", "color", "logo"] },
  play: async ({ canvasElement }) => {
    await atWindow(360, 640, () =>
      typingPlay(canvasElement, th, "identity-frame", th.business.identity.describe),
    );
  },
};

// ----- the last frame stays (design 4) -----

/** Long enough for a jump of the view to show: it came within 124 ms of the pictures. */
const settle = () => new Promise((done) => setTimeout(done, 800));

async function logosLandInView(root: HTMLElement) {
  await waitFor(() => expect(seen(root, "logo-mark")).toBe(true), { timeout: 5_000 });
  await framed(root);
  const last = viewport(root);
  await advance(root);
  await settle();
  await expect(card(root, "logo-mark").querySelectorAll("[data-draft-image]")).toHaveLength(4);
  await expect(seen(root, "logo-mark")).toBe(true);
  await expect(viewport(root)).toBe(last);
}

/** An older board with an agreed step: the offer is pressed, and the four pictures land in view. */
export const OfferedRunEndsInView: Story = {
  args: { moment: "offerAgreed", then: ["agreedBrand", "agreedLogo", "chosen"] },
  play: async ({ canvasElement, args }) => {
    await atWindow(1280, 800, async () => {
      await ready(canvasElement);
      await framed(canvasElement);
      await userEvent.click(
        within(canvasElement).getByRole("button", { name: th.business.run.offer }),
      );
      await expect(args.onOffer).toHaveBeenCalledTimes(1);
      await advance(canvasElement);
      await advance(canvasElement);
      await logosLandInView(canvasElement);
    });
  },
};

/** A run that goes on after the page was loaded again, over a board with an agreed step. */
export const ReloadedRunEndsInView: Story = {
  args: { moment: "agreedLogo", then: ["chosen"] },
  play: async ({ canvasElement }) => {
    await atWindow(1280, 800, async () => {
      await ready(canvasElement);
      await framed(canvasElement);
      await logosLandInView(canvasElement);
    });
  },
};

// ----- every step settled, some out of date (design 5) -----

async function outOfDatePlay(
  root: HTMLElement,
  m: Messages,
  count: number,
  first: "logo-mark" | "identity-frame",
) {
  await atWindow(1440, 900, async () => {
    await ready(root);
    const plane = root.querySelector<HTMLElement>("[data-next-step]") as HTMLElement;
    const node = nodeTitle(m, first);
    const title = count === 1 ? m.business.run.changedTitleOne : m.business.run.changedTitle;
    await expect(textOf(plane)).toContain(fill(title, { count: String(count) }));
    await expect(textOf(plane)).toContain(fill(m.business.run.changedLine, { node }));
    await expect(textOf(plane)).not.toContain(m.business.next.doneTitle);
    // Brand Book stands at its place in ink, and the line's button leads to the step.
    const guidebook = within(root).getByRole("link", { name: m.business.frame.book });
    await expect(guidebook).toHaveAttribute("data-variant", "primary");
    await userEvent.click(
      within(plane).getByRole("button", { name: fill(m.business.next.open, { node }) }),
    );
    const panel = await waitFor(() => {
      const found = root.querySelector<HTMLElement>("[data-step-panel]");
      expect(found).not.toBeNull();
      return found as HTMLElement;
    });
    await expect(panel).toHaveTextContent(node);
    await expect(panel.querySelector("[data-next-pointer-open]")).toHaveAttribute(
      "data-variant",
      "secondary",
    );
  });
}

export const LogoOutOfDateAtTheEnd: Story = {
  args: { moment: "logoStale" },
  play: async ({ canvasElement }) => {
    await outOfDatePlay(canvasElement, th, 1, "logo-mark");
  },
};

export const ThreeStepsOutOfDate: Story = {
  args: { moment: "repicked" },
  play: async ({ canvasElement }) => {
    // Personality, core idea, the brand words and the logo.
    await outOfDatePlay(canvasElement, th, 4, "identity-frame");
  },
};

export const ThreeStepsOutOfDateEnglish: Story = {
  args: { moment: "repicked" },
  decorators: [inEnglish],
  play: async ({ canvasElement }) => {
    await outOfDatePlay(canvasElement, en, 4, "identity-frame");
  },
};

// ----- the drafts come first (design 7) -----

async function draftsFirstPlay(root: HTMLElement, id: "positioning" | "core-idea") {
  await atWindow(1440, 900, async () => {
    await ready(root);
    await framed(root);
    for (const from of ["card", "list"] as const) {
      await userEvent.click(from === "card" ? card(root, id) : row(root, id));
      const panel = await waitFor(() => {
        const found = root.querySelector<HTMLElement>("[data-step-panel]");
        expect(found).not.toBeNull();
        return found as HTMLElement;
      });
      // No box for a statement there is none of, and no "nothing given yet" over the drafts.
      await expect(textOf(panel), from).not.toContain(th.business.state.empty);
      await expect(panel.querySelector('[data-field="coreIdea"]'), from).toBeNull();
      await expect(panel.querySelector('[data-field="remember"]'), from).toBeNull();
      const headings = [...panel.querySelectorAll("h3")].map((el) => textOf(el));
      await expect(headings, from).not.toContain(th.business.field.statement);
      const region = panel.querySelector<HTMLElement>('[role="region"]') as HTMLElement;
      const first = panel.querySelector<HTMLElement>("[data-option-statement]") as HTMLElement;
      await waitFor(() => {
        const box = region.getBoundingClientRect();
        const idea = first.getBoundingClientRect();
        expect(idea.top, from).toBeGreaterThanOrEqual(box.top - 0.5);
        expect(idea.bottom, from).toBeLessThanOrEqual(box.bottom + 0.5);
      });
      await userEvent.click(panel.querySelector("[data-step-close]") as HTMLElement);
      await waitFor(() => expect(root.querySelector("[data-step-panel]")).toBeNull());
    }
  });
}

export const PositioningOpensOnDrafts: Story = {
  args: { moment: "done" },
  play: async ({ canvasElement }) => {
    await draftsFirstPlay(canvasElement, "positioning");
  },
};

export const CoreIdeaOpensOnDrafts: Story = {
  args: { moment: "done" },
  play: async ({ canvasElement }) => {
    await draftsFirstPlay(canvasElement, "core-idea");
  },
};

/** The logo being drawn: the card's four grey tiles in the step, and the usual time in the slot. */
export const LogoBeingDrawnInTheStep: Story = {
  args: { moment: "logo" },
  play: async ({ canvasElement }) => {
    await atWindow(1440, 900, async () => {
      await ready(canvasElement);
      const panel = await openStep(canvasElement, "logo-mark");
      const slot = panel.querySelector<HTMLElement>("[data-node-slot]") as HTMLElement;
      await expect(textOf(slot)).toContain(
        `${th.business.run.drawing} ${th.business.run.usual.logo}`,
      );
      const tiles = panel.querySelector<HTMLElement>('[role="region"] [data-making]');
      await expect(tiles).not.toBeNull();
      await expect(tiles?.querySelectorAll('[data-shape="block"]')).toHaveLength(4);
      await expect((tiles as HTMLElement).getBoundingClientRect().height).toBeGreaterThan(100);
    });
  },
};

/** The row under way starts where the others do, and its word speaks in the strong ink. */
export const TheRunningRow: Story = {
  args: { moment: "brand" },
  play: async ({ canvasElement }) => {
    await atWindow(1440, 900, async () => {
      await ready(canvasElement);
      const titleOf = (id: "positioning" | "identity-frame") =>
        within(row(canvasElement, id)).getByText(nodeTitle(th, id));
      await expect(Math.round(titleOf("identity-frame").getBoundingClientRect().left)).toBe(
        Math.round(titleOf("positioning").getBoundingClientRect().left),
      );
      const word = within(row(canvasElement, "identity-frame")).getByText(
        th.business.next.rail.drafting,
      );
      await expect(getComputedStyle(word).color).toBe(
        getComputedStyle(titleOf("identity-frame")).color,
      );
    });
  },
};

/** At the narrowest window with a list beside the board, its words stay readable. */
export const NarrowBoardAtLaptopWidth: Story = {
  args: { moment: "brand" },
  play: async ({ canvasElement }) => {
    await atWindow(1024, 768, async () => {
      await ready(canvasElement);
      await framed(canvasElement);
      const zoom = Number(/scale\(([\d.]+)\)/.exec(viewport(canvasElement))?.[1]);
      await expect(zoom).toBeGreaterThanOrEqual(0.7 - 1e-6);
      await expect(seen(canvasElement, "identity-frame")).toBe(true);
    });
  },
};

// ----- on a phone -----

async function narrowPlay(root: HTMLElement) {
  await atWindow(360, 800, async () => {
    await ready(root);
    await framed(root);
    await expect(seen(root, "identity-frame")).toBe(true);
    await noCutTitles(root);
    await expectFitsAt360(root);
  });
}

export const Narrow: Story = {
  args: { moment: "brand", narrow: true },
  play: async ({ canvasElement }) => {
    await narrowPlay(canvasElement);
  },
};

export const NarrowEnglish: Story = {
  args: { moment: "brand", narrow: true },
  decorators: [inEnglish],
  play: async ({ canvasElement }) => {
    await narrowPlay(canvasElement);
  },
};

/** The run step by step, for looking at by eye: press the hidden button, or drive it from outside. */
export const StepByStep: Story = {
  args: { moment: "start", then: ["brand", "color", "logo", "done"] },
};

/** A jump from a node's menu is the person's move: the run's frames leave the view there. */
export const JumpedFromTheMenu: Story = {
  args: { moment: "start", then: ["brand"] },
  play: async ({ canvasElement }) => {
    await atWindow(1440, 900, async () => {
      await ready(canvasElement);
      await framed(canvasElement);
      const first = viewport(canvasElement);
      card(canvasElement, "positioning").focus({ preventScroll: true });
      await userEvent.keyboard("{Shift>}{F10}{/Shift}");
      await userEvent.click(
        await within(document.body).findByRole("menuitem", { name: nodeTitle(th, "name") }),
      );
      await waitFor(() => expect(document.activeElement).toBe(card(canvasElement, "name")));
      await framed(canvasElement);
      const jumped = viewport(canvasElement);
      await expect(jumped).not.toBe(first);
      await advance(canvasElement);
      // Longer than the wait before a glide and the glide itself (design section 4 of ORV-368).
      await new Promise((done) => setTimeout(done, GLIDE_AFTER_MS + GLIDE_MS + 400));
      await expect(viewport(canvasElement)).toBe(jumped);
    });
  },
};

// ----- when a press or an answer does not get through (spec D19 to D39) -----

const part = (root: ParentNode, selector: string) =>
  root.querySelector<HTMLElement>(selector) as HTMLElement;
const slotOf = (panel: HTMLElement) => part(panel, "[data-node-slot]");
/** The lines at the top, which speak for the run alone beside an open step. */
const floatOf = (root: ParentNode) => part(root, "[data-board-line]");
const planeOf = (root: ParentNode) => part(root, "[data-run-region]");
/** What the lines say did not get through. */
const alerts = (root: ParentNode) => root.querySelectorAll("[data-line-title]");
const RETRY_BRAND = fill(th.business.run.retryCost, { amount: "US$0.02" });
/** Every button of the step that starts an AI call. */
const aiButtons = (panel: HTMLElement) => [
  ...panel.querySelectorAll('[data-choice="draft"], [data-choice="draw"]'),
  ...[...slotOf(panel).querySelectorAll("button")].filter((b) => textOf(b).includes("US$")),
];
const wide = async (root: HTMLElement, play: () => Promise<void>) =>
  atWindow(1440, 900, async () => {
    await ready(root);
    await play();
  });
const closePanel = async (root: HTMLElement) => {
  await userEvent.click(root.querySelector("[data-step-close]") as HTMLElement);
  await waitFor(() => expect(root.querySelector("[data-step-panel]")).toBeNull());
};

/** D19: the region, the card, the slot and the floating line, after the run has ended too. */
export const NoAnswerAfterTheRun: Story = {
  args: { moment: "asked", held: { halted: "unreachable", pending: null, again: "retry" } },
  play: async ({ canvasElement: root, args }) => {
    await wide(root, async () => {
      await expect(region(root)).toHaveAttribute("data-run-region", "offline");
      await expect(alerts(root)).toHaveLength(1);
      await expect(ringed(root)).toEqual([]);
      await expect(textOf(markOf(root, "logo-mark"))).toContain(th.business.run.offline);
      const main = part(planeOf(root), '[data-run-action="retry"]');
      await expect(textOf(main)).toBe(th.business.run.retry);
      await userEvent.click(main);
      await expect(args.onGo).toHaveBeenCalledTimes(1);
      const panel = await openStep(root, "logo-mark");
      await expect(textOf(slotOf(panel))).toContain(th.business.run.offlineLine);
      await expect(
        within(slotOf(panel)).getByRole("button", { name: th.business.run.retry }),
      ).toBeVisible();
      // The slot says it, so the floating line does not.
      await expect(root.querySelector("[data-run-float]")).toBeNull();
      await closePanel(root);
      await openStep(root, "positioning");
      await expect(textOf(floatOf(root))).toContain(th.business.run.offline);
    });
  },
};

/** D21: a stop that did not get through is not a stopped run. */
export const StopNotTaken: Story = {
  args: { moment: "brand", held: { halted: null, pending: null, stopLost: true } },
  play: async ({ canvasElement: root, args }) => {
    await wide(root, async () => {
      await expect(region(root)).toHaveAttribute("data-run-region", "notStopped");
      await expect(textOf(planeOf(root))).toContain(th.business.run.notStoppedLine);
      await expect(ringed(root).sort()).toEqual(["core-idea", "identity-frame"]);
      await userEvent.click(
        within(planeOf(root)).getByRole("button", { name: th.business.run.stop }),
      );
      await expect(args.onStop).toHaveBeenCalledTimes(1);
      await openStep(root, "positioning");
      await expect(textOf(floatOf(root))).toContain(th.business.run.lineNotStopped);
    });
  },
};

/** D11 and D23: a press the server does not take is said where it was, slot or floating line. */
export const PressNotTaken: Story = {
  args: { moment: "failed", failure: { step: "brand", line: "ยังไม่ได้ทำรายการนี้ ลองใหม่" } },
  play: async ({ canvasElement: root, args }) => {
    await wide(root, async () => {
      await expect(textOf(root)).toContain((args.failure as { line: string }).line);
      const panel = await openStep(root, "core-idea");
      await expect(textOf(slotOf(panel))).toContain((args.failure as { line: string }).line);
      await closePanel(root);
      await openStep(root, "positioning");
      await expect(textOf(floatOf(root))).toContain((args.failure as { line: string }).line);
    });
  },
};

/** D24: while a step the person asked for is made, the region says what is being made. */
export const AskedStepInTheRegion: Story = {
  args: { moment: "asked" },
  play: async ({ canvasElement: root }) => {
    await wide(root, async () => {
      await expect(region(root)).toHaveAttribute("data-run-region", "asked");
      await expect(textOf(planeOf(root))).toContain(th.business.run.drawing);
      await expect(root.querySelector("[data-next-step]")).toBeNull();
      await expect(root.querySelector("[data-next-tile]")).toBeNull();
      const open = fill(th.business.next.open, { node: nodeTitle(th, "logo-mark") });
      await userEvent.click(within(planeOf(root)).getByRole("button", { name: open }));
      await waitFor(() => expect(root.querySelector("[data-step-panel]")).not.toBeNull());
    });
  },
};

/** D27: while AI makes a node only its AI button waits; the person's own work is live. */
export const OwnWorkWhileItIsMade: Story = {
  args: { moment: "brand" },
  play: async ({ canvasElement: root }) => {
    await wide(root, async () => {
      const panel = await openStep(root, "identity-frame");
      const draft = part(panel, '[data-choice="draft"]');
      await expect(draft).toHaveAttribute("aria-busy", "true");
      const describe = part(panel, '[data-choice="describe"]');
      await expect(describe).not.toHaveAttribute("aria-disabled");
      await userEvent.click(describe);
      await waitFor(() => expect(panel.querySelector("[data-editor]")).not.toBeNull());
      await expect(panel.querySelector('[data-choice="save"]')).not.toHaveAttribute(
        "aria-disabled",
      );
    });
  },
};

/** D29: one free press keeps an out of date answer, with the same words. */
const keepPlay = (id: "identity-frame" | "core-idea", node: string): Story => ({
  args: { moment: "repicked", onEnter: fn() },
  play: async ({ canvasElement: root, args }) => {
    await wide(root, async () => {
      const panel = await openStep(root, id);
      const keep = within(slotOf(panel)).getByRole("button", { name: th.business.panel.keep });
      await userEvent.click(keep);
      await expect(args.onEnter).toHaveBeenCalledWith(expect.objectContaining({ node }), node);
      // While the step's own editor is open, Save does it.
      await userEvent.click(part(panel, '[data-choice="change"]'));
      await waitFor(() => expect(panel.querySelector("[data-slot-keep]")).toBeNull());
      await userEvent.click(part(panel, '[data-choice="save"]'));
      await expect(args.onEnter).toHaveBeenCalledTimes(2);
      await waitFor(() => expect(panel.querySelector("[data-editor]")).toBeNull());
    });
  },
});
export const KeepThePersonality: Story = keepPlay("identity-frame", "identity-frame");
export const KeepTheCoreIdea: Story = keepPlay("core-idea", "core-idea");

/** D28, D29: the two buttons take a row of their own, 12 px under the lines, from the start edge. */
export const TheAnswerButtonsRow: Story = {
  args: { moment: "repicked" },
  play: async ({ canvasElement: root }) => {
    for (const [width, height] of [
      [1280, 800],
      [360, 640],
    ] as const) {
      await atWindow(width, height, async () => {
        await ready(root);
        await userEvent.click(width === 360 ? card(root, "core-idea") : row(root, "core-idea"));
        const panel = await waitFor(() => {
          const found = document.querySelector<HTMLElement>(
            '[data-step-panel], [role="dialog"]',
          ) as HTMLElement;
          expect(found?.querySelector("[data-slot-row]")).toBeTruthy();
          return found;
        });
        const slot = slotOf(panel).getBoundingClientRect();
        const lines = part(slotOf(panel), "[data-slot-lines]").getBoundingClientRect();
        const buttons = [...panel.querySelectorAll("[data-slot-row] button")].map((b) =>
          b.getBoundingClientRect(),
        );
        await expect(buttons).toHaveLength(2);
        const [first, second] = buttons as [DOMRect, DOMRect];
        await expect(Math.round(first.top - lines.bottom), `${width}: under`).toBe(12);
        await expect(Math.round(first.left - slot.left), `${width}: start`).toBe(0);
        for (const b of buttons) {
          await expect(b.right, `${width}: right`).toBeLessThanOrEqual(slot.right + 0.5);
          await expect(b.bottom, `${width}: bottom`).toBeLessThanOrEqual(slot.bottom + 0.5);
        }
        const apart =
          second.top < first.bottom ? second.left - first.right : second.top - first.bottom;
        await expect(Math.round(apart), `${width}: apart`).toBe(8);
        await userEvent.keyboard("{Escape}");
        await waitFor(() =>
          expect(document.querySelector('[data-step-panel], [role="dialog"]')).toBeNull(),
        );
      });
    }
  },
};

/** D28: the new ideas stand under the answer and its Edit, each with "use this one". */
export const NewIdeasUnderTheAnswer: Story = {
  args: { moment: "repickedDrafting", then: ["repickedDrafted"] },
  play: async ({ canvasElement: root }) => {
    await wide(root, async () => {
      const panel = await openStep(root, "core-idea");
      const words = textOf(card(root, "core-idea"));
      await expect(words).toContain(th.business.next.rail.drafting);
      await expect(card(root, "core-idea").querySelector("[data-making]")).toBeNull();
      (root.querySelector("[data-advance]") as HTMLElement).click();
      await waitFor(() => expect(panel.querySelector("[data-new-ideas]")).not.toBeNull());
      await expect(textOf(slotOf(panel))).toContain(th.business.panel.newIdeas);
      await expect(textOf(markOf(root, "core-idea"))).toContain(th.business.mark.openPick);
      await expect(panel.querySelectorAll('[data-choice="pick"]')).toHaveLength(3);
      await expect(panel.querySelectorAll('[data-choice="edit"]')).toHaveLength(0);
      await expect(aiButtons(panel)).toHaveLength(0);
      const edit = part(panel, '[data-choice="change"]').getBoundingClientRect();
      const ideas = part(panel, "[data-drafted-options]").getBoundingClientRect();
      await expect(ideas.top).toBeGreaterThanOrEqual(edit.bottom);
    });
  },
};

/** D33: a failed step has one AI button, with its price, and none where no try can work. */
const oneButton = (moment: RunMoment, count: number): Story => ({
  args: { moment },
  play: async ({ canvasElement: root }) => {
    await wide(root, async () => {
      const panel = await openStep(root, "core-idea");
      await expect(aiButtons(panel)).toHaveLength(count);
      if (count === 1) await expect(textOf(aiButtons(panel)[0] as Element)).toBe(RETRY_BRAND);
      const writeOwn = panel.querySelector('[data-choice="writeOwn"]');
      if (writeOwn) await expect(writeOwn).toHaveAttribute("data-variant", "primary");
      else {
        const waits = fill(th.business.state.waiting, { nodes: nodeTitle(th, "identity-frame") });
        await expect(textOf(panel)).toContain(waits);
      }
    });
  },
});
export const FailedWithOneButton: Story = oneButton("failedGiven", 1);
export const FailedWithNoPersonality: Story = oneButton("failed", 1);
export const BudgetWithNoButton: Story = oneButton("budgetGiven", 0);
export const NotSetUpWithNoButton: Story = oneButton("notSetUp", 0);

/** ORV-396 row 15 on the board: one paid button, what the press does, and the colour stays. */
export const ColourFailedOverTheRules: Story = {
  args: { moment: "colorFailedRuled" },
  play: async ({ canvasElement: root }) => {
    await wide(root, async () => {
      const panel = await openStep(root, "color");
      await expect(aiButtons(panel)).toHaveLength(1);
      await expect(panel.querySelector('[data-choice="ask"]')).toBeNull();
      await expect(textOf(slotOf(panel))).toContain(th.business.color.takesPlace);
      await expect(panel.querySelector("[data-colour-body] [data-values]")).not.toBeNull();
      const card = root.querySelector('.react-flow__node[data-id="color"]') as Element;
      await expect(card.querySelector("[data-colour-sheet]")).not.toBeNull();
    });
  },
};

/** D31: a failed step that waits for an earlier one offers no try and says so. */
export const FailedAndHeld: Story = {
  args: { moment: "logoHeld" },
  play: async ({ canvasElement: root }) => {
    await wide(root, async () => {
      await expect(textOf(markOf(root, "logo-mark"))).toContain(th.business.mark.before);
      const panel = await openStep(root, "logo-mark");
      await expect(textOf(slotOf(panel))).toContain(th.business.mark.before);
      await expect(aiButtons(panel)).toHaveLength(0);
    });
  },
};

/** D35 and D10: drawing again over a picked logo is seen, and a round that gave nothing says why. */
export const DrawingOverThePick: Story = {
  args: { moment: "redrawing" },
  play: async ({ canvasElement: root }) => {
    await wide(root, async () => {
      const panel = await openStep(root, "logo-mark");
      await expect(textOf(slotOf(panel))).toContain(th.business.run.drawing);
      await expect(textOf(slotOf(panel))).toContain(th.business.state.picked);
      await expect(panel.querySelector('[data-choice="draw"]')).toHaveAttribute(
        "aria-busy",
        "true",
      );
      await expect(ringed(root)).toEqual([]);
    });
  },
};

export const RedrawGaveNothing: Story = {
  args: { moment: "redrawFailed" },
  play: async ({ canvasElement: root }) => {
    await wide(root, async () => {
      await expect(textOf(root)).toContain(th.business.run.notDrawn);
      const panel = await openStep(root, "logo-mark");
      await expect(textOf(slotOf(panel))).toContain(th.business.run.notDrawn);
      await expect(textOf(slotOf(panel))).toContain(th.business.run.failed);
      await expect(slotOf(panel).querySelector("button")).toBeNull();
      await expect(panel.querySelector('[data-choice="draw"]')).not.toBeNull();
    });
  },
};

/** D26: a board the run drafts on does not say that only the person's own words are shown. */
export const UnreadFormWhileTheRunGoesOn: Story = {
  args: { moment: "brand", unread: true },
  play: async ({ canvasElement: root }) => {
    await wide(root, async () => {
      await expect(textOf(root)).toContain(th.business.errors.aiFailedRun);
      await expect(textOf(root)).not.toContain(th.business.errors.aiFailed);
      await expect(textOf(root)).not.toContain(th.business.label.aiUnavailable);
    });
  },
};

/** D12: the next row of the list keeps its own glyph and word over a draft's. */
export const NextRowKeepsItsOwnWord: Story = {
  args: { moment: "done" },
  play: async ({ canvasElement: root }) => {
    await wide(root, async () => {
      await expect(row(root, "positioning")).toHaveAttribute("aria-current", "step");
      await expect(textOf(row(root, "positioning"))).not.toContain(th.business.next.rail.drafted);
      await expect(textOf(row(root, "identity-frame"))).toContain(th.business.next.rail.drafted);
    });
  },
};

/** D18: what stopped a brand draft stands in the slot, above the person's own editor too. */
export const StoppedDraftOverOwnEditor: Story = {
  args: { moment: "failedGiven" },
  play: async ({ canvasElement: root }) => {
    await wide(root, async () => {
      const panel = await openStep(root, "core-idea");
      await userEvent.click(part(panel, '[data-choice="writeOwn"]'));
      await waitFor(() => expect(panel.querySelector("[data-editor]")).not.toBeNull());
      await expect(textOf(slotOf(panel))).toContain(th.business.run.failed);
    });
  },
};

/** D38: an out of date core idea that is the next step stays in its room, and says what it is. */
export const StaleIdeaStaysClear: Story = {
  args: { moment: "coreIdeaStale" },
  play: async ({ canvasElement: root }) => {
    await wide(root, async () => {
      await framed(root);
      await expect(markOf(root, "core-idea")).toHaveAttribute("data-state", "changed");
      // The footer's action is in ink: it took over from the next step's tile (ORV-380).
      await expect(card(root, "core-idea").querySelector(".ds-node__act")).toHaveAttribute(
        "data-variant",
        "primary",
      );
      await expectRooms(root);
    });
  },
};

/**
 * D36 and D28: the pressed button stays, loading, until its step ends; the new ideas then take the
 * focus it held, at the line over them.
 */
export const ThePressedButtonStays: Story = {
  args: { moment: "repicked", then: ["repickedDrafting", "repickedDrafted"] },
  play: async ({ canvasElement: root, args }) => {
    await wide(root, async () => {
      const panel = await openStep(root, "core-idea");
      const label = fill(th.business.panel.draftAgain, { amount: "US$0.02" });
      const button = within(slotOf(panel)).getByRole("button", { name: label });
      await userEvent.click(button);
      await expect(args.onStep).toHaveBeenCalledWith("brand");
      // Pressed by script, so the focus stays on the slot's own button.
      const next = root.querySelector<HTMLElement>("[data-advance]") as HTMLElement;
      next.click();
      await waitFor(() =>
        expect(textOf(markOf(root, "core-idea"))).toContain(th.business.next.rail.drafting),
      );
      await expect(button.isConnected).toBe(true);
      await expect(button).toHaveAttribute("aria-busy", "true");
      await expect(document.activeElement).toBe(button);
      // The pill's mark is the one thing in the lines that turns (ORV-380 design section 4).
      await expect(slotOf(panel).querySelectorAll('[role="status"] .ds-spin')).toHaveLength(1);
      await expect(slotOf(panel).querySelector(".ds-node__state .ds-spin")).not.toBeNull();
      next.click();
      await waitFor(() => expect(panel.querySelector("[data-new-ideas]")).not.toBeNull());
      await waitFor(() =>
        expect(document.activeElement).toBe(panel.querySelector("[data-new-ideas]")),
      );
      await expect(button.isConnected).toBe(false);
    });
  },
};

// ----- every surface says what is so (design section 11) -----

const spokenPlane = (root: ParentNode) => part(planeOf(root), '[role="status"]');
/** What the second line says, inside the box that was there to say it. */
const spokenAlerts = (root: ParentNode) =>
  [...root.querySelectorAll('[role="alert"] [data-line-title]')].map((el) => textOf(el));

/** Only the core idea is drafted again: the region does not name the own personality. */
export const OnlyTheCoreIdeaIsNamed: Story = {
  args: { moment: "repickedDrafting" },
  play: async ({ canvasElement: root }) => {
    await wide(root, async () => {
      const core = nodeTitle(th, "core-idea");
      await expect(textOf(spokenPlane(root))).toContain(
        fill(th.business.run.drafting, { nodes: core }),
      );
      await expect(textOf(spokenPlane(root))).not.toContain(nodeTitle(th, "identity-frame"));
      await expect(
        within(region(root) as HTMLElement).getByRole("button", {
          name: fill(th.business.next.open, { node: core }),
        }),
      ).toBeVisible();
    });
  },
};

/** A paid "draft again" that gave nothing is said beside the list and in the slot. */
export const RedraftGaveNothing: Story = {
  args: { moment: "redraftFailed" },
  play: async ({ canvasElement: root, args }) => {
    await wide(root, async () => {
      const title = fill(th.business.run.notDrafted, { nodes: nodeTitle(th, "core-idea") });
      await expect(spokenAlerts(root)).toHaveLength(1);
      await expect(spokenAlerts(root)[0]).toContain(title);
      await userEvent.click(within(root).getByRole("button", { name: RETRY_BRAND }));
      await expect(args.onStep).toHaveBeenCalledWith("brand");
      const panel = await openStep(root, "core-idea");
      await expect(textOf(slotOf(panel))).toContain(title);
    });
  },
};

/** A board that never had a run says a paid round that gave nothing, with the step closed. */
export const NoRunRedrawGaveNothing: Story = {
  args: { moment: "pickedNoRun" },
  play: async ({ canvasElement: root }) => {
    await wide(root, async () => {
      await expect(region(root)).toBeNull();
      await expect(spokenAlerts(root)).toHaveLength(1);
      await expect(spokenAlerts(root)[0]).toContain(th.business.run.notDrawn);
    });
  },
};

/** The box that speaks is there before the round ends, so the alert that arrives is heard. */
export const TheAlertArrivesInItsBox: Story = {
  args: { moment: "redrawing", then: ["redrawFailed"] },
  play: async ({ canvasElement: root }) => {
    await wide(root, async () => {
      const boxes = () => [...root.querySelectorAll('[role="alert"]')];
      const before = boxes();
      await expect(spokenAlerts(root)).toEqual([]);
      await advance(root);
      await waitFor(() => expect(spokenAlerts(root)).toHaveLength(1));
      const said = root
        .querySelector('[role="alert"] [data-line-title]')
        ?.closest('[role="alert"]');
      await expect(before).toContain(said);
    });
  },
};

/** While steps are out of date, the open step's foot leads to the first of them. */
export const TheFootLeadsToTheOutOfDate: Story = {
  args: { moment: "repicked" },
  play: async ({ canvasElement: root }) => {
    await wide(root, async () => {
      const panel = await openStep(root, "identity-frame");
      const node = nodeTitle(th, "core-idea");
      const foot = part(panel, "[data-next-pointer-open]");
      await expect(textOf(foot)).toBe(fill(th.business.next.inView, { node }));
      await userEvent.click(foot);
      await waitFor(() =>
        expect(textOf(part(root, "[data-step-panel] h2"))).toBe(nodeTitle(th, "core-idea")),
      );
    });
  },
};

/** A round that gave nothing brings the foot back: the draw button stays where it was. */
async function drawStaysPlay(root: HTMLElement, width: number, height: number) {
  await atWindow(width, height, async () => {
    await ready(root);
    await userEvent.click(width === 360 ? card(root, "logo-mark") : row(root, "logo-mark"));
    const panel = await waitFor(() => {
      const found = document.querySelector<HTMLElement>('[data-step-panel], [role="dialog"]');
      expect(found).not.toBeNull();
      return found as HTMLElement;
    });
    const body = part(panel, '[role="region"]');
    await expect(panel.querySelector("[data-next-step-pointer]")).toBeNull();
    await settle();
    body.scrollTop = body.scrollHeight;
    await waitFor(() => expect(body.scrollTop).toBeGreaterThan(0));
    await settle();
    (root.querySelector("[data-advance]") as HTMLElement).click();
    await waitFor(() => expect(panel.querySelector("[data-next-step-pointer]")).not.toBeNull());
    await waitFor(() => {
      const button = part(panel, '[data-choice="draw"]').getBoundingClientRect();
      const box = body.getBoundingClientRect();
      expect(button.bottom, "bottom").toBeLessThanOrEqual(box.bottom + 0.5);
      expect(button.top, "top").toBeGreaterThanOrEqual(box.top - 0.5);
      expect(button.left, "left").toBeGreaterThanOrEqual(box.left - 0.5);
      expect(button.right, "right").toBeLessThanOrEqual(box.right + 0.5);
    });
  });
}

export const TheDrawButtonStaysInView: Story = {
  args: { moment: "redrawing", then: ["redrawFailed"] },
  play: async ({ canvasElement: root }) => {
    await drawStaysPlay(root, 1280, 800);
  },
};

export const TheDrawButtonStaysInViewOnAPhone: Story = {
  args: { moment: "redrawing", then: ["redrawFailed"] },
  play: async ({ canvasElement: root }) => {
    await drawStaysPlay(root, 360, 640);
  },
};

/** Words that wrap leave the spinner with the state's word, in its pill. */
export const TheSpinnerStandsOnTheFirstLine: Story = {
  args: { moment: "logo" },
  decorators: [inEnglish],
  play: async ({ canvasElement: root }) => {
    await atWindow(360, 640, async () => {
      await ready(root);
      await userEvent.click(card(root, "logo-mark"));
      const panel = await waitFor(() => {
        const found = document.querySelector<HTMLElement>('[role="dialog"]');
        expect(found).not.toBeNull();
        return found as HTMLElement;
      });
      const slot = slotOf(panel);
      // The spinner is the pill's mark, so it stands with the state's word however the line wraps.
      await expect(slot.querySelectorAll(".ds-spin")).toHaveLength(1);
      const pill = part(slot, ".ds-node__state").getBoundingClientRect();
      const spinner = part(slot, ".ds-node__state .ds-spin").getBoundingClientRect();
      await expect(spinner.left).toBeGreaterThanOrEqual(pill.left);
      await expect(spinner.right).toBeLessThanOrEqual(pill.right);
      await expect(spinner.top).toBeGreaterThanOrEqual(pill.top);
      await expect(spinner.bottom).toBeLessThanOrEqual(pill.bottom);
      // The usual time stands with the pill or under it, never beside the spinner above it.
      const line = part(slot, "[data-node-mark] p").getBoundingClientRect();
      await expect(line.top).toBeGreaterThanOrEqual(pill.top);
      await expect(line.right).toBeLessThanOrEqual(slot.getBoundingClientRect().right + 0.5);
    });
  },
};

/** With the server not reached, no button of the step claims the round is still being drawn. */
export const NoButtonDrawsOnAfterTheConnectionIsLost: Story = {
  args: { moment: "redrawing", held: { halted: "unreachable", pending: null, again: "retry" } },
  play: async ({ canvasElement: root }) => {
    await wide(root, async () => {
      const panel = await openStep(root, "logo-mark");
      await expect(textOf(slotOf(panel))).toContain(th.business.run.offline);
      await expect(panel.querySelector('[aria-busy="true"]')).toBeNull();
      await expect(root.querySelector("[data-run-float]")).toBeNull();
    });
  },
};

/**
 * One place for the button on a phone, the same for every step that failed (ORV-394 design 3.1):
 * beside the state on one middle line, the sentences under both over the whole width.
 */
const failedSlot = (moment: RunMoment, id: string, english = false): Story => ({
  args: { moment },
  ...(english ? { decorators: [inEnglish] } : {}),
  play: async ({ canvasElement: root }) => {
    await atWindow(360, 640, async () => {
      await ready(root);
      await userEvent.click(card(root, id));
      const slot = await waitFor(() => {
        const found = document.querySelector<HTMLElement>('[role="dialog"] [data-node-slot]');
        expect(found?.querySelector("[data-slot-action]")).not.toBeNull();
        return found as HTMLElement;
      });
      const state = part(slot, "[data-node-mark]").getBoundingClientRect();
      const said = part(slot, "[data-slot-lines]").getBoundingClientRect();
      const button = part(slot, "[data-slot-action]").getBoundingClientRect();
      const box = slot.getBoundingClientRect();
      await expect(
        Math.abs((button.top + button.bottom) / 2 - (state.top + state.bottom) / 2),
        "one middle line",
      ).toBeLessThanOrEqual(0.5);
      await expect(Math.abs(said.width - box.width)).toBeLessThanOrEqual(0.5);
      await expect(said.top).toBeGreaterThanOrEqual(button.bottom - 0.5);
      await expect(button.right).toBeLessThanOrEqual(box.right + 0.5);
    });
  },
});

export const AStaleLogoThatGaveNothingOnAPhone = failedSlot("staleRedrawFailed", "logo-mark", true);
export const AFailedLogoOnAPhone = failedSlot("logoFailed", "logo-mark");
export const AFailedCoreIdeaOnAPhone = failedSlot("limit", "core-idea", true);
export const AFailedColourSlotOnAPhone = failedSlot("colorFailed", "color");

// ----- the end of a run shows the whole brand, named (ORV-394 rows 1 and 2) -----

/** The fourteen names whole, the three parts named in one row, and "whole board" the same view. */
async function endShowsTheBrand(root: HTMLElement) {
  await ready(root);
  await framed(root);
  const pane = part(root, ".react-flow").getBoundingClientRect();
  const floating = [...root.querySelectorAll(FLOATING)].map((el) => el.getBoundingClientRect());
  const under = (a: DOMRect) =>
    floating.some(
      (b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom,
    );
  const hidden: string[] = [];
  const cut: string[] = [];
  for (const node of root.querySelectorAll<HTMLElement>(".react-flow__node")) {
    const id = node.getAttribute("data-id") ?? "";
    const box = node.getBoundingClientRect();
    const outside =
      box.left < pane.left ||
      box.right > pane.right ||
      box.top < pane.top ||
      box.bottom > pane.bottom;
    if (outside || under(box)) hidden.push(id);
    const label = part(node, ".ds-node__far").getBoundingClientRect();
    const name = part(node, ".ds-node__far-name");
    const words = name.getBoundingClientRect();
    if (getComputedStyle(name).overflow !== "visible") cut.push(`${id}: cut`);
    if (words.left < label.left - 0.5 || words.right > label.right + 0.5) cut.push(`${id}: wider`);
  }
  await expect(cut).toEqual([]);
  await expect(hidden).toEqual([]);
  await waitFor(() => {
    const names = [...root.querySelectorAll<HTMLElement>("[data-stage-name]")];
    expect(names.filter((n) => getComputedStyle(n).visibility === "visible")).toHaveLength(3);
    const tops = names.map((n) => Math.round(n.getBoundingClientRect().top));
    expect(new Set(tops).size, `the names in one row: ${tops.join()}`).toBe(1);
  });
  // The line round a part is at least 1 px on the screen (ORV-394 design 2.1).
  const line = part(root, "[data-stage-ground]");
  await expect(
    parseFloat(getComputedStyle(line).borderTopWidth) * zoomOf(root),
  ).toBeGreaterThanOrEqual(1 - 1e-3);
  const end = viewport(root);
  await userEvent.click(part(root, '[data-command="board.zoom-in"]'));
  await waitFor(() => expect(viewport(root)).not.toBe(end));
  await userEvent.click(part(root, '[data-command="board.zoom-to-fit"]'));
  await waitFor(() => expect(viewport(root)).toBe(end), { timeout: 4_000 });
}

const endStory = (width: number, height: number, english = false): Story => ({
  args: { moment: "done" },
  ...(english ? { decorators: [inEnglish] } : {}),
  play: async ({ canvasElement }) => {
    await atWindow(width, height, () => endShowsTheBrand(canvasElement));
  },
});

export const TheEndShowsTheWholeBrand: Story = endStory(1280, 800);
export const TheEndShowsTheWholeBrandEnglish: Story = endStory(1440, 900, true);
/** A common laptop: the fourteen are moved left to stand clear of the small map. */
export const TheEndShowsTheWholeBrandOnALowLaptop: Story = endStory(1366, 768, true);

// ----- a font that comes with a step cuts no card (ORV-394 row 4) -----

/** A font arrives as the words step starts: the card is measured at its new height before the view. */
export const AFontThatArrivesWithAStepCutsNoCard: Story = {
  args: { moment: "brand", then: ["words"], narrow: true },
  play: async ({ canvasElement }) => {
    await atWindow(360, 640, async () => {
      await ready(canvasElement);
      await framed(canvasElement);
      await document.fonts.ready;
      await new Promise((done) => setTimeout(done, 300));
      document.fonts.dispatchEvent(new Event("loadingdone"));
      part(canvasElement, "[data-advance]").click();
      await new Promise((done) => setTimeout(done, GLIDE_AFTER_MS + GLIDE_MS + 500));
      await framed(canvasElement);
      await expect(seen(canvasElement, "verbal"), "the words card is whole").toBe(true);
    });
  },
};
