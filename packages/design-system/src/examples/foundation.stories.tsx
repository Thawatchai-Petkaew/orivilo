import {
  type BusinessView,
  type EntryProblem,
  type EntryRequest,
  type FoundationNode,
  PERSONALITY_AXES,
  type PersonalityAxis,
  type StoredEntry,
} from "@orivilo/intent-engine";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactNode, useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { Under } from "../components/matrix";
import { LocaleProvider } from "../i18n/LocaleProvider";
import { fill, type Messages } from "../i18n/messages/index";
import {
  expectFocusBorderForm,
  expectInkClearsAbove,
  expectNoGlyphClip,
  expectPanelLinesAtHead,
  expectPhraseLines,
  expectSameHeight,
  inVitest,
  lastShadowColor,
  numberToken,
  parseCssColor,
  resolvedColor,
} from "../testing/visual-asserts";
import { BRAND_DRAFTS, foundationProject } from "./business-fixtures";
import {
  atWindow,
  en,
  expectFitsAt360,
  FixtureNote,
  imageLimitsOf,
  textOf,
  th,
} from "./business-story-helpers";
import { axisWords, nodeTitle } from "./business-text";
import { decided, gated, ownCaution, ownColour, STAND_IN } from "./expression-fixtures";
import {
  afterEntry,
  afterEntryOn,
  answeredEntry,
  CORE_IDEA_TEXT,
  coreIdeaEntry,
  coreIdeaSkippedEntry,
  entryOf,
  FIXTURE_NAME,
  FIXTURE_POINTS,
  given,
  givenEntry,
  givenUnchecked,
  HOSTILE_ANSWERS,
  HOSTILE_CORE_IDEA,
  HOSTILE_NAME,
  LONG_PERSONALITY_ANSWER,
  LONG_WORKING_NAME,
  nameEntry,
  open,
  PERSONALITY_ANSWERS,
  skippedEntry,
  waiting,
} from "./foundation-fixtures";
import { runFixture } from "./run-fixtures";
import { type FoundationEditor, FoundationNodeView } from "./foundation-view";

type Lang = "th" | "en";

/** What the stub action answers: saved, or a line the page would have resolved from `saved.errors.*`. */
type StubResult = { ok: true } | { ok: false; failure: string; problems?: EntryProblem[] };
/** Shared by every story below; each play resets it first. */
const enter = fn<(request: EntryRequest) => Promise<StubResult>>();

/** The stub of a Draft press; each play resets it first. */
const asked = fn<() => Promise<void>>();

/** Story-only copy: the lines `saved.errors.rate-limited` gives for a 20 minute wait (apps/web catalog). */
const RATE_LIMITED = {
  th: "ส่งคำขอถี่เกินไป จึงยังไม่ได้ทำรายการนี้ ลองใหม่ได้ในอีก 20 นาที",
  en: "Too many requests in a short time, so this was not done. Try again in 20 minutes.",
} as const;

/**
 * What the page does around the view, with a stub action in place of the server: it holds the view
 * and the editor, runs the action while `pending` is set, and builds the view again from the same
 * engine function once the action has saved. Nothing is saved anywhere. `narrow` puts the view in
 * the 314 px column the viewer gives it at 360, with the viewer's own 17 px start edge.
 */
function Host({
  locale,
  initial,
  readOnly = false,
  narrow = false,
  heading = false,
  node: nodeId = "identity-frame",
  after = (request) => afterEntry(locale, request),
  frame = true,
  companion,
  drafted,
  elsewhere,
}: {
  /** The view this tab reads after the same answer was saved in another tab; a button brings it. */
  elsewhere?: BusinessView;
  /** What a Draft press gives: the view with the stored draft. Absent, no Draft button. */
  drafted?: BusinessView;
  locale: Lang;
  initial: BusinessView;
  readOnly?: boolean;
  narrow?: boolean;
  heading?: boolean;
  /** The node the view shows; Brand personality unless a PR 2 story names another. */
  node?: FoundationNode["id"];
  /** The view the page would build again once the stub action has saved: the project the story is on. */
  after?: (request: EntryRequest) => BusinessView;
  /** False inside a story that holds several views in one frame of its own. */
  frame?: boolean;
  /** A second node of the same project, read-only under the first: where a story reads its state line. */
  companion?: FoundationNode["id"];
}) {
  const [view, setView] = useState(initial);
  const [pending, setPending] = useState<"saving" | "drafting" | null>(null);
  const [failure, setFailure] = useState<string | undefined>(undefined);
  const [problems, setProblems] = useState<EntryProblem[] | undefined>(undefined);
  const [editor, setEditor] = useState<FoundationEditor>(null);
  const node = view.foundation.find((n) => n.id === nodeId) as FoundationNode;
  const other = view.foundation.find((n) => n.id === companion);
  const onEnter = (request: EntryRequest) => {
    setPending("saving");
    setFailure(undefined);
    void enter(request).then((result) => {
      if (result.ok) setView(after(request));
      else {
        setFailure(result.failure);
        setProblems(result.problems);
      }
      setPending(null);
    });
  };
  const shown = (
    <>
      <FoundationNodeView
        node={node}
        heading={heading}
        controls={
          readOnly
            ? undefined
            : {
                pending,
                problems,
                failure,
                onEnter,
                onDraft:
                  drafted === undefined
                    ? undefined
                    : () => {
                        setPending("drafting");
                        void asked().then(() => {
                          setView(drafted);
                          setPending(null);
                        });
                      },
                onDismiss: () => setFailure(undefined),
                editor,
                onEditor: setEditor,
              }
        }
      />
      {elsewhere === undefined ? null : (
        <button type="button" data-elsewhere="" onClick={() => setView(elsewhere)}>
          {"Saved in another tab"}
        </button>
      )}
      {other === undefined ? null : (
        <div className="mt-6" data-companion={other.id}>
          <FoundationNodeView node={other} heading />
        </div>
      )}
    </>
  );
  if (!frame) return shown;
  return (
    <div
      {...(narrow ? { "data-narrow": "" } : {})}
      className={
        narrow ? "w-[360px] max-w-full overflow-hidden ps-[17px] pe-[29px]" : "overflow-hidden p-4"
      }
    >
      {shown}
    </div>
  );
}

