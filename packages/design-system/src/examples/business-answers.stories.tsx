import type { RunStepId } from "@orivilo/intent-engine";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { formatUsd } from "../i18n/format";
import { useLocale } from "../i18n/LocaleProvider";
import { fill, type Messages } from "../i18n/messages/index";
import { atWindow } from "../testing/window";
import { BusinessBoardScreen } from "./business-board";
import { POSITIONING_DRAFTS } from "./business-fixtures";
import { en, FixtureNote, inEnglish, openTheList, textOf, th } from "./business-story-helpers";
import { nodeTitle } from "./business-text";
import { CORE_IDEA_TEXT } from "./foundation-fixtures";
import { sourcesOf } from "./logo-mark-fixtures";
import type { RunHeld } from "./node-mark";
import { runFixture, type RunMoment } from "./run-fixtures";

type Pending = "saving" | null;

interface HostProps {
  /** The board first, then after each press that lands, or after "Next moment". */
  moments: readonly RunMoment[];
  /** A press does not land by itself: "Next moment" stands for the answer of the server. */
  waits?: boolean | undefined;
  /** Every save is refused with this line. */
  refuses?: boolean | undefined;
  onChoose?: ((choice: unknown) => void) | undefined;
  onEnter?: ((entry: unknown, from: string) => void) | undefined;
  onPick?: ((draftId: string) => void) | undefined;
  onStep?: ((step: RunStepId) => void) | undefined;
}

const FREE: RunHeld = { halted: null, pending: null };

/**
 * The board on sample answers. Every moment is the engine's own view of a stored project; nobody
 * gave these answers, no model wrote a draft and no AI drew a picture.
 */
function Host({
  moments,
  waits = false,
  refuses = false,
  onChoose,
  onEnter,
  onPick,
  onStep,
}: HostProps) {
  const locale = useLocale();
  const [at, setAt] = useState(0);
  const [busy, setBusy] = useState<RunStepId | null>(null);
  const [asked, setAsked] = useState<"positioning" | "foundation" | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const [drop, setDrop] = useState<((ok: boolean) => void) | null>(null);
  const view = runFixture(locale, moments[at] ?? moments[0] ?? "chosen");
  const failure = (locale === "th" ? th : en).business.run.failed;
  const next = () => {
    setBusy(null);
    setAsked(null);
    drop?.(true);
    setDrop(null);
    setAt((i) => Math.min(moments.length - 1, i + 1));
  };
  const save = (what: "positioning" | "foundation", node: string) => {
    setRefused(null);
    if (refuses) setRefused(node);
    else if (waits) setAsked(what);
    else next();
  };
  const pending = (what: typeof asked): Pending => (asked === what ? "saving" : null);
  const failed = (node: string) => (refused === node ? { failure } : {});
  return (
    <div>
      <div className="h-dvh">
        <BusinessBoardScreen
          access="ready"
          view={view}
          signInHref="/account"
          listHref="/business"
          logo={{
            sources: sourcesOf(view),
            onDraw: async () => ({ kind: "drawn" }),
            onPick: (draftId) => {
              onPick?.(draftId);
              if (refuses) return Promise.resolve({ kind: "failed" });
              if (waits)
                return new Promise((done) =>
                  setDrop(() => (ok: boolean) => done({ kind: ok ? "picked" : "failed" })),
                );
              next();
              return Promise.resolve({ kind: "picked" });
            },
          }}
          foundation={{
            pending: pending("foundation"),
            outcomes: { "core-idea": failed("core-idea") },
            onEnter: (entry, from) => {
              onEnter?.(entry, from);
              save("foundation", from);
            },
          }}
          positioning={{
            pending: pending("positioning"),
            ...failed("positioning"),
            onDismiss: () => setRefused(null),
            onDraft: () => {},
            onChoose: (choice) => {
              onChoose?.(choice);
              save("positioning", "positioning");
            },
          }}
          run={{
            held: FREE,
            busy,
            onStop: () => {},
            onGo: () => {},
            onOffer: () => {},
            onStep: (step) => {
              setBusy(step);
              onStep?.(step);
            },
          }}
        />
      </div>
      <FixtureNote drafts />
      <button type="button" className="sr-only" data-advance="" onClick={next}>
        Next moment
      </button>
    </div>
  );
}

