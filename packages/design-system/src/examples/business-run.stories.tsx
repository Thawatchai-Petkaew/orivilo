import type { BusinessView, RunStepId } from "@orivilo/intent-engine";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { atWindow } from "../testing/window";
import { useLocale } from "../i18n/LocaleProvider";
import type { Locale } from "../i18n/locale";
import { fill, type Messages } from "../i18n/messages/index";
import { BusinessBoardScreen } from "./business-board";
import { en, expectFitsAt360, FixtureNote, inEnglish, textOf, th } from "./business-story-helpers";
import { NODE_BOXES } from "./business-graph";
import { nodeTitle } from "./business-text";
import { GLIDE_AFTER_MS, GLIDE_MS } from "./run-frame";
import { sourcesOf } from "./logo-mark-fixtures";
import type { RunHeld } from "./node-mark";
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
}: HostProps) {
  const locale: Locale = useLocale();
  const [at, setAt] = useState(0);
  const now = at === 0 ? moment : (then[at - 1] ?? moment);
  const view: BusinessView = runFixture(locale, now);
  const next = at < then.length;
  return (
    <div className={narrow ? "w-[360px] max-w-full" : undefined} data-narrow={narrow || undefined}>
      <FixtureNote drafts />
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
        foundation={{ pending: null, onEnter: () => {}, onDraft: () => onStep("brand") }}
        positioning={{ pending: null, onChoose: () => {}, onDraft: () => onStep("positioning") }}
        run={{ held, onStop, onGo, onOffer, onStep }}
      />
      {then.length === 0 ? null : (
        <button
          type="button"
          className="sr-only"
          data-advance=""
          data-every={every}
          onClick={() => setAt((i) => Math.min(then.length, i + 1))}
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
    expect(root.querySelectorAll(".react-flow__node")).toHaveLength(13);
    for (const n of root.querySelectorAll<HTMLElement>(".react-flow__node"))
      expect(n.style.visibility).not.toBe("hidden");
  });
}

const viewport = (root: HTMLElement) =>
  (root.querySelector(".react-flow__viewport") as HTMLElement).style.transform;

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
  await expect(plane.getByRole("status")).toHaveTextContent(m.business.run.title);
  await expect(plane.getByRole("status")).toHaveTextContent(
    fill(m.business.run.count, { filled: "0", total: "9" }),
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
    await expect(plane.getByRole("status")).toHaveTextContent(th.business.run.stopped);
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
      await expect(Math.round(box.top - board.top)).toBe(16);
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
      await userEvent.click(within(slot).getByRole("button", { name: th.business.run.retry }));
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
  args: { moment: "start", then: ["brand", "logo", "done"] },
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
  args: { moment: "start", then: ["brand", "logo", "done"] },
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

/** A press on the small map's button moves no board, so the run keeps its say over the view. */
export const TheMapsButtonIsNoMove: Story = {
  args: { moment: "start", then: ["brand", "logo", "done"] },
  play: async ({ canvasElement }) => {
    await atWindow(1280, 800, async () => {
      await ready(canvasElement);
      await framed(canvasElement);
      // This board draws no small map yet: the button stands in for the zoom bar's.
      const dock = canvasElement.querySelector('[data-command="board.zoom-in"]')
        ?.parentElement as HTMLElement;
      const toggle = document.createElement("button");
      toggle.dataset["command"] = "board.toggle-minimap";
      dock.append(toggle);
      toggle.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
      toggle.remove();
      const first = viewport(canvasElement);
      await advance(canvasElement);
      await waitFor(() => expect(viewport(canvasElement)).not.toBe(first), { timeout: 4_000 });
    });
  },
};

// ----- the board never moves by itself under a person's hands (ORV-380 R1) -----

const glided = () => new Promise((done) => setTimeout(done, GLIDE_AFTER_MS + GLIDE_MS + 200));

/** The person takes hold of a card, the next step lands: the view stays until they let go. */
async function handsPlay(
  root: HTMLElement,
  take: (held: HTMLElement) => Promise<void>,
  letGo: () => Promise<void>,
) {
  await atWindow(1280, 800, async () => {
    await ready(root);
    await framed(root);
    const next = root.querySelector<HTMLElement>("[data-advance]") as HTMLElement;
    await take(card(root, "positioning"));
    const theirs = viewport(root);
    // Pressed by script: the run moves on its own and takes neither the menu nor the focus.
    next.click();
    await glided();
    await expect(viewport(root)).toBe(theirs);
    await letGo();
    await waitFor(() => expect(viewport(root)).not.toBe(theirs), { timeout: 4_000 });
  });
}

export const AnOpenMenuHoldsTheView: Story = {
  args: { moment: "start", then: ["brand"] },
  play: async ({ canvasElement }) => {
    await handsPlay(
      canvasElement,
      async (held) => {
        await userEvent.click(held.querySelector(".ds-node__menu") as HTMLElement);
        await waitFor(() => expect(document.querySelector("[data-node-menu]")).not.toBeNull());
      },
      async () => {
        await userEvent.keyboard("{Escape}");
        await waitFor(() => expect(document.querySelector("[data-node-menu]")).toBeNull());
        (document.activeElement as HTMLElement).blur();
      },
    );
  },
};

export const AFocusedCardHoldsTheView: Story = {
  args: { moment: "start", then: ["brand"] },
  play: async ({ canvasElement }) => {
    await handsPlay(
      canvasElement,
      async (held) => {
        held.focus({ focusVisible: true } as FocusOptions);
        await expect(held.matches(":focus-visible")).toBe(true);
      },
      async () => (document.activeElement as HTMLElement).blur(),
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
  await userEvent.click(row(root, id));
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
  args: { moment: "stopped", then: ["brand", "logo"] },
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
  args: { moment: "stopped", then: ["brand", "logo"] },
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
    // The guidebook is the quiet button of the header, and the plane's button leads to the step.
    const guidebook = within(root).getByRole("link", { name: m.business.board.openGuidebook });
    await expect(guidebook).toHaveAttribute("data-variant", "secondary");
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
    await outOfDatePlay(canvasElement, th, 3, "identity-frame");
  },
};

export const ThreeStepsOutOfDateEnglish: Story = {
  args: { moment: "repicked" },
  decorators: [inEnglish],
  play: async ({ canvasElement }) => {
    await outOfDatePlay(canvasElement, en, 3, "identity-frame");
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

/** A board beside the list is under 640 px wide at this window: its words stay readable. */
export const NarrowBoardAtLaptopWidth: Story = {
  args: { moment: "brand" },
  play: async ({ canvasElement }) => {
    await atWindow(1024, 768, async () => {
      await ready(canvasElement);
      await framed(canvasElement);
      const pane = canvasElement.querySelector(".react-flow") as HTMLElement;
      await expect(pane.getBoundingClientRect().width).toBeLessThan(640);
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
  args: { moment: "start", then: ["brand", "logo", "done"] },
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