const meta = {
  title: "Examples/Application: Brand personality",
  decorators: [
    (Story) => (
      <>
        <FixtureNote />
        <Story />
      </>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "The views of the brand foundation nodes. PR 2 (ORV-295) adds Brand architecture, one question with two choices and no Cancel, whose value is worked out by a fixed rule, and Name, a working name the person gives that is not screened for trademarks; their stories follow Brand personality's. Brand personality (ORV-291, PR 1): its state line, the mark line when it was not checked against Positioning, two optional answers in the person's own words and five scales of five points, each named by its two ends. The editor opens with no point chosen; a point is a value only when the person chose it. In the app, AI can draft the Brand personality step, and nothing is saved until the person presses; the values of Brand architecture come from fixed rules. The drafts in these stories are written by hand, so no model runs here and nothing is sent anywhere. Every project is a labelled fixture; nobody gave these answers.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

// ----- helpers -----

const nodeViewOf = (root: HTMLElement, id: FoundationNode["id"]) =>
  root.querySelector<HTMLElement>(`[data-node="${id}"]`) as HTMLElement;
const viewOf = (root: HTMLElement) => nodeViewOf(root, "identity-frame");
const stateLineOf = (v: HTMLElement) =>
  v.querySelector<HTMLElement>("[data-node-state]") as HTMLElement;
const fieldsOf = (v: HTMLElement) => [...v.querySelectorAll<HTMLElement>("[data-field]")];
const buttonsOf = (v: HTMLElement) => [...v.querySelectorAll<HTMLButtonElement>("button")];
const buttonOf = (v: HTMLElement, name: string) => within(v).getByRole("button", { name });
const scaleOf = (v: HTMLElement, axis: PersonalityAxis) =>
  v.querySelector<HTMLElement>(`[data-scale="${axis}"]`) as HTMLElement;
const radiosOf = (scale: HTMLElement) => [...scale.querySelectorAll<HTMLElement>('[role="radio"]')];
const checkedIn = (scope: ParentNode) => scope.querySelectorAll('[aria-checked="true"]').length;
const focusedIs = (el: Element) => waitFor(() => expect(document.activeElement).toBe(el));
const waitingLine = (m: Messages) =>
  fill(m.business.state.waiting, { nodes: nodeTitle(m, "positioning") });
const legendLine = (m: Messages, axis: PersonalityAxis) =>
  fill(m.business.identity.axisLegend, {
    low: m.business.axis[axis].low,
    high: m.business.axis[axis].high,
  });
/** The five scales of the given view as they read, in axis order. */
const wordsAt = (m: Messages, points: Record<PersonalityAxis, number>) =>
  PERSONALITY_AXES.map((a) => axisWords(m, a, points[a] as 1 | 2 | 3 | 4 | 5));
/**
 * The left edge of a field's content: its box, its border and its start padding. A field is a
 * recess with padding since round 3, so its lines start there and not at the state line's edge.
 */
const contentEdge = (field: HTMLElement) => {
  const style = getComputedStyle(field);
  return (
    field.getBoundingClientRect().left +
    parseFloat(style.borderInlineStartWidth) +
    parseFloat(style.paddingInlineStart)
  );
};
/**
 * Q10 (design R3-C.3): the label of a read value is quiet, `text.secondary` at weight 400. Read on
 * every field heading of the view that is not an emphasis card's (a card's heading takes the plane's ink).
 */
async function expectQuietLabels(v: HTMLElement) {
  const headings = [...v.querySelectorAll<HTMLElement>("[data-field] > h3")].filter(
    (h) => h.closest(".ds-card") === null,
  );
  await expect(headings.length).toBeGreaterThan(0);
  for (const h3 of headings) {
    await expect(getComputedStyle(h3).color, textOf(h3)).toBe(
      resolvedColor(h3, "--ds-text-secondary"),
    );
    await expect(getComputedStyle(h3).fontWeight, textOf(h3)).toBe("400");
  }
}
/** A field starts at the state line's edge (one column at 360), and its lines at its content edge. */
async function expectFieldEdges(v: HTMLElement, left: number) {
  for (const field of fieldsOf(v)) {
    await expect(Math.abs(field.getBoundingClientRect().left - left)).toBeLessThanOrEqual(0.5);
    const edge = contentEdge(field);
    for (const block of field.querySelectorAll<HTMLElement>(":scope > h3, :scope > p")) {
      await expect(Math.abs(block.getBoundingClientRect().left - edge)).toBeLessThanOrEqual(0.5);
    }
  }
}

const textareasOf = (v: HTMLElement) => [...v.querySelectorAll<HTMLTextAreaElement>("textarea")];

/** The failure line under the controls: the live region that follows the row of buttons. */
const failureRegionOf = (v: HTMLElement) =>
  v.querySelector<HTMLElement>("[data-row] + [role=alert]") as HTMLElement;

/** The state line as a status, with the state it names. */
async function expectState(v: HTMLElement, key: FoundationNode["state"], line: string) {
  const el = stateLineOf(v);
  await expect(el).toHaveAttribute("role", "status");
  await expect(el.dataset["nodeState"]).toBe(key);
  await expect(textOf(el)).toBe(line);
  await expect(v.querySelector(".ds-badge")).toBeNull();
}

/** Each of the three fields has its heading and one paragraph with `text`, and no answer. */
async function expectFallbacks(v: HTMLElement, text: string) {
  const fields = fieldsOf(v);
  await expect(fields.map((f) => f.dataset["field"])).toEqual(["person", "never", "personality"]);
  for (const field of fields) {
    const [heading, line] = [field.children[0], field.children[1]] as HTMLElement[];
    await expect(heading?.tagName).toBe("H3");
    await expect(line?.tagName).toBe("P");
    await expect(textOf(line as HTMLElement)).toBe(text);
    await expect(field.children).toHaveLength(2);
    await expect(field.querySelector("bdi")).toBeNull();
  }
}

/** What a story gives the host beyond the project: read-only, a PR 2 node, the stub's project, a companion. */
type HostOptions = Partial<
  Pick<
    Parameters<typeof Host>[0],
    "readOnly" | "node" | "after" | "companion" | "drafted" | "elsewhere"
  >
>;

const hosted =
  (locale: Lang, initial: BusinessView, options: HostOptions = {}) =>
  () => <Host locale={locale} initial={initial} {...options} />;
const hostedEnglish =
  (initial: BusinessView, options: HostOptions = {}) =>
  () => (
    <LocaleProvider locale="en">
      <Host locale="en" initial={initial} {...options} />
    </LocaleProvider>
  );

// ----- waiting (spec row 5) -----

/** Spec row 5: Positioning is not agreed, so Brand personality waits for it, with no control. */
async function waitsPlay(canvasElement: HTMLElement, m: Messages) {
  const v = viewOf(canvasElement);
  await expectState(v, "waiting", waitingLine(m));
  await expectFallbacks(v, m.business.state.empty);
  await expect(buttonsOf(v)).toHaveLength(0);
  await expect(v.querySelector("[data-marks]")).toBeNull();
  await expect(v.querySelector("[data-row]")).toBeNull();
}

export const IdentityWaits: Story = {
  render: hosted("th", waiting("th")),
  play: async ({ canvasElement }) => {
    await waitsPlay(canvasElement, th);
  },
};

export const IdentityWaitsEnglish: Story = {
  render: hostedEnglish(waiting("en")),
  play: async ({ canvasElement }) => {
    await waitsPlay(canvasElement, en);
  },
};

/** The read-only variant (I11): no controls given, so no row and no failure region, in the state's own line. */
async function readOnlyPlay(canvasElement: HTMLElement, m: Messages) {
  const v = viewOf(canvasElement);
  await expectState(v, "empty", m.business.state.empty);
  await expectFallbacks(v, m.business.state.empty);
  await expect(v.querySelector("[data-row]")).toBeNull();
  await expect(v.querySelector("[role=alert]")).toBeNull();
  await expect(buttonsOf(v)).toHaveLength(0);
}

export const IdentityReadOnly: Story = {
  render: hosted("th", open("th"), { readOnly: true }),
  play: async ({ canvasElement }) => {
    await readOnlyPlay(canvasElement, th);
  },
};

export const IdentityReadOnlyEnglish: Story = {
  render: hostedEnglish(open("en"), { readOnly: true }),
  play: async ({ canvasElement }) => {
    await readOnlyPlay(canvasElement, en);
  },
};

// ----- skipped (spec row 4) -----

/**
 * Spec row 4: with no entry the row holds Describe (primary) and Skip (ghost), 40 high. Skip saves a
 * skipped entry; the view then says "skipped" in each field and keeps one button, with focus on it.
 */
async function skippedPlay(canvasElement: HTMLElement, m: Messages) {
  enter.mockReset();
  enter.mockResolvedValue({ ok: true });
  const v = viewOf(canvasElement);
  await expectState(v, "empty", m.business.state.empty);
  await expectFallbacks(v, m.business.state.empty);
  const describe = buttonOf(v, m.business.identity.describe);
  const skip = buttonOf(v, m.strategy.skip);
  await expect(buttonsOf(v)).toEqual([describe, skip]);
  await expect(describe.dataset["variant"]).toBe("primary");
  await expect(skip.dataset["variant"]).toBe("ghost");
  expectSameHeight(describe, skip);
  await expect(Math.abs(describe.getBoundingClientRect().height - 40)).toBeLessThanOrEqual(0.5);
  await userEvent.click(skip);
  await waitFor(() => expect(stateLineOf(v).dataset["nodeState"]).toBe("skipped"));
  await expect(enter).toHaveBeenCalledTimes(1);
  await expect(enter).toHaveBeenCalledWith({
    node: "identity-frame",
    kind: "skipped",
    payload: {},
  });
  await expectState(v, "skipped", m.business.state.skipped);
  await expectFallbacks(v, m.business.state.skipped);
  await expect(buttonsOf(v)).toEqual([buttonOf(v, m.business.identity.describe)]);
  await focusedIs(buttonOf(v, m.business.identity.describe));
}

export const IdentitySkipped: Story = {
  render: hosted("th", open("th")),
  play: async ({ canvasElement }) => {
    await skippedPlay(canvasElement, th);
  },
};

export const IdentitySkippedEnglish: Story = {
  render: hostedEnglish(open("en")),
  play: async ({ canvasElement }) => {
    await skippedPlay(canvasElement, en);
  },
};

// ----- the scales in a row (ORV-367 design section 8) -----

/**
 * One row per scale: five points from edge to edge, each showing its digit and named by its words
 * (`axis-words-1`), with the low word at the start and the high word at the end under the row, and a
 * line for the chosen point, both hidden from a screen reader.
 */
async function expectScaleRows(v: HTMLElement, m: Messages) {
  for (const axis of PERSONALITY_AXES) {
    const scale = scaleOf(v, axis);
    const radios = radiosOf(scale);
    const group = scale.querySelector('[role="radiogroup"]') as HTMLElement;
    const tops = radios.map((r) => r.getBoundingClientRect().top);
    await expect(Math.max(...tops) - Math.min(...tops), `${axis}: one row`).toBeLessThanOrEqual(
      0.5,
    );
    const rows = [...group.querySelectorAll<HTMLElement>(".ds-radio")];
    const box = group.getBoundingClientRect();
    const start = (rows[0] as HTMLElement).getBoundingClientRect().left;
    const end = (rows[4] as HTMLElement).getBoundingClientRect().right;
    await expect(Math.abs(start - box.left), `${axis}: start edge`).toBeLessThanOrEqual(0.5);
    await expect(Math.abs(end - box.right), `${axis}: end edge`).toBeLessThanOrEqual(0.5);
    await expect(Math.abs(box.width - scale.getBoundingClientRect().width)).toBeLessThanOrEqual(
      0.5,
    );
    for (const [i, radio] of radios.entries()) {
      // ORV-373 sign-off F9: the name starts with the digit that shows.
      const words = axisWords(m, axis, (i + 1) as 1 | 2 | 3 | 4 | 5);
      await expect(radio).toHaveAccessibleName(
        `${i + 1}, ${words.charAt(0).toLowerCase()}${words.slice(1)}`,
      );
      const shown = (rows[i] as HTMLElement).querySelector("label [aria-hidden]") as HTMLElement;
      await expect(shown).toBeVisible();
      await expect(textOf(shown)).toBe(String(i + 1));
    }
    const ends = scale.querySelector("[data-ends]") as HTMLElement;
    await expect(ends).toHaveAttribute("aria-hidden", "true");
    const [low, high] = [...ends.children] as [HTMLElement, HTMLElement];
    await expect(textOf(low)).toBe(m.business.axis[axis].low);
    await expect(textOf(high)).toBe(m.business.axis[axis].high);
    await expect(Math.abs(low.getBoundingClientRect().left - box.left)).toBeLessThanOrEqual(0.5);
    await expect(Math.abs(high.getBoundingClientRect().right - box.right)).toBeLessThanOrEqual(0.5);
    await expect(low.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      Math.max(...radios.map((r) => r.getBoundingClientRect().bottom)),
    );
    await expect(checkedIn(scale)).toBe(0);
    // No point, no words: the line is held empty.
    await expect(scale.querySelector("[data-axis-words]")?.textContent?.trim()).toBe("");
  }
}

async function scaleRowsPlay(canvasElement: HTMLElement, m: Messages) {
  const v = viewOf(canvasElement);
  await userEvent.click(buttonOf(v, m.business.identity.describe));
  await atWindow(1280, 800, () => expectScaleRows(v, m));
  await atWindow(360, 800, async () => {
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360);
    await expectScaleRows(v, m);
  });
}

export const IdentityScaleRows: Story = {
  render: hosted("th", open("th")),
  play: async ({ canvasElement }) => {
    await scaleRowsPlay(canvasElement, th);
  },
};
export const IdentityScaleRowsEnglish: Story = {
  render: hostedEnglish(open("en")),
  play: async ({ canvasElement }) => {
    await scaleRowsPlay(canvasElement, en);
  },
};

// ----- the editor (spec row 3) -----

/** One point on one scale, by a click on its radio. */
async function choosePoint(v: HTMLElement, axis: PersonalityAxis, point: number) {
  await userEvent.click(radiosOf(scaleOf(v, axis))[point - 1] as HTMLElement);
}

/** The editor as it opens: focus on the first answer, no scale holding a point, the hypothesis once. */
async function expectOpenEditor(v: HTMLElement, m: Messages) {
  const editor = v.querySelector<HTMLElement>("[data-editor]") as HTMLElement;
  await expect(editor).not.toBeNull();
  await focusedIs(textareasOf(v)[0] as HTMLElement);
  await expect(editor.querySelectorAll('[role="radiogroup"]')).toHaveLength(5);
  for (const axis of PERSONALITY_AXES) {
    const scale = scaleOf(v, axis);
    await expect(radiosOf(scale)).toHaveLength(5);
    await expect(checkedIn(scale)).toBe(0);
    await expect(textOf(scale)).toContain(legendLine(m, axis));
  }
  await expect(editor.querySelectorAll("[data-hypothesis]")).toHaveLength(1);
  await expect(textOf(editor.querySelector("[data-hypothesis]") as HTMLElement)).toBe(
    m.business.identity.hypothesis,
  );
  await expect(textareasOf(v)).toHaveLength(2);
  await expect(buttonsOf(v).map(textOf).slice(-2)).toEqual([
    m.business.identity.save,
    m.business.positioning.cancel,
  ]);
}

/**
 * Spec row 3: nothing is chosen when the editor opens; a save with a scale unchosen, or an answer
 * past 2,000, makes no call and moves focus to the first failing control; a double press makes one
 * call, while Cancel is inert and answers no press until the save has come back; a rate limited
 * answer keeps the points and the text; a saved personality shows its points
 * as words, with focus on the Personality heading.
 */
async function invalidPlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  enter.mockReset();
  const v = viewOf(canvasElement);
  await userEvent.click(buttonOf(v, m.business.identity.describe));
  await expectOpenEditor(v, m);
  // A loading button takes the saving label as its name, so the two are found by their hook.
  const save = () => v.querySelector<HTMLElement>('[data-choice="save"]') as HTMLElement;
  const cancel = () => v.querySelector<HTMLElement>('[data-choice="cancel"]') as HTMLElement;

  // Four scales chosen, one not: the save makes no call and says which.
  await choosePoint(v, "playful", 2);
  await choosePoint(v, "expressive", 4);
  await choosePoint(v, "structured", 3);
  await choosePoint(v, "premium", 5);
  await userEvent.click(save());
  const warm = scaleOf(v, "warm");
  await waitFor(() =>
    expect(within(warm).getByText(m.business.identity.axesRequired)).toBeVisible(),
  );
  await expect(warm.querySelector('[role="radiogroup"]')).toHaveAttribute("aria-invalid", "true");
  await focusedIs(radiosOf(warm)[0] as HTMLElement);
  // ORV-373 sign-off F6: no empty line is held, so the error stands under its own scale.
  await expect(warm.querySelector("[data-axis-words]")).toBeNull();
  const error = within(warm).getByText(m.business.identity.axesRequired);
  const ends = warm.querySelector("[data-ends]") as HTMLElement;
  await expect(error.getBoundingClientRect().top - ends.getBoundingClientRect().bottom).toBeCloseTo(
    8,
    0,
  );
  await expect(checkedIn(warm)).toBe(0);
  for (const axis of PERSONALITY_AXES.filter((a) => a !== "warm")) {
    await expect(scaleOf(v, axis).querySelector("[aria-invalid]")).toBeNull();
  }
  await expect(enter).toHaveBeenCalledTimes(0);

  // Choosing the point takes the error away; 2,001 characters in `never` fail with the bound.
  await choosePoint(v, "warm", 1);
  await expect(within(warm).queryByText(m.business.identity.axesRequired)).toBeNull();
  const [person, never] = textareasOf(v) as [HTMLTextAreaElement, HTMLTextAreaElement];
  await userEvent.click(never);
  await userEvent.paste("ก".repeat(2001));
  await userEvent.click(save());
  const tooLong = fill(m.business.intake.tooLong, { max: "2000" });
  await waitFor(() => expect(within(v).getByText(tooLong)).toBeVisible());
  await focusedIs(never);
  await expect(never).toHaveAttribute("aria-invalid", "true");
  await expect(enter).toHaveBeenCalledTimes(0);

  // A rate limited answer, and a double press: one call, Save inert and named, Cancel inert, text
  // and points kept. The stub answers when the play releases it, so every assert below runs inside
  // the window where the save is still running.
  await userEvent.clear(never);
  await userEvent.click(person);
  await userEvent.paste(PERSONALITY_ANSWERS[locale].person);
  let release: (result: StubResult) => void = () => {};
  enter.mockImplementation(
    () =>
      new Promise<StubResult>((done) => {
        release = done;
      }),
  );
  await userEvent.click(save());
  await userEvent.click(save());
  await expect(enter).toHaveBeenCalledTimes(1);
  await expect(save()).toHaveAttribute("aria-disabled", "true");
  await expect(textOf(save())).toContain(m.business.positioning.saving);
  // Cancel is disabled in the form the Button gives a disabled control: inert, still in the order.
  await expect(cancel()).toHaveAttribute("aria-disabled", "true");
  await userEvent.click(cancel());
  await expect(v.querySelector("[data-editor]")).not.toBeNull();
  await expect(person.value).toBe(PERSONALITY_ANSWERS[locale].person);
  await expect(enter).toHaveBeenCalledTimes(1);
  release({ ok: false, failure: RATE_LIMITED[locale] });
  await waitFor(() => expect(textOf(failureRegionOf(v))).toContain(RATE_LIMITED[locale]));
  await expect(cancel()).not.toHaveAttribute("aria-disabled");
  await expect(person.value).toBe(PERSONALITY_ANSWERS[locale].person);
  await expect(never.value).toBe("");
  const chosen = [2, 4, 3, 1, 5];
  for (const [i, axis] of PERSONALITY_AXES.entries()) {
    const checked = radiosOf(scaleOf(v, axis)).findIndex(
      (r) => r.getAttribute("aria-checked") === "true",
    );
    await expect(checked + 1).toBe(chosen[i]);
  }
  await expect(save()).not.toHaveAttribute("aria-disabled");
  expectSameHeight(save(), cancel());

  // The same press again goes through: the view is the given personality, focus on its heading.
  enter.mockReset();
  enter.mockResolvedValue({ ok: true });
  await userEvent.click(save());
  await waitFor(() => expect(stateLineOf(v).dataset["nodeState"]).toBe("given"));
  await expect(enter).toHaveBeenCalledTimes(1);
  await expect(enter).toHaveBeenCalledWith({
    node: "identity-frame",
    kind: "given",
    payload: {
      axes: { playful: 25, expressive: 75, structured: 50, warm: 0, premium: 100 },
      person: PERSONALITY_ANSWERS[locale].person,
    },
  });
  await expectState(v, "given", m.business.state.given);
  await focusedIs(
    within(fieldsOf(v)[2] as HTMLElement).getByRole("heading", {
      name: m.business.field.personality,
    }),
  );
  await expect(v.querySelector("[data-editor]")).toBeNull();
  await expect(buttonsOf(v).map((b) => b.dataset["choice"])).toEqual(["change"]);
}

export const IdentityInvalid: Story = {
  render: hosted("th", open("th")),
  play: async ({ canvasElement }) => {
    await invalidPlay(canvasElement, th, "th");
  },
};

export const IdentityInvalidEnglish: Story = {
  render: hostedEnglish(open("en")),
  play: async ({ canvasElement }) => {
    await invalidPlay(canvasElement, en, "en");
  },
};

/** Cancel saves nothing, returns focus to the opener, and the next editor opens with no point and no text. */
async function cancelPlay(canvasElement: HTMLElement, m: Messages) {
  enter.mockReset();
  const v = viewOf(canvasElement);
  const describe = buttonOf(v, m.business.identity.describe);
  await userEvent.click(describe);
  await expectOpenEditor(v, m);
  await choosePoint(v, "playful", 3);
  await userEvent.paste("x");
  await userEvent.click(buttonOf(v, m.business.positioning.cancel));
  await waitFor(() => expect(v.querySelector("[data-editor]")).toBeNull());
  await focusedIs(buttonOf(v, m.business.identity.describe));
  await expect(enter).toHaveBeenCalledTimes(0);
  await expectState(v, "empty", m.business.state.empty);
  await userEvent.click(buttonOf(v, m.business.identity.describe));
  await expectOpenEditor(v, m);
  for (const area of textareasOf(v)) await expect(area.value).toBe("");
}

export const IdentityCancelled: Story = {
  render: hosted("th", open("th")),
  play: async ({ canvasElement }) => {
    await cancelPlay(canvasElement, th);
  },
};

export const IdentityCancelledEnglish: Story = {
  render: hostedEnglish(open("en")),
  play: async ({ canvasElement }) => {
    await cancelPlay(canvasElement, en);
  },
};

// ----- given (spec row 2) and marks (spec row 6) -----

/**
 * The personality tiles (design R3-I.4): each label is its two phrases, each whole on one line, and
 * the tiles go one up below a 17 rem track (one left edge, five tops) or two up above it (the first
 * two share one top). Read from the one render, never against a number.
 */
async function expectPersonalityTiles(v: HTMLElement, layout: "one" | "pair") {
  const personality = v.querySelector<HTMLElement>('[data-field="personality"]') as HTMLElement;
  for (const dt of personality.querySelectorAll<HTMLElement>("dt")) {
    const phrases = dt.querySelector<HTMLElement>("[data-phrases]") as HTMLElement;
    await expect(dt.children, `${textOf(dt)}: the label is one run of phrases`).toHaveLength(1);
    await expect(phrases.children, `${textOf(dt)}: the label is its two phrases`).toHaveLength(2);
    expectPhraseLines(phrases);
  }
  const tiles = [...personality.querySelectorAll<HTMLElement>("dl > div")];
  const [a, b] = tiles.map((tile) => tile.getBoundingClientRect()) as [DOMRect, DOMRect];
  if (layout === "one") {
    for (const tile of tiles) {
      await expect(
        Math.abs(tile.getBoundingClientRect().left - a.left),
        "one tile per row: one left edge",
      ).toBeLessThanOrEqual(0.5);
    }
    await expect(b.top, "one tile per row: the second is under the first").toBeGreaterThan(
      a.bottom - 0.5,
    );
  } else {
    await expect(
      Math.abs(b.top - a.top),
      "two up: the first two share one top",
    ).toBeLessThanOrEqual(0.5);
    await expect(b.left).toBeGreaterThan(a.right - 0.5);
  }
}

/** Spec row 2: the points as words in axis order, the hypothesis once, the person's words labelled, no control. */
async function givenPlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  const v = viewOf(canvasElement);
  await expectState(v, "given", m.business.state.given);
  await expect(v.querySelector("[data-marks]")).toBeNull();
  const [person, never, personality] = fieldsOf(v) as [HTMLElement, HTMLElement, HTMLElement];
  await expect(person.querySelector("bdi")?.textContent).toBe(PERSONALITY_ANSWERS[locale].person);
  await expect(never.querySelector("bdi")?.textContent).toBe(PERSONALITY_ANSWERS[locale].never);
  for (const field of [person, never])
    await expect(textOf(field)).toContain(m.business.label.yourWords);
  await expect(v.querySelectorAll("[data-hypothesis]")).toHaveLength(1);
  const terms = [...personality.querySelectorAll<HTMLElement>("dt")];
  const details = [...personality.querySelectorAll<HTMLElement>("dd")];
  await expect(terms.map(textOf)).toEqual(PERSONALITY_AXES.map((a) => legendLine(m, a)));
  // Words from the two ends, and no level number (ORV-362 row 2).
  await expect(details.map(textOf)).toEqual(wordsAt(m, FIXTURE_POINTS));
  await expect(textOf(personality)).not.toMatch(/[0-9]/);
  await expect(buttonsOf(v).map((b) => b.dataset["choice"])).toEqual(["change"]);
  await expectPersonalityTiles(v, "pair");
  // No drawn scale: the points are words, never a bar, a dot row or a slider.
  await expect(
    v.querySelectorAll("svg, [role=slider], [role=meter], progress, meter"),
  ).toHaveLength(0);
  // The glyphs sit inside the frame that clips them: the check starts at the story's root.
  expectNoGlyphClip(canvasElement);
  for (const [i, dd] of details.entries()) {
    if (inVitest) await expectInkClearsAbove(dd, terms[i] as HTMLElement, 2);
  }
}