const meta = {
  title: "Examples/Application: Business answers",
  component: Host,
  args: { moments: ["chosen"], onChoose: fn(), onEnter: fn(), onPick: fn(), onStep: fn() },
  beforeEach: openTheList,
  parameters: {
    docs: {
      description: {
        component:
          'An answer can be changed as often as wanted (ORV-381): the drafts stay under the statement in use, a new set is asked for from the slot at its price, and an answer that is out of date can be kept as it is with one free press. A set, a pick and a "keep" are each saved by the caller; nothing here changes an answer by itself. Every project is a labelled fixture; no model wrote these drafts.',
      },
    },
  },
} satisfies Meta<typeof Host>;

export default meta;
type Story = StoryObj<typeof meta>;

// ----- helpers -----

const part = (root: ParentNode, selector: string) =>
  root.querySelector<HTMLElement>(selector) as HTMLElement;
const slotOf = (panel: HTMLElement) => part(panel, "[data-node-slot]");
const button = (panel: HTMLElement, name: string) =>
  within(slotOf(panel)).queryByRole("button", { name });
const card = (root: ParentNode, id: string) =>
  part(root, `.react-flow__node[data-id="${id}"] .ds-node`);
const choice = (panel: HTMLElement, name: string, option?: number) =>
  panel.querySelector<HTMLElement>(
    `[data-choice="${name}"]${option === undefined ? "" : `[data-option="${option}"]`}`,
  );
const advance = (root: HTMLElement) => part(root, "[data-advance]").click();
const cost = (m: Messages, words: string, dollars = 0.01) =>
  fill(words, { amount: formatUsd(dollars, m === th ? "th" : "en") });
/** Every sentence of the slot, as the status region says it. */
const said = (panel: HTMLElement) => textOf(part(slotOf(panel), '[role="status"]'));

async function openStep(root: HTMLElement, id: string) {
  await waitFor(() => expect(root.querySelectorAll(".react-flow__node")).toHaveLength(14));
  await userEvent.click(part(root, `[data-path-node="${id}"]`));
  return waitFor(() => {
    const panel = root.querySelector<HTMLElement>("[data-step-panel]");
    expect(panel).not.toBeNull();
    return panel as HTMLElement;
  });
}
const wide = (root: HTMLElement, id: string, play: (panel: HTMLElement) => Promise<void>) =>
  atWindow(1440, 900, async () => play(await openStep(root, id)));
/** One play in both languages: the story in Thai, and its twin in English. */
const both = (
  args: Pick<HostProps, "moments" | "waits">,
  play: (root: HTMLElement, m: Messages, args: HostProps) => Promise<void>,
): [Story, Story] => [
  { args, play: async ({ canvasElement, args: own }) => play(canvasElement, th, own) },
  {
    args,
    decorators: [inEnglish],
    play: async ({ canvasElement, args: own }) => play(canvasElement, en, own),
  },
];
const setOf = (m: Messages) => POSITIONING_DRAFTS[m === th ? "th" : "en"];

// ----- `pick-again-1` -----