export const IdentityGiven: Story = {
  render: hosted("th", given("th")),
  play: async ({ canvasElement }) => {
    await givenPlay(canvasElement, th, "th");
  },
};

export const IdentityGivenEnglish: Story = {
  render: hostedEnglish(given("en")),
  play: async ({ canvasElement }) => {
    await givenPlay(canvasElement, en, "en");
  },
};

/** Spec row 6: a given personality not checked against Positioning says so, 8 under the state line. */
async function marksPlay(canvasElement: HTMLElement, m: Messages) {
  const v = viewOf(canvasElement);
  await expectState(v, "given", m.business.state.given);
  const marks = v.querySelectorAll<HTMLElement>("[data-marks]");
  await expect(marks).toHaveLength(1);
  const line = marks[0] as HTMLElement;
  await expect(line.closest("[data-head]")).toBe(v.querySelector("[data-head]"));
  await expect(textOf(line)).toBe(
    fill(m.business.marks.unchecked, { nodes: nodeTitle(m, "positioning") }),
  );
  const gap = line.getBoundingClientRect().top - stateLineOf(v).getBoundingClientRect().bottom;
  await expect(Math.abs(gap - 8)).toBeLessThanOrEqual(0.5);
}

export const IdentityMarks: Story = {
  render: hosted("th", givenUnchecked("th")),
  play: async ({ canvasElement }) => {
    await marksPlay(canvasElement, th);
  },
};

export const IdentityMarksEnglish: Story = {
  render: hostedEnglish(givenUnchecked("en")),
  play: async ({ canvasElement }) => {
    await marksPlay(canvasElement, en);
  },
};

// ----- one project, the other language (spec row 10) -----

/**
 * The header's language switch, as a story needs it: one given personality held by one mounted
 * view, and a control outside the view that changes the locale above it. The view is never keyed
 * on the locale, so a remount would show as a new element.
 */
function SwitchHost({ from, initial }: { from: Lang; initial: BusinessView }) {
  const [locale, setLocale] = useState<Lang>(from);
  const next: Lang = locale === "th" ? "en" : "th";
  return (
    <LocaleProvider locale={locale}>
      <button type="button" data-switch-locale={next} onClick={() => setLocale(next)}>
        {next.toUpperCase()}
      </button>
      <Host locale={locale} initial={initial} heading />
    </LocaleProvider>
  );
}

/**
 * Every text block of the view draws with normal letter spacing, read from the rendered elements.
 */
async function expectNoLetterSpacing(v: HTMLElement) {
  const blocks = [v, ...v.querySelectorAll<HTMLElement>("*")].filter(
    (el) =>
      el.closest("[aria-hidden]") === null &&
      [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim()),
  );
  await expect(blocks.length).toBeGreaterThan(8);
  for (const block of blocks) {
    await expect(["normal", "0px"], textOf(block)).toContain(getComputedStyle(block).letterSpacing);
  }
}

/** What the view says in one language about a given personality, from the catalog, answers as typed. */
async function expectGivenIn(
  v: HTMLElement,
  m: Messages,
  typed: { person: string; never: string },
) {
  await expect(
    within(v).getByRole("heading", { level: 2, name: nodeTitle(m, "identity-frame") }),
  ).toBeVisible();
  await expectState(v, "given", m.business.state.given);
  const [person, never, personality] = fieldsOf(v) as [HTMLElement, HTMLElement, HTMLElement];
  await expect(fieldsOf(v).map((f) => textOf(f.children[0] as HTMLElement))).toEqual([
    m.business.field.person,
    m.business.field.never,
    m.business.field.personality,
  ]);
  await expect(person.querySelector("bdi")?.textContent).toBe(typed.person);
  await expect(never.querySelector("bdi")?.textContent).toBe(typed.never);
  for (const field of [person, never])
    await expect(textOf(field)).toContain(m.business.label.yourWords);
  await expect(textOf(personality)).toContain(m.business.identity.hypothesis);
  const terms = [...personality.querySelectorAll<HTMLElement>("dt")];
  await expect(terms.map(textOf)).toEqual(PERSONALITY_AXES.map((a) => legendLine(m, a)));
  for (const [i, axis] of PERSONALITY_AXES.entries()) {
    await expect(textOf(terms[i] as HTMLElement)).toContain(m.business.axis[axis].low);
    await expect(textOf(terms[i] as HTMLElement)).toContain(m.business.axis[axis].high);
  }
  await expect([...personality.querySelectorAll<HTMLElement>("dd")].map(textOf)).toEqual(
    wordsAt(m, FIXTURE_POINTS),
  );
  await expect(buttonsOf(v).map((b) => b.dataset["choice"])).toEqual(["change"]);
}

/**
 * Spec row 10: one given personality on one mounted view, shown in the first language and then in
 * the other with no remount: the node title, the labels, both ends of each scale, the points and the
 * state line come from the other catalog, the two answers stay exactly as typed, no call is made,
 * and the Thai text of the view, whichever side of the switch it is on, has no letter spacing.
 */
async function switchPlay(canvasElement: HTMLElement, from: Lang) {
  enter.mockReset();
  const first = from === "th" ? th : en;
  const second = from === "th" ? en : th;
  const answers = PERSONALITY_ANSWERS[from];
  const v = viewOf(canvasElement);
  const field = fieldsOf(v)[2] as HTMLElement;
  await expectGivenIn(v, first, answers);
  if (from === "th") await expectNoLetterSpacing(v);
  await userEvent.click(canvasElement.querySelector("[data-switch-locale]") as HTMLElement);
  await waitFor(() => expect(textOf(stateLineOf(v))).toBe(second.business.state.given));
  await expect(viewOf(canvasElement)).toBe(v);
  await expect(fieldsOf(v)[2]).toBe(field);
  await expectGivenIn(v, second, answers);
  if (from === "en") await expectNoLetterSpacing(v);
  await expect(enter).toHaveBeenCalledTimes(0);
}

export const IdentitySwitchToEnglish: Story = {
  render: () => <SwitchHost from="th" initial={given("th")} />,
  play: async ({ canvasElement }) => {
    await switchPlay(canvasElement, "th");
  },
};

export const IdentitySwitchToThai: Story = {
  render: () => <SwitchHost from="en" initial={given("en")} />,
  play: async ({ canvasElement }) => {
    await switchPlay(canvasElement, "en");
  },
};

// ----- markup as text (spec row 8) -----

/** Spec row 8: markup in an answer is text in a `bdi`, never an image, a link or a tag. */
async function untrustedPlay(canvasElement: HTMLElement, m: Messages) {
  const v = viewOf(canvasElement);
  await expectState(v, "given", m.business.state.given);
  const [person, never] = fieldsOf(v) as [HTMLElement, HTMLElement];
  await expect(person.querySelector("bdi")?.textContent).toBe(HOSTILE_ANSWERS.person);
  await expect(never.querySelector("bdi")?.textContent).toBe(HOSTILE_ANSWERS.never);
  await expect(v.querySelectorAll("a, img, script, b")).toHaveLength(0);
  await expect(canvasElement.querySelector("img[src='x']")).toBeNull();
}

const untrusted = (locale: Lang) =>
  foundationProject(locale, "agreed", [
    givenEntry(HOSTILE_ANSWERS),
    answeredEntry(false),
    nameEntry(HOSTILE_NAME),
    coreIdeaEntry(HOSTILE_CORE_IDEA.statement, HOSTILE_CORE_IDEA.remember),
  ]);

/** Spec row 22: markup as a working name is text in a `bdi`, never an image, a link, a script or a tag. */
async function untrustedNamePlay(canvasElement: HTMLElement, m: Messages) {
  const v = nodeViewOf(canvasElement, "name");
  await expectState(v, "given", m.business.state.given);
  const name = v.querySelector<HTMLElement>('[data-field="workingName"] bdi') as HTMLElement;
  await expect(name.textContent).toBe(HOSTILE_NAME);
  await expect(name.children).toHaveLength(0);
  await expect(v.querySelectorAll("a, img, script, b")).toHaveLength(0);
  await expect(textOf(v)).toContain(m.business.name.notScreened);
}

/** Spec row 33: markup as a core idea and as its answer is text in a `bdi`, never an image, a link, a script or a tag. */
async function untrustedCoreIdeaPlay(canvasElement: HTMLElement, m: Messages) {
  const v = nodeViewOf(canvasElement, "core-idea");
  await expectState(v, "agreed", m.business.state.agreed);
  const statement = v.querySelector<HTMLElement>('[data-field="coreIdea"] bdi') as HTMLElement;
  const remember = v.querySelector<HTMLElement>('[data-field="remember"] bdi') as HTMLElement;
  await expect(statement.textContent).toBe(HOSTILE_CORE_IDEA.statement);
  await expect(remember.textContent).toBe(HOSTILE_CORE_IDEA.remember);
  await expect(statement.children).toHaveLength(0);
  await expect(remember.children).toHaveLength(0);
  await expect(v.querySelectorAll("a, img, script, b")).toHaveLength(0);
  await expect(canvasElement.querySelector("img[src='x']")).toBeNull();
}

/** The nodes with text the person typed: the answers of Brand personality, the working name and the core idea. */
const untrustedHosts = (locale: Lang) => (
  <>
    {/* Each node is a view of its own: a cell counts as one view for `uil-emphasis-1`. */}
    <div data-matrix-cell="">
      <Host locale={locale} initial={untrusted(locale)} />
    </div>
    <div data-matrix-cell="">
      <Host locale={locale} initial={untrusted(locale)} node="name" />
    </div>
    <div data-matrix-cell="">
      <Host locale={locale} initial={untrusted(locale)} node="core-idea" />
    </div>
  </>
);

export const FoundationUntrustedText: Story = {
  render: () => untrustedHosts("th"),
  play: async ({ canvasElement }) => {
    await untrustedPlay(canvasElement, th);
    await untrustedNamePlay(canvasElement, th);
    await untrustedCoreIdeaPlay(canvasElement, th);
  },
};

export const FoundationUntrustedTextEnglish: Story = {
  render: () => <LocaleProvider locale="en">{untrustedHosts("en")}</LocaleProvider>,
  play: async ({ canvasElement }) => {
    await untrustedPlay(canvasElement, en);
    await untrustedNamePlay(canvasElement, en);
    await untrustedCoreIdeaPlay(canvasElement, en);
  },
};

// ----- no AI, no score, no claim (spec row 35) -----

/**
 * Spec row 35: projects that hold, together, the states the four nodes take in rows 2, 4, 15, 16,
 * 18, 26 and 28: waiting, open, skipped, given or written, derived or not in the version, with a
 * mark line. Each one is read-only, so what is read is what a person sees before any control.
 */
const noAiProjects = (locale: Lang): BusinessView[] => {
  const text = CORE_IDEA_TEXT[locale];
  const written = coreIdeaEntry(text.statement, text.remember);
  return [
    foundationProject(locale, "open"),
    foundationProject(locale, "agreed"),
    foundationProject(locale, "agreed", [
      givenEntry(PERSONALITY_ANSWERS[locale]),
      answeredEntry(true),
    ]),
    foundationProject(locale, "agreed", [
      givenEntry(PERSONALITY_ANSWERS[locale]),
      answeredEntry(false),
      nameEntry(FIXTURE_NAME),
      written,
    ]),
    foundationProject(locale, "skipped", [
      skippedEntry,
      answeredEntry(false),
      nameEntry(FIXTURE_NAME),
      coreIdeaSkippedEntry,
    ]),
    foundationProject(locale, "stale", [givenEntry(PERSONALITY_ANSWERS[locale]), written]),
    // ORV-320: a decided colour with its roles and signature lead tiles, and a gated one with its
    // checks list: the projects that show the blocks set apart in `noAiPlay`, with their numbers.
    decided(locale),
    gated(locale),
    // ORV-321: the owner's colour block, with its checks and its Thai culture cautions.
    ownColour(locale),
    ownCaution(locale),
  ];
};

/** The lines the catalog itself says in the negative: they hold "tested" and "screened" by design. */
const negations = (m: Messages) => [
  m.business.identity.hypothesis,
  m.business.name.notScreened,
  m.business.color.hypothesis,
  m.business.typography.noPersonalityLink,
];

/** The five AI labels of `foundation-honest-1`, as catalog lines, and the words of a claim of proof. */
const aiLabels = (m: Messages) => {
  const fromModel = m.brandReport.engine["evidence.fromModel"].split("{model}")[0] as string;
  const extra = [
    ...Object.entries(m.business.positioning.by)
      .filter(([key]) => key !== "own")
      .map(([, line]) => line),
    ...Object.entries(m.strategy)
      .filter(([key]) => key !== "skip" && key !== "provisional")
      .map(([, line]) => line),
  ];
  return [fromModel, ...extra].filter((line) => line.trim() !== "");
};
const CLAIMS = {
  th: /ตรวจสอบแล้ว|ทดสอบแล้ว|ผ่านการทดสอบ|ผ่านการตรวจ|จดทะเบียน|ยืนยันแล้ว/u,
  en: /verified|tested|screened|registered/iu,
} as const;

/**
 * The Colour view's blocks that carry numbers and hexes by design (ORV-320; the colour in use, the
 * greys and the count of competitors in the comparison's result, ORV-389).
 */
const APART =
  "[data-checks], [data-roles], [data-lineup], [data-compare-result], [data-values], [data-greys]";

async function noAiPlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  const projects = canvasElement.querySelectorAll<HTMLElement>("[data-project]");
  await expect(projects).toHaveLength(noAiProjects(locale).length);
  // The comparison, the rules' own set and the roles panel in it are closed until pressed; open them
  // so what they hold is read too. Each panel's own trigger is its first button.
  for (const panel of canvasElement.querySelectorAll<HTMLElement>(
    '[data-compare="list"], [data-all]',
  )) {
    await userEvent.click(panel.querySelector("button") as HTMLElement);
  }
  for (const trigger of canvasElement.querySelectorAll<HTMLElement>("[data-roles] button")) {
    await userEvent.click(trigger);
  }
  const changeProjects = [...canvasElement.querySelectorAll<HTMLElement>("[data-change-project]")];
  await expect(changeProjects).toHaveLength(2);
  for (const project of [...projects, ...changeProjects]) {
    const editing = project.querySelector("[data-editor]") !== null;
    await expect(project.querySelectorAll("[data-node]")).toHaveLength(
      project.matches("[data-project]") ? 9 : 1,
    );
    await expect(project.querySelectorAll("[data-ai-line]")).toHaveLength(0);
    // ORV-298 PR 3: the Logo type length line holds the name's length and its bound, two numbers
    // that are not scale points; the brand expression story `ExpressionNoAi` reads that line.
    // ORV-374: a drafted Typography lists its families, whose licence names carry a version number.
    // ORV-320: the Colour view's checks, roles and values carry numbers and
    // hexes by design (counts, contrast ratios, colour values). They are set apart from the digit
    // check below and read here for the AI labels and the claims, so setting a block apart never
    // hides an AI claim; the brand expression story `ExpressionNoAi` reads their numbers.
    const clone = project.cloneNode(true) as HTMLElement;
    // The open change editor labels its rows "Brand 1" and so on: a number the catalog gives each
    // row, not a figure the view states, so the labels are set apart from the digit check.
    // The head of the open editor ends with the image control's limits sentence (ORV-338 design C6),
    // built from `IMAGE_UPLOAD_LIMITS` ("4 MB"): a limit the control states, not a figure the view
    // reports, so that one sentence is cut from the head's text and the rest of the line stays read.
    // A proposal's numbers are not set apart (none shows here).
    for (const line of clone.querySelectorAll(
      `[data-name-length], [data-licence], ${APART}${editing ? ", [data-row-head]" : ""}`,
    )) {
      line.remove();
    }
    for (const hint of clone.querySelectorAll("[data-image-hint]")) {
      hint.textContent = (hint.textContent ?? "").replace(imageLimitsOf(m, locale), "");
    }
    const cut = (text: string) => {
      let kept = text;
      for (const line of negations(m)) {
        kept = kept.split(line).join("");
      }
      // The Colour view's reasons still cite a point as a number; its wording is its own story's.
      return kept.replace(/ระดับ [1-5] จาก 5|[1-5] of 5/g, "");
    };
    const said = cut(textOf(clone));
    const apartSaid = cut(
      [...project.querySelectorAll<HTMLElement>(APART)].map((block) => textOf(block)).join(" "),
    );
    for (const label of aiLabels(m)) {
      await expect(said).not.toContain(label);
      await expect(apartSaid).not.toContain(label);
    }
    await expect(apartSaid).not.toMatch(CLAIMS[locale]);
    // A view states no number: a scale point reads as words.
    await expect(said).not.toMatch(/[0-9\u0E50-\u0E59]/u);
    await expect(said).not.toMatch(CLAIMS[locale]);
  }
  // The change control and the open change editor are on screen and read above (row 46).
  await expect(changeProjects[0]?.querySelectorAll('[data-choice="change"]')).toHaveLength(1);
  await expect(changeProjects[1]?.querySelectorAll("[data-editor]")).toHaveLength(1);
  await expect(changeProjects[1]?.querySelectorAll("[data-editor] [style]")).toHaveLength(0);
  // Each set-apart block is on screen in some project, so the selector stays guarded.
  for (const block of APART.split(", ")) {
    await expect(canvasElement.querySelector(block), `${block} is shown`).not.toBeNull();
  }
}

/**
 * ORV-321 row 46: the Colour view with its controls, as a person who may change the lineup sees it:
 * once with the change control (the editor closed), once with the change editor open on the stored
 * brands. Nothing is saved; the stub's save does nothing.
 */
function ChangeFrame({ locale, open }: { locale: Lang; open: boolean }) {
  const node = decided(locale).foundation.find((n) => n.id === "color") as FoundationNode;
  const [editor, setEditor] = useState<FoundationEditor>(
    open
      ? {
          node: "color",
          part: "lineup",
          rows: STAND_IN.map(({ name, hex }, key) => ({ key, name, hex })),
        }
      : null,
  );
  return (
    <FoundationNodeView
      node={node}
      heading
      controls={{ pending: null, onEnter: () => {}, editor, onEditor: setEditor }}
    />
  );
}

const noAiHosts = (locale: Lang) => (
  <>
    {noAiProjects(locale).map((view, i) => (
      <div key={i} data-project={i}>
        {view.foundation.map((node) => (
          // Each node is a view of its own: a cell counts as one view for `uil-emphasis-1`.
          <div key={node.id} data-matrix-cell="">
            <FoundationNodeView node={node} heading />
          </div>
        ))}
      </div>
    ))}
    <div data-change-project="control">
      <ChangeFrame locale={locale} open={false} />
    </div>
    <div data-change-project="editor">
      <ChangeFrame locale={locale} open />
    </div>
  </>
);

export const FoundationNoAi: Story = {
  render: () => noAiHosts("th"),
  play: async ({ canvasElement }) => {
    await noAiPlay(canvasElement, th, "th");
  },
};

export const FoundationNoAiEnglish: Story = {
  render: () => <LocaleProvider locale="en">{noAiHosts("en")}</LocaleProvider>,
  play: async ({ canvasElement }) => {
    await noAiPlay(canvasElement, en, "en");
  },
};

// ----- narrow (spec row 11) -----

const longAnswers = () =>
  foundationProject("th", "agreed", [
    givenEntry({ person: LONG_PERSONALITY_ANSWER, never: LONG_PERSONALITY_ANSWER }),
  ]);

const narrowHost = (locale: Lang, initial: BusinessView, mode: "light" | "dark") => () => {
  const host = <Host locale={locale} initial={initial} narrow />;
  return (
    <Under profile="neutral" mode={mode}>
      {locale === "en" ? <LocaleProvider locale="en">{host}</LocaleProvider> : host}
    </Under>
  );
};

/** Spec row 11: 2,000 Thai characters with no space wrap inside the 314 px column; every block starts at the state line's edge. */
async function narrowPlay(canvasElement: HTMLElement) {
  const v = viewOf(canvasElement);
  await expectFitsAt360(canvasElement);
  const left = stateLineOf(v).getBoundingClientRect().left;
  for (const block of v.querySelectorAll<HTMLElement>("[data-head] > p")) {
    await expect(Math.abs(block.getBoundingClientRect().left - left)).toBeLessThanOrEqual(0.5);
  }
  // Every field starts at the state line's edge and its lines at its content edge, one column at 360.
  await expectFieldEdges(v, left);
  await expectQuietLabels(v);
  // The personality tiles sit one up inside their field, each label in its two phrases, none past
  // its content (design R3-I.4).
  await expectPersonalityTiles(v, "one");
  const personality = v.querySelector<HTMLElement>('[data-field="personality"]');
  for (const tile of personality?.querySelectorAll<HTMLElement>("dl > div") ?? []) {
    const box = tile.getBoundingClientRect();
    await expect(box.left).toBeGreaterThanOrEqual(contentEdge(personality as HTMLElement) - 0.5);
    await expect(box.right).toBeLessThanOrEqual(
      (personality as HTMLElement).getBoundingClientRect().right + 0.5,
    );
  }
  for (const bdi of v.querySelectorAll("bdi")) {
    await expect(textOf(bdi).length).toBe(LONG_PERSONALITY_ANSWER.length);
  }
  expectNoGlyphClip(canvasElement);
}

export const IdentityNarrow: Story = {
  render: narrowHost("th", longAnswers(), "light"),
  play: async ({ canvasElement }) => {
    await narrowPlay(canvasElement);
  },
};

export const IdentityNarrowDark: Story = {
  render: narrowHost("th", longAnswers(), "dark"),
  play: async ({ canvasElement }) => {
    await narrowPlay(canvasElement);
  },
};

export const IdentityNarrowEnglish: Story = {
  render: narrowHost("en", given("en"), "light"),
  play: async ({ canvasElement }) => {
    await expectFitsAt360(canvasElement);
    await expectPersonalityTiles(viewOf(canvasElement), "one");
  },
};

type Arrow = "ArrowDown" | "ArrowUp" | "ArrowLeft" | "ArrowRight";

/**
 * Radix moves focus in a timeout after the keydown and checks the radio only while the arrow key is
 * still held, so the key is held until the focus has arrived, as a finger would (RadioGroup stories).
 */
async function pressArrow(key: Arrow, reached: HTMLElement) {
  await userEvent.keyboard(`{${key}>}`);
  await focusedIs(reached);
  await userEvent.keyboard(`{/${key}}`);
}

/** The point a scale holds, or 0 when none is chosen. */
const pointOf = (scale: HTMLElement) =>
  radiosOf(scale).findIndex((r) => r.getAttribute("aria-checked") === "true") + 1;

/** The radio a Tab or a Shift+Tab stops on in a scale: the chosen point, or the first one. */
const stopOf = (scale: HTMLElement) =>
  radiosOf(scale)[Math.max(pointOf(scale), 1) - 1] as HTMLElement;

/**
 * The editor at 360: one column that fits, Tab goes person, never, one stop per scale, Save, Cancel,
 * and each focused control draws the focus form of the catalog. Then keyboard alone: the arrow keys
 * move between the points of a scale and check the one reached, a 2,000-character Thai answer with
 * no space pasted into the open editor wraps inside the field, and one Enter on Save makes one call
 * with the chosen points and the typed answers, after which the given view fits at 360.
 */