/** Row 11: the drafts stay under an agreed statement, and another one is one press away. */
const pickAnother = both({ moments: ["chosen", "repicked"] }, async (root, m, args) => {
  await wide(root, "positioning", async (panel) => {
    const statement = part(panel, '[data-field="positioning.statement"]');
    const edit = choice(panel, "change") as HTMLElement;
    const drafts = part(panel, "[data-drafted-options]");
    await expect(textOf(edit)).toBe(m.business.panel.edit);
    // The statement, its "Edit", then the drafts.
    await expect(drafts.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      edit.getBoundingClientRect().bottom,
    );
    await expect(textOf(part(drafts, "[data-in-use]"))).toBe(m.business.panel.inUse);
    await expect(choice(panel, "pick", 1)).toBeNull();
    await expect(choice(panel, "edit", 1)).toBeVisible();
    // Nothing waits on an answered step, so the list opens it at its text.
    await expect(panel.querySelector("[data-next-action]")).toBeNull();
    await expect(document.activeElement).toBe(part(panel, '[role="region"]'));

    await userEvent.click(choice(panel, "pick", 2) as HTMLElement);
    const { id, options } = setOf(m);
    await expect(args.onChoose).toHaveBeenCalledWith({ kind: "picked", draftId: id, option: 2 });
    await waitFor(() => expect(textOf(statement)).toContain(fill(options[1]?.statement ?? "", {})));
    await expect(choice(panel, "pick", 2)).toBeNull();
    await expect(choice(panel, "pick", 1)).toBeVisible();
    // The statement in use is another one: its heading has the focus, also on a second pick.
    await expect(textOf(document.activeElement as Element)).toBe(m.business.field.statement);
  });
});
export const PickAnother: Story = pickAnother[0];
export const PickAnotherEnglish: Story = pickAnother[1];

/** Another core idea, picked or edited: what the person said to remember is theirs, and stays with it. */
export const PickAnotherCoreIdea: Story = {
  args: { moments: ["settled"], refuses: true },
  play: async ({ canvasElement: root, args }) => {
    const entry = expect.objectContaining({
      node: "core-idea",
      payload: expect.objectContaining({ remember: CORE_IDEA_TEXT.th.remember }),
    });
    await wide(root, "core-idea", async (panel) => {
      await userEvent.click(choice(panel, "pick", 2) as HTMLElement);
      await expect(args.onEnter).toHaveBeenLastCalledWith(entry, "core-idea");
      await userEvent.click(choice(panel, "edit", 3) as HTMLElement);
      await userEvent.type(part(panel, "[data-option] textarea"), " x");
      await userEvent.click(choice(panel, "save") as HTMLElement);
      await expect(args.onEnter).toHaveBeenCalledTimes(2);
      await expect(args.onEnter).toHaveBeenLastCalledWith(entry, "core-idea");
    });
  },
};

/** The agreed statement is edited as an edit of the draft it came from, never as "my own words". */
const editTheStatement = both(
  { moments: ["chosen", "repicked"], waits: true },
  async (root, m, args) => {
    await wide(root, "positioning", async (panel) => {
      const field = () => panel.querySelector("textarea") as HTMLTextAreaElement;
      const { id, options } = setOf(m);
      await userEvent.click(choice(panel, "change") as HTMLElement);
      await expect(field()).toHaveValue(options[0]?.statement ?? "");
      await expect(document.activeElement).toBe(field());
      // The same words are saved already: it closes, and the focus is back on "Edit".
      await userEvent.click(choice(panel, "save") as HTMLElement);
      await expect(args.onChoose).not.toHaveBeenCalled();
      await expect(document.activeElement).toBe(choice(panel, "change"));

      await userEvent.click(choice(panel, "change") as HTMLElement);
      await userEvent.clear(field());
      await userEvent.paste("Another line");
      await userEvent.click(choice(panel, "save") as HTMLElement);
      await expect(args.onChoose).toHaveBeenCalledWith({
        kind: "edited",
        draftId: id,
        option: 1,
        statement: "Another line",
      });
      // What was typed stays on screen until the save has landed.
      await expect(field()).toHaveValue("Another line");
      advance(root);
      await waitFor(() => expect(panel.querySelector("textarea")).toBeNull());
      await expect(textOf(document.activeElement as Element)).toBe(m.business.field.statement);
    });
  },
);
export const EditTheStatement: Story = editTheStatement[0];
export const EditTheStatementEnglish: Story = editTheStatement[1];

/** A new set comes while one of the old set is being edited: the words and their draft are kept. */
export const EditOfTheOldSet: Story = {
  args: { moments: ["chosen", "againDrafted"] },
  play: async ({ canvasElement: root, args }) => {
    await wide(root, "positioning", async (panel) => {
      await userEvent.click(choice(panel, "edit", 2) as HTMLElement);
      await userEvent.clear(part(panel, "textarea"));
      await userEvent.paste("My line");
      advance(root);
      await waitFor(() => expect(panel.querySelector("[data-in-use]")).toBeNull());
      const field = part(panel, "textarea");
      await expect(field).toHaveValue("My line");
      await expect(field.closest("[data-option]")).toBeNull();
      await userEvent.click(choice(panel, "save") as HTMLElement);
      await expect(args.onChoose).toHaveBeenCalledWith({
        kind: "edited",
        draftId: setOf(th).id,
        option: 2,
        statement: "My line",
      });
    });
  },
};