async function narrowEditorPlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  enter.mockReset();
  enter.mockResolvedValue({ ok: true });
  const v = viewOf(canvasElement);
  await userEvent.click(buttonOf(v, m.business.identity.describe));
  await expectOpenEditor(v, m);
  await expectFitsAt360(canvasElement);
  const [person, never] = textareasOf(v) as [HTMLTextAreaElement, HTMLTextAreaElement];
  const order: Element[] = [
    person,
    never,
    ...PERSONALITY_AXES.map((axis) => radiosOf(scaleOf(v, axis))[0] as HTMLElement),
    buttonOf(v, m.business.identity.save),
    buttonOf(v, m.business.positioning.cancel),
  ];
  await focusedIs(person);
  for (const stop of order.slice(1)) {
    await userEvent.tab();
    await focusedIs(stop);
    await expect((stop as HTMLElement).matches(":focus-visible")).toBe(true);
    // Focus on a point is not a choice.
    await expect(checkedIn(v)).toBe(0);
    if (stop.getAttribute("role") === "radio") await expectFocusBorderForm(stop as HTMLElement);
  }
  await expectFocusBorderForm(buttonOf(v, m.business.identity.save));
  await expectFocusBorderForm(buttonOf(v, m.business.positioning.cancel));

  // Back through Cancel and Save to the last scale, then the arrow keys: each of the four moves to
  // the point beside it and checks it, with focus visible on the point reached.
  const premium = scaleOf(v, "premium");
  await userEvent.tab({ shift: true });
  await focusedIs(buttonOf(v, m.business.identity.save));
  await userEvent.tab({ shift: true });
  await focusedIs(radiosOf(premium)[0] as HTMLElement);
  const arrows: [Arrow, number][] = [
    ["ArrowDown", 2],
    ["ArrowRight", 3],
    ["ArrowUp", 2],
    ["ArrowLeft", 1],
    ["ArrowRight", 2],
    ["ArrowDown", 3],
    ["ArrowDown", 4],
  ];
  for (const [key, point] of arrows) {
    const reached = radiosOf(premium)[point - 1] as HTMLElement;
    await pressArrow(key, reached);
    await waitFor(() => expect(pointOf(premium)).toBe(point));
    await expect(reached.matches(":focus-visible")).toBe(true);
    await expectFocusBorderForm(reached);
    await expect(checkedIn(v)).toBe(1);
  }

  // The other four scales by keyboard, backwards: Space takes the first point, an arrow the next ones.
  const wanted: Record<PersonalityAxis, number> = {
    playful: 2,
    expressive: 4,
    structured: 3,
    warm: 1,
    premium: 4,
  };
  for (const axis of [...PERSONALITY_AXES].reverse().slice(1)) {
    const scale = scaleOf(v, axis);
    await userEvent.tab({ shift: true });
    await focusedIs(radiosOf(scale)[0] as HTMLElement);
    if (wanted[axis] === 1) await userEvent.keyboard(" ");
    for (let point = 2; point <= wanted[axis]; point++) {
      await pressArrow("ArrowDown", radiosOf(scale)[point - 1] as HTMLElement);
    }
    await waitFor(() => expect(pointOf(scale)).toBe(wanted[axis]));
  }

  // The 2,000-character Thai answer with no space goes into the open editor and wraps inside it.
  await userEvent.tab({ shift: true });
  await focusedIs(never);
  await userEvent.paste(LONG_PERSONALITY_ANSWER);
  await waitFor(() => expect(never.value).toBe(LONG_PERSONALITY_ANSWER));
  await userEvent.tab({ shift: true });
  await focusedIs(person);
  await userEvent.paste(PERSONALITY_ANSWERS[locale].person);
  await expectFitsAt360(canvasElement);
  // No scale's required mark stands alone on a line: it shares one with the word before it.
  for (const mark of v.querySelectorAll<HTMLElement>("[data-scale] .ds-field__required")) {
    const label = mark.parentElement as HTMLElement;
    const walker = document.createTreeWalker(label, NodeFilter.SHOW_TEXT);
    let last: Node | undefined;
    for (let t = walker.nextNode(); t !== null; t = walker.nextNode()) {
      if (!mark.contains(t) && t.textContent?.trim()) last = t;
    }
    const end = document.createRange();
    const length = (last?.textContent ?? "").trimEnd().length;
    end.setStart(last as Node, length - 1);
    end.setEnd(last as Node, length);
    await expect(mark.getBoundingClientRect().top, textOf(label)).toBeLessThan(
      end.getBoundingClientRect().bottom - 1,
    );
  }
  for (const area of [person, never]) {
    await expect(area.scrollWidth).toBeLessThanOrEqual(area.clientWidth);
  }

  // Forward again, one stop per control, to Save; one Enter makes one call and no other key does.
  const forward = [
    never,
    ...PERSONALITY_AXES.map((axis) => stopOf(scaleOf(v, axis))),
    buttonOf(v, m.business.identity.save),
  ];
  for (const stop of forward) {
    await userEvent.tab();
    await focusedIs(stop);
  }
  await expect(enter).toHaveBeenCalledTimes(0);
  await userEvent.keyboard("{Enter}");
  await waitFor(() => expect(stateLineOf(v).dataset["nodeState"]).toBe("given"));
  await expect(enter).toHaveBeenCalledTimes(1);
  await expect(enter).toHaveBeenCalledWith({
    node: "identity-frame",
    kind: "given",
    payload: {
      axes: { playful: 25, expressive: 75, structured: 50, warm: 0, premium: 75 },
      person: PERSONALITY_ANSWERS[locale].person,
      never: LONG_PERSONALITY_ANSWER,
    },
  });
  await expectState(v, "given", m.business.state.given);
  await expect(v.querySelector("[data-editor]")).toBeNull();
  await expectFitsAt360(canvasElement);
  for (const bdi of v.querySelectorAll("bdi")) await expect(bdi).toBeVisible();
  await expect(v.querySelectorAll("bdi")).toHaveLength(2);
}

export const IdentityNarrowEditor: Story = {
  render: narrowHost("th", open("th"), "light"),
  play: async ({ canvasElement }) => {
    await narrowEditorPlay(canvasElement, th, "th");
  },
};

export const IdentityNarrowEditorDark: Story = {
  render: narrowHost("th", open("th"), "dark"),
  play: async ({ canvasElement }) => {
    await narrowEditorPlay(canvasElement, th, "th");
  },
};

export const IdentityNarrowEditorEnglish: Story = {
  render: narrowHost("en", open("en"), "light"),
  play: async ({ canvasElement }) => {
    await narrowEditorPlay(canvasElement, en, "en");
  },
};

// ----- Brand architecture (ORV-295, spec rows 15 to 17) -----

type Gate = "open" | "skipped" | "agreed";
const architectureOn = (locale: Lang, gate: Gate) => ({
  node: "architecture" as const,
  after: afterEntryOn(locale, gate),
});

const choiceOf = (v: HTMLElement) =>
  v.querySelector<HTMLElement>('[data-field="subBrands"]') as HTMLElement;
const answerField = (v: HTMLElement) =>
  v.querySelector<HTMLElement>('[data-field="architecture"]') as HTMLElement;
const saveOf = (v: HTMLElement) =>
  v.querySelector<HTMLElement>('[data-choice="save"]') as HTMLElement;
const groupOf = (v: HTMLElement, m: Messages) =>
  within(v).getByRole("radiogroup", { name: m.business.question.subBrands });
const choiceRadio = (v: HTMLElement, m: Messages, which: "no" | "yes") =>
  within(groupOf(v, m)).getByRole("radio", { name: m.business.architecture[which] });
/** The lines of one field, as text, heading first. */
const linesOf = (field: HTMLElement) => [...field.children].map((c) => textOf(c));
/** The fixed-rule architecture, with its "because" line under it. */
const expectDerived = async (v: HTMLElement, m: Messages) => {
  await expectState(v, "derived", m.business.state.derived);
  await expect(linesOf(choiceOf(v))).toEqual([
    m.business.field.subBrands,
    m.business.architecture.no,
  ]);
  await expect(linesOf(answerField(v))).toEqual([
    m.business.field.architecture,
    m.business.architecture.single,
    m.business.architecture.because,
  ]);
  await expect(v.querySelector("[data-editor], [role=radiogroup], [data-row]")).toBeNull();
  await expect(buttonsOf(v)).toHaveLength(0);
};

/**
 * Spec row 15 and design A1, A4 to A6: the question with two choices and nothing checked, one button
 * in the row. A rate limited save keeps the choice and says so under the row; a double press makes
 * one call. Choosing No and saving shows "Worked out by a fixed rule", "Single brand, one unit" with
 * the line that says where it came from, no control, and focus on the Architecture heading.
 */
async function derivedPlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  enter.mockReset();
  const v = nodeViewOf(canvasElement, "architecture");
  await expectState(v, "empty", m.business.state.empty);
  await expect(within(groupOf(v, m)).getAllByRole("radio")).toHaveLength(2);
  await expect(checkedIn(v)).toBe(0);
  await expect([...v.querySelectorAll("[data-row] button")].map(textOf)).toEqual([
    m.business.architecture.save,
  ]);
  await expect(saveOf(v).dataset["variant"]).toBe("primary");
  // The question is the group's name: the field's own heading would say it twice.
  await expect(within(choiceOf(v)).queryByRole("heading")).toBeNull();
  // The rules' value stands as a draft until the question is answered (ORV-374).
  await expect(linesOf(answerField(v))).toEqual([
    m.business.field.architecture,
    m.business.architecture.single,
    m.business.mark.assumed,
  ]);

  await userEvent.click(choiceRadio(v, m, "no"));
  await expect(checkedIn(v)).toBe(1);
  let release: (result: StubResult) => void = () => {};
  enter.mockImplementation(
    () =>
      new Promise<StubResult>((done) => {
        release = done;
      }),
  );
  await userEvent.click(saveOf(v));
  await userEvent.click(saveOf(v));
  await expect(enter).toHaveBeenCalledTimes(1);
  await expect(saveOf(v)).toHaveAttribute("aria-disabled", "true");
  await expect(textOf(saveOf(v))).toContain(m.business.positioning.saving);
  release({ ok: false, failure: RATE_LIMITED[locale] });
  await waitFor(() => expect(textOf(failureRegionOf(v))).toContain(RATE_LIMITED[locale]));
  await expect(checkedIn(v)).toBe(1);
  await expect(choiceRadio(v, m, "no")).toHaveAttribute("aria-checked", "true");
  await expect(saveOf(v)).not.toHaveAttribute("aria-disabled");

  enter.mockReset();
  enter.mockResolvedValue({ ok: true });
  await userEvent.click(saveOf(v));
  await waitFor(() => expect(stateLineOf(v).dataset["nodeState"]).toBe("derived"));
  await expect(enter).toHaveBeenCalledTimes(1);
  await expect(enter).toHaveBeenCalledWith({
    node: "architecture",
    kind: "answered",
    payload: { subBrands: false },
  });
  await expectDerived(v, m);
  await expect(v.querySelector("[data-marks]")).toBeNull();
  const [value, because] = [...answerField(v).querySelectorAll<HTMLElement>("p")] as [
    HTMLElement,
    HTMLElement,
  ];
  if (inVitest) await expectInkClearsAbove(because, value, 2);
  await focusedIs(
    within(answerField(v)).getByRole("heading", { name: m.business.field.architecture }),
  );
  // The two Panels of the row keep their value under their label (design R3-I.2).
  expectPanelLinesAtHead(v);
}

export const ArchitectureDerived: Story = {
  render: hosted("th", open("th"), architectureOn("th", "agreed")),
  play: async ({ canvasElement }) => {
    await derivedPlay(canvasElement, th, "th");
  },
};

export const ArchitectureDerivedEnglish: Story = {
  render: hostedEnglish(open("en"), architectureOn("en", "agreed")),
  play: async ({ canvasElement }) => {
    await derivedPlay(canvasElement, en, "en");
  },
};

/**
 * Spec row 16 and design A3, A10: a save with no choice shows "Choose one answer first", puts focus
 * on the first option without checking it, and makes no call. Yes is saved as the answer, the node
 * says it is not in this version, the Architecture field holds that one sentence and no value, and
 * the Name card (a read-only view of the same project) now waits for Brand architecture.
 */
async function notInVersionPlay(canvasElement: HTMLElement, m: Messages) {
  enter.mockReset();
  enter.mockResolvedValue({ ok: true });
  const v = nodeViewOf(canvasElement, "architecture");
  await userEvent.click(saveOf(v));
  await waitFor(() =>
    expect(within(choiceOf(v)).getByText(m.business.architecture.choiceRequired)).toBeVisible(),
  );
  await expect(groupOf(v, m)).toHaveAttribute("aria-invalid", "true");
  await focusedIs(choiceRadio(v, m, "no"));
  await expect(checkedIn(v)).toBe(0);
  await expect(enter).toHaveBeenCalledTimes(0);

  await userEvent.click(choiceRadio(v, m, "yes"));
  await expect(within(choiceOf(v)).queryByText(m.business.architecture.choiceRequired)).toBeNull();
  await userEvent.click(saveOf(v));
  await waitFor(() => expect(stateLineOf(v).dataset["nodeState"]).toBe("notInVersion"));
  await expect(enter).toHaveBeenCalledTimes(1);
  await expect(enter).toHaveBeenCalledWith({
    node: "architecture",
    kind: "answered",
    payload: { subBrands: true },
  });
  await expectState(v, "notInVersion", m.business.state.notInVersion);
  await expect(linesOf(choiceOf(v))).toEqual([
    m.business.field.subBrands,
    m.business.architecture.yes,
  ]);
  // No value under Architecture: the one sentence, as a secondary line.
  await expect(linesOf(answerField(v))).toEqual([
    m.business.field.architecture,
    m.business.architecture.notInVersion,
  ]);
  await expect(textOf(v)).not.toContain(m.business.architecture.single);
  await expect(buttonsOf(v)).toHaveLength(0);
  const name = nodeViewOf(canvasElement, "name");
  await expectState(
    name,
    "waiting",
    fill(m.business.state.waiting, { nodes: nodeTitle(m, "architecture") }),
  );
}

export const ArchitectureNotInVersion: Story = {
  render: hosted("th", open("th"), { ...architectureOn("th", "agreed"), companion: "name" }),
  play: async ({ canvasElement }) => {
    await notInVersionPlay(canvasElement, th);
  },
};

export const ArchitectureNotInVersionEnglish: Story = {
  render: hostedEnglish(open("en"), { ...architectureOn("en", "agreed"), companion: "name" }),
  play: async ({ canvasElement }) => {
    await notInVersionPlay(canvasElement, en);
  },
};

/** The three projects of spec row 17, each in a frame of its own. */
function MarksCases({ locale }: { locale: Lang }) {
  const cases: [string, BusinessView][] = [
    ["answered-waiting", foundationProject(locale, "open", [answeredEntry(false)])],
    ["answered-skipped", foundationProject(locale, "skipped", [answeredEntry(false)])],
    ["unanswered-waiting", foundationProject(locale, "open")],
  ];
  return (
    <>
      {cases.map(([name, initial]) => (
        <div key={name} data-case={name}>
          <Host locale={locale} initial={initial} {...architectureOn(locale, "open")} />
        </div>
      ))}
    </>
  );
}

/**
 * Spec row 17 and design A2, A7, A9: positioning with no choice and the answer "no" waits for
 * Positioning, with the answer and no architecture value; with Positioning skipped the value shows,
 * with the provisional pair of lines (4 apart, at the state line's edge); with no answer it waits
 * and still asks the question, with its button.
 */
async function architectureMarksPlay(canvasElement: HTMLElement, m: Messages) {
  const at = (name: string) =>
    nodeViewOf(canvasElement.querySelector(`[data-case="${name}"]`) as HTMLElement, "architecture");
  const waitingLine = fill(m.business.state.waiting, { nodes: nodeTitle(m, "positioning") });

  const first = at("answered-waiting");
  await expectState(first, "waiting", waitingLine);
  await expect(linesOf(choiceOf(first))).toEqual([
    m.business.field.subBrands,
    m.business.architecture.no,
  ]);
  await expect(linesOf(answerField(first))).toEqual([
    m.business.field.architecture,
    m.business.state.empty,
  ]);
  await expect(textOf(first)).not.toContain(m.business.architecture.single);
  await expect(first.querySelector("[data-marks], [data-row], [role=radiogroup]")).toBeNull();

  const second = at("answered-skipped");
  await expect(second.querySelectorAll("[data-marks]")).toHaveLength(1);
  await expectState(second, "derived", m.business.state.derived);
  await expect(linesOf(answerField(second))).toEqual([
    m.business.field.architecture,
    m.business.architecture.single,
    m.business.architecture.because,
  ]);
  const provisional = second.querySelector<HTMLElement>(
    '[data-marks="provisional"]',
  ) as HTMLElement;
  await expect(provisional.closest("[data-head]")).toBe(second.querySelector("[data-head]"));
  const lines = [...provisional.children] as HTMLElement[];
  await expect(lines.map(textOf)).toEqual([
    m.strategy.provisional,
    fill(m.business.marks.restsOn, { nodes: nodeTitle(m, "positioning") }),
  ]);
  const gap =
    (lines[1] as HTMLElement).getBoundingClientRect().top -
    (lines[0] as HTMLElement).getBoundingClientRect().bottom;
  await expect(Math.abs(gap - 4)).toBeLessThanOrEqual(0.5);
  const state = stateLineOf(second).getBoundingClientRect();
  await expect(Math.abs(provisional.getBoundingClientRect().left - state.left)).toBeLessThanOrEqual(
    0.5,
  );
  await expect(
    Math.abs(provisional.getBoundingClientRect().top - state.bottom - 8),
  ).toBeLessThanOrEqual(0.5);

  const third = at("unanswered-waiting");
  await expectState(third, "waiting", waitingLine);
  await expect(groupOf(third, m)).toBeVisible();
  await expect(checkedIn(third)).toBe(0);
  await expect([...third.querySelectorAll("[data-row] button")].map(textOf)).toEqual([
    m.business.architecture.save,
  ]);
  await expect(textOf(third)).not.toContain(m.business.architecture.single);
}

export const ArchitectureMarks: Story = {
  render: () => <MarksCases locale="th" />,
  play: async ({ canvasElement }) => {
    await architectureMarksPlay(canvasElement, th);
  },
};

export const ArchitectureMarksEnglish: Story = {
  render: () => (
    <LocaleProvider locale="en">
      <MarksCases locale="en" />
    </LocaleProvider>
  ),
  play: async ({ canvasElement }) => {
    await architectureMarksPlay(canvasElement, en);
  },
};

// ----- Name (ORV-295, spec rows 18 to 20) -----

const nameOn = (locale: Lang, gate: Gate, before: StoredEntryList = []) => ({
  node: "name" as const,
  after: afterEntryOn(locale, gate, before),
});
type StoredEntryList = Parameters<typeof afterEntryOn>[2];

const nameField = (v: HTMLElement) =>
  v.querySelector<HTMLElement>('[data-field="workingName"]') as HTMLElement;
const giveOf = (v: HTMLElement) =>
  v.querySelector<HTMLElement>('[data-choice="give"]') as HTMLElement;
const nameInput = (v: HTMLElement) =>
  v.querySelector<HTMLInputElement>("input") as HTMLInputElement;

/** The name a fixture project starts the field with (`name-start-1`): the project's own name. */
const startOf = (locale: Lang) => foundationProject(locale, "agreed").projectName;
const cancelOf = (v: HTMLElement) =>
  v.querySelector<HTMLElement>('[data-choice="cancel"]') as HTMLElement;

/** The Name view before anything is given: the field is open and holds the project's name. */
async function expectNameOpen(
  v: HTMLElement,
  key: FoundationNode["state"],
  line: string,
  m: Messages,
  locale: Lang,
) {
  await expectState(v, key, line);
  await expect(nameInput(v).value).toBe(startOf(locale));
  await expect(
    [...v.querySelectorAll("[data-row] button")].map((b) => [
      textOf(b),
      (b as HTMLElement).dataset["variant"],
    ]),
  ).toEqual([
    [m.business.name.save, "primary"],
    [m.business.positioning.cancel, "secondary"],
  ]);
  await expect(saveOf(v)).toHaveAttribute("data-next-action");
  await expect(enter).toHaveBeenCalledTimes(0);
}

/**
 * Spec row 18 and ORV-362 row 4: the field opens holding the project name and nothing is stored;
 * Cancel leaves Give, which opens it filled again; "  ORIVILO  " is saved (the server trims it), and
 * the view shows the name as text with "not screened for trademarks" under it, "Given by you", no
 * mark, the Edit button alone, focus on the Working name heading.
 */
async function nameGivenPlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  enter.mockReset();
  enter.mockResolvedValue({ ok: true });
  const v = nodeViewOf(canvasElement, "name");
  await expectNameOpen(v, "empty", m.business.state.empty, m, locale);
  await expect(nameInput(v)).toHaveAttribute("aria-required", "true");
  await expect(within(v).getByRole("textbox", { name: /./ })).toBe(nameInput(v));
  await expect(nameInput(v).labels?.[0]?.textContent).toContain(m.business.field.workingName);
  // Cancel by keyboard: focus on Give, the one button, and nothing is stored.
  cancelOf(v).focus();
  await userEvent.keyboard("{Enter}");
  await focusedIs(giveOf(v));
  await expect(buttonsOf(v).map(textOf)).toEqual([m.business.name.give]);
  await expect(giveOf(v).dataset["variant"]).toBe("primary");
  await userEvent.keyboard("{Enter}");
  await focusedIs(nameInput(v));
  await expect(nameInput(v).value).toBe(startOf(locale));
  await userEvent.clear(nameInput(v));
  await userEvent.type(nameInput(v), `  ${FIXTURE_NAME}  `);
  await userEvent.click(saveOf(v));
  await waitFor(() => expect(stateLineOf(v).dataset["nodeState"]).toBe("given"));
  await expect(enter).toHaveBeenCalledTimes(1);
  await expect(enter).toHaveBeenCalledWith({
    node: "name",
    kind: "given",
    payload: { name: `  ${FIXTURE_NAME}  ` },
  });
  await expectState(v, "given", m.business.state.given);
  const field = nameField(v);
  await expect(linesOf(field)).toEqual([
    m.business.field.workingName,
    FIXTURE_NAME,
    m.business.name.notScreened,
  ]);
  await expect(field.querySelector("bdi")?.textContent).toBe(FIXTURE_NAME);
  await expect(v.querySelector("[data-marks]")).toBeNull();
  await expect(choicesIn(v)).toEqual(["change"]);
  await expect(v.querySelector("[data-editor]")).toBeNull();
  const [name, label] = [...field.querySelectorAll<HTMLElement>("p")] as [HTMLElement, HTMLElement];
  // The name sits on the emphasis plane, a gradient with no one ground pixel for the pixel read of
  // `expectInkClearsAbove`, so the line under it is read as a box: it starts at or under the name's bottom.
  await expect(label.getBoundingClientRect().top).toBeGreaterThanOrEqual(
    name.getBoundingClientRect().bottom - 0.5,
  );
  const labelHeading = within(field).getByRole("heading", { name: m.business.field.workingName });
  await focusedIs(labelHeading);
  await expectEmphasisFocus(labelHeading);
}

/**
 * ORV-329 P3: a focused control on the emphasis plane draws the plane's own ink as its line and as
 * its halo. The halo is at the focus halo opacity; before, it was the violet focus ring, which
 * vanishes on the violet plane. Focus is put there by the key press the real use has.
 */
async function expectEmphasisFocus(label: HTMLElement) {
  label.blur();
  await userEvent.keyboard("{Shift>}{/Shift}");
  await userEvent.tab();
  label.focus();
  await waitFor(() => expect(label.matches(":focus-visible")).toBe(true));
  const style = getComputedStyle(label);
  const ink = parseCssColor(resolvedColor(label, "--cmp-card-fg-emphasis"));
  await expect(parseCssColor(style.outlineColor).slice(0, 3)).toEqual(ink.slice(0, 3));
  const halo = parseCssColor(lastShadowColor(style.boxShadow));
  await expect(halo.slice(0, 3)).toEqual(ink.slice(0, 3));
  await expect(Math.abs(halo[3] - numberToken(label, "--ds-focus-halo-opacity"))).toBeLessThan(
    0.01,
  );
  await expect(style.boxShadow).toContain("4px");
}

export const NameGiven: Story = {
  render: hosted(
    "th",
    foundationProject("th", "agreed", [answeredEntry(false)]),
    nameOn("th", "agreed", [answeredEntry(false)]),
  ),
  play: async ({ canvasElement }) => {
    await nameGivenPlay(canvasElement, th, "th");
  },
};

export const NameGivenEnglish: Story = {
  render: hostedEnglish(
    foundationProject("en", "agreed", [answeredEntry(false)]),
    nameOn("en", "agreed", [answeredEntry(false)]),
  ),
  play: async ({ canvasElement }) => {
    await nameGivenPlay(canvasElement, en, "en");
  },
};

/**
 * Spec row 19 and design N4 to N6: an empty name and a name of 61 characters make no call and keep
 * what was typed, each with its line and focus on the input; Cancel closes the editor with focus on
 * Give and the next editor starts with the project name; a double press makes one call, the save button inert and
 * named, Cancel inert, the two buttons of one height; a rate limited answer keeps the text.
 */
async function nameInvalidPlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  enter.mockReset();
  enter.mockResolvedValue({ ok: true });
  const v = nodeViewOf(canvasElement, "name");
  const cancel = () => cancelOf(v);
  await userEvent.clear(nameInput(v));

  await userEvent.click(saveOf(v));
  await waitFor(() => expect(within(v).getByText(m.business.name.required)).toBeVisible());
  await focusedIs(nameInput(v));
  await expect(nameInput(v)).toHaveAttribute("aria-invalid", "true");
  await expect(enter).toHaveBeenCalledTimes(0);

  await userEvent.click(nameInput(v));
  await userEvent.paste("ก".repeat(61));
  await expect(within(v).queryByText(m.business.name.required)).toBeNull();
  await userEvent.click(saveOf(v));
  const tooLong = fill(m.business.intake.tooLong, { max: "60" });
  await waitFor(() => expect(within(v).getByText(tooLong)).toBeVisible());
  await expect(nameInput(v).value).toBe("ก".repeat(61));
  await focusedIs(nameInput(v));
  await expect(enter).toHaveBeenCalledTimes(0);

  await userEvent.click(cancel());
  await waitFor(() => expect(v.querySelector("[data-editor]")).toBeNull());
  await focusedIs(giveOf(v));
  await expect(enter).toHaveBeenCalledTimes(0);
  await userEvent.click(giveOf(v));
  await expect(nameInput(v).value).toBe(startOf(locale));

  // A tab in pasted text becomes a space (ORV-362 comment 11502).
  await userEvent.clear(nameInput(v));
  await userEvent.paste("a\tb");
  await expect(nameInput(v).value).toBe("a b");
  await userEvent.clear(nameInput(v));
  await userEvent.type(nameInput(v), FIXTURE_NAME);
  let release: (result: StubResult) => void = () => {};
  enter.mockImplementation(
    () =>
      new Promise<StubResult>((done) => {
        release = done;
      }),
  );
  await userEvent.click(saveOf(v));
  await userEvent.click(saveOf(v));
  await expect(enter).toHaveBeenCalledTimes(1);
  await expect(saveOf(v)).toHaveAttribute("aria-disabled", "true");
  await expect(textOf(saveOf(v))).toContain(m.business.positioning.saving);
  await expect(cancel()).toHaveAttribute("aria-disabled", "true");
  await userEvent.click(cancel());
  await expect(v.querySelector("[data-editor]")).not.toBeNull();
  release({ ok: false, failure: RATE_LIMITED[locale] });
  await waitFor(() => expect(textOf(failureRegionOf(v))).toContain(RATE_LIMITED[locale]));
  await expect(nameInput(v).value).toBe(FIXTURE_NAME);
  await expect(saveOf(v)).not.toHaveAttribute("aria-disabled");
  expectSameHeight(saveOf(v), cancel());
}