/** A refused save leaves the words, the line that says why and the agreed statement. */
export const RefusedOverAnAnswer: Story = {
  args: { moments: ["chosen"], refuses: true },
  play: async ({ canvasElement: root }) => {
    await wide(root, "positioning", async (panel) => {
      await userEvent.click(choice(panel, "pick", 3) as HTMLElement);
      const tile = part(panel, 'li[data-option="3"], [data-option="3"]');
      await expect(textOf(tile)).toContain(th.business.run.failed);
      await userEvent.click(choice(panel, "change") as HTMLElement);
      await userEvent.type(part(panel, "textarea"), " x");
      await userEvent.click(choice(panel, "save") as HTMLElement);
      await waitFor(() => expect(panel.querySelector("[data-step-failure]")).not.toBeNull());
      await expect(part(panel, "textarea")).toBeVisible();
    });
  },
};

// ----- `draft-again-1` -----

/** Row 12: the node keeps its answer and gets no ring; the new set is said once. */
const draftAgain = both(
  { moments: ["chosen", "againDrafting", "againDrafted", "againDrafting"] },
  async (root, m, args) => {
    await wide(root, "positioning", async (panel) => {
      const again = button(panel, cost(m, m.business.panel.draftAgain)) as HTMLElement;
      await expect(again).toHaveAttribute("data-variant", "ghost");
      await expect(said(panel)).toContain(m.business.panel.keeps);
      await userEvent.click(again);
      await expect(args.onStep).toHaveBeenCalledWith("positioning");
      advance(root);
      await waitFor(() => expect(said(panel)).toContain(m.business.panel.draftingSet));
      await expect(again).toHaveAttribute("aria-busy", "true");
      await expect(card(root, "positioning")).not.toHaveAttribute("data-status", "running");
      await expect(textOf(card(root, "positioning"))).toContain(m.business.next.rail.done);
      advance(root);
      await waitFor(() => expect(said(panel)).toContain(m.business.panel.newSet));
      await expect(said(panel)).not.toContain(m.business.panel.draftingSet);
      // The person is where they were, and nothing of the new set is in use.
      await expect(again).toHaveFocus();
      await expect(panel.querySelector("[data-in-use]")).toBeNull();
      await expect(panel.querySelectorAll('[data-choice="pick"]')).toHaveLength(3);
      await expect(panel.querySelector("[data-next-action]")).toBeNull();
      // The next one is on its way: the line of the last set has gone.
      advance(root);
      await waitFor(() => expect(said(panel)).toContain(m.business.panel.draftingSet));
      await expect(said(panel)).not.toContain(m.business.panel.newSet);
    });
  },
);
export const DraftAgain: Story = draftAgain[0];
export const DraftAgainEnglish: Story = draftAgain[1];

/** The first set is no new one, nor is the set of the next step, nor the same set once it is answered. */
export const NoNewSetIsSaid: Story = {
  args: { moments: ["start", "done", "repicked"] },
  play: async ({ canvasElement: root }) => {
    const line = th.business.panel.newSet;
    await wide(root, "positioning", async (panel) => {
      advance(root);
      await waitFor(() => expect(panel.querySelector("[data-drafted-options]")).not.toBeNull());
      await expect(textOf(panel)).not.toContain(line);
    });
    await wide(root, "core-idea", async (panel) => {
      await waitFor(() =>
        expect(textOf(part(panel, "[data-step-head]"))).toContain(nodeTitle(th, "core-idea")),
      );
      await expect(textOf(panel)).not.toContain(line);
      advance(root);
      await waitFor(() => expect(choice(panel, "change")).toBeVisible());
      await expect(textOf(panel)).not.toContain(line);
    });
  },
};