export const NameInvalid: Story = {
  render: hosted(
    "th",
    foundationProject("th", "agreed", [answeredEntry(false)]),
    nameOn("th", "agreed", [answeredEntry(false)]),
  ),
  play: async ({ canvasElement }) => {
    await nameInvalidPlay(canvasElement, th, "th");
  },
};

export const NameInvalidEnglish: Story = {
  render: hostedEnglish(
    foundationProject("en", "agreed", [answeredEntry(false)]),
    nameOn("en", "agreed", [answeredEntry(false)]),
  ),
  play: async ({ canvasElement }) => {
    await nameInvalidPlay(canvasElement, en, "en");
  },
};

/**
 * Spec row 20 and design N2, N8: with Positioning not agreed the name waits for Positioning and can
 * still be given; once given it shows the name, the label, "Given by you" and one mark line that
 * names Positioning as not yet checked.
 */
async function nameAheadPlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  enter.mockReset();
  enter.mockResolvedValue({ ok: true });
  const v = nodeViewOf(canvasElement, "name");
  await expectNameOpen(
    v,
    "waiting",
    fill(m.business.state.waiting, { nodes: nodeTitle(m, "positioning") }),
    m,
    locale,
  );
  await userEvent.clear(nameInput(v));
  await userEvent.type(nameInput(v), FIXTURE_NAME);
  await userEvent.click(saveOf(v));
  await waitFor(() => expect(stateLineOf(v).dataset["nodeState"]).toBe("given"));
  await expect(enter).toHaveBeenCalledWith({
    node: "name",
    kind: "given",
    payload: { name: FIXTURE_NAME },
  });
  await expectState(v, "given", m.business.state.given);
  await expect(linesOf(nameField(v))).toEqual([
    m.business.field.workingName,
    FIXTURE_NAME,
    m.business.name.notScreened,
  ]);
  const marks = v.querySelectorAll<HTMLElement>("[data-marks]");
  await expect(marks).toHaveLength(1);
  await expect((marks[0] as HTMLElement).dataset["marks"]).toBe("unchecked");
  await expect(textOf(marks[0] as HTMLElement)).toBe(
    fill(m.business.marks.unchecked, { nodes: nodeTitle(m, "positioning") }),
  );
  await expect(choicesIn(v)).toEqual(["change"]);
}

export const NameAhead: Story = {
  render: hosted("th", foundationProject("th", "open"), nameOn("th", "open")),
  play: async ({ canvasElement }) => {
    await nameAheadPlay(canvasElement, th, "th");
  },
};

export const NameAheadEnglish: Story = {
  render: hostedEnglish(foundationProject("en", "open"), nameOn("en", "open")),
  play: async ({ canvasElement }) => {
    await nameAheadPlay(canvasElement, en, "en");
  },
};

// ----- narrow and the other language (spec row 23) -----

/**
 * One 360 px frame holding both views of the PR 2 head's project: Brand architecture with its
 * question open, Name with 60 Thai characters with no space given. `answered` is the project after
 * the answer "no": the architecture view is then the derived one.
 */
function PairHost({ locale, mode }: { locale: Lang; mode: "light" | "dark" }) {
  const entries = [answeredEntry(false), nameEntry(LONG_WORKING_NAME)];
  const asked = foundationProject(locale, "agreed", [nameEntry(LONG_WORKING_NAME)]);
  const pair = (
    <div
      data-narrow=""
      className="flex w-[360px] max-w-full flex-col gap-6 overflow-hidden ps-[17px] pe-[29px]"
    >
      <Host
        locale={locale}
        initial={asked}
        node="architecture"
        frame={false}
        after={afterEntryOn(locale, "agreed", [nameEntry(LONG_WORKING_NAME)])}
      />
      <Host
        locale={locale}
        initial={foundationProject(locale, "agreed", entries)}
        node="name"
        frame={false}
      />
    </div>
  );
  return (
    <Under profile="neutral" mode={mode}>
      {locale === "en" ? <LocaleProvider locale="en">{pair}</LocaleProvider> : pair}
    </Under>
  );
}

/**
 * Spec row 23, design N9 and 8.3: at 360 px nothing scrolls sideways with the question open or
 * answered; the Thai choice labels and the 60-character name wrap with no glyph clipped; the name
 * starts where its heading starts; Save takes the focus form of the catalog.
 */
async function pairNarrowPlay(canvasElement: HTMLElement, m: Messages) {
  enter.mockReset();
  enter.mockResolvedValue({ ok: true });
  const arch = nodeViewOf(canvasElement, "architecture");
  const name = nodeViewOf(canvasElement, "name");
  await expectFitsAt360(canvasElement);
  expectNoGlyphClip(canvasElement);
  const field = nameField(name);
  const heading = field.children[0] as HTMLElement;
  const bdi = field.querySelector("bdi") as HTMLElement;
  await expect(textOf(bdi)).toBe(LONG_WORKING_NAME);
  await expect(
    Math.abs(
      (field.children[1] as HTMLElement).getBoundingClientRect().left -
        heading.getBoundingClientRect().left,
    ),
  ).toBeLessThanOrEqual(0.5);
  await expect(bdi.getBoundingClientRect().height).toBeGreaterThan(0);

  // Tab goes to the first option (checking none), then Save, with the catalog's focus form.
  await userEvent.click(canvasElement);
  await userEvent.tab();
  await focusedIs(within(groupOf(arch, m)).getAllByRole("radio")[0] as HTMLElement);
  await expect(checkedIn(arch)).toBe(0);
  await userEvent.tab();
  await focusedIs(saveOf(arch));
  await expectFocusBorderForm(saveOf(arch));

  await userEvent.click(choiceRadio(arch, m, "no"));
  await userEvent.click(saveOf(arch));
  await waitFor(() => expect(stateLineOf(arch).dataset["nodeState"]).toBe("derived"));
  await expectFitsAt360(canvasElement);
  expectNoGlyphClip(canvasElement);
  const left = stateLineOf(arch).getBoundingClientRect().left;
  for (const block of arch.querySelectorAll<HTMLElement>("[data-head] > p")) {
    await expect(Math.abs(block.getBoundingClientRect().left - left)).toBeLessThanOrEqual(0.5);
  }
  await expectFieldEdges(arch, left);
  await expectQuietLabels(arch);
}

export const FoundationNarrow: Story = {
  render: () => <PairHost locale="th" mode="light" />,
  play: async ({ canvasElement }) => {
    await pairNarrowPlay(canvasElement, th);
  },
};

export const FoundationNarrowDark: Story = {
  render: () => <PairHost locale="th" mode="dark" />,
  play: async ({ canvasElement }) => {
    await pairNarrowPlay(canvasElement, th);
  },
};

export const FoundationNarrowEnglish: Story = {
  render: () => <PairHost locale="en" mode="light" />,
  play: async ({ canvasElement }) => {
    await pairNarrowPlay(canvasElement, en);
  },
};

/**
 * The header's language switch on the two PR 2 views: one project with the answer "no" and a Thai
 * name, one mounted pair of views, and a control outside them that changes the locale. The titles,
 * state lines and labels come from the other catalog; the name stays as typed, in the same element.
 */
function PairSwitchHost({ from }: { from: Lang }) {
  const [locale, setLocale] = useState<Lang>(from);
  const next: Lang = locale === "th" ? "en" : "th";
  const project = foundationProject(locale, "agreed", [
    answeredEntry(false),
    nameEntry(LONG_WORKING_NAME),
  ]);
  const views: ReactNode = (
    <>
      <Host locale={locale} initial={project} node="architecture" heading />
      <Host locale={locale} initial={project} node="name" heading />
    </>
  );
  return (
    <LocaleProvider locale={locale}>
      <button type="button" data-switch-locale={next} onClick={() => setLocale(next)}>
        {next.toUpperCase()}
      </button>
      {views}
    </LocaleProvider>
  );
}

async function pairSwitchPlay(canvasElement: HTMLElement, from: Lang) {
  const first = from === "th" ? th : en;
  const second = from === "th" ? en : th;
  const read = async (m: Messages) => {
    const arch = nodeViewOf(canvasElement, "architecture");
    const name = nodeViewOf(canvasElement, "name");
    await expect(
      within(arch).getByRole("heading", { level: 2, name: m.business.node.architecture }),
    ).toBeVisible();
    await expect(
      within(name).getByRole("heading", { level: 2, name: m.business.node.name }),
    ).toBeVisible();
    await expectState(arch, "derived", m.business.state.derived);
    await expect(linesOf(answerField(arch))).toEqual([
      m.business.field.architecture,
      m.business.architecture.single,
      m.business.architecture.because,
    ]);
    // The project was made in the first language; the derived values are the other catalog's words.
    await expectState(name, "given", m.business.state.given);
    await expect(linesOf(nameField(name))).toEqual([
      m.business.field.workingName,
      LONG_WORKING_NAME,
      m.business.name.notScreened,
    ]);
  };
  const bdi = nodeViewOf(canvasElement, "name").querySelector("bdi");
  await read(first);
  await userEvent.click(canvasElement.querySelector("[data-switch-locale]") as HTMLElement);
  await waitFor(() =>
    expect(textOf(stateLineOf(nodeViewOf(canvasElement, "name")))).toBe(
      second.business.state.given,
    ),
  );
  await expect(nodeViewOf(canvasElement, "name").querySelector("bdi")).toBe(bdi);
  await read(second);
  await expect(enter).toHaveBeenCalledTimes(0);
}

export const FoundationSwitchToEnglish: Story = {
  render: () => <PairSwitchHost from="th" />,
  play: async ({ canvasElement }) => {
    enter.mockReset();
    await pairSwitchPlay(canvasElement, "th");
  },
};

export const FoundationSwitchToThai: Story = {
  render: () => <PairSwitchHost from="en" />,
  play: async ({ canvasElement }) => {
    enter.mockReset();
    await pairSwitchPlay(canvasElement, "en");
  },
};

/**
 * A refusal the server's own check makes after the client's passed (the entry names a field): the
 * name shows its bound under the input and takes focus with the text kept; the architecture asks for
 * a choice again, with the choice kept and focus on the first option.
 */
async function refusedPlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  enter.mockReset();
  const arch = nodeViewOf(canvasElement, "architecture");
  const name = nodeViewOf(canvasElement, "name");
  enter.mockResolvedValue({
    ok: false,
    failure: RATE_LIMITED[locale],
    problems: [{ path: "payload.name", kind: "too-long" }],
  });
  await userEvent.clear(nameInput(name));
  await userEvent.type(nameInput(name), FIXTURE_NAME);
  await userEvent.click(saveOf(name));
  await waitFor(() =>
    expect(within(name).getByText(fill(m.business.intake.tooLong, { max: "60" }))).toBeVisible(),
  );
  await expect(nameInput(name).value).toBe(FIXTURE_NAME);
  await expect(nameInput(name)).toHaveAttribute("aria-invalid", "true");
  await focusedIs(nameInput(name));

  enter.mockResolvedValue({
    ok: false,
    failure: RATE_LIMITED[locale],
    problems: [{ path: "payload.subBrands", kind: "required" }],
  });
  await userEvent.click(choiceRadio(arch, m, "yes"));
  await userEvent.click(saveOf(arch));
  await waitFor(() =>
    expect(within(choiceOf(arch)).getByText(m.business.architecture.choiceRequired)).toBeVisible(),
  );
  await expect(choiceRadio(arch, m, "yes")).toHaveAttribute("aria-checked", "true");
  await focusedIs(choiceRadio(arch, m, "no"));
}

const refusedHosts = (locale: Lang) => (
  <>
    <Host
      locale={locale}
      initial={foundationProject(locale, "agreed")}
      {...architectureOn(locale, "agreed")}
    />
    <Host
      locale={locale}
      initial={foundationProject(locale, "agreed")}
      {...nameOn(locale, "agreed")}
    />
  </>
);

export const FoundationRefused: Story = {
  render: () => refusedHosts("th"),
  play: async ({ canvasElement }) => {
    await refusedPlay(canvasElement, th, "th");
  },
};

export const FoundationRefusedEnglish: Story = {
  render: () => <LocaleProvider locale="en">{refusedHosts("en")}</LocaleProvider>,
  play: async ({ canvasElement }) => {
    await refusedPlay(canvasElement, en, "en");
  },
};

// ----- the brand draft and changing a saved answer (ORV-373 rows 1, 6, 9 and 10) -----

const draftOf = (locale: Lang) => BRAND_DRAFTS[locale];
const draftedView = (locale: Lang, entries: StoredEntry[] = []) =>
  foundationProject(locale, "agreed", entries, undefined, draftOf(locale));
const choiceIn = (v: HTMLElement, choice: string) =>
  v.querySelector<HTMLElement>(`[data-choice="${choice}"]`) as HTMLElement;
const choicesIn = (v: HTMLElement) => buttonsOf(v).map((b) => b.dataset["choice"]);
const checkedPoints = (v: HTMLElement) =>
  PERSONALITY_AXES.map(
    (axis) => radiosOf(scaleOf(v, axis)).findIndex((r) => r.ariaChecked === "true") + 1,
  );
/** The five points of the fixture draft, from its stored values. */
const DRAFT_POINTS = [4, 2, 3, 5, 1];

/** The fields a draft fills, labelled as AI's, with all five scales set and nothing saved. */
async function expectFilled(v: HTMLElement, m: Messages, locale: Lang) {
  const { personality } = draftOf(locale).brand;
  await waitFor(() => expect(v.querySelector("[data-editor]")).not.toBeNull());
  await expect(textareasOf(v).map((t) => t.value)).toEqual([
    personality.words.join(", "),
    personality.never,
  ]);
  await expect(checkedPoints(v)).toEqual(DRAFT_POINTS);
  // Each set scale says its point in words under the row (ORV-362 row 2).
  await expect(
    PERSONALITY_AXES.map((a) =>
      textOf(scaleOf(v, a).querySelector("[data-axis-words]") as HTMLElement),
    ),
  ).toEqual(PERSONALITY_AXES.map((a, i) => axisWords(m, a, DRAFT_POINTS[i] as 1 | 2 | 3 | 4 | 5)));
  await expect(textOf(v.querySelector("[data-drafted-by]") as HTMLElement)).toBe(
    m.business.draft.by,
  );
  await expect(enter).toHaveBeenCalledTimes(0);
}

async function draftPlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  enter.mockReset();
  enter.mockResolvedValue({ ok: true });
  let release = () => {};
  asked.mockReset();
  asked.mockImplementation(() => new Promise<void>((done) => (release = done)));
  const v = viewOf(canvasElement);
  await expect(choicesIn(v)).toEqual(["draft", "describe", "skip"]);
  const button = choiceIn(v, "draft");
  await expect(textOf(button)).toBe(m.business.draft.ask);
  await expect(button.dataset["variant"]).toBe("intent");
  await expect(choiceIn(v, "describe").dataset["variant"]).toBe("secondary");
  await userEvent.click(button);
  await userEvent.click(button);
  await expect(asked).toHaveBeenCalledTimes(1);
  await expect(textOf(button)).toContain(m.business.draft.drafting);
  release();
  await expectFilled(v, m, locale);
  await focusedIs(textareasOf(v)[0] as HTMLElement);
  await userEvent.click(choiceIn(v, "save"));
  await waitFor(() => expect(v.querySelector("[data-editor]")).toBeNull());
  const { personality } = draftOf(locale).brand;
  await expect(enter).toHaveBeenCalledTimes(1);
  await expect(enter).toHaveBeenCalledWith({
    node: "identity-frame",
    kind: "given",
    payload: {
      axes: personality.axes,
      person: personality.words.join(", "),
      never: personality.never,
      draft: { id: draftOf(locale).id },
    },
  });
  for (const field of ["person", "never", "personality"]) {
    const el = v.querySelector<HTMLElement>(`[data-field="${field}"]`) as HTMLElement;
    await expect(textOf(el), field).toContain(m.business.draft.chosen);
    await expect(textOf(el), field).not.toContain(m.business.label.yourWords);
  }
  await expect(choicesIn(v)).toEqual(["change"]);
}

const draftStory = (locale: Lang): Story => {
  const Story = () => (
    <Host
      locale={locale}
      initial={open(locale)}
      drafted={draftedView(locale)}
      after={(request) => draftedView(locale, [entryOf(request)])}
    />
  );
  return {
    render: () =>
      locale === "th" ? (
        <Story />
      ) : (
        <LocaleProvider locale="en">
          <Story />
        </LocaleProvider>
      ),
    play: async ({ canvasElement }) => {
      await draftPlay(canvasElement, locale === "th" ? th : en, locale);
    },
  };
};
export const IdentityDraft: Story = draftStory("th");
export const IdentityDraftEnglish: Story = draftStory("en");

/** A stored draft fills the fields on arrival; Cancel saves nothing and keeps a way back to it. */
export const IdentityDraftCancelled: Story = {
  render: () => <Host locale="th" initial={draftedView("th")} drafted={draftedView("th")} />,
  play: async ({ canvasElement }) => {
    enter.mockReset();
    const v = viewOf(canvasElement);
    await expectFilled(v, th, "th");
    await userEvent.click(choiceIn(v, "cancel"));
    await expect(v.querySelector("[data-editor]")).toBeNull();
    await expect(choicesIn(v)).toEqual(["editDraft", "describe", "skip"]);
    // ORV-373 sign-off F4: the button says what comes back.
    await expect(textOf(choiceIn(v, "editDraft"))).toBe(th.business.draft.see);
    await focusedIs(choiceIn(v, "editDraft"));
    await userEvent.click(choiceIn(v, "editDraft"));
    await expectFilled(v, th, "th");
    // The person's own, from empty fields, with no label of AI's.
    await userEvent.click(choiceIn(v, "cancel"));
    await userEvent.click(choiceIn(v, "describe"));
    await expect(textareasOf(v).map((t) => t.value)).toEqual(["", ""]);
    await expect(v.querySelector("[data-drafted-by]")).toBeNull();
  },
};

/** Row 10: Edit opens the fields filled; an unchanged save makes no call; a change shows. */
async function changePlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  enter.mockReset();
  enter.mockResolvedValue({ ok: true });
  const answers = PERSONALITY_ANSWERS[locale];
  const v = viewOf(canvasElement);
  await expect(choicesIn(v)).toEqual(["change"]);
  await expect(textOf(choiceIn(v, "change"))).toBe(m.business.panel.edit);
  await expect(choiceIn(v, "change").dataset["variant"]).toBe("secondary");
  await userEvent.click(choiceIn(v, "change"));
  await focusedIs(textareasOf(v)[0] as HTMLElement);
  await expect(textareasOf(v).map((t) => t.value)).toEqual([answers.person, answers.never]);
  await expect(checkedPoints(v)).toEqual(PERSONALITY_AXES.map((axis) => FIXTURE_POINTS[axis]));
  await userEvent.click(choiceIn(v, "save"));
  await expect(v.querySelector("[data-editor]")).toBeNull();
  await expect(enter).toHaveBeenCalledTimes(0);
  await focusedIs(choiceIn(v, "change"));
  await userEvent.click(choiceIn(v, "change"));
  const never = textareasOf(v)[1] as HTMLTextAreaElement;
  await userEvent.clear(never);
  await userEvent.paste("a\tb");
  await expect(never.value).toBe("a b");
  await userEvent.click(choiceIn(v, "save"));
  await waitFor(() => expect(v.querySelector("[data-editor]")).toBeNull());
  await expect(enter).toHaveBeenCalledTimes(1);
  await expect(textOf(v.querySelector('[data-field="never"] bdi') as HTMLElement)).toBe("a b");
  await focusedIs(v.querySelector('[data-field="personality"] h3') as HTMLElement);
}
export const IdentityChange: Story = {
  render: hosted("th", given("th"), {
    after: afterEntryOn("th", "agreed"),
  }),
  play: async ({ canvasElement }) => {
    await changePlay(canvasElement, th, "th");
  },
};
export const IdentityChangeEnglish: Story = {
  render: hostedEnglish(given("en"), {
    after: afterEntryOn("en", "agreed"),
  }),
  play: async ({ canvasElement }) => {
    await changePlay(canvasElement, en, "en");
  },
};

// ----- the drafted value of a rule-made node (ORV-374, ORV-368 design section 7) -----

/** The run has ended and nobody answered: the rules' value is a draft and the question stays open. */
async function draftedArchitecturePlay(canvasElement: HTMLElement, m: Messages) {
  const v = nodeViewOf(canvasElement, "architecture");
  await expect(linesOf(answerField(v))).toEqual([
    m.business.field.architecture,
    m.business.architecture.single,
    m.business.mark.assumed,
  ]);
  await expect(within(groupOf(v, m)).getAllByRole("radio")).toHaveLength(2);
  await expect(checkedIn(v)).toBe(0);
}

export const ArchitectureDrafted: Story = {
  name: "Architecture, drafted by the rules",
  render: () => <Host locale="th" node="architecture" initial={runFixture("th", "done")} />,
  play: async ({ canvasElement }) => {
    await draftedArchitecturePlay(canvasElement, th);
  },
};

export const ArchitectureDraftedEnglish: Story = {
  name: "Architecture, drafted by the rules, English",
  render: () => (
    <LocaleProvider locale="en">
      <Host locale="en" node="architecture" initial={runFixture("en", "done")} />
    </LocaleProvider>
  ),
  play: async ({ canvasElement }) => {
    await draftedArchitecturePlay(canvasElement, en);
  },
};

export const ArchitectureAnsweredAhead: Story = {
  name: "Architecture, answered before Positioning is agreed",
  render: () => (
    <Host locale="th" node="architecture" initial={runFixture("th", "answeredAhead")} />
  ),
  play: async ({ canvasElement }) => {
    const v = nodeViewOf(canvasElement, "architecture");
    await expect(linesOf(answerField(v))).toEqual([
      th.business.field.architecture,
      th.business.architecture.single,
      th.business.mark.before,
    ]);
  },
};

/**
 * ORV-373 row 10 for the name: Edit opens the field filled with the saved name; the same name saved
 * again makes no call; Cancel returns to Edit; a failed save keeps the text; a new name shows.
 */
async function nameChangePlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  enter.mockReset();
  enter.mockResolvedValue({ ok: false, failure: RATE_LIMITED[locale] });
  const v = nodeViewOf(canvasElement, "name");
  const edit = () => choiceIn(v, "change");
  await expect(choicesIn(v)).toEqual(["change"]);
  await expect(textOf(edit())).toBe(m.business.panel.edit);
  edit().focus();
  await userEvent.keyboard("{Enter}");
  await focusedIs(nameInput(v));
  await expect(nameInput(v).value).toBe(LONG_WORKING_NAME);
  await userEvent.click(saveOf(v));
  await focusedIs(edit());
  await expect(enter).toHaveBeenCalledTimes(0);

  await userEvent.click(edit());
  await userEvent.clear(nameInput(v));
  await userEvent.type(nameInput(v), FIXTURE_NAME);
  await userEvent.click(cancelOf(v));
  await focusedIs(edit());
  await expect(textOf(nameField(v))).toContain(LONG_WORKING_NAME);

  await userEvent.click(edit());
  await userEvent.clear(nameInput(v));
  await userEvent.type(nameInput(v), FIXTURE_NAME);
  await userEvent.click(saveOf(v));
  await waitFor(() => expect(textOf(failureRegionOf(v))).toContain(RATE_LIMITED[locale]));
  await expect(nameInput(v).value).toBe(FIXTURE_NAME);

  enter.mockResolvedValue({ ok: true });
  await userEvent.click(saveOf(v));
  await waitFor(() => expect(v.querySelector("[data-editor]")).toBeNull());
  await expect(enter).toHaveBeenLastCalledWith({
    node: "name",
    kind: "given",
    payload: { name: FIXTURE_NAME },
  });
  await expect(v.querySelector("bdi")?.textContent).toBe(FIXTURE_NAME);
  await focusedIs(within(v).getByRole("heading", { name: m.business.field.workingName }));
}

const namedHost = (locale: Lang) =>
  [
    foundationProject(locale, "agreed", [nameEntry(LONG_WORKING_NAME)]),
    { ...nameOn(locale, "agreed"), narrow: true },
  ] as const;

export const NameChange: Story = {
  render: hosted("th", ...namedHost("th")),
  play: async ({ canvasElement }) => {
    await nameChangePlay(canvasElement, th, "th");
    await expectFitsAt360(canvasElement);
  },
};

export const NameChangeEnglish: Story = {
  render: hostedEnglish(...namedHost("en")),
  play: async ({ canvasElement }) => {
    await nameChangePlay(canvasElement, en, "en");
  },
};

/** `name-start-1`: a project name over the working name's bound leaves the field empty. */
const longProject = (): BusinessView => {
  const view = foundationProject("th", "agreed");
  return {
    ...view,
    foundation: view.foundation.map((n) => (n.id === "name" ? { ...n, start: null } : n)),
  };
};

export const NameStartEmpty: Story = {
  render: hosted("th", longProject(), nameOn("th", "agreed")),
  play: async ({ canvasElement }) => {
    const v = nodeViewOf(canvasElement, "name");
    await expect(nameInput(v).value).toBe("");
    await expect(nameInput(v)).toHaveAttribute("data-next-action");
    await expect(saveOf(v)).not.toHaveAttribute("data-next-action");
  },
};

/**
 * ORV-373: text already typed is never lost by an answer that arrives. The same answer is saved in
 * another tab while the field is open: the editor stays with what was typed, a failed save then
 * another answer keeps it too, and this tab's own save closes it.
 */
async function arrivedPlay(
  v: HTMLElement,
  field: () => HTMLInputElement | HTMLTextAreaElement,
  typed: string,
) {
  const arrive = () =>
    userEvent.click(v.parentElement?.querySelector("[data-elsewhere]") as HTMLElement);
  enter.mockReset();
  enter.mockResolvedValue({ ok: false, failure: RATE_LIMITED.th });
  await userEvent.clear(field());
  await userEvent.type(field(), typed);
  await userEvent.click(saveOf(v));
  await waitFor(() => expect(textOf(failureRegionOf(v))).toContain(RATE_LIMITED.th));
  await arrive();
  await expect(v.querySelector("[data-editor]")).not.toBeNull();
  await expect(field().value).toBe(typed);
  enter.mockResolvedValue({ ok: true });
  await userEvent.click(saveOf(v));
  await waitFor(() => expect(v.querySelector("[data-editor]")).toBeNull());
  await expect(enter).toHaveBeenCalledTimes(2);
}

export const NameArrivedElsewhere: Story = {
  render: hosted("th", foundationProject("th", "agreed"), {
    ...nameOn("th", "agreed"),
    elsewhere: foundationProject("th", "agreed", [nameEntry(LONG_WORKING_NAME)]),
  }),
  play: async ({ canvasElement }) => {
    const v = nodeViewOf(canvasElement, "name");
    await arrivedPlay(v, () => nameInput(v), FIXTURE_NAME);
    await expect(v.querySelector("bdi")?.textContent).toBe(FIXTURE_NAME);
  },
};

export const IdentityArrivedElsewhere: Story = {
  render: hosted("th", given("th"), {
    after: afterEntryOn("th", "agreed"),
    elsewhere: foundationProject("th", "agreed", [
      givenEntry({ person: "อีกแท็บ", never: "อีกแท็บ" }),
    ]),
  }),
  play: async ({ canvasElement }) => {
    const v = viewOf(canvasElement);
    await userEvent.click(choiceIn(v, "change"));
    await arrivedPlay(v, () => textareasOf(v)[1] as HTMLTextAreaElement, "ข้อความที่พิมพ์ไว้");
    await expect(textOf(v.querySelector('[data-field="never"] bdi') as HTMLElement)).toBe(
      "ข้อความที่พิมพ์ไว้",
    );
  },
};