/** A set nobody has answered is replaced, and the two nodes of one call say that they are. */
const replaceASet = both({ moments: ["done"] }, async (root, m) => {
  await wide(root, "core-idea", async (panel) => {
    await expect(button(panel, cost(m, m.business.panel.draftAgain, 0.02))).toBeVisible();
    await expect(said(panel)).toContain(m.business.panel.replaces);
    await expect(said(panel)).toContain(m.business.panel.together);
    // With no answer over them the drafts' names skip a heading level, as before this card: the
    // step is closed here, so that finding stays with the view that has it.
    await userEvent.click(part(panel, "[data-step-close]"));
  });
});
export const ReplaceASet: Story = replaceASet[0];
export const ReplaceASetEnglish: Story = replaceASet[1];

/** Words of the person's own and no set: AI is asked for the first one. */
const draftBesideOwnWords = both({ moments: ["ownWords"] }, async (root, m) => {
  await wide(root, "positioning", async (panel) => {
    await expect(button(panel, cost(m, m.business.panel.draftFirst))).toBeVisible();
    await expect(said(panel)).toContain(m.business.panel.keeps);
    await expect(panel.querySelector("[data-drafted-options]")).toBeNull();
  });
});
export const DraftBesideOwnWords: Story = draftBesideOwnWords[0];
export const DraftBesideOwnWordsEnglish: Story = draftBesideOwnWords[1];

/** A try that gave nothing says why, over the answer that stays. */
export const NoNewSet: Story = {
  args: { moments: ["againFailed"] },
  play: async ({ canvasElement: root }) => {
    await wide(root, "positioning", async (panel) => {
      await expect(said(panel)).toContain(th.business.run.failed);
      await expect(panel.querySelector("[data-in-use]")).not.toBeNull();
      await expect(button(panel, cost(th, th.business.panel.draftAgain))).toBeVisible();
    });
  },
};

// ----- `keep-1` -----

const keepWaits = async (panel: HTMLElement, m: Messages, paid: string) => {
  const keep = button(panel, m.business.panel.keep) as HTMLElement;
  const again = button(panel, paid) as HTMLElement;
  await expect(keep).toHaveAttribute("data-variant", "secondary");
  await expect(again).toHaveAttribute("data-variant", "primary");
  await userEvent.click(keep);
  await expect(keep).toHaveAttribute("aria-busy", "true");
  await expect(again).toHaveAttribute("aria-disabled", "true");
};

/** Row 13: the free press before the paid one; it lands, says so once and hands the focus on. */
const keepThePositioning = both(
  { moments: ["oldAnswers", "ownWords"], waits: true },
  async (root, m, args) => {
    await wide(root, "positioning", async (panel) => {
      const statement = setOf(m).options[0]?.statement ?? "";
      await expect(said(panel)).toContain(m.business.panel.sourceChanged);
      // One paid button on the step: the slot's.
      await expect(choice(panel, "draft")).toBeNull();
      await keepWaits(panel, m, cost(m, m.business.panel.draftAgain));
      await expect(args.onChoose).toHaveBeenCalledWith({ kind: "written", statement });
      advance(root);
      await waitFor(() => expect(said(panel)).toContain(m.business.panel.kept));
      await expect(button(panel, m.business.panel.keep)).toBeNull();
      await expect(textOf(document.activeElement as Element)).toBe(m.business.field.statement);
      // Another step and back: it was said.
      await openStep(root, "core-idea");
      await waitFor(() =>
        expect(textOf(part(root, "[data-step-head]"))).toContain(nodeTitle(m, "core-idea")),
      );
      await openStep(root, "positioning");
      await waitFor(() =>
        expect(textOf(part(root, "[data-step-head]"))).toContain(nodeTitle(m, "positioning")),
      );
      await expect(textOf(root)).not.toContain(m.business.panel.kept);
    });
  },
);
export const KeepThePositioning: Story = keepThePositioning[0];
export const KeepThePositioningEnglish: Story = keepThePositioning[1];

/** The old words opened and agreed with no change say that they still hold: that is saved. */
export const SameWordsOverOldAnswers: Story = {
  args: { moments: ["oldAnswers", "ownWords"] },
  play: async ({ canvasElement: root, args }) => {
    await wide(root, "positioning", async (panel) => {
      await userEvent.click(choice(panel, "change") as HTMLElement);
      await userEvent.click(choice(panel, "save") as HTMLElement);
      await expect(args.onChoose).toHaveBeenCalledWith({
        kind: "written",
        statement: setOf(th).options[0]?.statement,
      });
      await waitFor(() => expect(panel.querySelector("textarea")).toBeNull());
    });
  },
};

/** The picture itself is stored again: the same draft, held to the board of now. */
export const KeepTheLogo: Story = {
  args: { moments: ["repicked", "settled"], waits: true },
  play: async ({ canvasElement: root, args }) => {
    await wide(root, "logo-mark", async (panel) => {
      await keepWaits(panel, th, cost(th, th.business.panel.drawAgain, 0.23));
      await expect(args.onPick).toHaveBeenCalledTimes(1);
      advance(root);
      await waitFor(() => expect(said(panel)).toContain(th.business.panel.kept));
      await waitFor(() =>
        expect(textOf(document.activeElement as Element)).toBe(nodeTitle(th, "logo-mark")),
      );
    });
  },
};

/** A press that was not stored says so in the slot, and both buttons stay. */
const refusedKeep = (id: "positioning" | "core-idea" | "logo-mark", moment: RunMoment): Story => ({
  args: { moments: [moment], refuses: true },
  play: async ({ canvasElement: root }) => {
    await wide(root, id, async (panel) => {
      const keep = button(panel, th.business.panel.keep) as HTMLElement;
      await userEvent.click(keep);
      await waitFor(() =>
        expect(slotOf(panel).querySelector("[data-step-failure]")).not.toBeNull(),
      );
      // Said once: where it was pressed.
      await expect(panel.querySelectorAll("[data-step-failure]")).toHaveLength(1);
      await expect(keep).toBeVisible();
      await expect(said(panel)).not.toContain(th.business.panel.kept);
    });
  },
});
export const KeepRefused: Story = refusedKeep("positioning", "oldAnswers");
export const KeepRefusedCoreIdea: Story = refusedKeep("core-idea", "repicked");
export const KeepRefusedLogo: Story = refusedKeep("logo-mark", "repicked");

/** Two out of date nodes: the later one sends the person to the first, and asks for nothing. */
const lookFirst = both({ moments: ["oldAnswers"] }, async (root, m) => {
  await wide(root, "core-idea", async (panel) => {
    await expect(said(panel)).toContain(
      fill(m.business.panel.lookFirst, { node: nodeTitle(m, "positioning") }),
    );
    await expect(slotOf(panel).querySelector("button")).toBeNull();
    await expect(choice(panel, "change")).toBeVisible();
  });
});
export const LookFirst: Story = lookFirst[0];
export const LookFirstEnglish: Story = lookFirst[1];

/** At 360 px the two buttons and every line stay inside the step. */
const keepOnAPhone = both({ moments: ["oldAnswers"] }, async (root) => {
  await atWindow(360, 800, async () => {
    await waitFor(() => expect(root.querySelectorAll(".react-flow__node")).toHaveLength(14));
    await userEvent.click(part(root, '.react-flow__node[data-id="positioning"]'));
    const dialog = await waitFor(() => {
      const found = document.querySelector<HTMLElement>('[role="dialog"]');
      expect(found?.querySelector("[data-slot-row]")).toBeTruthy();
      return found as HTMLElement;
    });
    const edge = dialog.getBoundingClientRect();
    await expect(slotOf(dialog).querySelectorAll("button")).toHaveLength(2);
    for (const el of slotOf(dialog).querySelectorAll("button, p"))
      await expect(el.getBoundingClientRect().right).toBeLessThanOrEqual(edge.right + 0.5);
  });
});
export const KeepOnAPhone: Story = keepOnAPhone[0];
export const KeepOnAPhoneEnglish: Story = keepOnAPhone[1];
