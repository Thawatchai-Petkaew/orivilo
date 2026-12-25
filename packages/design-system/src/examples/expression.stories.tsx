import {
  type BusinessView,
  type EntryProblem,
  type EntryRequest,
  type FoundationNode,
  PALETTE_ROLES,
  type StoredEntry,
  TYPOGRAPHY_SCRIPTS,
  type TypographyScripts as ScriptsAnswer,
} from "@orivilo/intent-engine";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactNode, useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { Button, ScrollArea } from "../components/index";
import { Under } from "../components/matrix";
import { LocaleProvider } from "../i18n/LocaleProvider";
import { pick } from "../i18n/locale";
import { fill, type Messages } from "../i18n/messages/index";
import {
  expectFocusBorderForm,
  expectInkClearsAbove,
  expectNoGlyphClip,
  expectPanelLinesAtHead,
  expectPhraseLines,
  expectSameHeight,
  expectScrollMarkClear,
  hexToRgb,
  inVitest,
  resolvedColor,
  tabToRegion,
} from "../testing/visual-asserts";
import {
  en,
  expectFitsAt360,
  FixtureNote,
  imageHeadLineOf,
  textOf,
  th,
} from "./business-story-helpers";
import {
  canvasWord,
  crowdedLine,
  familyWord,
  foundationFieldLabel,
  logoTypeWord,
  neutralWord,
  nodeTitle,
  scriptsWord,
  styleWord,
} from "./business-text";
import {
  allDecided,
  asksAppIcon,
  asksPersonality,
  asksScripts,
  bothCrowded,
  bothCrowdedOwn,
  changeAsksPersonality,
  changeNotDecided,
  changePartly,
  changeWaitsPositioning,
  CHASE_NAME,
  cyan,
  decided,
  fallback,
  gated,
  gatedHoldingValues,
  signatureTwoValues,
  HOSTILE_COMPETITOR,
  hostile,
  logoTypeDecided,
  logoTypeHostile,
  logoTypeLongName,
  logoTypeLongNameYes,
  logoTypeMarksName,
  logoTypeProvisional,
  logoTypeThaiLongName,
  logoTypeWaitsAnswered,
  logoTypeWaitsForArchitecture,
  logoTypeWaitsForName,
  logoTypeWaitsForPositioning,
  MARKS_NAME,
  NARROW_LINEUP,
  OWN_HEX,
  OWN_POINTS,
  ownCaution,
  ownColour,
  ownColourBadHex,
  partly,
  partlyOwn,
  POINT_4,
  provisional,
  provisionalPartly,
  signatureCautioned,
  STAND_IN,
  EVERY_CANDIDATE_CROWDED,
  thinLineup,
  threeLineup,
  TWO_BRANDS,
  twoBrands,
  typographyDecided,
  typographyProvisional,
  typographyUnchecked,
  typographyWaitsAndAsks,
  typographyWaitsForPersonality,
  typographyWaitsForPositioning,
  unchecked,
  waitsForPersonality,
  waitsForPositioning,
  withoutLineupEntries,
  withoutOwnColour,
} from "./expression-fixtures";
import {
  afterEntryOn,
  answeredEntry,
  FIXTURE_NAME,
  givenEntry,
  HOSTILE_NAME,
  LONG_WORKING_NAME,
  lineupEntry,
  nameEntry,
} from "./foundation-fixtures";
import { runFixture } from "./run-fixtures";
import { type FoundationEditor, FoundationNodeView } from "./foundation-view";
import { fiveFamiliesFixture, iconFixture, REFUSED_FIXTURES } from "./fixtures/image-fixtures";

type Lang = "th" | "en";
type Color = Extract<FoundationNode, { id: "color" }>;
type ExpressionNodeId = "color" | "typography" | "logo-type";

/** What the stub action answers: saved, or a line the page would have resolved from `saved.errors.*`. */
type StubResult =
  | { ok: true }
  // A refusal naming a field has `problems` and no line, as the page answers it (design F2).
  | { ok: false; failure?: string; problems?: EntryProblem[] };
/** Shared by every story below; each play resets it first. */
const enter = fn<(request: EntryRequest) => Promise<StubResult>>();

/** Story-only copy: the lines `saved.errors.rate-limited` gives for a 20 minute wait (apps/web catalog). */
const RATE_LIMITED = {
  th: "ส่งคำขอถี่เกินไป จึงยังไม่ได้ทำรายการนี้ ลองใหม่ได้ในอีก 20 นาที",
  en: "Too many requests in a short time, so this was not done. Try again in 20 minutes.",
} as const;

/** The project the stub saves on: Positioning agreed and a personality at point 4 (`partly`). */
const stubAfter = (locale: Lang) => afterEntryOn(locale, "agreed", [givenEntry({}, POINT_4)]);

/** The project the Logo type stub saves on: Positioning agreed, Brand architecture "no" and the working name ORIVILO. */
const logoStubAfter = (locale: Lang) =>
  afterEntryOn(locale, "agreed", [answeredEntry(false), nameEntry(FIXTURE_NAME)]);

/**
 * What the page does around the view, with a stub action in place of the server: it holds the view
 * and the editor, runs the action while `pending` is set, and builds the view again from the same
 * engine function once the action has saved. Nothing is saved anywhere. `narrow` puts the view in
 * the 314 px column the viewer gives it at 360, with the viewer's own 17 px start edge; `scroll`
 * puts it in the viewer's scroll region, which a save returns focus to.
 */
/** The three phone frames of design B7, written out so Tailwind sees each class. */
const PHONE_FRAME = { 360: "w-[360px]", 390: "w-[390px]", 414: "w-[414px]" } as const;

function Host({
  locale,
  initial,
  readOnly = false,
  narrow = false,
  width = 360,
  scroll = false,
  heading = false,
  nodeId = "color",
  saved,
}: {
  locale: Lang;
  initial: BusinessView;
  readOnly?: boolean;
  narrow?: boolean;
  /** The phone width `narrow` frames the view at: 360, 390 or 414 (ORV-321 B7). */
  width?: keyof typeof PHONE_FRAME;
  scroll?: boolean;
  heading?: boolean;
  /** The node the host shows: Colour (PR 1), Typography (PR 2) or Logo type (PR 3). */
  nodeId?: ExpressionNodeId;
  /** The entries the project holds before the save, when the story's project is not the default one. */
  saved?: StoredEntry[];
}) {
  const [view, setView] = useState(initial);
  const [pending, setPending] = useState<"saving" | null>(null);
  const [failure, setFailure] = useState<string | undefined>(undefined);
  const [problems, setProblems] = useState<EntryProblem[] | undefined>(undefined);
  const [editor, setEditor] = useState<FoundationEditor>(null);
  const node = view.foundation.find((n) => n.id === nodeId) as FoundationNode;
  const onEnter = (request: EntryRequest) => {
    setPending("saving");
    setFailure(undefined);
    void enter(request).then((result) => {
      if (result.ok) {
        const after =
          saved !== undefined
            ? afterEntryOn(locale, "agreed", saved)
            : (nodeId === "logo-type" ? logoStubAfter : stubAfter)(locale);
        setView(after(request));
      } else {
        setFailure(result.failure);
        // A new array each time, so a second refusal of the same fields is a new outcome.
        setProblems(result.problems === undefined ? undefined : [...result.problems]);
      }
      setPending(null);
    });
  };
  const shown = (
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
              onDismiss: () => setFailure(undefined),
              editor,
              onEditor: setEditor,
            }
      }
    />
  );
  const framed = scroll ? (
    <div className="flex h-[560px] flex-col ps-1 pt-1 pe-4 pb-4">
      <ScrollArea label={nodeTitle(locale === "th" ? th : en, nodeId)} className="min-h-0 flex-1">
        <div className="p-3">{shown}</div>
      </ScrollArea>
    </div>
  ) : (
    <div
      {...(narrow ? { "data-narrow": "" } : {})}
      className={
        narrow
          ? `${PHONE_FRAME[width]} max-w-full overflow-hidden ps-[17px] pe-[29px]`
          : "overflow-hidden p-4"
      }
    >
      {shown}
    </div>
  );
  return framed;
}

const meta = {
  title: "Examples/Application: Brand expression",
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
          "The brand expression nodes of the brand board (ORV-298): Colour (PR 1), Typography (PR 2) and Logo type (PR 3). The Logo type view asks one question, whether the brand needs a small square mark such as an app icon, with nothing chosen, and then shows the logo type that follows from the answer and the working name: a wordmark, or a symbol with the name, with each reason, the length of the name and its rule. A name longer than twelve characters needs no answer. It is rule-based: no model decides it, no crowding check was made and the other types are not offered. The Typography view asks which scripts the brand writes in, with nothing chosen, and then shows the families that follow from the answer for reading text and for headlines, each with its style and its licence. It is rule-based: every brand gets the same three families in this version, no model picks them and the personality does not choose them. The Colour node: its view shows three decisions worked out by fixed rules from the brand personality and the competitors' main colours the person gave: the signature colour family, the greys and the background. Each shows its reason and its rule. The person gives the competitors' colours in an editor of up to twenty brands; the view lists them as text and names the colour families that are crowded among them. Everything here is rule-based: no model decides these and nothing is sent anywhere, and a colour family is not a final colour value. Every project is a labelled fixture; nobody gave these answers.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

// ----- helpers -----

const viewOf = (root: ParentNode, id: ExpressionNodeId = "color") =>
  root.querySelector<HTMLElement>(`[data-node="${id}"]`) as HTMLElement;
const stateLineOf = (v: HTMLElement) =>
  v.querySelector<HTMLElement>("[data-node-state]") as HTMLElement;
const fieldOf = (v: HTMLElement, key: string) =>
  v.querySelector<HTMLElement>(`[data-field="${key}"]`) as HTMLElement;
const fieldKeys = (v: HTMLElement) =>
  [...v.querySelectorAll<HTMLElement>("[data-field]")].map((f) => f.dataset["field"]);
const linesOf = (el: HTMLElement) => [...el.children].map((c) => textOf(c));
/** The view's own buttons: the two panel triggers of the palette (checks, roles) are not controls of the node. */
const buttonsOf = (v: HTMLElement) =>
  [...v.querySelectorAll<HTMLButtonElement>("button")].filter(
    (b) => !b.matches(".ds-collapsible__trigger"),
  );
const giveOf = (v: HTMLElement) =>
  v.querySelector<HTMLElement>('[data-choice="give"]') as HTMLElement;
const saveOf = (v: HTMLElement) =>
  v.querySelector<HTMLElement>('[data-choice="save"]') as HTMLElement;
const cancelOf = (v: HTMLElement) =>
  v.querySelector<HTMLElement>('[data-choice="cancel"]') as HTMLElement;
const addOf = (v: HTMLElement, m: Messages) =>
  within(v).queryByRole("button", { name: m.business.color.add });
const rowsOf = (v: HTMLElement) => [...v.querySelectorAll<HTMLElement>("[data-rows] > li")];
const inputsOf = (row: HTMLElement) =>
  [...row.querySelectorAll<HTMLInputElement>("input:not([type=file])")] as [
    HTMLInputElement,
    HTMLInputElement,
  ];
const removeOf = (row: HTMLElement) => row.querySelector<HTMLElement>("[data-row-head] button");
const errorsOf = (v: HTMLElement) => [...v.querySelectorAll<HTMLElement>(".ds-field__error")];
const failureRegionOf = (v: HTMLElement) =>
  v.querySelector<HTMLElement>("[data-row] + [role=alert]") as HTMLElement;
const focusedIs = (el: Element) => waitFor(() => expect(document.activeElement).toBe(el));
const regionOf = (root: ParentNode) =>
  root.querySelector<HTMLElement>('[role="region"]') as HTMLElement;
const dataOf = (view: BusinessView) => view.foundation.find((n) => n.id === "color") as Color;
const changeOf = (v: HTMLElement) =>
  v.querySelector<HTMLElement>('[data-choice="change"]') as HTMLElement;
const editorOf = (v: HTMLElement) => v.querySelector<HTMLElement>("[data-editor]");
const lineupNamesOf = (v: HTMLElement) =>
  [...fieldOf(v, "lineup").querySelectorAll("dt bdi")].map((b) => b.textContent);
const lineupHexesOf = (v: HTMLElement) =>
  [...fieldOf(v, "lineup").querySelectorAll("dd bdi")].map((b) => b.textContent);

/**
 * The comparison with a list and the rules' own set are closed panels (ORV-389): their list, change
 * control, checks, decisions and labels are inside. Opens every one that is closed.
 */
async function openClosed(root: ParentNode) {
  for (const trigger of root.querySelectorAll<HTMLElement>(
    '[data-compare="list"] > .ds-collapsible > .ds-collapsible__trigger, [data-all] > .ds-collapsible > .ds-collapsible__trigger',
  )) {
    if (trigger.getAttribute("aria-expanded") === "false") await userEvent.click(trigger);
  }
}

/** The word of a family or a decision as the catalog gives it. */
const familyOf = (m: Messages, family: keyof Messages["business"]["color"]["family"]) =>
  m.business.color.family[family];

/**
 * The change control of `lineup-change-1` (design D1 to D3) in a view with a stored lineup: one
 * secondary button named `lineupChange.open` and no `business.color.give`, in its one place by D2:
 * under the thin-lineup line when that shows (`thin`, 12 under it and 24 above the fields), else
 * last in the lineup field under `givenByYou` (`lineup`), starting on the field's content edge, and
 * never in the signature field or the owner's colour.
 */
async function expectChangeControl(v: HTMLElement, m: Messages, place: "lineup" | "thin") {
  const controls = v.querySelectorAll<HTMLElement>('[data-choice="change"]');
  await expect(controls).toHaveLength(1);
  await expect(v.querySelectorAll('[data-choice="give"]')).toHaveLength(0);
  const control = controls[0] as HTMLElement;
  await expect(textOf(control)).toBe(m.business.color.lineupChange.open);
  await expect(control.dataset["variant"]).toBe("secondary");
  await expect(control).not.toHaveAttribute("aria-disabled");
  await expect(v.querySelectorAll("[data-change]")).toHaveLength(1);
  const box = v.querySelector<HTMLElement>(`[data-change="${place}"]`) as HTMLElement;
  await expect(box.contains(control)).toBe(true);
  await expect(box.closest("[data-field=signature], [data-own]")).toBeNull();
  // Under the thin line the control is on the state line's edge; in the lineup field it is on the
  // field's content edge.
  const edge = startEdgeOf(control, stateLineOf(v).getBoundingClientRect().left);
  await expect(Math.abs(control.getBoundingClientRect().left - edge)).toBeLessThanOrEqual(0.5);
  if (place === "thin") {
    const line = v.querySelector<HTMLElement>("[data-lineup-thin]") as HTMLElement;
    await expect(box.previousElementSibling).toBe(line);
    const gap = box.getBoundingClientRect().top - line.getBoundingClientRect().bottom;
    await expect(Math.abs(gap - 12), "12 under the thin line").toBeLessThanOrEqual(1);
    const fields = v.querySelector("[data-fields]") as HTMLElement;
    const below = fields.getBoundingClientRect().top - box.getBoundingClientRect().bottom;
    await expect(Math.abs(below - 24), "and 24 above the fields").toBeLessThanOrEqual(1);
  } else {
    const field = fieldOf(v, "lineup");
    await expect(box.parentElement).toBe(field);
    await expect(field.lastElementChild).toBe(box);
    const givenBy = field.querySelector(":scope > p") as HTMLElement;
    await expect(textOf(givenBy)).toBe(m.business.color.givenByYou);
    // The button is 12 under the list's last line: the Panel's row gap (8) and the wrapper's pt-4 (4), as design D2 of ORV-314 says 12.
    const gap = control.getBoundingClientRect().top - givenBy.getBoundingClientRect().bottom;
    await expect(Math.abs(gap - 12), "12 under the list").toBeLessThanOrEqual(1);
    await expect(v.querySelector("[data-lineup-thin]")).toBeNull();
  }
}

/** Row 14's view (no lineup) and the read-only view: no change control, and no wrapper for one. */
async function expectNoChangeControl(v: HTMLElement) {
  await expect(v.querySelectorAll('[data-choice="change"]')).toHaveLength(0);
  await expect(v.querySelectorAll("[data-change]")).toHaveLength(0);
}

/** The state line as a status, with the state it names. */
async function expectState(v: HTMLElement, key: FoundationNode["state"], line: string) {
  const el = stateLineOf(v);
  await expect(el).toHaveAttribute("role", "status");
  await expect(el.dataset["nodeState"]).toBe(key);
  await expect(textOf(el)).toBe(line);
  // The state line and the lines under it carry no badge; the success badge of the checks verdict
  // sits in the checks panel (ORV-320 design A8), not in the head.
  await expect(v.querySelector("[data-head] .ds-badge")).toBeNull();
}

/** Every text block of the view draws with normal letter spacing, read from the rendered elements. */
async function expectNoLetterSpacing(v: HTMLElement) {
  const blocks = [v, ...v.querySelectorAll<HTMLElement>("*")].filter((el) =>
    [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim()),
  );
  await expect(blocks.length).toBeGreaterThan(8);
  for (const block of blocks) {
    await expect(["normal", "0px"], textOf(block)).toContain(getComputedStyle(block).letterSpacing);
  }
}

/**
 * The border form of focus on an input: under keyboard focus its own border is `focus.ring` on all
 * four sides, 1 px wide. `expectFocusBorderForm` reads the ring through a probe span appended to the
 * element, which an input cannot hold, so the ring is read at the input's parent.
 */
async function expectInputFocusBorder(input: HTMLInputElement) {
  const ring = resolvedColor(input.parentElement as Element, "--ds-focus-ring");
  input.focus();
  await expect(input.matches(":focus-visible")).toBe(true);
  await Promise.all(input.getAnimations().map((a) => a.finished));
  const style = getComputedStyle(input);
  for (const side of ["Top", "Right", "Bottom", "Left"] as const) {
    await expect(style[`border${side}Color`], `border ${side} is focus.ring`).toBe(ring);
    await expect(parseFloat(style[`border${side}Width`])).toBe(1);
  }
}

/** Paste a text into an input, replacing what it holds. */
async function put(input: HTMLInputElement, text: string) {
  await userEvent.click(input);
  await userEvent.clear(input);
  if (text !== "") await userEvent.paste(text);
  await waitFor(() => expect(input.value).toBe(text));
}

/**
 * The labels block holds the honesty lines of a colour decision, once each (ORV-320 design A12):
 * `business.label.byRule`, `palette.curated` only while a role value shows, `business.color.hypothesis`.
 * `business.color.familyOnly` stays in the guidebook and is not in the view.
 */
async function expectLabels(v: HTMLElement, m: Messages, curated: boolean) {
  const labels = v.querySelectorAll("[data-labels]");
  await expect(labels).toHaveLength(1);
  await expect([...(labels[0] as HTMLElement).children].map(textOf)).toEqual([
    m.business.label.byRule,
    ...(curated ? [m.business.color.palette.curated] : []),
    m.business.color.hypothesis,
  ]);
  await expect(textOf(v).split(m.business.label.byRule)).toHaveLength(2);
  await expect(textOf(v)).not.toContain(m.business.color.familyOnly);
}

/**
 * The blocks of a decision line: the field name, the value word, the reason and the rule. The
 * palette's own blocks (the strips or the lead tiles under the value, the signature set after the
 * rule, ORV-320 design A3) and the owner's colour (its control, its field or its block under the
 * divider, ORV-321 design B1 and B3) are not lines of the decision.
 */
const decisionBlocks = (field: HTMLElement) =>
  [...field.children].filter(
    (c) =>
      !c.matches(
        "[data-sample], [data-signature-set], [data-own], [data-own-row], [data-own-editor]",
      ),
  );

/** What a decision line holds: the field name, the value word, the reason and the rule. */
async function expectDecision(
  v: HTMLElement,
  m: Messages,
  key: "signature" | "neutral" | "canvas",
  value: string,
  reason: string,
  rule: string,
) {
  const field = fieldOf(v, key);
  await expect(field.children[0]?.tagName).toBe("H3");
  const blocks = decisionBlocks(field);
  await expect(blocks.map(textOf)).toEqual([
    m.business.field[key],
    value,
    reason,
    fill(m.business.decision.rule, { rule }),
  ]);
  await expect(field.querySelector("[data-value]")).toBe(blocks[1]);
  await expect(field.querySelector("[data-rule]")).toBe(blocks[3]);
}

/** One open editor with its rows, as the rows are typed. */
async function fillRows(
  v: HTMLElement,
  m: Messages,
  lineup: ReadonlyArray<{ name: string; hex: string }>,
) {
  for (const [i, entry] of lineup.entries()) {
    if (i > 0) {
      await userEvent.click(addOf(v, m) as HTMLElement);
      await waitFor(() => expect(rowsOf(v)).toHaveLength(i + 1));
      await focusedIs(inputsOf(rowsOf(v)[i] as HTMLElement)[0]);
    }
    const [name, hex] = inputsOf(rowsOf(v)[i] as HTMLElement);
    await put(name, entry.name);
    await put(hex, entry.hex);
  }
}

const hosted =
  (
    locale: Lang,
    initial: BusinessView,
    options: {
      readOnly?: boolean;
      scroll?: boolean;
      nodeId?: ExpressionNodeId;
      saved?: StoredEntry[];
    } = {},
  ) =>
  () =>
    locale === "en" ? (
      <LocaleProvider locale="en">
        <Host locale="en" initial={initial} {...options} />
      </LocaleProvider>
    ) : (
      <Host locale="th" initial={initial} {...options} />
    );

// ----- partly worked out (spec row 2) -----

/**
 * Spec row 2: Positioning agreed, a personality at point 4 and no lineup. The signature waits for the
 * competitors' colours; the greys and the background are decided, each with its reason and its rule;
 * the labels say once that fixed rules worked them out; the one control is the primary opener.
 */
async function partlyPlay(canvasElement: HTMLElement, m: Messages) {
  const v = viewOf(canvasElement);
  const node = dataOf(partly("th"));
  await expectState(v, "partly", m.business.state.partly);
  await expect(fieldKeys(v)).toEqual(["signature", "neutral", "canvas", "lineup"]);
  // No family is guessed from the personality (ORV-363 `colour-carry-2`): the signature waits for
  // the lineup. The signature's own roles wait for the lineup, and the line says how many (design A14): the
  // roles the palette lacks, 35 less the 20 of the greys and the background.
  // The owner's colour control closes the signature field, a secondary button (design B3).
  await expect(linesOf(fieldOf(v, "signature"))).toEqual([
    m.business.field.signature,
    m.business.color.waitsForLineup,
    fill(m.business.color.palette.signatureRolesOpen, { count: "15" }),
    m.business.color.own.give,
  ]);
  await expectDecision(
    v,
    m,
    "neutral",
    m.business.color.neutral.warm,
    fill(m.business.color.because.neutral, { warm: "4" }),
    "color.neutral.warm",
  );
  await expectDecision(
    v,
    m,
    "canvas",
    m.business.color.canvas.soft,
    fill(m.business.color.because.canvas, { premium: "4" }),
    node.decisions?.canvas?.rule ?? "",
  );
  await expectLabels(v, m, true);
  await expect(linesOf(fieldOf(v, "lineup"))).toEqual([
    m.business.field.lineup,
    m.business.state.empty,
  ]);
  await expect(v.querySelector("[data-marks], [data-ask]")).toBeNull();
  const buttons = buttonsOf(v);
  await expect(buttons.map(textOf)).toEqual([m.business.color.own.give, m.business.color.give]);
  await expect(buttons.map((b) => b.dataset["variant"])).toEqual(["secondary", "primary"]);
  // Row 14 of the lineup change: no lineup is stored, so the first give is the control and no change one.
  await expectNoChangeControl(v);
  const neutral = fieldOf(v, "neutral");
  const [, , reason] = decisionBlocks(neutral) as [Element, Element, HTMLElement];
  // The Thai reason's marks rise above its line: they clear the strips of the greys that sit over it.
  if (inVitest) {
    // The palette above has pushed the greys toward the fold of the test window: bring them into view.
    neutral.scrollIntoView({ block: "center" });
    await expectInkClearsAbove(reason, neutral.querySelector("[data-sample]") as HTMLElement, 2);
  }
  // The Thai reason sits whole inside the frame that clips it, through the story's own frame.
  expectNoGlyphClip(reason, canvasElement);
  expectNoGlyphClip(stateLineOf(v), canvasElement);
}

export const ColorPartly: Story = {
  render: hosted("th", partly("th")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await partlyPlay(canvasElement, th);
    await expectNoLetterSpacing(viewOf(canvasElement));
  },
};

export const ColorPartlyEnglish: Story = {
  render: hosted("en", partly("en")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await partlyPlay(canvasElement, en);
  },
};

/** The read-only arm (C14): the same fields with the same fallbacks, no button row, no failure region. */
async function readOnlyPlay(canvasElement: HTMLElement, m: Messages) {
  const v = viewOf(canvasElement);
  await expectState(v, "partly", m.business.state.partly);
  await expect(fieldKeys(v)).toEqual(["signature", "neutral", "canvas", "lineup"]);
  await expect(v.querySelector("[data-row]")).toBeNull();
  await expect(v.querySelector("[role=alert]")).toBeNull();
  await expect(buttonsOf(v)).toHaveLength(0);
}

/** Row 38's read-only view: row 13's project with a lineup stored and no control, so no change control either. */
async function readOnlyDecidedPlay(canvasElement: HTMLElement, m: Messages) {
  const v = viewOf(canvasElement);
  await expectState(v, "derived", m.business.state.derived);
  await openClosed(v);
  await expect(lineupNamesOf(v)).toEqual(STAND_IN.map((row) => row.name));
  await expectNoChangeControl(v);
  await expect(v.querySelectorAll('[data-choice="give"], [data-choice="giveOwn"]')).toHaveLength(0);
  await expect(buttonsOf(v)).toHaveLength(0);
}

export const ColorReadOnly: Story = {
  render: hosted("th", partly("th"), { readOnly: true }),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await readOnlyPlay(canvasElement, th);
  },
};

export const ColorReadOnlyEnglish: Story = {
  render: hosted("en", partly("en"), { readOnly: true }),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await readOnlyPlay(canvasElement, en);
  },
};

// ----- decided, after the person gives the lineup (spec row 3) -----

const CROWDED = {
  th: "เกือบดำ ส้ม และม่วง",
  en: "Near black, Orange, and Violet",
} as const;

/** The decided view of the stand-in lineup, in one language (spec row 3). */
async function expectDecided(v: HTMLElement, m: Messages, locale: Lang) {
  await expectState(v, "derived", m.business.state.derived);
  await expect(fieldKeys(v)).toEqual(["signature", "neutral", "canvas", "lineup", "crowded"]);
  await expectDecision(
    v,
    m,
    "signature",
    familyOf(m, "lime"),
    fill(m.business.color.because.signature, {
      expressive: "4",
      warm: "4",
      family: familyOf(m, "lime"),
    }),
    "color.signature.lime-warm",
  );
  await expectDecision(
    v,
    m,
    "neutral",
    m.business.color.neutral.warm,
    fill(m.business.color.because.neutral, { warm: "4" }),
    "color.neutral.warm",
  );
  await expect(textOf(fieldOf(v, "canvas").children[1] as HTMLElement)).toBe(
    m.business.color.canvas.soft,
  );
  await expectLabels(v, m, true);
  // The lineup as text, in the stored order: a name, then its colour, as the person gave them.
  const lineup = fieldOf(v, "lineup");
  await expect([...lineup.querySelectorAll("dt bdi")].map((b) => b.textContent)).toEqual(
    STAND_IN.map((row) => row.name),
  );
  await expect([...lineup.querySelectorAll("dd bdi")].map((b) => b.textContent)).toEqual(
    STAND_IN.map((row) => row.hex.toUpperCase()),
  );
  await expect(textOf(lineup.querySelector(":scope > p") as HTMLElement)).toBe(
    m.business.color.givenByYou,
  );
  await expect(linesOf(fieldOf(v, "crowded"))).toEqual([
    m.business.field.crowded,
    CROWDED[locale],
    m.business.color.crowdRule,
  ]);
  // Once a lineup is stored the first give is gone and the change control stays (`lineup-change-1`,
  // design D1); the owner's colour is the other control (B3), and both are secondary (D7).
  const buttons = buttonsOf(v);
  await expect(buttons.map(textOf)).toEqual([
    m.business.color.own.give,
    m.business.color.lineupChange.open,
  ]);
  await expect(buttons.map((b) => b.dataset["variant"])).toEqual(["secondary", "secondary"]);
  await expectChangeControl(v, m, "lineup");
}

/**
 * Spec row 3: Give opens the editor with one row and no Remove, focus on row 1's brand name; the
 * seven stand-in brands go in with Add a brand (focus on each new row's name); Save makes one call
 * with the checked request, and the view is then the decided colour with the lineup as text, the
 * crowded families, no control, and focus on the scroll region, scrolled to its top.
 */
async function decidedPlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  enter.mockReset();
  enter.mockResolvedValue({ ok: true });
  const v = viewOf(canvasElement);
  await userEvent.click(giveOf(v));
  await waitFor(() => expect(rowsOf(v)).toHaveLength(1));
  await focusedIs(inputsOf(rowsOf(v)[0] as HTMLElement)[0]);
  await expect(removeOf(rowsOf(v)[0] as HTMLElement)).toBeNull();
  await expect(within(v).getByRole("group", { name: m.business.question.lineup })).toBeVisible();
  await expect(textOf(v.querySelector("[data-editor]") as HTMLElement)).toContain(
    m.business.color.crowdRule,
  );
  await fillRows(v, m, STAND_IN);
  await expect(rowsOf(v)).toHaveLength(7);
  await expect(enter).toHaveBeenCalledTimes(0);
  const region = regionOf(canvasElement);
  region.scrollTop = region.scrollHeight;
  await userEvent.click(saveOf(v));
  await waitFor(() => expect(stateLineOf(v).dataset["nodeState"]).toBe("derived"));
  await expect(enter).toHaveBeenCalledTimes(1);
  await expect(enter).toHaveBeenCalledWith({
    node: "competitive-frame",
    kind: "lineup",
    payload: { lineup: STAND_IN.map((row) => ({ name: row.name, hex: row.hex.toUpperCase() })) },
  });
  await expectDecided(v, m, locale);
  await expect(v.querySelector("[data-editor]")).toBeNull();
  await focusedIs(region);
  await waitFor(() => expect(region.scrollTop).toBe(0));
}

/**
 * R1 (ORV-336, ORV-329 comment 11077): the scroll region takes focus by the Tab key and its focus
 * mark touches no glyph and no panel. Tab can leave the region scrolled (the colour views move
 * through their own controls first), so the region is brought back to its top, keeping focus, and
 * that is asserted: the top edge is then always read. R1 rework 1 (design section 9, R1-F2): the
 * 12 px inset adds no line against staging, so the text column is staging's. The harness is the
 * region's closest `.flex.flex-col`; the content wrapper is the parent of the view, and its content
 * box starts 16 px from the harness's start edge and top, and is the harness's width minus 44 wide.
 */
async function expectRegionMarkClear(canvasElement: HTMLElement) {
  const region = regionOf(canvasElement);
  await tabToRegion(region);
  region.scrollTop = 0;
  await waitFor(() => expect(region.scrollTop).toBe(0));
  await expect(document.activeElement).toBe(region);
  expectScrollMarkClear(region);
  const harness = region.closest<HTMLElement>(".flex.flex-col") as HTMLElement;
  const wrapper = (region.querySelector("[data-node]") as HTMLElement).parentElement as HTMLElement;
  const outer = harness.getBoundingClientRect();
  const box = wrapper.getBoundingClientRect();
  const wrap = getComputedStyle(wrapper);
  const px = (value: string) => parseFloat(value);
  const start = box.left + px(wrap.borderLeftWidth) + px(wrap.paddingLeft) - outer.left;
  const top = box.top + px(wrap.borderTopWidth) + px(wrap.paddingTop) - outer.top;
  const width =
    box.width -
    px(wrap.borderLeftWidth) -
    px(wrap.borderRightWidth) -
    px(wrap.paddingLeft) -
    px(wrap.paddingRight);
  await expect(
    Math.abs(start - 16),
    `the text column starts ${start.toFixed(1)} px in`,
  ).toBeLessThanOrEqual(0.5);
  await expect(
    Math.abs(top - 16),
    `the text column starts ${top.toFixed(1)} px down`,
  ).toBeLessThanOrEqual(0.5);
  await expect(
    Math.abs(width - (outer.width - 44)),
    `the text column is ${width.toFixed(1)} px wide in a harness of ${outer.width.toFixed(1)}`,
  ).toBeLessThanOrEqual(0.5);
}

export const ColorDecided: Story = {
  render: hosted("th", partly("th"), { scroll: true }),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await decidedPlay(canvasElement, th, "th");
    // The top of the view is in the scroll region's window: the state line and the first decision's
    // name and value (its palette runs on below the fold of the 560 px region, ORV-320).
    const signature = fieldOf(viewOf(canvasElement), "signature");
    expectNoGlyphClip(stateLineOf(viewOf(canvasElement)), canvasElement);
    expectNoGlyphClip(signature.querySelector("h3") as HTMLElement, canvasElement);
    expectNoGlyphClip(signature.querySelector("[data-value]") as HTMLElement, canvasElement);
    await expectRegionMarkClear(canvasElement);
  },
};

export const ColorDecidedEnglish: Story = {
  render: hosted("en", partly("en"), { scroll: true }),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await decidedPlay(canvasElement, en, "en");
    await expectRegionMarkClear(canvasElement);
  },
};

// ----- a lineup that cannot be saved (spec row 4) -----

/** One alert line under exactly one field, naming it invalid, with focus on it. */
async function expectOneProblem(v: HTMLElement, input: HTMLInputElement, line: string) {
  await waitFor(() => expect(errorsOf(v)).toHaveLength(1));
  await expect(textOf(errorsOf(v)[0] as HTMLElement)).toBe(line);
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await focusedIs(input);
  await expect(v.querySelectorAll('[aria-invalid="true"]')).toHaveLength(1);
  await expect(enter).toHaveBeenCalledTimes(0);
}

/** Every row's head is 40 high, with a Remove button or without one. */
async function expectRowHeads(v: HTMLElement) {
  for (const head of v.querySelectorAll<HTMLElement>("[data-row-head]")) {
    await expect(Math.abs(head.getBoundingClientRect().height - 40)).toBeLessThanOrEqual(0.5);
  }
}

/**
 * Spec row 4: each save of the row's inputs shows exactly one line, the first problem in the
 * design's order, under its own field with focus on it, and makes no call; typing in that field
 * takes the line away. A rate limited answer keeps every row; a double press makes one call, and
 * Cancel, Add a brand and Remove are inert meanwhile. At twenty rows Add a brand gives way to its
 * limit line; removing one brings it back. Cancel goes back to the opener.
 */
async function invalidPlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  enter.mockReset();
  const v = viewOf(canvasElement);
  await userEvent.click(giveOf(v));
  await waitFor(() => expect(rowsOf(v)).toHaveLength(1));
  await expectRowHeads(v);
  const [name1, hex1] = inputsOf(rowsOf(v)[0] as HTMLElement);

  // Nothing given: the lineup is required, under the first row's brand name.
  await userEvent.click(saveOf(v));
  await expectOneProblem(v, name1, m.business.color.lineupRequired);

  // A name with no colour: the row is incomplete, under the colour.
  await put(name1, "Brand A");
  await expect(errorsOf(v)).toHaveLength(0);
  await userEvent.click(saveOf(v));
  await expectOneProblem(v, hex1, m.business.color.rowIncomplete);

  // Typing in the field that holds the line takes it away; a colour not in the form is the next line.
  await userEvent.click(hex1);
  await userEvent.paste("red");
  await expect(errorsOf(v)).toHaveLength(0);
  await userEvent.click(saveOf(v));
  await expectOneProblem(v, hex1, m.business.color.hexInvalid);
  await put(hex1, "#5B3FD9");

  // The same brand twice: the line is under the later row's name.
  await userEvent.click(addOf(v, m) as HTMLElement);
  await waitFor(() => expect(rowsOf(v)).toHaveLength(2));
  const [name2, hex2] = inputsOf(rowsOf(v)[1] as HTMLElement);
  await focusedIs(name2);
  await put(name2, "Brand A");
  await put(hex2, "#00C8E0");
  await userEvent.click(saveOf(v));
  await expectOneProblem(v, name2, m.business.color.nameRepeated);

  // A name past 60 characters: the bound, under the name.
  await put(name2, "x".repeat(61));
  await userEvent.click(saveOf(v));
  await expectOneProblem(v, name2, fill(m.business.intake.tooLong, { max: "60" }));
  await userEvent.click(name2);
  await userEvent.keyboard("{Backspace}");
  await expect(errorsOf(v)).toHaveLength(0);
  await put(name2, "Brand B");
  await expect(enter).toHaveBeenCalledTimes(0);
  await expectRowHeads(v);

  // A rate limited answer, and a double press: one call, Save inert and named, everything else inert.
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
  await expect(cancelOf(v)).toHaveAttribute("aria-disabled", "true");
  await expect(addOf(v, m)).toHaveAttribute("aria-disabled", "true");
  for (const row of rowsOf(v)) {
    await expect(removeOf(row)).toHaveAttribute("aria-disabled", "true");
  }
  await userEvent.click(cancelOf(v));
  await userEvent.click(addOf(v, m) as HTMLElement);
  await expect(rowsOf(v)).toHaveLength(2);
  release({ ok: false, failure: RATE_LIMITED[locale] });
  await waitFor(() => expect(textOf(failureRegionOf(v))).toContain(RATE_LIMITED[locale]));
  await expect(cancelOf(v)).not.toHaveAttribute("aria-disabled");
  await expect([name1.value, hex1.value, name2.value, hex2.value]).toEqual([
    "Brand A",
    "#5B3FD9",
    "Brand B",
    "#00C8E0",
  ]);
  await expect(saveOf(v)).not.toHaveAttribute("aria-disabled");
  expectSameHeight(saveOf(v), cancelOf(v));
  await expect(enter).toHaveBeenCalledTimes(1);

  // Twenty rows: Add a brand gives way to its limit line, once; removing a row brings it back.
  while (rowsOf(v).length < 20) {
    await userEvent.click(addOf(v, m) as HTMLElement);
  }
  await waitFor(() => expect(rowsOf(v)).toHaveLength(20));
  await expect(addOf(v, m)).toBeNull();
  await expect(textOf(v.querySelector("[data-add]") as HTMLElement)).toBe(
    m.business.color.lineupMax,
  );
  await expect(v.querySelectorAll("[data-add] [role=status]")).toHaveLength(1);
  await expectRowHeads(v);
  const fifth = rowsOf(v)[4] as HTMLElement;
  await userEvent.click(removeOf(fifth) as HTMLElement);
  await waitFor(() => expect(rowsOf(v)).toHaveLength(19));
  await expect(addOf(v, m)).not.toBeNull();
  await focusedIs(inputsOf(rowsOf(v)[4] as HTMLElement)[0]);
  // The row numbers close up: "Brand 1" to "Brand 19".
  await expect(
    rowsOf(v).map((row) => textOf(row.querySelector("[data-row-head] p") as HTMLElement)),
  ).toEqual(Array.from({ length: 19 }, (_, i) => fill(m.business.color.row, { n: i + 1 })));

  // Cancel saves nothing, returns focus to the opener, and the next editor opens with one empty row.
  await userEvent.click(cancelOf(v));
  await waitFor(() => expect(v.querySelector("[data-editor]")).toBeNull());
  await focusedIs(giveOf(v));
  await expect(enter).toHaveBeenCalledTimes(1);
  await userEvent.click(giveOf(v));
  await waitFor(() => expect(rowsOf(v)).toHaveLength(1));
  await expect(inputsOf(rowsOf(v)[0] as HTMLElement).map((i) => i.value)).toEqual(["", ""]);
}

export const ColorLineupInvalid: Story = {
  render: hosted("th", partly("th")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await invalidPlay(canvasElement, th, "th");
  },
};

export const ColorLineupInvalidEnglish: Story = {
  render: hosted("en", partly("en")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await invalidPlay(canvasElement, en, "en");
  },
};

// ----- the fallback and both candidates crowded (spec rows 5 and 6) -----

/** Spec row 5: lime is crowded among the colours given, so cyan is the signature, by the fallback reason. */
async function fallbackPlay(canvasElement: HTMLElement, m: Messages) {
  const v = viewOf(canvasElement);
  const node = dataOf(fallback("th"));
  await expectState(v, "derived", m.business.state.derived);
  await expectDecision(
    v,
    m,
    "signature",
    familyOf(m, "cyan"),
    fill(m.business.color.because.fallback, {
      expressive: "4",
      warm: "4",
      preferred: familyOf(m, "lime"),
      family: familyOf(m, "cyan"),
    }),
    node.decisions?.signature?.rule ?? "",
  );
  await expect(fieldOf(v, "crowded").textContent).toContain(familyOf(m, "lime"));
  expectNoGlyphClip(fieldOf(v, "signature"), canvasElement);
}

export const ColorFallback: Story = {
  render: hosted("th", fallback("th")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await fallbackPlay(canvasElement, th);
  },
};

export const ColorFallbackEnglish: Story = {
  render: hosted("en", fallback("en")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await fallbackPlay(canvasElement, en);
  },
};

/**
 * Spec row 23, second case (design B6): the signature field reads the heading, `bothCrowded` with
 * its two families, `bothCrowdedNext`, then `own.give` as the one primary button; no crowded
 * candidate is offered, so no radio and no other button. The editor opens in place with focus in the
 * input and Cancel brings focus back to `own.give`. Checks open: E1 and E5 did not run.
 */
async function bothCrowdedPlay(canvasElement: HTMLElement, m: Messages) {
  const c = m.business.color;
  const v = viewOf(canvasElement);
  const sig = fieldOf(v, "signature");
  await expect(linesOf(sig)).toEqual([
    m.business.field.signature,
    fill(c.bothCrowded, { first: familyOf(m, "lime"), second: familyOf(m, "cyan") }),
    c.bothCrowdedNext,
    c.own.give,
  ]);
  // One primary, `own.give`, in the signature field; the change control is a secondary under the list (D7).
  const choices = v.querySelectorAll<HTMLElement>("[data-choice]");
  await expect(choices).toHaveLength(2);
  const primaries = buttonsOf(v).filter((b) => b.dataset["variant"] === "primary");
  await expect(primaries.map(textOf)).toEqual([c.own.give]);
  await expect(primaries[0]?.closest("[data-field]")).toBe(sig);
  await expect(buttonsOf(v).map(textOf)).toEqual([c.own.give, c.lineupChange.open]);
  await expectChangeControl(v, m, "lineup");
  await expect(v.querySelectorAll('input[type="radio"], [role="radio"]')).toHaveLength(0);
  await expect(sig.querySelector("[data-swatch], [data-strips], [data-signature-lead]")).toBeNull();
  // The three decisions: signature open, greys and background decided with their strips.
  for (const key of ["neutral", "canvas"] as const) {
    await expect(fieldOf(v, key).querySelectorAll("[data-strips]")).toHaveLength(1);
  }
  const checks = panelOf(v, "checks");
  await expect(triggerOf(checks)).toHaveAttribute("aria-expanded", "true");
  for (const id of ["E1", "E5"]) {
    await expect(textOf(checkLinesOf(checkOf(v, id))[0] as HTMLElement), id).toBe(
      fill(c.checks.notRun, { why: c.checks.notRunNoSignature }),
    );
  }
  await expectLabels(v, m, true);

  enter.mockReset();
  await userEvent.click(ownGiveOf(v));
  await waitFor(() => expect(ownEditorOf(v)).not.toBeNull());
  await focusedIs(ownInputOf(v));
  await expect(ownGiveOf(v)).toBeNull();
  await userEvent.click(ownCancelOf(v));
  await waitFor(() => expect(ownEditorOf(v)).toBeNull());
  await focusedIs(ownGiveOf(v));
  await expect(enter).toHaveBeenCalledTimes(0);
  expectNoGlyphClip(sig, canvasElement);
}

export const ColorBothCrowded: Story = {
  name: "Colour when both candidates are crowded",
  render: hosted("th", bothCrowded("th")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await bothCrowdedPlay(canvasElement, th);
  },
};

export const ColorBothCrowdedEnglish: Story = {
  name: "Colour when both candidates are crowded, English",
  render: hosted("en", bothCrowded("en")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await bothCrowdedPlay(canvasElement, en);
  },
};

// ----- waiting and asking (spec row 7) -----

const inLocale = (locale: Lang, children: ReactNode) =>
  locale === "en" ? <LocaleProvider locale="en">{children}</LocaleProvider> : <>{children}</>;

const waitsCases = (locale: Lang): ReadonlyArray<[string, BusinessView]> => [
  ["asks-personality", asksPersonality(locale)],
  ["waits-personality", waitsForPersonality(locale)],
  ["waits-positioning", waitsForPositioning(locale)],
];

/** Design F5: every stacked case has a case label of its own, a plain line over its frame. */
async function expectCaseLabels(canvasElement: HTMLElement, names: readonly string[]) {
  const labels = names.map((name) =>
    textOf(canvasElement.querySelector(`[data-case="${name}"] > [data-case-label]`) as HTMLElement),
  );
  await expect(labels.every((l) => l.length > 0)).toBe(true);
  await expect(new Set(labels).size).toBe(names.length);
}

/**
 * Spec row 7: with a skipped personality the rules ask for it (the ask line, no labels); with none
 * given Colour waits for Brand personality; with no Positioning choice it waits for Positioning.
 * Each says what it needs in words, decides nothing and keeps one primary button.
 */
async function waitsPlay(canvasElement: HTMLElement, m: Messages) {
  const at = (name: string) =>
    viewOf(canvasElement.querySelector(`[data-case="${name}"]`) as HTMLElement);
  await expectCaseLabels(canvasElement, [
    "asks-personality",
    "waits-personality",
    "waits-positioning",
  ]);
  const asks = at("asks-personality");
  await expectState(asks, "needsAnswer", m.business.state.needsAnswer);
  await expect(textOf(asks.querySelector("[data-ask]") as HTMLElement)).toBe(
    m.business.color.needsPersonality,
  );
  await expect(linesOf(fieldOf(asks, "signature"))).toEqual([
    m.business.field.signature,
    m.business.color.waitsForLineup,
  ]);
  for (const [name, waitsFor] of [
    ["waits-personality", nodeTitle(m, "identity-frame")],
    ["waits-positioning", nodeTitle(m, "positioning")],
  ] as const) {
    const v = at(name);
    await expectState(v, "waiting", fill(m.business.state.waiting, { nodes: waitsFor }));
    await expect(v.querySelector("[data-ask]")).toBeNull();
    for (const key of ["signature", "neutral", "canvas", "lineup"]) {
      await expect(linesOf(fieldOf(v, key))).toEqual([
        m.business.field[key as "signature"],
        m.business.state.empty,
      ]);
    }
  }
  for (const name of ["asks-personality", "waits-personality", "waits-positioning"]) {
    const v = at(name);
    await expect(v.querySelector("[data-labels]")).toBeNull();
    await expect(v.querySelector("[data-value]")).toBeNull();
    await expect(buttonsOf(v).map(textOf)).toEqual([m.business.color.give]);
    await expect(buttonsOf(v)[0]?.dataset["variant"]).toBe("primary");
  }
}

export const ColorWaits: Story = {
  render: () =>
    inLocale("th", <LabelledCases locale="th" cases={waitsCases("th")} nodeId="color" />),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await waitsPlay(canvasElement, th);
  },
};

export const ColorWaitsEnglish: Story = {
  render: () =>
    inLocale("en", <LabelledCases locale="en" cases={waitsCases("en")} nodeId="color" />),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await waitsPlay(canvasElement, en);
  },
};

// ----- marks (spec row 8) -----

const marksCases = (locale: Lang): ReadonlyArray<[string, BusinessView]> => [
  ["skipped-positioning", provisional(locale)],
  ["unchecked", unchecked(locale)],
  ["skipped-positioning-partly", provisionalPartly(locale)],
];

/**
 * Spec row 8: a decided colour that rests on a skipped Positioning says so in two lines under the
 * state line, 4 apart; one that was not checked against Positioning says that in one line; a partly
 * worked out colour carries the provisional pair too. The decisions are the same with or without a mark.
 */
async function marksPlay(canvasElement: HTMLElement, m: Messages) {
  const at = (name: string) =>
    viewOf(canvasElement.querySelector(`[data-case="${name}"]`) as HTMLElement);
  await expectCaseLabels(canvasElement, [
    "skipped-positioning",
    "unchecked",
    "skipped-positioning-partly",
  ]);
  const positioning = nodeTitle(m, "positioning");
  for (const name of ["skipped-positioning", "skipped-positioning-partly"]) {
    const v = at(name);
    await expectState(
      v,
      name === "skipped-positioning" ? "derived" : "partly",
      name === "skipped-positioning" ? m.business.state.derived : m.business.state.partly,
    );
    await expect(v.querySelectorAll("[data-marks]")).toHaveLength(1);
    const marks = v.querySelector<HTMLElement>('[data-marks="provisional"]') as HTMLElement;
    await expect(marks.closest("[data-head]")).toBe(v.querySelector("[data-head]"));
    const lines = [...marks.children] as HTMLElement[];
    await expect(lines.map(textOf)).toEqual([
      m.strategy.provisional,
      fill(m.business.marks.restsOn, { nodes: positioning }),
    ]);
    const gap =
      (lines[1] as HTMLElement).getBoundingClientRect().top -
      (lines[0] as HTMLElement).getBoundingClientRect().bottom;
    await expect(Math.abs(gap - 4)).toBeLessThanOrEqual(0.5);
    await expect(
      Math.abs(marks.getBoundingClientRect().left - stateLineOf(v).getBoundingClientRect().left),
    ).toBeLessThanOrEqual(0.5);
  }
  const first = at("skipped-positioning");
  await expect(
    textOf(fieldOf(first, "signature").querySelector("[data-value]") as HTMLElement),
  ).toBe(familyOf(m, "lime"));
  await expect(buttonsOf(first).map(textOf)).toEqual([
    m.business.color.own.give,
    m.business.color.lineupChange.open,
  ]);
  await expectChangeControl(first, m, "lineup");
  await expect(buttonsOf(at("skipped-positioning-partly")).map(textOf)).toEqual([
    m.business.color.own.give,
    m.business.color.give,
  ]);

  const second = at("unchecked");
  await expectState(second, "derived", m.business.state.derived);
  await expect(second.querySelectorAll("[data-marks]")).toHaveLength(1);
  await expect(textOf(second.querySelector('[data-marks="unchecked"]') as HTMLElement)).toBe(
    fill(m.business.marks.unchecked, { nodes: positioning }),
  );
  await expect(
    textOf(fieldOf(second, "signature").querySelector("[data-value]") as HTMLElement),
  ).toBe(familyOf(m, "lime"));
}

export const ColorMarks: Story = {
  render: () =>
    inLocale("th", <LabelledCases locale="th" cases={marksCases("th")} nodeId="color" />),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await marksPlay(canvasElement, th);
  },
};

export const ColorMarksEnglish: Story = {
  render: () =>
    inLocale("en", <LabelledCases locale="en" cases={marksCases("en")} nodeId="color" />),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await marksPlay(canvasElement, en);
  },
};

// ----- markup as text (spec row 11) -----

/**
 * Spec row 11: a competitor's name that is markup is text in a `bdi`, never an image, a link or a
 * tag, in the saved view and in the editor's row button name, and no colour is drawn from a value
 * the person typed: the only inline style of the view is a curated palette colour on its own swatch
 * or strip segment (ORV-320, `colour-swatch-1`), and the competitor's own hex is never one of them.
 */
async function untrustedPlay(canvasElement: HTMLElement, m: Messages) {
  enter.mockReset();
  const saved = viewOf(canvasElement.querySelector('[data-case="saved"]') as HTMLElement);
  const names = [...saved.querySelectorAll("dt bdi")];
  await expect(names[0]?.textContent).toBe(HOSTILE_COMPETITOR);
  await expect(names[0]?.children).toHaveLength(0);
  // The panels' chevrons are the view's only icons; links, images and scripts there are none.
  await expect(saved.querySelectorAll("a, img, script, b")).toHaveLength(0);
  await expect(saved.querySelectorAll("svg:not(.ds-collapsible__trigger svg)")).toHaveLength(0);
  // The only inline style is a curated palette colour on its own swatch or strip segment
  // (`colour-swatch-1`): never on a competitor's name or colour, and never from what the person typed.
  await expect(
    saved.querySelectorAll("[style]:not([data-swatch], [data-segment], .ds-collapsible__content)"),
  ).toHaveLength(0);
  await expect(
    saved.querySelectorAll("[data-lineup] [style], [data-field=crowded] [style]"),
  ).toHaveLength(0);
  // The first competitor's colour is #5B3FD9, as typed: no swatch or segment is filled with it.
  await expect(saved.querySelector('[style*="rgb(91, 63, 217)"]')).toBeNull();
  await expect(canvasElement.querySelector("img[src='x']")).toBeNull();

  const editing = viewOf(canvasElement.querySelector('[data-case="editing"]') as HTMLElement);
  await userEvent.click(giveOf(editing));
  await waitFor(() => expect(rowsOf(editing)).toHaveLength(1));
  await userEvent.click(addOf(editing, m) as HTMLElement);
  await waitFor(() => expect(rowsOf(editing)).toHaveLength(2));
  await put(inputsOf(rowsOf(editing)[0] as HTMLElement)[0], HOSTILE_COMPETITOR);
  const remove = removeOf(rowsOf(editing)[0] as HTMLElement) as HTMLElement;
  await expect(remove).toHaveAccessibleName(
    fill(m.business.color.remove, { name: HOSTILE_COMPETITOR }),
  );
  await expect(editing.querySelectorAll("a, img, script, b")).toHaveLength(0);
  await expect(canvasElement.querySelector("img[src='x']")).toBeNull();
  await expect(editing.querySelector("[title]")).toBeNull();

  // Spec row 35: a working name that is markup is the literal text of the length line's `bdi`, on a
  // line that keeps its white space, never an image, a link, a script or a tag.
  const logo = viewOf(
    canvasElement.querySelector('[data-case="name"]') as HTMLElement,
    "logo-type",
  );
  const line = logo.querySelector<HTMLElement>("[data-name-length]") as HTMLElement;
  const name = line.querySelector("bdi") as HTMLElement;
  await expect(name.textContent).toBe(HOSTILE_NAME);
  await expect(name.children).toHaveLength(0);
  await expect(line.querySelectorAll("bdi")).toHaveLength(1);
  await expect(getComputedStyle(line).whiteSpace).toBe("pre-wrap");
  await expect(textOf(line)).toBe(
    fill(m.business.logoType.nameLength, { name: HOSTILE_NAME, n: 26, max: 12 }),
  );
  await expect(logo.querySelectorAll("a, img, script, b, svg, [style], [title]")).toHaveLength(0);
  await expect(canvasElement.querySelector("img[src='x']")).toBeNull();
  await expect(enter).toHaveBeenCalledTimes(0);
}

function UntrustedCases({ locale }: { locale: Lang }) {
  return (
    <LabelledCases
      locale={locale}
      nodeId="color"
      cases={[
        ["saved", hostile(locale)],
        ["editing", partly(locale)],
        ["name", logoTypeHostile(locale), "logo-type"],
      ]}
    />
  );
}

export const ExpressionUntrustedText: Story = {
  render: () => inLocale("th", <UntrustedCases locale="th" />),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await untrustedPlay(canvasElement, th);
  },
};

export const ExpressionUntrustedTextEnglish: Story = {
  render: () => inLocale("en", <UntrustedCases locale="en" />),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await untrustedPlay(canvasElement, en);
  },
};

// ----- one project, the other language (spec row 13) -----

/**
 * The header's language switch, as a story needs it: one decided colour held by one mounted view,
 * and a control outside the view that changes the locale above it. The view is never keyed on the
 * locale, so a remount would show as a new element.
 */
function SwitchHost({ from }: { from: Lang }) {
  const [locale, setLocale] = useState<Lang>(from);
  const next: Lang = locale === "th" ? "en" : "th";
  return (
    <LocaleProvider locale={locale}>
      <button type="button" data-switch-locale={next} onClick={() => setLocale(next)}>
        {next.toUpperCase()}
      </button>
      <Host locale={locale} initial={decided(from)} heading />
    </LocaleProvider>
  );
}

/**
 * Spec row 13: one decided colour on one mounted view, shown in the first language and then in the
 * other with no remount: the title, the labels, the family words, the reasons, the state line and the
 * crowded families come from the other catalog, the names and colours stay exactly as typed, no
 * call is made, and the Thai text of the view, on either side of the switch, has no letter spacing.
 */
async function switchPlay(canvasElement: HTMLElement, from: Lang) {
  enter.mockReset();
  const first = from === "th" ? th : en;
  const second = from === "th" ? en : th;
  const v = viewOf(canvasElement);
  const signature = fieldOf(v, "signature");
  const lineupList = v.querySelector("[data-lineup]");
  await expect(
    within(v).getByRole("heading", { level: 2, name: nodeTitle(first, "color") }),
  ).toBeVisible();
  await expectDecided(v, first, from);
  if (from === "th") await expectNoLetterSpacing(v);
  await userEvent.click(canvasElement.querySelector("[data-switch-locale]") as HTMLElement);
  await waitFor(() => expect(textOf(stateLineOf(v))).toBe(second.business.state.derived));
  await expect(viewOf(canvasElement)).toBe(v);
  await expect(fieldOf(v, "signature")).toBe(signature);
  await expect(v.querySelector("[data-lineup]")).toBe(lineupList);
  await expect(
    within(v).getByRole("heading", { level: 2, name: nodeTitle(second, "color") }),
  ).toBeVisible();
  await expectDecided(v, second, from === "th" ? "en" : "th");
  if (from === "en") await expectNoLetterSpacing(v);
  await expect(enter).toHaveBeenCalledTimes(0);
}

export const ColorSwitchToEnglish: Story = {
  render: () => <SwitchHost from="th" />,
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await switchPlay(canvasElement, "th");
  },
};

export const ColorSwitchToThai: Story = {
  render: () => <SwitchHost from="en" />,
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await switchPlay(canvasElement, "en");
  },
};

// ----- narrow (spec row 14) -----

const narrowHost =
  (
    locale: Lang,
    initial: BusinessView,
    mode: "light" | "dark",
    width: keyof typeof PHONE_FRAME = 360,
  ) =>
  () => {
    const host = <Host locale={locale} initial={initial} narrow width={width} />;
    return (
      <Under profile="neutral" mode={mode}>
        {inLocale(locale, host)}
      </Under>
    );
  };

/**
 * The left edge of a Panel's or a Row's content: its box, its border and its start padding. A field
 * is a Panel (a recess with padding) since round 3, and a record in it is a Row tile, so the lines
 * inside start here and not at the state line's edge. Written here and not imported: the same
 * helper lives in the other story files.
 */
const contentEdge = (panel: HTMLElement) => {
  const style = getComputedStyle(panel);
  return (
    panel.getBoundingClientRect().left +
    parseFloat(style.borderInlineStartWidth) +
    parseFloat(style.paddingInlineStart)
  );
};

/**
 * Where a block starts at 360 (design R3-F): a Panel itself on the state line's edge (`left`), a
 * Row tile or a line on the content edge of the Panel it sits in, and the title of a Row on the
 * Row's own content edge. The nearest Panel or Row above the block (not the block itself) is read.
 */
const startEdgeOf = (block: HTMLElement, left: number) => {
  const holder = block.parentElement?.closest<HTMLElement>(".ds-panel, .ds-row") ?? null;
  return holder === null ? left : contentEdge(holder);
};

/** Every block of the view starts at its edge (the state line's, or its Panel's content edge), at 360. */
async function expectOneStartEdge(v: HTMLElement) {
  const left = stateLineOf(v).getBoundingClientRect().left;
  for (const block of v.querySelectorAll<HTMLElement>(
    "[data-head] > p, [data-field] > h3, [data-field] > p, [data-field] dt, [data-field] .ds-row, [data-labels] > p, [data-editor] > div > p, [data-row] > button:first-child, [data-choice=image], [data-lineup-thin], [data-gate], [data-checks], [data-roles], [data-strips], [data-signature-lead] > div:first-child, [data-second-colour], [data-own], [data-own] > p, [data-own-sample] > :first-child, [data-both-crowded-next], [data-change], [data-change-note]",
  )) {
    await expect(
      Math.abs(block.getBoundingClientRect().left - startEdgeOf(block, left)),
      textOf(block),
    ).toBeLessThanOrEqual(0.5);
  }
}

/**
 * Spec row 14 at 360: the editor with twenty rows of 60 Thai characters with no space fits the
 * column and keeps its Tab order (per row Remove, brand name, colour, the image control; then Add a brand, Save,
 * Cancel), each stop with the border form of focus; the saved lineup wraps inside the column, every
 * name whole, with the start edge of the head and no Thai text clipped.
 */
async function narrowPlay(canvasElement: HTMLElement, m: Messages) {
  enter.mockReset();
  enter.mockResolvedValue({ ok: true });
  const v = viewOf(canvasElement);
  await expectFitsAt360(canvasElement);
  await expectOneStartEdge(v);
  await userEvent.click(giveOf(v));
  await waitFor(() => expect(rowsOf(v)).toHaveLength(1));
  await expectFitsAt360(canvasElement);
  await expectOneStartEdge(v);

  // The Tab order over three rows.
  await userEvent.click(addOf(v, m) as HTMLElement);
  await userEvent.click(addOf(v, m) as HTMLElement);
  await waitFor(() => expect(rowsOf(v)).toHaveLength(3));
  const order: HTMLElement[] = [
    ...rowsOf(v).flatMap((row) => [
      removeOf(row) as HTMLElement,
      ...inputsOf(row),
      // The image button's one stop closes the row (ORV-338 design C7).
      imageButtonOf(row),
    ]),
    within(v).getByRole("button", { name: m.business.color.add }),
    saveOf(v),
    cancelOf(v),
  ];
  (order[0] as HTMLElement).focus();
  await focusedIs(order[0] as HTMLElement);
  for (const stop of order.slice(1)) {
    await userEvent.tab();
    await focusedIs(stop);
    await expect(stop.matches(":focus-visible")).toBe(true);
  }
  await expectFocusBorderForm(saveOf(v));
  await expectFocusBorderForm(removeOf(rowsOf(v)[1] as HTMLElement) as HTMLElement);
  await expectInputFocusBorder(inputsOf(rowsOf(v)[0] as HTMLElement)[0]);

  // Twenty rows of 60 Thai characters with no space.
  await put(inputsOf(rowsOf(v)[0] as HTMLElement)[0], (NARROW_LINEUP[0] as { name: string }).name);
  await put(inputsOf(rowsOf(v)[0] as HTMLElement)[1], (NARROW_LINEUP[0] as { hex: string }).hex);
  await put(inputsOf(rowsOf(v)[1] as HTMLElement)[0], (NARROW_LINEUP[1] as { name: string }).name);
  await put(inputsOf(rowsOf(v)[1] as HTMLElement)[1], (NARROW_LINEUP[1] as { hex: string }).hex);
  await put(inputsOf(rowsOf(v)[2] as HTMLElement)[0], (NARROW_LINEUP[2] as { name: string }).name);
  await put(inputsOf(rowsOf(v)[2] as HTMLElement)[1], (NARROW_LINEUP[2] as { hex: string }).hex);
  for (const [i, entry] of NARROW_LINEUP.entries()) {
    if (i < 3) continue;
    await userEvent.click(addOf(v, m) as HTMLElement);
    await waitFor(() => expect(rowsOf(v)).toHaveLength(i + 1));
    const [name, hex] = inputsOf(rowsOf(v)[i] as HTMLElement);
    await put(name, entry.name);
    await put(hex, entry.hex);
  }
  await expect(rowsOf(v)).toHaveLength(20);
  await expectFitsAt360(canvasElement);
  await expectRowHeads(v);
  await expect(addOf(v, m)).toBeNull();
  // A long name stays on one line inside its input, which scrolls its own text (design 5.3).
  for (const row of rowsOf(v)) {
    const [name] = inputsOf(row);
    await expect(name.scrollWidth).toBeGreaterThan(name.clientWidth);
  }
  expectNoGlyphClip(rowsOf(v)[0] as HTMLElement, canvasElement);

  await userEvent.click(saveOf(v));
  await waitFor(() => expect(stateLineOf(v).dataset["nodeState"]).toBe("derived"));
  await expect(enter).toHaveBeenCalledTimes(1);
  await expectFitsAt360(canvasElement);
  await expectOneStartEdge(v);
  const names = [...v.querySelectorAll("dt bdi")];
  await expect(names).toHaveLength(20);
  for (const [i, bdi] of names.entries()) {
    await expect(bdi.textContent).toBe((NARROW_LINEUP[i] as { name: string }).name);
    await expect(bdi).toBeVisible();
  }
  expectNoGlyphClip(fieldOf(v, "lineup"), canvasElement);
}

export const ColorNarrow: Story = {
  render: narrowHost("th", partly("th"), "light"),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await narrowPlay(canvasElement, th);
  },
};

export const ColorNarrowDark: Story = {
  render: narrowHost("th", partly("th"), "dark"),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await narrowPlay(canvasElement, th);
  },
};

/** English at 360: the longest lines of the editor, a problem under a colour field, and the decided view. */
export const ColorNarrowEnglish: Story = {
  render: narrowHost("en", partly("en"), "light"),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    enter.mockReset();
    enter.mockResolvedValue({ ok: true });
    const v = viewOf(canvasElement);
    await expectFitsAt360(canvasElement);
    await userEvent.click(giveOf(v));
    await waitFor(() => expect(rowsOf(v)).toHaveLength(1));
    await put(inputsOf(rowsOf(v)[0] as HTMLElement)[0], "Brand A");
    await userEvent.click(saveOf(v));
    await waitFor(() => expect(errorsOf(v)).toHaveLength(1));
    await expect(textOf(errorsOf(v)[0] as HTMLElement)).toBe(en.business.color.rowIncomplete);
    await expectFitsAt360(canvasElement);
    await put(inputsOf(rowsOf(v)[0] as HTMLElement)[1], "red");
    await userEvent.click(saveOf(v));
    await waitFor(() =>
      expect(textOf(errorsOf(v)[0] as HTMLElement)).toBe(en.business.color.hexInvalid),
    );
    await expectFitsAt360(canvasElement);
    await expectOneStartEdge(v);
    await expect(enter).toHaveBeenCalledTimes(0);
  },
};

// ======================================================================================
// The palette on the view (ORV-320, slice 2 of ORV-314; rows 13 to 16 and 18; design A1 to A19)
// ======================================================================================

const MODES = ["light", "dark"] as const;

/** A hex as the rendered style gives it: `rgb(r, g, b)`. */
const rgbOf = (hex: string) => {
  const [r, g, b] = hexToRgb(hex);
  return `rgb(${r}, ${g}, ${b})`;
};
const panelOf = (v: HTMLElement, which: "checks" | "roles") =>
  v.querySelector<HTMLElement>(`[data-${which}]`) as HTMLElement;
const triggerOf = (panel: HTMLElement) =>
  panel.querySelector<HTMLElement>(".ds-collapsible__trigger") as HTMLElement;
const checkOf = (v: HTMLElement, id: string) =>
  v.querySelector<HTMLElement>(`[data-check="${id}"]`) as HTMLElement;
const nameOf = (v: HTMLElement, id: string) =>
  checkOf(v, id).querySelector<HTMLElement>("[data-check-name]") as HTMLElement;
const roleOf = (node: Color, path: string) => {
  const role = node.roles[path];
  if (role === undefined) throw new Error(`the palette holds no role ${path}`);
  return role;
};
/** A text with the words read only to assistive technology left out. */
const plain = (el: Element) => {
  const copy = el.cloneNode(true) as HTMLElement;
  for (const hidden of copy.querySelectorAll(".sr-only")) hidden.remove();
  return textOf(copy).trim();
};
/**
 * The lines of a check after its name. A check is a Row since round 3: the name is its title and
 * its meta holds one column with the result (a danger badge or a word) and then each failure line.
 */
const checkLinesOf = (item: HTMLElement) =>
  [...(item.querySelector(".ds-row__meta > div") as HTMLElement).children] as HTMLElement[];
const bgOf = (el: Element) => getComputedStyle(el).backgroundColor;
const segmentsOf = (el: Element, mode: "light" | "dark") =>
  el.querySelectorAll<HTMLElement>(`[data-strip="${mode}"] [data-segment]`);
async function expectBefore(first: Element, second: Element, what: string) {
  await expect(
    Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING),
    what,
  ).toBe(true);
}

/** The names of the seven checks as the catalog gives them; E7 and E8 carry how many pairs they judged. */
const checkNameOf = (m: Messages, id: string, judged: number) => {
  const c = m.business.color.checks;
  const names: Record<string, string> = {
    E1: c.E1,
    E2: c.E2,
    E3: c.E3,
    E4: c.E4,
    E5: c.E5,
    E7: c.E7.replace("{judged}", String(judged)),
    E8: c.E8.replace("{judged}", String(judged)),
  };
  return names[id] as string;
};

/**
 * Row 13, first look, together (design A1, A3, A4, A8, A17 to A19): the checks with their verdict
 * and closed, the signature colour first and largest in light and dark with its hex, the reason and
 * the rule under it, the second-colour line and the six labelled groups, the greys and the
 * background as strips, the honesty lines, and the roles panel closed.
 */
async function expectPaletteFirstLook(v: HTMLElement, m: Messages, node: Color) {
  const c = m.business.color;
  await expect(fieldKeys(v)).toEqual(["signature", "neutral", "canvas", "lineup", "crowded"]);
  const checks = panelOf(v, "checks");
  const rolesPanel = panelOf(v, "roles");
  const sig = fieldOf(v, "signature");
  await expectBefore(checks, sig, "the checks come before the signature");
  await expectBefore(fieldOf(v, "canvas"), rolesPanel, "the roles come after the background");
  await expectBefore(
    rolesPanel,
    v.querySelector("[data-labels]") as HTMLElement,
    "then the labels",
  );

  // The checks: the verdict at first look, the seven names one press away.
  await expect(textOf(triggerOf(checks))).toBe(c.checks.title);
  await expect(triggerOf(checks)).toHaveAttribute("aria-expanded", "false");
  const verdict = checks.querySelector("[data-verdict]") as HTMLElement;
  await expect(textOf(verdict)).toBe(c.checks.pass);
  await expect(verdict.querySelector('.ds-badge[data-variant="success"]')).not.toBeNull();
  await expect(checks.querySelectorAll("[data-check]")).toHaveLength(0);
  await expect(textOf(triggerOf(rolesPanel))).toBe(c.palette.title);
  await expect(triggerOf(rolesPanel)).toHaveAttribute("aria-expanded", "false");
  await expect(rolesPanel.querySelectorAll("[data-role]")).toHaveLength(0);

  // The signature decision: value word, the colour, the reason, the rule, then the rest of its set.
  const order = [...sig.children].map((el) =>
    el.matches("h3")
      ? "name"
      : el.matches("[data-value]")
        ? "value"
        : el.matches("[data-sample]")
          ? "colour"
          : el.matches("[data-rule]")
            ? "rule"
            : el.matches("[data-signature-set]")
              ? "set"
              : el.matches("[data-own-row]")
                ? "giveOwn"
                : "reason",
  );
  await expect(order).toEqual(["name", "value", "colour", "reason", "rule", "set", "giveOwn"]);
  const lead = sig.querySelector("[data-signature-lead]") as HTMLElement;
  const tiles = [...lead.querySelectorAll<HTMLElement>("[data-swatch=lead]")];
  await expect(tiles).toHaveLength(2);
  const signature = roleOf(node, "brand.signature");
  for (const [i, mode] of MODES.entries()) {
    const tile = tiles[i] as HTMLElement;
    await expect(bgOf(tile), `${mode} tile`).toBe(rgbOf(signature[mode]));
    await expect(tile).toHaveAttribute("aria-hidden", "true");
    const cell = lead.children[i] as HTMLElement;
    await expect([...cell.querySelectorAll("p")].map(textOf)).toEqual([
      m.business.color.palette[mode],
      signature[mode],
    ]);
  }
  await expectSameHeight(lead.children[0] as HTMLElement, lead.children[1] as HTMLElement);
  const neutral = fieldOf(v, "neutral");
  const strip = neutral.querySelector('[data-strip="light"]') as HTMLElement;
  await expect(tiles[0]?.getBoundingClientRect().height).toBeGreaterThan(
    2 * strip.getBoundingClientRect().height,
  );

  const set = sig.querySelector("[data-signature-set]") as HTMLElement;
  const second = set.querySelector("[data-second-colour]") as HTMLElement;
  await expect(set.firstElementChild).toBe(second);
  await expect(textOf(second)).toBe(c.palette.secondColour);
  await expectBefore(second, set.querySelector("[data-signature-groups]") as HTMLElement, "A19");
  const groups = [...set.querySelectorAll<HTMLElement>("[data-group]")];
  await expect(groups.map((g) => g.dataset["group"])).toEqual([
    "brand",
    "text",
    "action",
    "selection",
    "surface",
    "focus",
  ]);
  await expect(groups.map((g) => segmentsOf(g, "light").length)).toEqual([2, 4, 4, 2, 1, 1]);
  await expect(groups.map((g) => segmentsOf(g, "dark").length)).toEqual([2, 4, 4, 2, 1, 1]);
  const action = set.querySelector("[data-group=action]") as HTMLElement;
  await expect(textOf(action.querySelector("[data-group-label]") as HTMLElement)).toBe(
    c.palette.group.action,
  );
  await expect(set.querySelector("[data-signature-groups]")).toHaveAttribute("aria-hidden", "true");

  // The greys and the background: one pair of strips each, one segment per role, the engine's colours.
  for (const [key, count] of [
    ["neutral", 19],
    ["canvas", 1],
  ] as const) {
    const field = fieldOf(v, key);
    await expect(field.querySelectorAll("[data-strips]")).toHaveLength(1);
    await expect(segmentsOf(field, "light")).toHaveLength(count);
    await expect(segmentsOf(field, "dark")).toHaveLength(count);
    const [, value, sample] = [...field.children];
    await expect(sample?.previousElementSibling).toBe(value);
    await expect(sample?.matches("[data-sample]")).toBe(true);
  }
  // The one value that is not a hex, `transparent`, has no fill in the strip: no inline style at all.
  const cardSegment = neutral.querySelector(
    '[data-strip="light"] [data-segment="border.card"]',
  ) as HTMLElement;
  await expect(cardSegment.hasAttribute("style")).toBe(false);
  // A fill is the longhand `background-color`, never the `background` shorthand (security review).
  await expect(tiles[0]?.getAttribute("style")).toMatch(
    /^background-color: rgb\(\d+, \d+, \d+\);?$/,
  );
  const text = roleOf(node, "text.primary");
  await expect(
    neutral
      .querySelector('[data-strip="light"] [data-segment="text.primary"]')
      ?.getAttribute("style"),
  ).toMatch(/^background-color: rgb\(\d+, \d+, \d+\);?$/);
  await expect(
    bgOf(neutral.querySelector('[data-strip="light"] [data-segment="text.primary"]') as Element),
  ).toBe(rgbOf(text.light));
  await expect(
    bgOf(neutral.querySelector('[data-strip="dark"] [data-segment="text.primary"]') as Element),
  ).toBe(rgbOf(text.dark));
  // The edge of a strip is the one a swatch has: `border.control`.
  const strips = neutral.querySelector("[data-strips]") as HTMLElement;
  await expect(strips).toHaveAttribute("aria-hidden", "true");
  const probe = document.createElement("span");
  probe.className = "border border-border-control";
  strips.parentElement?.append(probe);
  await expect(getComputedStyle(strip).borderTopColor).toBe(getComputedStyle(probe).borderTopColor);
  probe.remove();

  await expectLabels(v, m, true);
}

/** Row 13, one press each: the seven checks, then the 35 roles with their traces (design A8, A9, A10, A13). */
async function expectPaletteOpened(v: HTMLElement, m: Messages, node: Color, locale: Lang) {
  const c = m.business.color;
  const checks = panelOf(v, "checks");
  const rolesPanel = panelOf(v, "roles");
  await userEvent.click(triggerOf(checks));
  await waitFor(() => expect(triggerOf(checks)).toHaveAttribute("aria-expanded", "true"));
  await expect(
    [...checks.querySelectorAll<HTMLElement>("[data-check]")].map((el) => el.dataset["check"]),
  ).toEqual(["E1", "E2", "E3", "E4", "E5", "E7", "E8"]);
  for (const check of node.checks) {
    const item = checkOf(v, check.id);
    await expect(textOf(checkLinesOf(item)[0] as HTMLElement), check.id).toBe(c.checks.pass);
    await expect(textOf(item.querySelector("[data-check-name]") as HTMLElement), check.id).toBe(
      checkNameOf(m, check.id, check.judged),
    );
  }
  // The one badge of the panel is the verdict.
  await expect(checks.querySelectorAll(".ds-badge")).toHaveLength(1);

  await userEvent.click(triggerOf(rolesPanel));
  await waitFor(() =>
    expect(rolesPanel.querySelectorAll("[data-role]")).toHaveLength(Object.keys(node.roles).length),
  );
  const rows = [...rolesPanel.querySelectorAll<HTMLElement>("[data-role]")];
  await expect(rows).toHaveLength(35);
  // The roles are listed by the decision that sets them (signature, greys, background), so the last
  // row is the background's `surface.canvas`, the one role of the third decision.
  await expect(rows[0]?.dataset["role"]).toBe(PALETTE_ROLES[0]);
  await expect(rows.at(-1)?.dataset["role"]).toBe("surface.canvas");
  await expect(rows[rows.length - 2]?.dataset["role"]).toBe(PALETTE_ROLES.at(-1));
  await expect(
    [...rolesPanel.querySelectorAll<HTMLElement>("[data-roles-group]")].map(
      (g) => g.dataset["rolesGroup"],
    ),
  ).toEqual(["signature", "neutral", "canvas"]);
  await expect(rolesPanel.querySelectorAll("[data-trace-run]")).toHaveLength(4);
  const body = rolesPanel.querySelector('[data-role="text.primary"]') as HTMLElement;
  const primary = roleOf(node, "text.primary");
  await expect(
    plain(body.querySelector('[data-value-mode="light"] [data-hex]') as HTMLElement),
  ).toBe(primary.light);
  await expect(
    plain(body.querySelector('[data-value-mode="dark"] [data-hex]') as HTMLElement),
  ).toBe(primary.dark);
  await expect(
    bgOf(body.querySelector('[data-value-mode="light"] [data-swatch]') as HTMLElement),
  ).toBe(rgbOf(primary.light));
  // The one value that is not a hex: an empty dashed frame and the word, with no inline style.
  const card = rolesPanel.querySelector('[data-role="border.card"]') as HTMLElement;
  const none = card.querySelectorAll<HTMLElement>('[data-swatch="none"]');
  await expect(none).toHaveLength(1);
  await expect(none[0]?.hasAttribute("style")).toBe(false);
  await expect(
    plain(card.querySelector('[data-value-mode="light"] [data-hex]') as HTMLElement),
  ).toBe("transparent");
  // Each role sits under its run's trace line: a plain signature role and a functional one.
  const ink = rolesPanel.querySelector('[data-role="brand.ink"]') as HTMLElement;
  const primaryRow = rolesPanel.querySelector('[data-role="action.primary"]') as HTMLElement;
  for (const [row, path] of [
    [ink, "brand.ink"],
    [primaryRow, "action.primary"],
  ] as const) {
    const run = row.closest("[data-trace-run]") as HTMLElement;
    const trace = run.querySelector("[data-trace]") as HTMLElement;
    const role = roleOf(node, path);
    await expect(textOf(trace), path).toBe(
      fill(c.palette.trace, { rules: role.rules.join(", "), because: role.because.join(", ") }),
    );
    await expect(run.firstElementChild).toBe(trace);
  }
  await expect(ink.closest("[data-trace-run]")).not.toBe(primaryRow.closest("[data-trace-run]"));

  // Row 18: the one sentence that names AI is the by-rule label; every value sits under its reason.
  const rest = textOf(v).replaceAll(m.business.label.byRule, "");
  await expect(rest).not.toMatch(locale === "en" ? /\bAI\b/ : /AI/);
  await expect(textOf(v)).toContain(m.business.label.byRule);
  await expect(textOf(v)).toContain(c.hypothesis);
}

async function palettePlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  const v = viewOf(canvasElement);
  const node = dataOf(decided("th"));
  await expectPaletteFirstLook(v, m, node);
  await expectPaletteOpened(v, m, node, locale);
}

export const ColorPalette: Story = {
  name: "Colour palette",
  render: hosted("th", decided("th")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await palettePlay(canvasElement, th, "th");
  },
};

export const ColorPaletteEnglish: Story = {
  name: "Colour palette, English",
  render: hosted("en", decided("en")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await palettePlay(canvasElement, en, "en");
  },
};

/**
 * The signature colour's two tiles each hold their own mode (design A17): light first, then dark, each
 * with its own hex. The curated sets give both modes one value, so this is a labelled fixture whose
 * dark value is another hex.
 */
async function paletteLeadModesPlay(canvasElement: HTMLElement, m: Messages) {
  const v = viewOf(canvasElement);
  const node = dataOf(signatureTwoValues("th"));
  const signature = roleOf(node, "brand.signature");
  await expect(signature.light).not.toBe(signature.dark);
  const lead = fieldOf(v, "signature").querySelector("[data-signature-lead]") as HTMLElement;
  const tiles = [...lead.querySelectorAll<HTMLElement>("[data-swatch=lead]")];
  await expect(tiles.map(bgOf)).toEqual([rgbOf(signature.light), rgbOf(signature.dark)]);
  await expect(
    [...lead.children].map((cell) => [...cell.querySelectorAll("p")].map(textOf)),
  ).toEqual([
    [m.business.color.palette.light, signature.light],
    [m.business.color.palette.dark, signature.dark],
  ]);
}

export const ColorPaletteLeadModes: Story = {
  name: "Colour palette, a signature with two values",
  render: hosted("th", signatureTwoValues("th")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await paletteLeadModesPlay(canvasElement, th);
  },
};

/**
 * Design A18, the cyan story (expressive 4, warm 2, premium 4, the stand-in lineup): the second
 * colour follows the data. The first `action` group colour is the palette's light `action.primary`,
 * and it is not the signature colour the lead shows.
 */
async function paletteCyanPlay(canvasElement: HTMLElement, m: Messages) {
  const v = viewOf(canvasElement);
  const node = dataOf(cyan("th"));
  await expect(node.decisions?.signature?.value).toBe("cyan");
  await expect(textOf(fieldOf(v, "signature").querySelector("[data-value]") as HTMLElement)).toBe(
    familyOf(m, "cyan"),
  );
  const first = fieldOf(v, "signature").querySelector(
    '[data-group="action"] [data-strip="light"] [data-segment]',
  ) as HTMLElement;
  await expect(bgOf(first)).toBe(rgbOf(roleOf(node, "action.primary").light));
  const lead = fieldOf(v, "signature").querySelector("[data-swatch=lead]") as HTMLElement;
  await expect(bgOf(lead)).toBe(rgbOf(roleOf(node, "brand.signature").light));
  await expect(bgOf(first)).not.toBe(bgOf(lead));
}

export const ColorPaletteCyan: Story = {
  name: "Colour palette, cyan signature",
  render: hosted("th", cyan("th")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await paletteCyanPlay(canvasElement, th);
  },
};

export const ColorPaletteCyanEnglish: Story = {
  name: "Colour palette, cyan signature, English",
  render: hosted("en", cyan("en")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await paletteCyanPlay(canvasElement, en);
  },
};

/**
 * Row 14: no lineup. The signature colour waits and says how many colours wait with it; the greys
 * and the background show with their colours; the checks are open at first look, E1 and E5 not run
 * for want of a signature, E7 and E8 passed on their own count (design A8, A14).
 */
async function paletteWaitsPlay(canvasElement: HTMLElement, m: Messages) {
  const v = viewOf(canvasElement);
  const node = dataOf(partly("th"));
  const c = m.business.color;
  const sig = fieldOf(v, "signature");
  await expect(linesOf(sig)).toEqual([
    m.business.field.signature,
    c.waitsForLineup,
    fill(c.palette.signatureRolesOpen, { count: "15" }),
    c.own.give,
  ]);
  await expect(
    sig.querySelectorAll(
      "[data-strips], [data-swatch], [data-segment], [data-signature-lead], [data-signature-set]",
    ),
  ).toHaveLength(0);
  await expect(Object.keys(node.roles).some((path) => path.startsWith("brand."))).toBe(false);
  for (const key of ["neutral", "canvas"] as const) {
    await expect(fieldOf(v, key).querySelectorAll("[data-strips]")).toHaveLength(1);
  }
  const checks = panelOf(v, "checks");
  await expect(triggerOf(checks)).toHaveAttribute("aria-expanded", "true");
  await expect(checks.querySelector("[data-verdict]")).toBeNull();
  for (const id of ["E1", "E5"]) {
    await expect(textOf(checkLinesOf(checkOf(v, id))[0] as HTMLElement), id).toBe(
      fill(c.checks.notRun, { why: c.checks.notRunNoSignature }),
    );
  }
  for (const id of ["E7", "E8"]) {
    await expect(textOf(checkLinesOf(checkOf(v, id))[0] as HTMLElement), id).toBe(c.checks.pass);
    const judged = node.checks.find((check) => check.id === id)?.judged ?? 0;
    await expect(textOf(nameOf(v, id)), id).toBe(checkNameOf(m, id, judged));
  }
  await expect(checks.querySelectorAll(".ds-badge")).toHaveLength(0);
  await expectLabels(v, m, true);
  // The roles one press away hold the greys and the background only.
  const rolesPanel = panelOf(v, "roles");
  await userEvent.click(triggerOf(rolesPanel));
  await waitFor(() => expect(rolesPanel.querySelectorAll("[data-role]")).toHaveLength(20));
  await expect(
    [...rolesPanel.querySelectorAll<HTMLElement>("[data-roles-group]")].map(
      (g) => g.dataset["rolesGroup"],
    ),
  ).toEqual(["neutral", "canvas"]);
  // Its controls: the owner's colour in the signature field, secondary, and the primary opener.
  const buttons = buttonsOf(v);
  await expect(buttons.map(textOf)).toEqual([c.own.give, c.give]);
  await expect(buttons.map((b) => b.dataset["variant"])).toEqual(["secondary", "primary"]);
}

export const ColorPaletteWaits: Story = {
  name: "Colour palette waits for the lineup",
  render: hosted("th", partly("th")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await paletteWaitsPlay(canvasElement, th);
  },
};

export const ColorPaletteWaitsEnglish: Story = {
  name: "Colour palette waits for the lineup, English",
  render: hosted("en", partly("en")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await paletteWaitsPlay(canvasElement, en);
  },
};

/**
 * Row 15: a palette that failed a check is a fixture (`gated`). The gate line stands in place of
 * the not-decided line, the checks are open with E7's six pairs, the three decisions stay as
 * words, and no colour is drawn anywhere: the only hexes on screen are inside the failure lines
 * (the competitors' own colours, given as text in the lineup list, are not the palette's).
 */
async function paletteGatedPlay(canvasElement: HTMLElement, m: Messages, holdsValues = false) {
  const v = viewOf(canvasElement);
  const node = dataOf((holdsValues ? gatedHoldingValues : gated)("th"));
  const c = m.business.color;
  await expect(node.gated).toBe(true);
  // The engine gives a gated node no role; the view shows none even if a node still holds them.
  await expect(Object.keys(node.roles).length > 0).toBe(holdsValues);
  const gate = v.querySelector("[data-gate]") as HTMLElement;
  await expect(v.querySelector("[data-fields]")?.firstElementChild).toBe(gate);
  await expect(textOf(gate)).toBe(c.checks.gate);
  await expect(gate.querySelector('.ds-alert[data-variant="danger"]')).not.toBeNull();
  await expect(textOf(v)).not.toContain(c.notDecided);
  await expect(v.querySelector("[data-ask]")).toBeNull();
  // Design D4: changing the lineup does not cure a failed contrast check, so the control stays with
  // the list, away from the gate notice.
  await expectChangeControl(v, m, "lineup");
  await expectBefore(gate, changeOf(v), "the gate notice comes before the control");

  const checks = panelOf(v, "checks");
  await expect(triggerOf(checks)).toHaveAttribute("aria-expanded", "true");
  await expect(checks.querySelector("[data-verdict]")).toBeNull();
  const e7 = checkOf(v, "E7");
  const badges = e7.querySelectorAll<HTMLElement>(".ds-badge");
  await expect(badges).toHaveLength(1);
  await expect(badges[0]?.dataset["variant"]).toBe("danger");
  await expect(textOf(badges[0] as HTMLElement)).toBe(c.checks.fail);
  const failures = node.checks.find((check) => check.id === "E7")?.failures ?? [];
  await expect(failures).toHaveLength(6);
  const lines = checkLinesOf(e7).slice(1).map(textOf);
  await expect(lines).toEqual(
    failures.map((f) => {
      if (!("fgHex" in f)) throw new Error("E7 names a pair");
      return fill(c.fail.pair, {
        fg: f.fg,
        bg: f.bg,
        mode: f.mode === "light" ? c.palette.light : c.palette.dark,
        fgHex: f.fgHex,
        bgHex: f.bgHex,
        ratio: String(Math.floor(f.ratio * 100 + 1e-9) / 100),
        floor: String(f.floor),
      });
    }),
  );
  // Every other check passed, with no badge.
  for (const id of ["E1", "E2", "E3", "E4", "E5", "E8"]) {
    const item = checkOf(v, id);
    await expect(textOf(checkLinesOf(item)[0] as HTMLElement), id).toBe(c.checks.pass);
    await expect(item.querySelector(".ds-badge"), id).toBeNull();
  }

  // The three decisions as words with their reasons and rules, and no colour anywhere.
  const decisions = node.decisions;
  await expectDecision(
    v,
    m,
    "signature",
    familyOf(m, "lime"),
    fill(c.because.signature, { expressive: "4", warm: "3", family: familyOf(m, "lime") }),
    decisions?.signature?.rule ?? "",
  );
  await expectDecision(
    v,
    m,
    "neutral",
    c.neutral.near,
    fill(c.because.neutral, { warm: "3" }),
    decisions?.neutral?.rule ?? "",
  );
  await expectDecision(
    v,
    m,
    "canvas",
    c.canvas.soft,
    fill(c.because.canvas, { premium: "4" }),
    decisions?.canvas?.rule ?? "",
  );
  await expect(
    v.querySelectorAll(
      "[data-swatch], [data-segment], [data-strips], [data-signature-lead], [data-signature-set], [data-roles], [data-role], [data-sample]",
    ),
  ).toHaveLength(0);
  await expectLabels(v, m, false);
  const rest = v.cloneNode(true) as HTMLElement;
  for (const part of rest.querySelectorAll('[data-check="E7"], [data-lineup]')) part.remove();
  await expect(textOf(rest)).not.toMatch(/#[0-9A-Fa-f]{6}/);
  await expect(textOf(e7).match(/#[0-9A-F]{6}/g) ?? []).toHaveLength(12);
  expectNoGlyphClip(e7, canvasElement);
}

export const ColorPaletteGated: Story = {
  name: "Colour palette gated",
  render: hosted("th", gated("th")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await paletteGatedPlay(canvasElement, th);
  },
};

export const ColorPaletteGatedEnglish: Story = {
  name: "Colour palette gated, English",
  render: hosted("en", gated("en")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await paletteGatedPlay(canvasElement, en);
  },
};

/** `palette-status-1` held by the view itself: a gated node that still carries its values draws none of them. */
export const ColorPaletteGatedHoldingValues: Story = {
  name: "Colour palette gated, a node that still holds values",
  render: hosted("th", gatedHoldingValues("th")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await paletteGatedPlay(canvasElement, th, true);
  },
};

/**
 * Row 16 (`lineup-thin-1`): a lineup of two shows `lineupThin` with its count under the state line
 * and everything else as decided; a lineup of three shows none.
 */
const thinCases = (locale: Lang): ReadonlyArray<[string, BusinessView]> => [
  ["thin-two", thinLineup(locale)],
  ["thin-three", threeLineup(locale)],
];

async function paletteThinPlay(canvasElement: HTMLElement, m: Messages) {
  const at = (name: string) =>
    viewOf(canvasElement.querySelector(`[data-case="${name}"]`) as HTMLElement);
  await expectCaseLabels(canvasElement, ["thin-two", "thin-three"]);
  const two = at("thin-two");
  const line = two.querySelector("[data-lineup-thin]") as HTMLElement;
  await expect(dataOf(thinLineup("th")).lineupThin).toEqual({ count: 2 });
  await expect(textOf(line)).toBe(fill(m.business.color.lineupThin, { count: "2" }));
  await expect(line.tagName).toBe("P");
  // Design D2 (a): the change control sits under the warning that asks for more brands.
  await expectChangeControl(two, m, "thin");
  await expectBefore(stateLineOf(two), line, "the line is under the state line");
  await expectBefore(
    line,
    two.querySelector("[data-fields]") as HTMLElement,
    "and above the fields",
  );
  // The decisions and the palette are still shown.
  await expect(two.querySelectorAll("[data-strips]")).toHaveLength(2);
  await expect(two.querySelector("[data-signature-lead]")).not.toBeNull();
  await expect(panelOf(two, "checks")).not.toBeNull();
  await expect(panelOf(two, "roles")).not.toBeNull();
  const three = at("thin-three");
  await expect(dataOf(threeLineup("th")).lineupThin).toBeNull();
  await expect(three.querySelector("[data-lineup-thin]")).toBeNull();
  await expect(three.querySelector("[data-signature-lead]")).not.toBeNull();
  await expectChangeControl(three, m, "lineup");
}

export const ColorThinLineup: Story = {
  name: "Colour with a thin lineup",
  render: () =>
    inLocale("th", <LabelledCases locale="th" cases={thinCases("th")} nodeId="color" />),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await paletteThinPlay(canvasElement, th);
  },
};

export const ColorThinLineupEnglish: Story = {
  name: "Colour with a thin lineup, English",
  render: () =>
    inLocale("en", <LabelledCases locale="en" cases={thinCases("en")} nodeId="color" />),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await paletteThinPlay(canvasElement, en);
  },
};

/**
 * At 360 (design A15, A16): the palette fits the 314 px column with one start edge, the checks
 * trigger is the first Tab stop and shows the border form of focus inside its frame, then the roles
 * trigger; the Thai check names and the letter spacing hold with both panels open.
 */
async function paletteNarrowPlay(canvasElement: HTMLElement, locale: Lang) {
  const v = viewOf(canvasElement);
  await expectFitsAt360(canvasElement);
  await expectOneStartEdge(v);
  const checks = panelOf(v, "checks");
  const rolesPanel = panelOf(v, "roles");
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  await userEvent.tab();
  await focusedIs(triggerOf(checks));
  await expectFocusBorderForm(triggerOf(checks));
  // The owner's colour control sits in the signature field, between the two triggers (design A16).
  await userEvent.tab();
  await focusedIs(ownGiveOf(v));
  await expect(ownGiveOf(v).matches(":focus-visible")).toBe(true);
  await expectFocusBorderForm(ownGiveOf(v));
  await userEvent.tab();
  await focusedIs(triggerOf(rolesPanel));
  await userEvent.click(triggerOf(checks));
  await waitFor(() => expect(triggerOf(checks)).toHaveAttribute("aria-expanded", "true"));
  await userEvent.click(triggerOf(rolesPanel));
  await waitFor(() => expect(rolesPanel.querySelectorAll("[data-role]").length).toBeGreaterThan(0));
  await expectFitsAt360(canvasElement);
  await expectOneStartEdge(v);
  // A ratio is one phrase of its name, with the colon that follows it (design A15).
  const e7Parts = [...checkOf(v, "E7").querySelectorAll("[data-check-name] > span")].map(textOf);
  await expect(e7Parts).toContain(locale === "th" ? "4.5 ต่อ 1:" : "4.5 to 1");
  await expect(textOf(checkOf(v, "E7").querySelector("[data-check-name]") as HTMLElement)).toBe(
    e7Parts.join(" "),
  );
  // The curated line and the two count lines break between phrases, never inside a word (design A20).
  const curated = [...v.querySelectorAll<HTMLElement>("[data-labels] > p")].find(
    (line) => textOf(line) === (locale === "th" ? th : en).business.color.palette.curated,
  );
  expectPhraseLines(curated as HTMLElement);
  expectPhraseLines(nameOf(v, "E7"));
  expectPhraseLines(nameOf(v, "E8"));
  if (locale === "th") {
    expectNoGlyphClip(
      checkOf(v, "E5").querySelector("[data-check-name]") as HTMLElement,
      canvasElement,
    );
    await expectNoLetterSpacing(v);
  }
}

export const ColorPaletteNarrow: Story = {
  name: "Colour palette, narrow",
  render: narrowHost("th", decided("th"), "light"),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await paletteNarrowPlay(canvasElement, "th");
  },
};

export const ColorPaletteNarrowDark: Story = {
  name: "Colour palette, narrow, dark",
  render: narrowHost("th", decided("th"), "dark"),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await paletteNarrowPlay(canvasElement, "th");
  },
};

export const ColorPaletteNarrowEnglish: Story = {
  name: "Colour palette, narrow, English",
  render: narrowHost("en", decided("en"), "light"),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await paletteNarrowPlay(canvasElement, "en");
  },
};

/** The waiting and the gated states at 360, in the dark (design Part A states: narrow waiting, narrow gated). */
async function paletteNarrowStatesPlay(canvasElement: HTMLElement) {
  const v = viewOf(canvasElement);
  await expectFitsAt360(canvasElement);
  await expectOneStartEdge(v);
  expectNoGlyphClip(checkOf(v, "E7"), canvasElement);
}

export const ColorPaletteNarrowWaitsDark: Story = {
  name: "Colour palette waits, narrow, dark",
  render: narrowHost("th", partly("th"), "dark"),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await paletteNarrowStatesPlay(canvasElement);
    const v = viewOf(canvasElement);
    expectPhraseLines(v.querySelector("[data-roles-open]") as HTMLElement);
    expectPhraseLines(nameOf(v, "E7"));
    expectPhraseLines(nameOf(v, "E8"));
  },
};

export const ColorPaletteNarrowGated: Story = {
  name: "Colour palette gated, narrow",
  render: narrowHost("th", gated("th"), "light"),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await paletteNarrowStatesPlay(canvasElement);
    expectPhraseLines(nameOf(viewOf(canvasElement), "E7"));
  },
};

/** The thin-lineup line at 360 (design A20): the line breaks between phrases, each count with its unit. */
export const ColorThinLineupNarrow: Story = {
  name: "Colour with a thin lineup, narrow",
  render: narrowHost("th", thinLineup("th"), "light"),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    const v = viewOf(canvasElement);
    await expectFitsAt360(canvasElement);
    await expectOneStartEdge(v);
    const line = v.querySelector("[data-lineup-thin]") as HTMLElement;
    expectNoGlyphClip(line, canvasElement);
    expectPhraseLines(line);
  },
};

// ======================================================================================
// The owner's colour, the Thai culture caution and both candidates crowded
// (ORV-321, slice 3 of ORV-314; rows 19, 21 and 23; design B1 to B6)
// ======================================================================================

const ownOf = (v: HTMLElement) => v.querySelector<HTMLElement>("[data-own]") as HTMLElement;
const ownChecksOf = (v: HTMLElement) => [...ownOf(v).querySelectorAll<HTMLElement>("[data-check]")];
const ownGiveOf = (v: HTMLElement) =>
  v.querySelector<HTMLElement>('[data-choice="giveOwn"]') as HTMLElement;
const ownEditorOf = (v: HTMLElement) => v.querySelector<HTMLElement>("[data-own-editor]");
const ownInputOf = (v: HTMLElement) =>
  v.querySelector<HTMLInputElement>("[data-own-editor] input") as HTMLInputElement;
const ownSaveOf = (v: HTMLElement) =>
  v.querySelector<HTMLElement>('[data-choice="saveOwn"]') as HTMLElement;
const ownCancelOf = (v: HTMLElement) =>
  v.querySelector<HTMLElement>('[data-choice="cancelOwn"]') as HTMLElement;
const badgesOf = (el: Element) => [...el.querySelectorAll<HTMLElement>(".ds-badge")];

/** Two views of one project in one story, the rules alone and with the owner's colour (design B1). */
const ownCases = (locale: Lang): ReadonlyArray<[string, BusinessView]> => [
  ["own-colour", ownColour(locale)],
  ["without-own-colour", withoutOwnColour(locale)],
];

/** The lines of the owner's block in the order design B2 gives, by what each is. */
const ownKinds = (own: HTMLElement) =>
  [...own.children].map((el) =>
    el.matches("[data-own-sample], .\\@container")
      ? "colour"
      : el.matches("[data-culture]")
        ? "culture"
        : el.matches("[data-check-list]")
          ? "checks"
          : "line",
  );

/**
 * Spec row 21 (design B1, B2): the owner's colour under 16 of space in the signature field, said to be
 * the person's own choice, as a swatch the lead tile's size beside its hex as text, its family, that
 * no palette is built from it, then its four checks as five lines with their results and numbers: the
 * crowd check fails with 3 entries (violet), the feedback and text checks pass (white text, 7.289),
 * the page check passes in light (6.611) and fails in dark (2.486). The digits are row 20's (W2).
 */
async function expectOwnColour(v: HTMLElement, m: Messages, locale: Lang) {
  const c = m.business.color;
  const node = dataOf(ownColour(locale));
  await expect(node.own?.hex).toBe("#7A22C7");
  const sig = fieldOf(v, "signature");
  const own = ownOf(v);
  await expect(own.parentElement).toBe(sig);
  // The rules' signature leaves a brand that has a colour (ORV-363): the heading, then the block.
  await expect([...sig.children].map((el) => el.tagName)).toEqual(["H3", "DIV"]);
  await expect(v.querySelector("[data-signature-lead], [data-signature-set]")).toBeNull();
  await expect(v.querySelector("[data-checks]")).toBeNull();
  // Design R3-F: the divider above the block is gone and the block keeps its top space, 16 under the
  // line before it (the floor has a margin of 0.5 for a fractional line height).
  await expect(getComputedStyle(own).borderTopWidth, "no divider above it").toBe("0px");
  const before = own.previousElementSibling as HTMLElement;
  await expect(
    own.getBoundingClientRect().top - before.getBoundingClientRect().bottom,
    "and 16 of space above it instead",
  ).toBeGreaterThanOrEqual(15.5);

  // Its lines: the label first, then the colour, the family, the note, the checks.
  await expect(ownKinds(own)).toEqual(["line", "colour", "line", "line", "checks"]);
  const [label, , family, noPalette] = [...own.children] as HTMLElement[];
  await expect(textOf(label as HTMLElement)).toBe(c.own.label);
  await expect(textOf(family as HTMLElement)).toBe(
    fill(c.own.family, { family: familyOf(m, "violet") }),
  );
  await expect(textOf(noPalette as HTMLElement)).toBe(c.own.noPalette);
  await expect(own.querySelector("[data-culture], .ds-alert")).toBeNull();

  // The colour: a data swatch from hexFill beside its hex as text.
  const sample = own.querySelector("[data-own-sample]") as HTMLElement;
  const swatch = sample.children[0] as HTMLElement;
  const hex = sample.children[1] as HTMLElement;
  await expect(swatch.dataset["swatch"]).toBe("own");
  await expect(swatch).toHaveAttribute("aria-hidden", "true");
  await expect(bgOf(swatch)).toBe(rgbOf("#7A22C7"));
  await expect(hex.matches("[data-own-hex]")).toBe(true);
  await expect(textOf(hex)).toBe("#7A22C7");
  // Nothing else of the block is a colour: the swatch is its one inline fill.
  await expect(own.querySelectorAll('[style*="background"]')).toHaveLength(1);

  // The five check lines.
  const checks = ownChecksOf(v);
  await expect(checks.map((el) => el.dataset["check"])).toEqual([
    "crowd",
    "feedback",
    "text",
    "page",
    "page",
  ]);
  await expect(checks.map((el) => el.dataset["pageMode"])).toEqual([
    undefined,
    undefined,
    undefined,
    "light",
    "dark",
  ]);
  const [crowd, feedback, text, pageLight, pageDark] = checks as [
    HTMLElement,
    HTMLElement,
    HTMLElement,
    HTMLElement,
    HTMLElement,
  ];
  const nameIn = (el: HTMLElement) => textOf(el.querySelector("[data-check-name]") as HTMLElement);
  const resultIn = (el: HTMLElement) => textOf(checkLinesOf(el)[0] as HTMLElement);
  await expect(nameIn(crowd)).toBe(c.own.check.crowd);
  await expect(badgesOf(crowd)).toHaveLength(1);
  await expect(badgesOf(crowd)[0]?.dataset["variant"]).toBe("danger");
  await expect(resultIn(crowd)).toBe(c.checks.fail);
  await expect(textOf(checkLinesOf(crowd)[1] as HTMLElement)).toBe(
    fill(c.fail.crowded, { family: familyOf(m, "violet"), entries: "3" }),
  );
  await expect(nameIn(feedback)).toBe(c.own.check.feedback);
  await expect(resultIn(feedback)).toBe(c.checks.pass);
  await expect(nameIn(text)).toBe(fill(c.own.check.text, { ink: c.own.ink.light, ratio: "7.289" }));
  await expect(resultIn(text)).toBe(c.checks.pass);
  await expect(nameIn(pageLight)).toBe(
    fill(c.own.check.page, { mode: c.palette.light, ratio: "6.611" }),
  );
  await expect(resultIn(pageLight)).toBe(c.checks.pass);
  await expect(nameIn(pageDark)).toBe(
    fill(c.own.check.page, { mode: c.palette.dark, ratio: "2.486" }),
  );
  await expect(badgesOf(pageDark)).toHaveLength(1);
  await expect(badgesOf(pageDark)[0]?.dataset["variant"]).toBe("danger");
  // Only the two exceptions carry a badge; a pass is a word (design A10).
  await expect(badgesOf(own)).toHaveLength(2);
  for (const el of [feedback, text, pageLight]) await expect(badgesOf(el)).toHaveLength(0);

  // The owner's colour is the one control it took away, and no lineup hex is drawn (`colour-swatch-1`).
  await expect(ownGiveOf(v)).toBeNull();
  await expect(buttonsOf(v).map(textOf)).toEqual([m.business.color.lineupChange.open]);
  await expectChangeControl(v, m, "lineup");
  await expect(fieldOf(v, "lineup").querySelectorAll("[style]")).toHaveLength(0);
  await expectLabels(v, m, false);
}

/** The greys and the background, read from a view: the same with or without the owner's colour. */
async function readGreys(v: HTMLElement) {
  return {
    neutral: decisionBlocks(fieldOf(v, "neutral")).map(textOf),
    canvas: decisionBlocks(fieldOf(v, "canvas")).map(textOf),
  };
}

async function ownPlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  await expectCaseLabels(canvasElement, ["own-colour", "without-own-colour"]);
  const at = (name: string) =>
    viewOf(canvasElement.querySelector(`[data-case="${name}"]`) as HTMLElement);
  const v = at("own-colour");
  const plainView = at("without-own-colour");
  await expectState(v, "given", m.business.state.given);
  await expectOwnColour(v, m, locale);
  // The greys and the background are the same as without it, and the other view holds no block.
  await expect(plainView.querySelector("[data-own]")).toBeNull();
  await expect(plainView.querySelector("[data-signature-set]")).not.toBeNull();
  await expect(await readGreys(v)).toEqual(await readGreys(plainView));
  // Its own control is the other view's: the secondary opener at the end of the signature field.
  await expect(textOf(ownGiveOf(plainView))).toBe(m.business.color.own.give);
  if (locale === "th") {
    expectNoGlyphClip(ownOf(v).children[0] as HTMLElement, canvasElement);
    await expectNoLetterSpacing(v);
  }
}

export const ColorOwn: Story = {
  name: "Colour with the owner's colour",
  render: () => inLocale("th", <LabelledCases locale="th" cases={ownCases("th")} nodeId="color" />),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await ownPlay(canvasElement, th, "th");
  },
};

export const ColorOwnEnglish: Story = {
  name: "Colour with the owner's colour, English",
  render: () => inLocale("en", <LabelledCases locale="en" cases={ownCases("en")} nodeId="color" />),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await ownPlay(canvasElement, en, "en");
  },
};

const darkHost =
  (locale: Lang, initial: BusinessView, options: { saved?: StoredEntry[] } = {}) =>
  () => (
    <Under profile="neutral" mode="dark">
      {inLocale(locale, <Host locale={locale} initial={initial} {...options} />)}
    </Under>
  );

export const ColorOwnDark: Story = {
  name: "Colour with the owner's colour, dark",
  render: darkHost("th", ownColour("th")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await expectOwnColour(viewOf(canvasElement), th, "th");
  },
};

/** At 360 (design B2): the owner's block fits the 314 px column, its swatch is the lead tile's size, its Thai lines break between phrases. */
async function ownNarrowPlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  const v = viewOf(canvasElement);
  await expectFitsAt360(canvasElement);
  await expectOneStartEdge(v);
  await expectOwnColour(v, m, locale);
  const own = ownOf(v);
  // The swatch and the hex share one row at the column's width (two equal columns below 30rem).
  const sample = own.querySelector("[data-own-sample]") as HTMLElement;
  const swatchBox = (sample.children[0] as HTMLElement).getBoundingClientRect();
  const hexBox = (sample.children[1] as HTMLElement).getBoundingClientRect();
  await expect(hexBox.left).toBeGreaterThan(swatchBox.right);
  expectPhraseLines(own.children[0] as HTMLElement);
  expectPhraseLines(own.children[3] as HTMLElement);
  if (locale === "th") {
    expectNoGlyphClip(own.children[3] as HTMLElement, canvasElement);
    expectNoGlyphClip(nameOf(own, "page"), canvasElement);
    await expectNoLetterSpacing(v);
  }
}

export const ColorOwnNarrow: Story = {
  name: "Colour with the owner's colour, narrow",
  render: narrowHost("th", ownColour("th"), "light"),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await ownNarrowPlay(canvasElement, th, "th");
  },
};

export const ColorOwnNarrowDark: Story = {
  name: "Colour with the owner's colour, narrow, dark",
  render: narrowHost("th", ownColour("th"), "dark"),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await ownNarrowPlay(canvasElement, th, "th");
  },
};

export const ColorOwnNarrowEnglish: Story = {
  name: "Colour with the owner's colour, narrow, English",
  render: narrowHost("en", ownColour("en"), "light"),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await ownNarrowPlay(canvasElement, en, "en");
  },
};

// ----- giving the owner's colour (spec row 19, design B3) -----

/** The project the own stories save on: row 12's, with a personality and the stand-in lineup. */
const OWN_SAVED = [givenEntry({}, POINT_4), lineupEntry(STAND_IN)];

/**
 * Spec row 19, the view half: `own.give` is a secondary button at the end of the signature field;
 * pressing it replaces it in place with the field, focus in the input; Cancel returns focus to
 * `own.give` and makes no call, and reopening shows an empty field; `7A22C7` shows
 * `business.color.hexInvalid` under the input, with focus on it, and makes no call; a refusal of the
 * door shows its line under the buttons and keeps the field; `#7a22c7` saves one request and the view
 * shows `#7A22C7` in the block, with no control left and focus on the scroll region at its top.
 */
async function ownGivePlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  enter.mockReset();
  const c = m.business.color;
  const v = viewOf(canvasElement);
  const sig = fieldOf(v, "signature");
  const greysBefore = await readGreys(v);
  const refusal = RATE_LIMITED[locale];
  const give = ownGiveOf(v);
  await expect(textOf(give)).toBe(c.own.give);
  await expect(give.dataset["variant"]).toBe("secondary");
  await expect(give.closest("[data-field]")).toBe(sig);
  await expectBefore(sig.querySelector("[data-rule]") as Element, give, "after the rule line");
  await expect(ownEditorOf(v)).toBeNull();

  // Cancel: no call, focus back on the opener, and the next opening is empty.
  await userEvent.click(give);
  await waitFor(() => expect(ownEditorOf(v)).not.toBeNull());
  await expect(ownGiveOf(v)).toBeNull();
  await focusedIs(ownInputOf(v));
  await expect(
    within(v).getByRole("textbox", { name: c.own.field }),
    "the field is labelled by own.field",
  ).toBe(ownInputOf(v));
  await expect(textOf(ownSaveOf(v))).toBe(c.own.save);
  await expect(ownSaveOf(v).dataset["variant"]).toBe("primary");
  await expect(textOf(ownCancelOf(v))).toBe(m.business.positioning.cancel);
  await expect(ownCancelOf(v).dataset["variant"]).toBe("secondary");
  await put(ownInputOf(v), "#123456");
  await userEvent.click(ownCancelOf(v));
  await waitFor(() => expect(ownEditorOf(v)).toBeNull());
  await focusedIs(ownGiveOf(v));
  await userEvent.click(ownGiveOf(v));
  await waitFor(() => expect(ownEditorOf(v)).not.toBeNull());
  await expect(ownInputOf(v).value).toBe("");

  // A wrong form: one line under the input, focus on it, no call; typing clears it.
  await put(ownInputOf(v), "7A22C7");
  await userEvent.click(ownSaveOf(v));
  await waitFor(() => expect(errorsOf(v)).toHaveLength(1));
  await expect(textOf(errorsOf(v)[0] as HTMLElement)).toBe(c.hexInvalid);
  await expect(ownInputOf(v)).toHaveAttribute("aria-invalid", "true");
  await focusedIs(ownInputOf(v));
  await expect(enter).toHaveBeenCalledTimes(0);
  await put(ownInputOf(v), "#7a22c7");
  await waitFor(() => expect(errorsOf(v)).toHaveLength(0));

  // A refusal of the door: its line under the buttons, the field and its text kept.
  enter.mockResolvedValueOnce({ ok: false, failure: refusal });
  await userEvent.click(ownSaveOf(v));
  await waitFor(() =>
    expect(textOf(ownEditorOf(v)?.querySelector("[role=alert]") as HTMLElement)).toContain(refusal),
  );
  await expect(ownInputOf(v).value).toBe("#7a22c7");
  await expect(v.querySelectorAll("[role=alert]")).toHaveLength(1);
  await expect(enter).toHaveBeenCalledTimes(1);

  // Saved: one more request, the block with the colour in upper case, no control, focus on the region.
  enter.mockResolvedValue({ ok: true });
  await userEvent.click(ownSaveOf(v));
  await waitFor(() => expect(v.querySelector("[data-own]")).not.toBeNull());
  await expect(enter).toHaveBeenCalledTimes(2);
  await expect(enter).toHaveBeenLastCalledWith({
    node: "color",
    kind: "own",
    payload: { hex: "#7A22C7" },
  });
  await expect(textOf(v.querySelector("[data-own-hex]") as HTMLElement)).toBe("#7A22C7");
  await expect(bgOf(v.querySelector("[data-swatch=own]") as Element)).toBe(rgbOf("#7A22C7"));
  await expect(ownGiveOf(v)).toBeNull();
  await expect(ownEditorOf(v)).toBeNull();
  const region = regionOf(canvasElement);
  await focusedIs(region);
  await waitFor(() => expect(region.scrollTop).toBe(0));
  // The greys and the background stay; the rules' signature has left (ORV-363).
  await expect(await readGreys(v)).toEqual(greysBefore);
  await expect(v.querySelector("[data-signature-lead], [data-signature-set]")).toBeNull();
}

export const ColorOwnGive: Story = {
  name: "Colour giving the owner's colour",
  render: hosted("th", decided("th"), { scroll: true, saved: OWN_SAVED }),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await ownGivePlay(canvasElement, th, "th");
  },
};

export const ColorOwnGiveEnglish: Story = {
  name: "Colour giving the owner's colour, English",
  render: hosted("en", decided("en"), { scroll: true, saved: OWN_SAVED }),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await ownGivePlay(canvasElement, en, "en");
  },
};

// ----- a colour that carries a Thai cultural reading (spec row 23, first case, design B5) -----

/**
 * The Thai cautions on a phone (design B7, A20 for every new Thai paragraph): each caution's title
 * and source go through `Phrases`, so `expectPhraseLines` holds on both; and in the rendered lines
 * no word of respect is cut ("พระมหากษัตริย์" has one box per line it sits on: one), and the year
 * stays with its noun ("ปี 2548" in one line). Read from the browser's own boxes at the width the
 * story sets, never from a number measured once.
 */
function expectOneLine(block: HTMLElement, needle: string) {
  const lh = parseFloat(getComputedStyle(block).lineHeight);
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const at = (node.textContent ?? "").indexOf(needle);
    if (at < 0) continue;
    const range = document.createRange();
    range.setStart(node, at);
    range.setEnd(node, at + needle.length);
    const tops = [...range.getClientRects()].map((r) => r.top);
    expect(tops.length, `${needle}: drawn`).toBeGreaterThan(0);
    expect(Math.max(...tops) - Math.min(...tops), `${needle}: on one rendered line`).toBeLessThan(
      lh / 2,
    );
    return;
  }
  throw new Error(`${needle}: not in ${textOf(block)}`);
}

function expectCautionLines(culture: HTMLElement) {
  for (const alert of culture.querySelectorAll<HTMLElement>(".ds-alert")) {
    const title = alert.querySelector(".ds-alert__title") as HTMLElement;
    expectPhraseLines(title);
    expectPhraseLines(alert.querySelector(".ds-alert__description") as HTMLElement);
    if (textOf(title).includes("พระมหากษัตริย์")) expectOneLine(title, "พระมหากษัตริย์");
    if (textOf(title).includes("2548")) {
      expectOneLine(title, "ปี 2548");
      expectOneLine(title, "ตั้งแต่ปี 2548 เป็นต้นมา");
    }
  }
}

/**
 * Spec row 23, first case: the owner's colour `#785A00` shows two cautions in the engine's order,
 * `culture.yellow` then `culture.political`, each a warning Alert with `culture.source` as its
 * description; the colour, its swatch, its family and its five checks stay shown, nothing is
 * disabled and no danger Alert appears (a caution to weigh, `color-culture-1`).
 */
async function cautionPlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  const c = m.business.color;
  const v = viewOf(canvasElement);
  const own = ownOf(v);
  await expect(dataOf(ownCaution(locale)).own?.culture).toEqual([
    "culture.yellow",
    "culture.political",
  ]);
  const culture = own.querySelector("[data-culture]") as HTMLElement;
  const alerts = [...culture.querySelectorAll<HTMLElement>(".ds-alert")];
  await expect(alerts).toHaveLength(2);
  for (const alert of alerts) {
    await expect(alert.dataset["variant"]).toBe("warning");
    await expect(alert.getAttribute("role"), "already on the page at first render").toBeNull();
  }
  await expect(
    alerts.map((a) => textOf(a.querySelector(".ds-alert__title") as HTMLElement)),
  ).toEqual([c.culture.yellow, c.culture.political]);
  await expect(
    alerts.map((a) => textOf(a.querySelector(".ds-alert__description") as HTMLElement)),
  ).toEqual([c.culture.source, c.culture.source]);
  await expect(own.querySelectorAll('.ds-alert:not([data-variant="warning"])')).toHaveLength(0);
  // After the family line, before the note that no palette is built from it.
  await expect(ownKinds(own)).toEqual(["line", "colour", "line", "culture", "line", "checks"]);
  await expect(textOf(own.children[2] as HTMLElement)).toBe(
    fill(c.own.family, { family: familyOf(m, "yellow") }),
  );
  // The colour and its checks stay, and nothing is blocked.
  await expect(textOf(own.querySelector("[data-own-hex]") as HTMLElement)).toBe("#785A00");
  await expect(bgOf(own.querySelector("[data-swatch=own]") as Element)).toBe(rgbOf("#785A00"));
  await expect(ownChecksOf(v)).toHaveLength(5);
  await expect(v.querySelectorAll(":disabled, [aria-disabled=true]")).toHaveLength(0);
  // The caution changed no check: the colour is not crowded among the stand-ins and is no feedback family... of its own kind.
  await expect(badgesOf(ownChecksOf(v)[0] as HTMLElement)).toHaveLength(0);
  await expectLabels(v, m, false);
  expectCautionLines(culture);
  if (locale === "th") {
    for (const alert of alerts) expectNoGlyphClip(alert, canvasElement);
    await expectNoLetterSpacing(v);
  }
}

export const ColorCaution: Story = {
  name: "Colour with a Thai culture caution",
  render: hosted("th", ownCaution("th")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await cautionPlay(canvasElement, th, "th");
  },
};

export const ColorCautionEnglish: Story = {
  name: "Colour with a Thai culture caution, English",
  render: hosted("en", ownCaution("en")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await cautionPlay(canvasElement, en, "en");
  },
};

export const ColorCautionNarrow: Story = {
  name: "Colour with a Thai culture caution, narrow",
  render: narrowHost("th", ownCaution("th"), "light"),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    const v = viewOf(canvasElement);
    await expectFitsAt360(canvasElement);
    await expectOneStartEdge(v);
    await cautionPlay(canvasElement, th, "th");
  },
};

export const ColorCautionNarrowDark: Story = {
  name: "Colour with a Thai culture caution, narrow, dark",
  render: narrowHost("th", ownCaution("th"), "dark"),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await expectFitsAt360(canvasElement);
    await cautionPlay(canvasElement, th, "th");
  },
};

/**
 * The same caution at the other two phone widths of design B7: the text column is 234 and 258 px
 * inside the Alert (204 at 360), and the Thai lines break between phrases at each.
 */
async function cautionPhonePlay(canvasElement: HTMLElement, width: 390 | 414) {
  const frame = canvasElement.querySelector<HTMLElement>("[data-narrow]") as HTMLElement;
  await expect(frame.getBoundingClientRect().width).toBe(width);
  await expect(frame.scrollWidth).toBeLessThanOrEqual(frame.clientWidth);
  await expectOneStartEdge(viewOf(canvasElement));
  await cautionPlay(canvasElement, th, "th");
}

export const ColorCaution390: Story = {
  name: "Colour with a Thai culture caution, 390",
  render: narrowHost("th", ownCaution("th"), "light", 390),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await cautionPhonePlay(canvasElement, 390);
  },
};

export const ColorCaution414: Story = {
  name: "Colour with a Thai culture caution, 414",
  render: narrowHost("th", ownCaution("th"), "light", 414),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await cautionPhonePlay(canvasElement, 414);
  },
};

export const ColorCautionNarrowEnglish: Story = {
  name: "Colour with a Thai culture caution, narrow, English",
  render: narrowHost("en", ownCaution("en"), "light"),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await expectFitsAt360(canvasElement);
    await cautionPlay(canvasElement, en, "en");
  },
};

/**
 * The caution on the rules' signature (design B5): a labelled fixture, since no state the rules
 * reach gives one. The block sits after the signature's reason and before its rule line.
 */
async function signatureCautionPlay(canvasElement: HTMLElement, m: Messages) {
  const v = viewOf(canvasElement);
  const sig = fieldOf(v, "signature");
  await expect(dataOf(decided("th")).signatureCulture).toEqual([]);
  const culture = sig.querySelector("[data-culture]") as HTMLElement;
  await expect(culture.parentElement).toBe(sig);
  const alerts = [...culture.querySelectorAll<HTMLElement>(".ds-alert")];
  await expect(alerts).toHaveLength(1);
  await expect(alerts[0]?.dataset["variant"]).toBe("warning");
  await expect(textOf(alerts[0]?.querySelector(".ds-alert__title") as HTMLElement)).toBe(
    m.business.color.culture.yellow,
  );
  await expect(textOf(alerts[0]?.querySelector(".ds-alert__description") as HTMLElement)).toBe(
    m.business.color.culture.source,
  );
  const reason = decisionBlocks(sig)[2] as HTMLElement;
  expectCautionLines(culture);
  await expectBefore(reason, culture, "after the signature's reason");
  await expectBefore(culture, sig.querySelector("[data-rule]") as Element, "before its rule line");
  // The palette above it is the rules' own: the caution changes nothing.
  await expect(sig.querySelector("[data-signature-lead]")).not.toBeNull();
  await expect(v.querySelector("[data-own]")).toBeNull();
}

export const ColorSignatureCaution: Story = {
  name: "Colour with a caution on the rules' signature",
  render: hosted("th", signatureCautioned("th")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await signatureCautionPlay(canvasElement, th);
  },
};

export const ColorSignatureCautionEnglish: Story = {
  name: "Colour with a caution on the rules' signature, English",
  render: hosted("en", signatureCautioned("en")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await signatureCautionPlay(canvasElement, en);
  },
};

// ----- both candidates crowded, and the owner's colour with no competitors yet -----

/** The both-crowded state after the owner gave a colour: the block alone, and no control. */
async function bothCrowdedKeptPlay(canvasElement: HTMLElement, m: Messages) {
  const c = m.business.color;
  const v = viewOf(canvasElement);
  const sig = fieldOf(v, "signature");
  // The rules' line about the two families leaves with their signature (ORV-363), and so does the
  // next step that gives an own colour (the designer's sign-off of PR 264, S2).
  await expect([...sig.children].map((el) => el.tagName)).toEqual(["H3", "DIV"]);
  await expect(textOf(sig)).not.toContain(
    fill(c.bothCrowded, { first: familyOf(m, "lime"), second: familyOf(m, "cyan") }),
  );
  await expect(sig.querySelector("[data-both-crowded-next]")).toBeNull();
  await expect(textOf(sig)).not.toContain(c.bothCrowdedNext);
  await expect(sig.lastElementChild).toBe(ownOf(v));
  await expect(textOf(v.querySelector("[data-own-hex]") as HTMLElement)).toBe("#7A22C7");
  await expect(ownGiveOf(v)).toBeNull();
  await expect(buttonsOf(v).map(textOf)).toEqual([c.lineupChange.open]);
  await expectChangeControl(v, m, "lineup");
  // No lineup is crowded in violet, so the crowd check passes with no entry of the family.
  const crowd = ownChecksOf(v)[0] as HTMLElement;
  await expect(textOf(checkLinesOf(crowd)[0] as HTMLElement)).toBe(c.checks.pass);
  await expect(badgesOf(crowd)).toHaveLength(0);
}

/** The partly state with an owner's colour and no lineup: the crowd check says it did not run, and why. */
async function waitsOwnPlay(canvasElement: HTMLElement, m: Messages) {
  const c = m.business.color;
  const v = viewOf(canvasElement);
  const crowd = ownChecksOf(v)[0] as HTMLElement;
  await expect(crowd.dataset["check"]).toBe("crowd");
  await expect(textOf(checkLinesOf(crowd)[0] as HTMLElement)).toBe(
    fill(c.checks.notRun, { why: c.own.notRunNoLineup }),
  );
  await expect(badgesOf(crowd)).toHaveLength(0);
  await expect(ownChecksOf(v)).toHaveLength(5);
  // The page check runs: the greys and the background are decided without a lineup.
  await expect(
    textOf(checkLinesOf(ownChecksOf(v)[3] as HTMLElement)[0] as HTMLElement),
  ).not.toContain(fill(c.checks.notRun, { why: c.own.notRunNoCanvas }));
  // Only the lineup opener is left: the owner's colour is stored.
  await expect(buttonsOf(v).map(textOf)).toEqual([c.give]);
}

export const ColorBothCrowdedKept: Story = {
  name: "Colour when both candidates are crowded, own colour kept",
  render: hosted("th", bothCrowdedOwn("th")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await bothCrowdedKeptPlay(canvasElement, th);
  },
};

export const ColorBothCrowdedKeptEnglish: Story = {
  name: "Colour when both candidates are crowded, own colour kept, English",
  render: hosted("en", bothCrowdedOwn("en")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await bothCrowdedKeptPlay(canvasElement, en);
  },
};

export const ColorBothCrowdedNarrow: Story = {
  name: "Colour when both candidates are crowded, narrow",
  render: narrowHost("th", bothCrowded("th"), "light"),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    const v = viewOf(canvasElement);
    await expectFitsAt360(canvasElement);
    await expectOneStartEdge(v);
    await bothCrowdedPlay(canvasElement, th);
    expectPhraseLines(v.querySelector("[data-both-crowded-next]") as HTMLElement);
  },
};

export const ColorBothCrowdedNarrowDark: Story = {
  name: "Colour when both candidates are crowded, narrow, dark",
  render: narrowHost("th", bothCrowded("th"), "dark"),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await expectFitsAt360(canvasElement);
    await bothCrowdedPlay(canvasElement, th);
  },
};

export const ColorWaitsOwn: Story = {
  name: "Colour with the owner's colour and no competitors yet",
  render: hosted("th", partlyOwn("th")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await waitsOwnPlay(canvasElement, th);
  },
};

export const ColorWaitsOwnEnglish: Story = {
  name: "Colour with the owner's colour and no competitors yet, English",
  render: hosted("en", partlyOwn("en")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await waitsOwnPlay(canvasElement, en);
  },
};

// ======================================================================================
// Changing the competitors' colours (ORV-321 PR B, rows 37 to 46; design D1 to D10)
// ======================================================================================

/** The entries a project holds before its lineup is saved again: the stub's save puts the new lineup after them. */
const CHANGE_BEFORE = withoutLineupEntries(POINT_4);

/** The brands of a lineup as the stub's save call carries them: names as typed, colours in upper case. */
const requestOf = (lineup: ReadonlyArray<{ name: string; hex: string }>): EntryRequest => ({
  node: "competitive-frame",
  kind: "lineup",
  payload: { lineup: lineup.map((row) => ({ name: row.name, hex: row.hex.toUpperCase() })) },
});

/** Row 46 (`colour-swatch-1`): no lineup colour is drawn as a fill, anywhere in the view or its editor. */
async function expectNoLineupFill(v: HTMLElement, lineup: ReadonlyArray<{ hex: string }>) {
  const hexes = lineup.map((row) => row.hex.toUpperCase());
  const fills = hexes.map((hex) => rgbOf(hex));
  await expect(
    v.querySelectorAll("[data-editor] [style], [data-editor] [data-swatch]"),
  ).toHaveLength(0);
  await expect(fieldOf(v, "lineup")?.querySelectorAll("[style]") ?? []).toHaveLength(0);
  for (const el of v.querySelectorAll<HTMLElement>("[style]")) {
    await expect(fills, `${el.dataset["swatch"] ?? el.tagName}`).not.toContain(bgOf(el));
    for (const hex of hexes) {
      await expect(el.getAttribute("style")?.toUpperCase() ?? "").not.toContain(hex);
    }
  }
}

/** The editor row's two inputs as values, in order. */
const rowValues = (v: HTMLElement) =>
  rowsOf(v).map((row) => inputsOf(row).map((input) => input.value));

/**
 * Row 37 (design D5, row 46): the editor opened by `lineupChange.open` is the lineup editor filled
 * with the stored brands: in its head the question, the rule and the note (and the group's
 * description names the rule then the note), one row per stored brand in the stored order each with
 * its name and colour as text in two inputs and a Remove, Add a brand, `lineupChange.save` primary
 * and Cancel, focus on row 1's brand name; no colour of it is drawn.
 */
async function expectChangeEditor(
  v: HTMLElement,
  m: Messages,
  stored: ReadonlyArray<{ name: string; hex: string }>,
) {
  const c = m.business.color;
  const editor = editorOf(v) as HTMLElement;
  await expect(editor).not.toBeNull();
  // The editor replaces the view below the head: no control and no decision is left beside it.
  await expect(v.querySelector("[data-fields], [data-change], [data-choice=giveOwn]")).toBeNull();
  await expect(within(v).getByRole("group", { name: m.business.question.lineup })).toBe(editor);
  const head = editor.firstElementChild as HTMLElement;
  // The image line (ORV-338 design C6), the hint and the limits, follows the note, once; every row
  // carries the button.
  await expect(linesOf(head)).toEqual([
    m.business.question.lineup,
    c.crowdRule,
    c.lineupChange.note,
    imageHeadLineOf(m, m === en ? "en" : "th"),
  ]);
  const [questionLine, ruleLine, noteLine, hintLine] = [...head.children] as HTMLElement[];
  await expect(noteLine?.matches("[data-change-note]")).toBe(true);
  await expect(hintLine?.matches("[data-image-hint]")).toBe(true);
  await expect(editor.querySelectorAll("[data-image]")).toHaveLength(stored.length);
  await expect(editor.querySelectorAll("[data-choice=image]")).toHaveLength(stored.length);
  await expect(editor.querySelectorAll(".ds-file-upload")).toHaveLength(0);
  await expect(editor.getAttribute("aria-labelledby")).toBe(questionLine?.id);
  await expect(editor.getAttribute("aria-describedby")).toBe(`${ruleLine?.id} ${noteLine?.id}`);
  await expect(rowsOf(v)).toHaveLength(stored.length);
  // F1 (design C7): with no proposal a row is at most 168 px tall where the editor lays its fields
  // in two columns (its container is 32rem wide or more).
  const wide = editor.getBoundingClientRect().width >= 512;
  for (const [index, row] of rowsOf(v).entries()) {
    if (wide) await expect(row.getBoundingClientRect().height).toBeLessThanOrEqual(168);
    const entry = stored[index] as { name: string; hex: string };
    await expect(textOf(row.querySelector("[data-row-head] p") as HTMLElement)).toBe(
      fill(c.row, { n: index + 1 }),
    );
    await expect(inputsOf(row).map((input) => input.value)).toEqual([entry.name, entry.hex]);
    await expect(within(row).getByLabelText(c.brandName)).toBe(inputsOf(row)[0]);
    await expect(within(row).getByLabelText(c.hex)).toBe(inputsOf(row)[1]);
    if (stored.length > 1) {
      await expect(removeOf(row)).toHaveAttribute(
        "aria-label",
        fill(c.remove, { name: entry.name }),
      );
    }
  }
  await expect(addOf(v, m)).not.toBeNull();
  await expect(textOf(saveOf(v))).toBe(c.lineupChange.save);
  await expect(saveOf(v).dataset["variant"]).toBe("primary");
  await expect(textOf(cancelOf(v))).toBe(m.business.positioning.cancel);
  await expect(cancelOf(v).dataset["variant"]).toBe("secondary");
  await focusedIs(inputsOf(rowsOf(v)[0] as HTMLElement)[0]);
  await expectNoLineupFill(v, stored);
  await expect(textOf(editor)).not.toMatch(/#[0-9A-Fa-f]{6}/);
}

/**
 * Rows 37 and 39, with row 46's no-fill read, on the decided view of row 12's project: before the
 * press one `lineupChange.open` and no `business.color.give`; after it the filled editor; a brand
 * taken out, the colour `#000000` written over `stand-in-a`'s and a row added are dropped by Cancel
 * with no call, focus on `lineupChange.open`, the seven stored brands and the same decisions as
 * before, and opening the editor again shows the stored brands, not the edits.
 */
async function changePlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  enter.mockReset();
  const v = viewOf(canvasElement);
  const readView = () => ({
    signature: textOf(fieldOf(v, "signature")),
    crowded: textOf(fieldOf(v, "crowded")),
    state: textOf(stateLineOf(v)),
  });
  const before = readView();
  await expectDecided(v, m, locale);
  await expectNoLineupFill(v, STAND_IN);
  await openClosed(v);
  await userEvent.click(changeOf(v));
  await waitFor(() => expect(editorOf(v)).not.toBeNull());
  await expectChangeEditor(v, m, STAND_IN);
  await expect(enter).toHaveBeenCalledTimes(0);

  // Edit three ways, then Cancel: the edits go and nothing is sent.
  await userEvent.click(removeOf(rowsOf(v)[1] as HTMLElement) as HTMLElement);
  await waitFor(() => expect(rowsOf(v)).toHaveLength(6));
  await put(inputsOf(rowsOf(v)[0] as HTMLElement)[1], "#000000");
  await userEvent.click(addOf(v, m) as HTMLElement);
  await waitFor(() => expect(rowsOf(v)).toHaveLength(7));
  await expectNoLineupFill(v, [...STAND_IN, { hex: "#000000" }]);
  await userEvent.click(cancelOf(v));
  await waitFor(() => expect(editorOf(v)).toBeNull());
  await expect(enter).toHaveBeenCalledTimes(0);
  await focusedIs(changeOf(v));
  await openClosed(v);
  await expect(lineupNamesOf(v)).toEqual(STAND_IN.map((row) => row.name));
  await openClosed(v);
  await expect(lineupHexesOf(v)).toEqual(STAND_IN.map((row) => row.hex));
  await expect(readView()).toEqual(before);
  await expectDecided(v, m, locale);

  // Opening it again fills from the stored brands, not from the edits.
  await openClosed(v);
  await userEvent.click(changeOf(v));
  await waitFor(() => expect(editorOf(v)).not.toBeNull());
  await expectChangeEditor(v, m, STAND_IN);
  await expect(rowValues(v)).toEqual(STAND_IN.map((row) => [row.name, row.hex]));
  await userEvent.click(cancelOf(v));
  await waitFor(() => expect(editorOf(v)).toBeNull());
  await focusedIs(changeOf(v));
  await expect(enter).toHaveBeenCalledTimes(0);
}

export const ColorChange: Story = {
  name: "Change the competitors' colours",
  render: hosted("th", decided("th"), { saved: CHANGE_BEFORE }),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await changePlay(canvasElement, th, "th");
  },
};

export const ColorChangeEnglish: Story = {
  name: "Change the competitors' colours, English",
  render: hosted("en", decided("en"), { saved: CHANGE_BEFORE }),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await changePlay(canvasElement, en, "en");
  },
};

export const ColorChangeDark: Story = {
  name: "Change the competitors' colours, dark",
  render: darkHost("th", decided("th"), { saved: CHANGE_BEFORE }),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await changePlay(canvasElement, th, "th");
  },
};

/** What the crowded line says for a list of families, and the families it must not name. */
async function expectCrowded(
  v: HTMLElement,
  m: Messages,
  locale: Lang,
  crowded: ReadonlyArray<keyof Messages["business"]["color"]["family"]>,
  absent: ReadonlyArray<keyof Messages["business"]["color"]["family"]> = [],
) {
  const field = fieldOf(v, "crowded");
  await expect(linesOf(field)).toEqual([
    m.business.field.crowded,
    crowdedLine(m, locale, crowded),
    m.business.color.crowdRule,
  ]);
  for (const family of absent) {
    await expect(textOf(field)).not.toContain(familyOf(m, family));
  }
}

/**
 * Row 40 (W9): on row 20's project with the owner's colour, taking out `stand-in-b` and `stand-in-c`
 * and saving makes one call with the five brands, closes the editor and leaves focus on the scroll
 * region at its top. The list is the five with their colours as text and `givenByYou`, the crowded
 * families are ink and orange with no violet, no thin line, the owner's colour is as row 21 shows
 * it with its crowd check now passed and no crowded line, and neither dropped brand is anywhere.
 */
async function changeSavedPlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  enter.mockReset();
  enter.mockResolvedValue({ ok: true });
  const c = m.business.color;
  const v = viewOf(canvasElement);
  const five = STAND_IN.filter((row) => row.name !== "stand-in-b" && row.name !== "stand-in-c");
  await expectCrowded(v, m, locale, ["ink", "orange", "violet"]);
  await openClosed(v);
  await userEvent.click(changeOf(v));
  await waitFor(() => expect(rowsOf(v)).toHaveLength(7));
  await userEvent.click(removeOf(rowsOf(v)[1] as HTMLElement) as HTMLElement);
  await waitFor(() => expect(rowsOf(v)).toHaveLength(6));
  await userEvent.click(removeOf(rowsOf(v)[1] as HTMLElement) as HTMLElement);
  await waitFor(() => expect(rowsOf(v)).toHaveLength(5));
  await expect(rowValues(v)).toEqual(five.map((row) => [row.name, row.hex]));
  await userEvent.click(saveOf(v));
  await waitFor(() => expect(editorOf(v)).toBeNull());
  await expect(enter).toHaveBeenCalledTimes(1);
  await expect(enter).toHaveBeenCalledWith(requestOf(five));

  // The view is built from the five brands.
  await openClosed(v);
  await expect(lineupNamesOf(v)).toEqual(five.map((row) => row.name));
  await openClosed(v);
  await expect(lineupHexesOf(v)).toEqual(five.map((row) => row.hex));
  await expect(textOf(fieldOf(v, "lineup").querySelector(":scope > p") as HTMLElement)).toBe(
    c.givenByYou,
  );
  await expectCrowded(v, m, locale, ["ink", "orange"], ["violet"]);
  await expect(v.querySelector("[data-lineup-thin]")).toBeNull();
  await expectChangeControl(v, m, "lineup");
  // The owner's colour is as row 21 shows it, but its crowd check passes now.
  await expect(textOf(v.querySelector("[data-own-hex]") as HTMLElement)).toBe("#7A22C7");
  const crowd = ownChecksOf(v)[0] as HTMLElement;
  await expect(textOf(checkLinesOf(crowd)[0] as HTMLElement)).toBe(c.checks.pass);
  await expect(badgesOf(crowd)).toHaveLength(0);
  await expect(checkLinesOf(crowd), "the result and no failure line").toHaveLength(1);
  await expect(textOf(v)).not.toContain(
    fill(c.fail.crowded, { family: familyOf(m, "violet"), entries: "3" }),
  );
  for (const gone of STAND_IN.filter((row) => !five.includes(row))) {
    await expect(textOf(v), gone.name).not.toContain(gone.name);
    await expect(textOf(v), gone.hex).not.toContain(gone.hex);
  }
  await expectNoLineupFill(v, five);
  const region = regionOf(canvasElement);
  await focusedIs(region);
  await waitFor(() => expect(region.scrollTop).toBe(0));
}

export const ColorChangeSaved: Story = {
  name: "Change the competitors' colours, saved",
  render: hosted("th", ownColour("th"), {
    scroll: true,
    saved: withoutLineupEntries(OWN_POINTS, OWN_HEX),
  }),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await changeSavedPlay(canvasElement, th, "th");
  },
};

export const ColorChangeSavedEnglish: Story = {
  name: "Change the competitors' colours, saved, English",
  render: hosted("en", ownColour("en"), {
    scroll: true,
    saved: withoutLineupEntries(OWN_POINTS, OWN_HEX),
  }),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await changeSavedPlay(canvasElement, en, "en");
  },
};

/** The two lime brands of row 41, added to the seven. */
const LIME_ADDED = [
  { name: "lime-a", hex: "#84CC16" },
  { name: "lime-b", hex: "#A3E635" },
];

/**
 * Row 41 (W9): on row 12's project, whose signature is lime, adding `lime-a` and `lime-b` and
 * saving makes the lime candidate crowded, so the signature reads cyan by the warm fallback with the
 * fallback reason quoting lime, the palette's colours and groups of that decision are shown, the
 * crowded families are ink, lime, orange and violet, and the checks pass. The nine brands go in the
 * call, the new two last.
 */
async function changeSignaturePlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  enter.mockReset();
  enter.mockResolvedValue({ ok: true });
  const c = m.business.color;
  const v = viewOf(canvasElement);
  await expectDecision(
    v,
    m,
    "signature",
    familyOf(m, "lime"),
    fill(c.because.signature, { expressive: "4", warm: "4", family: familyOf(m, "lime") }),
    "color.signature.lime-warm",
  );
  await openClosed(v);
  await userEvent.click(changeOf(v));
  await waitFor(() => expect(rowsOf(v)).toHaveLength(7));
  for (const [i, brand] of LIME_ADDED.entries()) {
    await userEvent.click(addOf(v, m) as HTMLElement);
    await waitFor(() => expect(rowsOf(v)).toHaveLength(8 + i));
    await focusedIs(inputsOf(rowsOf(v)[7 + i] as HTMLElement)[0]);
    const [name, hex] = inputsOf(rowsOf(v)[7 + i] as HTMLElement);
    await put(name, brand.name);
    await put(hex, brand.hex);
  }
  await userEvent.click(saveOf(v));
  await waitFor(() => expect(editorOf(v)).toBeNull());
  await expect(enter).toHaveBeenCalledTimes(1);
  await expect(enter).toHaveBeenCalledWith(requestOf([...STAND_IN, ...LIME_ADDED]));

  await expectDecision(
    v,
    m,
    "signature",
    familyOf(m, "cyan"),
    fill(c.because.fallback, {
      expressive: "4",
      warm: "4",
      preferred: familyOf(m, "lime"),
      family: familyOf(m, "cyan"),
    }),
    "color.signature.cyan-warm-fallback",
  );
  // The colours, the groups and the checks of that palette.
  await expect(v.querySelector("[data-signature-lead]")).not.toBeNull();
  await expect(v.querySelectorAll("[data-signature-groups] [data-group]").length).toBeGreaterThan(
    0,
  );
  await expectCrowded(v, m, locale, ["ink", "lime", "orange", "violet"]);
  const checks = panelOf(v, "checks");
  await expect(textOf(triggerOf(checks))).toBe(c.checks.title);
  await expect(textOf(checks.querySelector("[data-verdict]") as HTMLElement)).toBe(c.checks.pass);
  await openClosed(v);
  await expect(lineupNamesOf(v)).toEqual([...STAND_IN, ...LIME_ADDED].map((row) => row.name));
  await expect(lineupHexesOf(v).slice(7)).toEqual(LIME_ADDED.map((row) => row.hex));
  await expectChangeControl(v, m, "lineup");
}

export const ColorChangeSignature: Story = {
  name: "Change the competitors' colours, signature follows",
  render: hosted("th", decided("th"), { scroll: true, saved: CHANGE_BEFORE }),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await changeSignaturePlay(canvasElement, th, "th");
  },
};

export const ColorChangeSignatureEnglish: Story = {
  name: "Change the competitors' colours, signature follows, English",
  render: hosted("en", decided("en"), { scroll: true, saved: CHANGE_BEFORE }),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await changeSignaturePlay(canvasElement, en, "en");
  },
};

/**
 * Row 42 (`lineup-thin-1`): a lineup of two shows `lineupThin` with the control under it; adding
 * `stand-in-f` and saving takes the line away and puts the control under the list; opening again,
 * taking `stand-in-f` out and saving brings the line back with the count 2 and the control under it.
 */
async function changeThinPlay(canvasElement: HTMLElement, m: Messages) {
  enter.mockReset();
  enter.mockResolvedValue({ ok: true });
  const c = m.business.color;
  const v = viewOf(canvasElement);
  const [a, d] = TWO_BRANDS as [{ name: string; hex: string }, { name: string; hex: string }];
  const f = { name: "stand-in-f", hex: "#D2691E" };
  await expect(textOf(v.querySelector("[data-lineup-thin]") as HTMLElement)).toBe(
    fill(c.lineupThin, { count: "2" }),
  );
  await expectChangeControl(v, m, "thin");
  await openClosed(v);
  await userEvent.click(changeOf(v));
  await waitFor(() => expect(rowsOf(v)).toHaveLength(2));
  await expect(rowValues(v)).toEqual([a, d].map((row) => [row.name, row.hex]));
  await userEvent.click(addOf(v, m) as HTMLElement);
  await waitFor(() => expect(rowsOf(v)).toHaveLength(3));
  await focusedIs(inputsOf(rowsOf(v)[2] as HTMLElement)[0]);
  await put(inputsOf(rowsOf(v)[2] as HTMLElement)[0], f.name);
  await put(inputsOf(rowsOf(v)[2] as HTMLElement)[1], f.hex);
  await userEvent.click(saveOf(v));
  await waitFor(() => expect(editorOf(v)).toBeNull());
  await expect(enter).toHaveBeenLastCalledWith(requestOf([a, d, f]));
  await expect(v.querySelector("[data-lineup-thin]")).toBeNull();
  await openClosed(v);
  await expect(lineupNamesOf(v)).toEqual([a.name, d.name, f.name]);
  await expectChangeControl(v, m, "lineup");

  await openClosed(v);
  await userEvent.click(changeOf(v));
  await waitFor(() => expect(rowsOf(v)).toHaveLength(3));
  await userEvent.click(removeOf(rowsOf(v)[2] as HTMLElement) as HTMLElement);
  await waitFor(() => expect(rowsOf(v)).toHaveLength(2));
  await userEvent.click(saveOf(v));
  await waitFor(() => expect(editorOf(v)).toBeNull());
  await expect(enter).toHaveBeenLastCalledWith(requestOf([a, d]));
  await expect(enter).toHaveBeenCalledTimes(2);
  await waitFor(() => expect(v.querySelector("[data-lineup-thin]")).not.toBeNull());
  await expect(textOf(v.querySelector("[data-lineup-thin]") as HTMLElement)).toBe(
    fill(c.lineupThin, { count: "2" }),
  );
  await openClosed(v);
  await expect(lineupNamesOf(v)).toEqual([a.name, d.name]);
  await expectChangeControl(v, m, "thin");
}

export const ColorChangeThin: Story = {
  name: "Change the competitors' colours, thin lineup",
  render: hosted("th", twoBrands("th"), { scroll: true, saved: CHANGE_BEFORE }),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await changeThinPlay(canvasElement, th);
  },
};

export const ColorChangeThinEnglish: Story = {
  name: "Change the competitors' colours, thin lineup, English",
  render: hosted("en", twoBrands("en"), { scroll: true, saved: CHANGE_BEFORE }),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await changeThinPlay(canvasElement, en);
  },
};

/** Clears an input without typing into it: the field is empty and nothing else changes. */
async function clearField(input: HTMLInputElement) {
  await userEvent.clear(input);
  await waitFor(() => expect(input.value).toBe(""));
}

/**
 * Row 43 (`lineup-input-1` through the change editor): each refusal shows exactly one line under its
 * field with focus on it, keeps every row and its text, and makes no call: a colour not in the form,
 * a repeated name (the case ignored), a name cleared with its colour kept, every field cleared, and a
 * name of 61 characters. Cancel then shows the seven stored brands.
 */
async function changeRefusedPlay(canvasElement: HTMLElement, m: Messages) {
  enter.mockReset();
  const c = m.business.color;
  const v = viewOf(canvasElement);
  await openClosed(v);
  await userEvent.click(changeOf(v));
  await waitFor(() => expect(rowsOf(v)).toHaveLength(7));
  const rowAt = (n: number) => inputsOf(rowsOf(v)[n] as HTMLElement);
  const stored = STAND_IN.map((row) => [row.name, row.hex]);

  // A colour not written as # and six characters, under the colour.
  await put(rowAt(0)[1], "7A22C7");
  await userEvent.click(saveOf(v));
  await expectOneProblem(v, rowAt(0)[1], c.hexInvalid);
  await expect(textOf(saveOf(v))).toBe(c.lineupChange.save);
  await put(rowAt(0)[1], STAND_IN[0]?.hex ?? "");

  // The first brand's name again with its case changed, under the later row's name.
  await put(rowAt(1)[0], "STAND-IN-A");
  await userEvent.click(saveOf(v));
  await expectOneProblem(v, rowAt(1)[0], c.nameRepeated);
  await put(rowAt(1)[0], STAND_IN[1]?.name ?? "");

  // A name cleared with its colour kept: the row is incomplete, under the name.
  await clearField(rowAt(2)[0]);
  await userEvent.click(saveOf(v));
  await expectOneProblem(v, rowAt(2)[0], c.rowIncomplete);
  await expect(rowAt(2)[1].value).toBe(STAND_IN[2]?.hex);
  await put(rowAt(2)[0], STAND_IN[2]?.name ?? "");
  await expect(rowValues(v)).toEqual(stored);

  // Both fields of every row cleared: the lineup is required, under the first row's name.
  for (const [name, hex] of rowsOf(v).map(inputsOf)) {
    await clearField(name);
    await clearField(hex);
  }
  await userEvent.click(saveOf(v));
  await expectOneProblem(v, rowAt(0)[0], c.lineupRequired);
  await expect(rowsOf(v)).toHaveLength(7);

  // A name of 61 characters, under the name, the bound shown.
  await put(rowAt(0)[0], "x".repeat(61));
  await put(rowAt(0)[1], STAND_IN[0]?.hex ?? "");
  await userEvent.click(saveOf(v));
  await expectOneProblem(v, rowAt(0)[0], fill(m.business.intake.tooLong, { max: "60" }));
  await expect(rowsOf(v)).toHaveLength(7);
  await expect(enter).toHaveBeenCalledTimes(0);

  // Cancel: the view shows the seven stored brands again.
  await userEvent.click(cancelOf(v));
  await waitFor(() => expect(editorOf(v)).toBeNull());
  await openClosed(v);
  await expect(lineupNamesOf(v)).toEqual(STAND_IN.map((row) => row.name));
  await openClosed(v);
  await expect(lineupHexesOf(v)).toEqual(STAND_IN.map((row) => row.hex));
  await focusedIs(changeOf(v));
  await expect(enter).toHaveBeenCalledTimes(0);
}

export const ColorChangeRefused: Story = {
  name: "Change the competitors' colours, refused",
  render: hosted("th", decided("th"), { saved: CHANGE_BEFORE }),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await changeRefusedPlay(canvasElement, th);
  },
};

export const ColorChangeRefusedEnglish: Story = {
  name: "Change the competitors' colours, refused, English",
  render: hosted("en", decided("en"), { saved: CHANGE_BEFORE }),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await changeRefusedPlay(canvasElement, en);
  },
};

/**
 * Row 43's twentieth row and the equal save, and row 44's answer at the door: rows added until there
 * are 20 give way to `lineupMax` with no Add; a save of the stored brands with the added rows left
 * empty is a change to nothing, so the editor closes as Cancel does with no call (design D6); a save
 * of a real change while the write limit is spent shows the wait under the buttons, keeps the editor,
 * its rows and their text, and saves nothing.
 */
async function changeLimitsPlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  enter.mockReset();
  const c = m.business.color;
  const v = viewOf(canvasElement);
  await openClosed(v);
  await userEvent.click(changeOf(v));
  await waitFor(() => expect(rowsOf(v)).toHaveLength(7));
  while (rowsOf(v).length < 20) {
    await userEvent.click(addOf(v, m) as HTMLElement);
  }
  await waitFor(() => expect(rowsOf(v)).toHaveLength(20));
  await expect(addOf(v, m)).toBeNull();
  await expect(textOf(v.querySelector("[data-add]") as HTMLElement)).toBe(c.lineupMax);
  await expectRowHeads(v);

  // The 13 rows added are empty: the save is a change to nothing.
  await userEvent.click(saveOf(v));
  await waitFor(() => expect(editorOf(v)).toBeNull());
  await expect(enter).toHaveBeenCalledTimes(0);
  await focusedIs(changeOf(v));
  await openClosed(v);
  await expect(lineupNamesOf(v)).toEqual(STAND_IN.map((row) => row.name));

  // A real change at the limit: the door's answer shows, the rows stay.
  enter.mockResolvedValue({ ok: false, failure: RATE_LIMITED[locale] });
  await openClosed(v);
  await userEvent.click(changeOf(v));
  await waitFor(() => expect(rowsOf(v)).toHaveLength(7));
  await put(inputsOf(rowsOf(v)[0] as HTMLElement)[0], "stand-in-z");
  await userEvent.click(saveOf(v));
  await waitFor(() => expect(textOf(failureRegionOf(v))).toContain(RATE_LIMITED[locale]));
  await expect(enter).toHaveBeenCalledTimes(1);
  await expect(enter).toHaveBeenCalledWith(
    requestOf([{ name: "stand-in-z", hex: STAND_IN[0]?.hex ?? "" }, ...STAND_IN.slice(1)]),
  );
  await expect(editorOf(v)).not.toBeNull();
  await expect(rowsOf(v)).toHaveLength(7);
  await expect(inputsOf(rowsOf(v)[0] as HTMLElement)[0].value).toBe("stand-in-z");
  await expect(textOf(saveOf(v))).toBe(c.lineupChange.save);
  await expect(saveOf(v)).not.toHaveAttribute("aria-disabled");
  await userEvent.click(cancelOf(v));
  await waitFor(() => expect(editorOf(v)).toBeNull());
  await openClosed(v);
  await expect(lineupNamesOf(v)).toEqual(STAND_IN.map((row) => row.name));
  await expect(v.querySelector("[role=alert]")).toBeNull();
}

export const ColorChangeLimits: Story = {
  name: "Change the competitors' colours, at twenty brands and over the limit",
  render: hosted("th", decided("th"), { saved: CHANGE_BEFORE }),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await changeLimitsPlay(canvasElement, th, "th");
  },
};

export const ColorChangeLimitsEnglish: Story = {
  name: "Change the competitors' colours, at twenty brands and over the limit, English",
  render: hosted("en", decided("en"), { saved: CHANGE_BEFORE }),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await changeLimitsPlay(canvasElement, en, "en");
  },
};

// ----- the control in every state (row 38) -----

type ChangeCase = readonly [
  name: string,
  build: (locale: Lang) => BusinessView,
  place: "lineup" | "thin" | null,
];

/**
 * Row 38's ten views: the eight states of `lineup-change-1` with a stored lineup (decided, thin,
 * gated, both crowded, partly, asks for the personality, waits for another node, not decided), then
 * row 14's view with no lineup and row 13's project read only. The place is the control's by design
 * D2; null is a view with none.
 */
const CHANGE_CASES: ReadonlyArray<ChangeCase> = [
  ["change-decided", decided, "lineup"],
  ["change-thin", thinLineup, "thin"],
  ["change-gated", gated, "lineup"],
  ["change-both-crowded", bothCrowded, "lineup"],
  ["change-partly", changePartly, "lineup"],
  ["change-asks-personality", changeAsksPersonality, "lineup"],
  ["change-waits-positioning", changeWaitsPositioning, "lineup"],
  ["change-not-decided", changeNotDecided, "lineup"],
  ["change-no-lineup", partly, null],
  ["change-decided-readonly", decided, null],
];

const changeCases = (locale: Lang) =>
  CHANGE_CASES.map(([name, build]) => [name, build(locale)] as const);

/**
 * Row 38: the control shows once in each of the eight views with a lineup, in its place by D2, with
 * `give` in none of them; row 14's view has `give` and no change; the read-only view has neither.
 * The node's controls say the same, each from the stored entries: the three views built by changing
 * the rule result (gated, partly, not decided) keep the controls of their stored entries.
 */
async function changeEverywherePlay(canvasElement: HTMLElement, m: Messages) {
  await expectCaseLabels(
    canvasElement,
    CHANGE_CASES.map(([name]) => name),
  );
  for (const [name, build, place] of CHANGE_CASES) {
    const v = viewOf(canvasElement.querySelector(`[data-case="${name}"]`) as HTMLElement);
    const controls = dataOf(build("th")).controls;
    if (place !== null) {
      await expectChangeControl(v, m, place);
      await expect(controls, name).toContain("change");
      await expect(controls, name).not.toContain("give");
    } else if (name === "change-no-lineup") {
      await expectNoChangeControl(v);
      await expect(textOf(giveOf(v))).toBe(m.business.color.give);
      await expect(controls, name).toContain("give");
      await expect(controls, name).not.toContain("change");
    } else {
      await expectNoChangeControl(v);
      await expect(v.querySelectorAll("[data-choice]")).toHaveLength(0);
    }
  }
  // The patched views are the states their names say.
  await expect(dataOf(gated("th")).gated).toBe(true);
  await expect(dataOf(changePartly("th")).state).toBe("partly");
  await expect(dataOf(changePartly("th")).decisions?.canvas).toBeNull();
  await expect(dataOf(changeNotDecided("th")).notDecided).toBe(true);
  await expect(dataOf(changeAsksPersonality("th")).needsPersonality).toBe(true);
  await expect(dataOf(changeWaitsPositioning("th")).state).toBe("waiting");
  await expect(dataOf(bothCrowded("th")).signatureOpen?.why).toBe("bothCrowded");
}

export const ColorChangeEverywhere: Story = {
  name: "Change the competitors' colours wherever a lineup is stored",
  render: () =>
    inLocale("th", <LabelledCases locale="th" cases={changeCases("th")} nodeId="color" />),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await changeEverywherePlay(canvasElement, th);
  },
};

export const ColorChangeEverywhereEnglish: Story = {
  name: "Change the competitors' colours wherever a lineup is stored, English",
  render: () =>
    inLocale("en", <LabelledCases locale="en" cases={changeCases("en")} nodeId="color" />),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await changeEverywherePlay(canvasElement, en);
  },
};

// ----- at 360 -----

/**
 * Design D8 at 360 (the 314 px column): the view's blocks and the open editor's start on one edge
 * and fit the screen; the note breaks between its phrases (`expectPhraseLines`), the Thai marks of
 * the note and the button clear their boxes, and Cancel returns the border form of focus to the
 * control.
 */
async function changeNarrowPlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  enter.mockReset();
  const v = viewOf(canvasElement);
  await expectFitsAt360(canvasElement);
  await expectOneStartEdge(v);
  await expectChangeControl(v, m, "lineup");
  expectNoGlyphClip(changeOf(v), canvasElement);
  await openClosed(v);
  await userEvent.click(changeOf(v));
  await waitFor(() => expect(editorOf(v)).not.toBeNull());
  await expectChangeEditor(v, m, STAND_IN);
  await expectFitsAt360(canvasElement);
  await expectOneStartEdge(v);
  const note = v.querySelector("[data-change-note]") as HTMLElement;
  expectNoGlyphClip(note, canvasElement);
  if (locale === "th") expectPhraseLines(note);
  expectNoGlyphClip(saveOf(v), canvasElement);
  await expect(enter).toHaveBeenCalledTimes(0);
  await userEvent.click(cancelOf(v));
  await waitFor(() => expect(editorOf(v)).toBeNull());
  await focusedIs(changeOf(v));
  await expectFocusBorderForm(changeOf(v));
}

export const ColorChangeNarrow: Story = {
  name: "Change the competitors' colours, narrow",
  render: narrowHost("th", decided("th"), "light"),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await changeNarrowPlay(canvasElement, th, "th");
  },
};

export const ColorChangeNarrowDark: Story = {
  name: "Change the competitors' colours, narrow, dark",
  render: narrowHost("th", decided("th"), "dark"),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await changeNarrowPlay(canvasElement, th, "th");
  },
};

export const ColorChangeNarrowEnglish: Story = {
  name: "Change the competitors' colours, narrow, English",
  render: narrowHost("en", decided("en"), "light"),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await changeNarrowPlay(canvasElement, en, "en");
  },
};

export const ColorChangeThinNarrow: Story = {
  name: "Change the competitors' colours, thin lineup, narrow",
  render: narrowHost("th", thinLineup("th"), "light"),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    const v = viewOf(canvasElement);
    await expectFitsAt360(canvasElement);
    await expectOneStartEdge(v);
    await expectChangeControl(v, th, "thin");
    expectNoGlyphClip(changeOf(v), canvasElement);
    expectPhraseLines(v.querySelector("[data-lineup-thin]") as HTMLElement);
    await openClosed(v);
    await userEvent.click(changeOf(v));
    await waitFor(() => expect(rowsOf(v)).toHaveLength(2));
    await expectFitsAt360(canvasElement);
    await userEvent.click(cancelOf(v));
    await waitFor(() => expect(editorOf(v)).toBeNull());
    await focusedIs(changeOf(v));
    await expectFocusBorderForm(changeOf(v));
  },
};

// ----- row 46 and the swatch guard (no competitor value is drawn) -----

/** The change editor held open on row 12's brands, for a story that only reads it. */
function OpenChangeEditor({ locale }: { locale: Lang }) {
  const node = dataOf(decided(locale));
  const [editor, setEditor] = useState<FoundationEditor>({
    node: "color",
    part: "lineup",
    rows: STAND_IN.map(({ name, hex }, key) => ({ key, name, hex })),
  });
  return (
    <FoundationNodeView
      node={node}
      heading={false}
      controls={{ pending: null, onEnter: () => {}, editor, onEditor: setEditor }}
    />
  );
}

const BAD_OWN_HEXES = ["#7a22c7", "#7A22C7;background:url(x)", "red", "#FFF"] as const;

/**
 * The second guard of the owner's swatch (`colour-swatch-1`, the code review of PR 264, S1): a node
 * built by hand whose own colour is held in a form the engine never gives (lower case, a value that
 * carries a style rule) draws no fill, only the empty dashed frame, and shows the value as text.
 * Replacing `hexFill` with the raw value on the own path turns this red.
 */
async function ownBadHexPlay(canvasElement: HTMLElement) {
  const cases = [...canvasElement.querySelectorAll<HTMLElement>("[data-case]")];
  await expect(cases).toHaveLength(BAD_OWN_HEXES.length);
  for (const [i, el] of cases.entries()) {
    const own = ownOf(viewOf(el));
    await expect(own.querySelector("[data-swatch=own]")).toBeNull();
    await expect(own.querySelectorAll("[data-swatch=none]")).toHaveLength(1);
    await expect(own.querySelectorAll("[style]")).toHaveLength(0);
    await expect(textOf(own.querySelector("[data-own-hex]") as HTMLElement)).toBe(BAD_OWN_HEXES[i]);
  }
}

export const ColorOwnBadHex: Story = {
  name: "Colour with an owner's colour held in a form the engine never gives",
  render: () => (
    <>
      {BAD_OWN_HEXES.map((hex) => (
        <div key={hex} data-case={hex}>
          <Host locale="th" initial={ownColourBadHex("th", hex)} readOnly />
        </div>
      ))}
    </>
  ),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await ownBadHexPlay(canvasElement);
  },
};

export const ColorChangeReadOnly: Story = {
  name: "Colour with a lineup, read only",
  render: hosted("th", decided("th"), { readOnly: true }),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await readOnlyDecidedPlay(canvasElement, th);
  },
};

export const ColorChangeReadOnlyEnglish: Story = {
  name: "Colour with a lineup, read only, English",
  render: hosted("en", decided("en"), { readOnly: true }),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await readOnlyDecidedPlay(canvasElement, en);
  },
};

// ======================================================================================
// Typography (ORV-298 PR 2, `typography-node-1`)
// ======================================================================================

type Role = "reading" | "display";

const typView = (root: ParentNode) => viewOf(root, "typography");

/** A typography view held by the same host as Colour, with the stub saving on the same project. */
const typHosted =
  (locale: Lang, initial: BusinessView, options: { readOnly?: boolean; scroll?: boolean } = {}) =>
  () =>
    hosted(locale, initial, { ...options, nodeId: "typography" })();

/** The licence of the three families, as written, the same in both languages (design 6.3). */
const LICENCE = "SIL Open Font License 1.1";

/** What the three families show, by role: the name as written, its style key and the reason of its role. */
const FACES = {
  sarabun: { family: "Sarabun", style: "looped", because: "reading" },
  anuphan: { family: "Anuphan", style: "loopless", because: "display" },
  inter: { family: "Inter", style: "latinSans", because: null },
} as const;
/** W7: the families of each answer, per role, Thai first. */
const FAMILIES = {
  "thai-latin": { reading: ["sarabun", "inter"], display: ["anuphan", "inter"] },
  thai: { reading: ["sarabun"], display: ["anuphan"] },
  latin: { reading: ["inter"], display: ["inter"] },
} as const;

const scriptsGroupOf = (v: HTMLElement, m: Messages) =>
  within(v).getByRole("radiogroup", { name: m.business.question.scripts });
const scriptsRadioOf = (v: HTMLElement, m: Messages, scripts: ScriptsAnswer) =>
  within(scriptsGroupOf(v, m)).getByRole("radio", { name: scriptsWord(m, scripts) });
const checkedIn = (v: HTMLElement) =>
  v.querySelectorAll('[role="radio"][aria-checked="true"]').length;
/** The buttons of the view's row: the radios are buttons too, so they are not counted. */
const rowButtonsOf = (v: HTMLElement) => [...v.querySelectorAll<HTMLElement>("[data-row] button")];
/**
 * The lines of one face in reading order. A face is a Row since round 3 (design R3-F): the family is
 * its title and the style, licence and reason lines are paragraphs of its meta.
 */
const faceLinesOf = (face: HTMLElement) => [
  ...face.querySelectorAll<HTMLElement>("[data-value], .ds-row__meta > p"),
];
const facesOf = (v: HTMLElement, field: "readingFace" | "displayFace") =>
  [...fieldOf(v, field).querySelectorAll<HTMLElement>("[data-face]")].map((face) =>
    faceLinesOf(face).map(textOf),
  );
const faceLines = (m: Messages, id: keyof typeof FACES, role: Role) => {
  const face = FACES[id];
  return [
    face.family,
    styleWord(m, face.style),
    fill(m.business.typography.licence, { licence: LICENCE }),
    ...(face.because !== null && face.because === role
      ? [m.business.typography.because[face.because]]
      : []),
  ];
};

/** The decided typography of one answer, in one language (spec rows 18 and 19, design T6 to T8). */
async function expectTypographyDecided(v: HTMLElement, m: Messages, scripts: ScriptsAnswer) {
  await expectState(v, "derived", m.business.state.derived);
  await expect(fieldKeys(v)).toEqual(["scripts", "readingFace", "displayFace"]);
  await expect(linesOf(fieldOf(v, "scripts"))).toEqual([
    m.business.field.scripts,
    scriptsWord(m, scripts),
  ]);
  await expect(textOf(fieldOf(v, "readingFace").children[0] as HTMLElement)).toBe(
    m.business.field.readingFace,
  );
  await expect(textOf(fieldOf(v, "displayFace").children[0] as HTMLElement)).toBe(
    m.business.field.displayFace,
  );
  for (const role of ["reading", "display"] as const) {
    await expect(facesOf(v, role === "reading" ? "readingFace" : "displayFace")).toEqual(
      FAMILIES[scripts][role].map((id) => faceLines(m, id, role)),
    );
  }
  // The foot: the pairing line for Thai and Latin only, then the rule line, last.
  const foot = v.querySelector<HTMLElement>("[data-decision-foot]") as HTMLElement;
  const rule = fill(m.business.decision.rule, { rule: "typography-node-1" });
  await expect([...foot.children].map(textOf)).toEqual(
    scripts === "thai-latin" ? [m.business.typography.because.pairing, rule] : [rule],
  );
  await expect(foot.querySelector("[data-rule]")).toBe(foot.lastElementChild);
  await expect(textOf(v).split(m.business.typography.because.pairing)).toHaveLength(
    scripts === "thai-latin" ? 2 : 1,
  );
  // The honesty lines, once each, after the decisions.
  const labels = v.querySelectorAll("[data-labels]");
  await expect(labels).toHaveLength(1);
  await expect([...(labels[0] as HTMLElement).children].map(textOf)).toEqual([
    m.business.label.byRule,
    m.business.typography.oneChoice,
    m.business.typography.noPersonalityLink,
  ]);
  await expect(textOf(v).split(m.business.label.byRule)).toHaveLength(2);
  await expect(v.querySelector("[role=radiogroup]")).toBeNull();
  await expect(v.querySelectorAll("[data-row] button")).toHaveLength(0);
}

/** The labels of the stacked cases (design F5): a plain fixture line over each frame. */
const CASE_LABELS: Record<string, { th: string; en: string }> = {
  thai: { th: "คำตอบ: อักษรไทยอย่างเดียว", en: "Answer: Thai only" },
  latin: { th: "คำตอบ: อักษรละตินอย่างเดียว", en: "Answer: Latin only" },
  empty: { th: "บันทึกโดยไม่เลือก", en: "Save with no choice" },
  limited: { th: "ส่งคำขอถี่เกินไป", en: "Rate limited" },
  refused: { th: "เซิร์ฟเวอร์ปฏิเสธคำตอบ", en: "The server refuses the answer" },
  provisional: { th: "บุคลิกถูกข้ามไว้", en: "Personality skipped" },
  unchecked: { th: "จุดยืนยังไม่ได้ตกลง", en: "Positioning not agreed" },
  "waits-personality": { th: "รอบุคลิกของแบรนด์", en: "Waits for Brand personality" },
  "waits-positioning": { th: "รอจุดยืน", en: "Waits for Positioning" },
  // The stacked cases of Colour (design 5.4, rows C1, C2, C11 and C12).
  "asks-personality": {
    th: "บุคลิกถูกข้ามไว้ จึงขอคำตอบ",
    en: "Personality skipped, so it asks for it",
  },
  "skipped-positioning-partly": {
    th: "ตัดสินบางส่วน จุดยืนถูกข้ามไว้",
    en: "Partly worked out, Positioning skipped",
  },
  "waits-asks": { th: "รอ และยังไม่ได้ตอบ", en: "Waits, not answered" },
  "asks-readonly": { th: "ยังไม่ได้ตอบ อ่านอย่างเดียว", en: "Not answered, read only" },
  "decided-readonly": { th: "ตอบแล้ว อ่านอย่างเดียว", en: "Answered, read only" },
  // Logo type (PR 3).
  "waits-name": { th: "รอชื่อแบรนด์", en: "Waits for Name" },
  "waits-architecture": { th: "รอโครงสร้างแบรนด์", en: "Waits for Brand architecture" },
  "waits-answered": { th: "รอ และตอบแล้ว", en: "Waits, answered" },
  "skipped-positioning": { th: "จุดยืนถูกข้ามไว้", en: "Positioning skipped" },
  "marks-name": { th: "ชื่อที่มีวรรณยุกต์ซ้อนกัน", en: "A name with stacked Thai marks" },
  "long-name": { th: "ชื่อยาว ยังไม่ได้ตอบ", en: "Long name, not answered" },
  "long-name-yes": { th: "ชื่อยาว และตอบว่าต้องมี", en: "Long name, answered yes" },
  // The stacked cases of `ExpressionUntrustedText` (design F5).
  saved: { th: "คู่แข่งที่บันทึกไว้", en: "The saved competitors" },
  editing: { th: "ตัวแก้ไขรายชื่อคู่แข่ง", en: "The competitor editor" },
  name: { th: "ชื่อใช้งานที่เป็นโค้ด", en: "A working name that is markup" },
  // The stacked cases of the thin lineup (ORV-320 row 16).
  "thin-two": { th: "คู่แข่ง 2 ราย", en: "Two competitors" },
  "thin-three": { th: "คู่แข่ง 3 ราย", en: "Three competitors" },
  // The stacked cases of the owner's colour (ORV-321 row 21).
  "own-colour": { th: "มีสีที่เจ้าของเลือกเอง", en: "With the owner's colour" },
  "without-own-colour": { th: "กฎอย่างเดียว ไม่มีสีที่เลือกเอง", en: "The rules alone" },
  // The ten views of the change control (ORV-321 row 38).
  "change-decided": { th: "ตัดสินแล้ว", en: "Decided" },
  "change-thin": { th: "ตัดสินแล้ว คู่แข่งน้อย", en: "Decided, a thin lineup" },
  "change-gated": { th: "การตรวจไม่ผ่าน", en: "A check did not pass" },
  "change-both-crowded": { th: "ตัวเลือกทั้งสองซ้ำกับคู่แข่ง", en: "Both candidates crowded" },
  "change-partly": { th: "ตัดสินบางส่วน", en: "Partly worked out" },
  "change-asks-personality": { th: "ขอบุคลิกของแบรนด์", en: "Asks for Brand personality" },
  "change-waits-positioning": { th: "รอจุดยืน", en: "Waits for Positioning" },
  "change-not-decided": { th: "กฎยังตัดสินไม่ได้", en: "The rules could not decide" },
  "change-no-lineup": { th: "ยังไม่มีคู่แข่ง", en: "No competitors given yet" },
  "change-decided-readonly": { th: "ตัดสินแล้ว อ่านอย่างเดียว", en: "Decided, read only" },
};

/** Cases stacked in one story, each in a labelled frame (design F5); the read-only ones get no controls. */
function LabelledCases({
  locale,
  cases,
  nodeId = "typography",
}: {
  locale: Lang;
  cases: ReadonlyArray<readonly [string, BusinessView, ExpressionNodeId?]>;
  /** The node every case shows unless its own entry names another. */
  nodeId?: ExpressionNodeId;
}) {
  return (
    <>
      {cases.map(([name, initial, own]) => (
        <div key={name} data-case={name}>
          <p className="px-4 text-label-md" data-case-label>
            {pick(CASE_LABELS[name] as { th: string; en: string }, locale)}
          </p>
          <Host
            locale={locale}
            initial={initial}
            nodeId={own ?? nodeId}
            readOnly={name.endsWith("readonly")}
          />
        </div>
      ))}
    </>
  );
}

const typCases =
  (locale: Lang, build: (locale: Lang) => ReadonlyArray<[string, BusinessView]>) => () =>
    inLocale(locale, <LabelledCases locale={locale} cases={build(locale)} />);

const typAt = (canvasElement: HTMLElement, name: string) =>
  typView(canvasElement.querySelector(`[data-case="${name}"]`) as HTMLElement);

// ----- the question, then the decided families (spec row 18) -----

/**
 * Spec row 18: before, "Waits for your answer", the question with three answers and none checked,
 * one primary button, Reading text and Headlines holding the empty line. Choosing Thai and Latin
 * and saving makes one call with the checked request; after it the state is "Worked out by a fixed
 * rule", Reading text holds Sarabun then Inter, Headlines Anuphan then Inter, the pairing line shows
 * once with the rule line, the labels hold the three honesty lines once each, no control is left and
 * focus is on the scroll region, scrolled to its top.
 */
async function typographyDecidedPlay(canvasElement: HTMLElement, m: Messages) {
  enter.mockReset();
  enter.mockResolvedValue({ ok: true });
  const v = typView(canvasElement);
  await expectState(v, "needsAnswer", m.business.state.needsAnswer);
  const radios = within(scriptsGroupOf(v, m)).getAllByRole("radio");
  await expect(radios.map((r) => textOf(r.closest(".ds-radio") as HTMLElement))).toEqual(
    TYPOGRAPHY_SCRIPTS.map((scripts) => scriptsWord(m, scripts)),
  );
  await expect(checkedIn(v)).toBe(0);
  const row = rowButtonsOf(v);
  await expect(row.map(textOf)).toEqual([m.business.architecture.save]);
  await expect(row[0]?.dataset["variant"]).toBe("primary");
  // The question is the group's name, so the Scripts heading is not shown twice.
  await expect(v.querySelector('[data-field="scripts"] h3')).toBeNull();
  // Before the answer the rules' families stand as a draft (ORV-374): no reason and no rule line.
  // `scripts-draft-1`: the Thai project's text holds Thai letters, so it drafts both scripts.
  for (const field of ["readingFace", "displayFace"] as const) {
    await expect(facesOf(v, field)).toHaveLength(m === th ? 2 : 1);
  }
  await expect(textOf(v.querySelector("[data-decision-foot]") as Element)).toBe(
    m.business.mark.assumed,
  );
  await expect(v.querySelector("[data-because], [data-marks], [data-ask]")).toBeNull();

  await userEvent.click(scriptsRadioOf(v, m, "thai-latin"));
  await expect(checkedIn(v)).toBe(1);
  await expect(enter).toHaveBeenCalledTimes(0);
  const region = regionOf(canvasElement);
  region.scrollTop = region.scrollHeight;
  await userEvent.click(saveOf(v));
  await waitFor(() => expect(stateLineOf(v).dataset["nodeState"]).toBe("derived"));
  await expect(enter).toHaveBeenCalledTimes(1);
  await expect(enter).toHaveBeenCalledWith({
    node: "typography",
    kind: "answered",
    payload: { scripts: "thai-latin" },
  });
  await expectTypographyDecided(v, m, "thai-latin");
  await focusedIs(region);
  await waitFor(() => expect(region.scrollTop).toBe(0));
  // No heading took focus and none can: no h3 has a tabindex (design 4.4, F3).
  await expect(v.querySelectorAll("h3[tabindex]")).toHaveLength(0);
}

export const TypographyDecided: Story = {
  render: typHosted("th", asksScripts("th"), { scroll: true }),
  play: async ({ canvasElement }) => {
    await typographyDecidedPlay(canvasElement, th);
    const v = typView(canvasElement);
    // The Thai lines of the top of the view sit whole inside the frame that clips them.
    expectNoGlyphClip(stateLineOf(v), canvasElement);
    const sarabun = v.querySelector("[data-face]") as HTMLElement;
    expectNoGlyphClip(sarabun, canvasElement);
    // The four lines of one family stack in the Row, each under the one before it with no overlap
    // (the Row's lines have no gap of their own), so the Thai style and reason lines never touch the
    // name; the ink of the style line clears the name's by 2 px where a pixel can be read.
    const lines = faceLinesOf(sarabun);
    await expect(lines).toHaveLength(4);
    for (const [i, line] of lines.slice(1).entries()) {
      const gap =
        line.getBoundingClientRect().top - (lines[i] as HTMLElement).getBoundingClientRect().bottom;
      await expect(gap, textOf(line)).toBeGreaterThanOrEqual(-0.5);
    }
    if (inVitest) await expectInkClearsAbove(lines[1] as HTMLElement, lines[0] as HTMLElement, 2);
    await expectNoLetterSpacing(v);
    await expectRegionMarkClear(canvasElement);
  },
};

export const TypographyDecidedEnglish: Story = {
  render: typHosted("en", asksScripts("en"), { scroll: true }),
  play: async ({ canvasElement }) => {
    await typographyDecidedPlay(canvasElement, en);
    await expectRegionMarkClear(canvasElement);
  },
};

// ----- one family set per answer (spec row 19) -----

const scriptsCases = (locale: Lang): ReadonlyArray<[string, BusinessView]> => [
  ["thai", typographyDecided(locale, "thai")],
  ["latin", typographyDecided(locale, "latin")],
];

/**
 * Spec row 19: "Thai only" gives Sarabun for reading and Anuphan for headlines, no Inter and no
 * pairing line; "Latin only" gives Inter for both, one family per role, and no Thai family.
 */
async function typographyScriptsPlay(canvasElement: HTMLElement, m: Messages) {
  const thai = typAt(canvasElement, "thai");
  await expectTypographyDecided(thai, m, "thai");
  await expect(textOf(thai)).not.toContain("Inter");
  await expect(thai.querySelectorAll("[data-face]")).toHaveLength(2);
  // The style and reason lines of a Thai family stack under its name and are not clipped.
  const sarabun = thai.querySelector("[data-face]") as HTMLElement;
  const sarabunLines = faceLinesOf(sarabun);
  if (inVitest) {
    await expectInkClearsAbove(sarabunLines[1] as HTMLElement, sarabunLines[0] as HTMLElement, 2);
  }
  expectNoGlyphClip(sarabunLines[1] as HTMLElement, canvasElement);
  expectNoGlyphClip(sarabunLines[3] as HTMLElement, canvasElement);
  const latin = typAt(canvasElement, "latin");
  await expectTypographyDecided(latin, m, "latin");
  await expect(latin.querySelectorAll("[data-face]")).toHaveLength(2);
  await expect(facesOf(latin, "readingFace")).toHaveLength(1);
  await expect(facesOf(latin, "displayFace")).toHaveLength(1);
  await expect(textOf(latin)).not.toContain("Sarabun");
  await expect(textOf(latin)).not.toContain("Anuphan");
  await expect(textOf(latin)).not.toContain(m.business.typography.style.looped);
  await expect(textOf(latin)).not.toContain(m.business.typography.because.reading);
}

export const TypographyScripts: Story = {
  render: typCases("th", scriptsCases),
  play: async ({ canvasElement }) => {
    await typographyScriptsPlay(canvasElement, th);
  },
};

export const TypographyScriptsEnglish: Story = {
  render: typCases("en", scriptsCases),
  play: async ({ canvasElement }) => {
    await typographyScriptsPlay(canvasElement, en);
  },
};

// ----- a choice that cannot be saved (spec row 20) -----

const invalidCases = (locale: Lang): ReadonlyArray<[string, BusinessView]> => [
  ["empty", asksScripts(locale)],
  ["limited", asksScripts(locale)],
  ["refused", asksScripts(locale)],
];

/**
 * Spec row 20 and design T2 to T5, one case each. Saving with no choice shows `choiceRequired` under
 * the group, focuses the first radio, checks nothing and makes no call. A rate limited answer keeps
 * the choice and shows only the notice; a double press makes one call, with Save inert and named.
 * A refusal naming `payload.scripts` clears the choice, shows the error again and no notice, and
 * focuses the first radio (F2).
 */
async function typographyInvalidPlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  enter.mockReset();
  const empty = typAt(canvasElement, "empty");
  await userEvent.click(saveOf(empty));
  await waitFor(() => expect(errorsOf(empty)).toHaveLength(1));
  await expect(textOf(errorsOf(empty)[0] as HTMLElement)).toBe(
    m.business.architecture.choiceRequired,
  );
  await expect(scriptsGroupOf(empty, m)).toHaveAttribute("aria-invalid", "true");
  await focusedIs(within(scriptsGroupOf(empty, m)).getAllByRole("radio")[0] as HTMLElement);
  await expect(checkedIn(empty)).toBe(0);
  await expect(enter).toHaveBeenCalledTimes(0);
  // Choosing takes the error away and still makes no call.
  await userEvent.click(scriptsRadioOf(empty, m, "thai"));
  await expect(errorsOf(empty)).toHaveLength(0);
  await expect(enter).toHaveBeenCalledTimes(0);

  // Rate limited, with a double press.
  const limited = typAt(canvasElement, "limited");
  await userEvent.click(scriptsRadioOf(limited, m, "thai"));
  let release: (result: StubResult) => void = () => {};
  enter.mockImplementation(
    () =>
      new Promise<StubResult>((done) => {
        release = done;
      }),
  );
  await userEvent.click(saveOf(limited));
  await userEvent.click(saveOf(limited));
  await expect(enter).toHaveBeenCalledTimes(1);
  await expect(saveOf(limited)).toHaveAttribute("aria-disabled", "true");
  await expect(textOf(saveOf(limited))).toContain(m.business.positioning.saving);
  release({ ok: false, failure: RATE_LIMITED[locale] });
  await waitFor(() => expect(textOf(failureRegionOf(limited))).toContain(RATE_LIMITED[locale]));
  await expect(saveOf(limited)).not.toHaveAttribute("aria-disabled");
  await expect(checkedIn(limited)).toBe(1);
  await expect(scriptsRadioOf(limited, m, "thai")).toHaveAttribute("aria-checked", "true");
  await expect(errorsOf(limited)).toHaveLength(0);
  await expect(enter).toHaveBeenCalledTimes(1);

  // A refusal naming the field: nothing checked, the error, no notice, focus on the first radio.
  const refused = typAt(canvasElement, "refused");
  enter.mockReset();
  enter.mockResolvedValue({ ok: false, problems: [{ path: "payload.scripts", kind: "invalid" }] });
  await userEvent.click(scriptsRadioOf(refused, m, "latin"));
  await expect(checkedIn(refused)).toBe(1);
  await userEvent.click(saveOf(refused));
  await waitFor(() => expect(errorsOf(refused)).toHaveLength(1));
  await expect(enter).toHaveBeenCalledTimes(1);
  await expect(textOf(errorsOf(refused)[0] as HTMLElement)).toBe(
    m.business.architecture.choiceRequired,
  );
  await expect(checkedIn(refused)).toBe(0);
  await expect(textOf(failureRegionOf(refused))).toBe("");
  await focusedIs(within(scriptsGroupOf(refused, m)).getAllByRole("radio")[0] as HTMLElement);
}

export const TypographyInvalid: Story = {
  render: typCases("th", invalidCases),
  play: async ({ canvasElement }) => {
    await typographyInvalidPlay(canvasElement, th, "th");
  },
};

export const TypographyInvalidEnglish: Story = {
  render: typCases("en", invalidCases),
  play: async ({ canvasElement }) => {
    await typographyInvalidPlay(canvasElement, en, "en");
  },
};

// ----- marks and waiting (spec row 21) -----

const typographyMarksCases = (locale: Lang): ReadonlyArray<[string, BusinessView]> => [
  ["provisional", typographyProvisional(locale)],
  ["unchecked", typographyUnchecked(locale)],
  ["waits-personality", typographyWaitsForPersonality(locale)],
  ["waits-positioning", typographyWaitsForPositioning(locale)],
];

/**
 * Spec row 21: families that rest on a skipped personality say so in two lines under the state line,
 * 4 apart; families decided before Positioning was agreed carry the one unchecked line; with no
 * personality or no Positioning choice the node waits for it, keeps the saved answer and shows no
 * family and no label.
 */
async function typographyMarksPlay(canvasElement: HTMLElement, m: Messages) {
  const provisional = typAt(canvasElement, "provisional");
  await expectState(provisional, "derived", m.business.state.derived);
  await expect(provisional.querySelectorAll("[data-marks]")).toHaveLength(1);
  const marks = provisional.querySelector<HTMLElement>('[data-marks="provisional"]') as HTMLElement;
  await expect(marks.closest("[data-head]")).toBe(provisional.querySelector("[data-head]"));
  const lines = [...marks.children] as HTMLElement[];
  await expect(lines.map(textOf)).toEqual([
    m.strategy.provisional,
    fill(m.business.marks.restsOn, { nodes: nodeTitle(m, "identity-frame") }),
  ]);
  const gap =
    (lines[1] as HTMLElement).getBoundingClientRect().top -
    (lines[0] as HTMLElement).getBoundingClientRect().bottom;
  await expect(Math.abs(gap - 4)).toBeLessThanOrEqual(0.5);
  if (inVitest) await expectInkClearsAbove(lines[1] as HTMLElement, lines[0] as HTMLElement, 2);
  expectNoGlyphClip(lines[1] as HTMLElement, canvasElement);
  await expect(
    Math.abs(
      marks.getBoundingClientRect().left - stateLineOf(provisional).getBoundingClientRect().left,
    ),
  ).toBeLessThanOrEqual(0.5);
  await expect(facesOf(provisional, "readingFace")).toHaveLength(2);
  await expect(provisional.querySelectorAll("[data-row] button")).toHaveLength(0);

  const unchecked = typAt(canvasElement, "unchecked");
  await expectState(unchecked, "derived", m.business.state.derived);
  await expect(unchecked.querySelectorAll("[data-marks]")).toHaveLength(1);
  await expect(textOf(unchecked.querySelector('[data-marks="unchecked"]') as HTMLElement)).toBe(
    fill(m.business.marks.unchecked, { nodes: nodeTitle(m, "positioning") }),
  );
  await expect(facesOf(unchecked, "displayFace")).toHaveLength(2);

  for (const [name, waitsFor] of [
    ["waits-personality", nodeTitle(m, "identity-frame")],
    ["waits-positioning", nodeTitle(m, "positioning")],
  ] as const) {
    const v = typAt(canvasElement, name);
    await expectState(v, "waiting", fill(m.business.state.waiting, { nodes: waitsFor }));
    // The saved answer shows; no family, no label, no question, no control.
    await expect(linesOf(fieldOf(v, "scripts"))).toEqual([
      m.business.field.scripts,
      scriptsWord(m, "thai-latin"),
    ]);
    for (const field of ["readingFace", "displayFace"] as const) {
      await expect(linesOf(fieldOf(v, field))).toEqual([
        m.business.field[field],
        m.business.state.empty,
      ]);
    }
    await expect(
      v.querySelector("[data-labels], [data-face], [data-marks], [data-ask]"),
    ).toBeNull();
    await expect(v.querySelector("[role=radiogroup]")).toBeNull();
    await expect(v.querySelectorAll("[data-row] button")).toHaveLength(0);
  }
}

export const TypographyMarks: Story = {
  render: typCases("th", typographyMarksCases),
  play: async ({ canvasElement }) => {
    await typographyMarksPlay(canvasElement, th);
  },
};

export const TypographyMarksEnglish: Story = {
  render: typCases("en", typographyMarksCases),
  play: async ({ canvasElement }) => {
    await typographyMarksPlay(canvasElement, en);
  },
};

// ----- waiting and not answered, and the read-only arm (design T12, T13) -----

const typographyWaitsCases = (locale: Lang): ReadonlyArray<[string, BusinessView]> => [
  ["waits-asks", typographyWaitsAndAsks(locale)],
  ["asks-readonly", asksScripts(locale)],
  ["decided-readonly", typographyDecided(locale)],
];

/**
 * Design T12: the question is offered whatever the marks, so a node that waits and has no answer
 * shows the waiting line with the question and one primary button. T13: with no `controls` the same
 * fields show with the same fallbacks, no question, no button row and no failure region.
 */
async function typographyWaitsPlay(canvasElement: HTMLElement, m: Messages) {
  const asks = typAt(canvasElement, "waits-asks");
  await expectState(
    asks,
    "waiting",
    fill(m.business.state.waiting, { nodes: nodeTitle(m, "identity-frame") }),
  );
  await expect(within(scriptsGroupOf(asks, m)).getAllByRole("radio")).toHaveLength(3);
  await expect(checkedIn(asks)).toBe(0);
  await expect(rowButtonsOf(asks).map(textOf)).toEqual([m.business.architecture.save]);
  await expect(rowButtonsOf(asks)[0]?.dataset["variant"]).toBe("primary");

  const unanswered = typAt(canvasElement, "asks-readonly");
  await expectState(unanswered, "needsAnswer", m.business.state.needsAnswer);
  await expect(linesOf(fieldOf(unanswered, "scripts"))).toEqual([
    m.business.field.scripts,
    m.business.state.empty,
  ]);
  const decided = typAt(canvasElement, "decided-readonly");
  await expectState(decided, "derived", m.business.state.derived);
  await expect(facesOf(decided, "readingFace")).toHaveLength(2);
  for (const v of [unanswered, decided]) {
    await expect(v.querySelector("[data-row]")).toBeNull();
    await expect(v.querySelector("[role=alert]")).toBeNull();
    await expect(v.querySelector("[role=radiogroup]")).toBeNull();
    await expect(v.querySelectorAll("button")).toHaveLength(0);
  }
}

export const TypographyWaits: Story = {
  render: typCases("th", typographyWaitsCases),
  play: async ({ canvasElement }) => {
    await typographyWaitsPlay(canvasElement, th);
  },
};

export const TypographyWaitsEnglish: Story = {
  render: typCases("en", typographyWaitsCases),
  play: async ({ canvasElement }) => {
    await typographyWaitsPlay(canvasElement, en);
  },
};

// ----- one project, the other language (spec row 24) -----

/**
 * The header's language switch for Typography, as `SwitchHost` does for Colour: one decided view
 * held by one mounted host, and the catalog `Button` (secondary, sm) outside it that changes the
 * locale above it, inside a padded frame (F4).
 */
function TypographySwitchHost({ from }: { from: Lang }) {
  const [locale, setLocale] = useState<Lang>(from);
  const next: Lang = locale === "th" ? "en" : "th";
  return (
    <LocaleProvider locale={locale}>
      <div className="p-4">
        <Button
          variant="secondary"
          size="sm"
          data-switch-locale={next}
          onClick={() => setLocale(next)}
        >
          {next.toUpperCase()}
        </Button>
      </div>
      <Host locale={locale} initial={typographyDecided(from)} nodeId="typography" heading />
    </LocaleProvider>
  );
}

/**
 * Spec row 24: one decided typography on one mounted view, shown in one language and then the
 * other with no remount: the title, the state line, the style words, the reasons and the labels come
 * from the other catalog, the family and licence names stay exactly as written, and no call is made.
 */
async function typographySwitchPlay(canvasElement: HTMLElement, from: Lang) {
  enter.mockReset();
  const first = from === "th" ? th : en;
  const second = from === "th" ? en : th;
  const v = typView(canvasElement);
  const names = (el: HTMLElement) =>
    [...el.querySelectorAll("[data-face] [data-value]")].map(textOf);
  const licences = (el: HTMLElement) =>
    [...el.querySelectorAll("[data-face] .ds-row__meta > p:nth-child(2)")].map((p) =>
      textOf(p).includes(LICENCE),
    );
  const reading = fieldOf(v, "readingFace");
  await expect(
    within(v).getByRole("heading", { level: 2, name: nodeTitle(first, "typography") }),
  ).toBeVisible();
  await expectTypographyDecided(v, first, "thai-latin");
  const before = names(v);
  await expect(before).toEqual(["Sarabun", "Inter", "Anuphan", "Inter"]);
  await expect(licences(v).every(Boolean)).toBe(true);
  if (from === "th") await expectNoLetterSpacing(v);
  await userEvent.click(canvasElement.querySelector("[data-switch-locale]") as HTMLElement);
  await waitFor(() => expect(textOf(stateLineOf(v))).toBe(second.business.state.derived));
  await expect(typView(canvasElement)).toBe(v);
  await expect(fieldOf(v, "readingFace")).toBe(reading);
  await expect(
    within(v).getByRole("heading", { level: 2, name: nodeTitle(second, "typography") }),
  ).toBeVisible();
  await expectTypographyDecided(v, second, "thai-latin");
  await expect(names(v)).toEqual(before);
  await expect(licences(v).every(Boolean)).toBe(true);
  if (from === "en") await expectNoLetterSpacing(v);
  await expect(enter).toHaveBeenCalledTimes(0);
}

export const TypographySwitchToEnglish: Story = {
  render: () => <TypographySwitchHost from="th" />,
  play: async ({ canvasElement }) => {
    await typographySwitchPlay(canvasElement, "th");
  },
};

export const TypographySwitchToThai: Story = {
  render: () => <TypographySwitchHost from="en" />,
  play: async ({ canvasElement }) => {
    await typographySwitchPlay(canvasElement, "en");
  },
};

// ----- narrow (spec row 24) -----

const typNarrowHost = (locale: Lang, initial: BusinessView, mode: "light" | "dark") => () => (
  <Under profile="neutral" mode={mode}>
    {inLocale(locale, <Host locale={locale} initial={initial} nodeId="typography" narrow />)}
  </Under>
);

/**
 * Every block of the Typography view starts at its edge at 360 (design 4.5, R3-F): the state line's,
 * the field's content edge, or the face Row's content edge for the lines of a face.
 */
async function expectTypographyStartEdge(v: HTMLElement) {
  const left = stateLineOf(v).getBoundingClientRect().left;
  for (const block of v.querySelectorAll<HTMLElement>(
    "[data-head] > p, [data-field] > h3, [data-field] > p, [data-face], [data-face] [data-value], [data-face] .ds-row__meta > p, [data-decision-foot] > p, [data-labels] > p, .ds-field__label, [data-row] > button:first-child",
  )) {
    await expect(
      Math.abs(block.getBoundingClientRect().left - startEdgeOf(block, left)),
      textOf(block),
    ).toBeLessThanOrEqual(0.5);
  }
}

/**
 * Spec row 24 at 360: the question with its three answers and Save fit the column and keep their
 * Tab order (the first radio while none is checked, then Save), each stop with the border form of
 * focus; the error under the group fits; the decided view fits, starts at one edge, and no Thai
 * text is clipped, the answer names and the reasons included.
 */
async function typographyNarrowPlay(canvasElement: HTMLElement, m: Messages) {
  enter.mockReset();
  enter.mockResolvedValue({ ok: true });
  const v = typView(canvasElement);
  await expectFitsAt360(canvasElement);
  await expectTypographyStartEdge(v);
  expectNoGlyphClip(scriptsGroupOf(v, m), canvasElement);
  expectNoGlyphClip(stateLineOf(v), canvasElement);

  const first = within(scriptsGroupOf(v, m)).getAllByRole("radio")[0] as HTMLElement;
  first.focus();
  await focusedIs(first);
  await userEvent.tab();
  await focusedIs(saveOf(v));
  await expect(saveOf(v).matches(":focus-visible")).toBe(true);
  await expectFocusBorderForm(saveOf(v));
  await expectFocusBorderForm(first);

  // The error under the group at 360.
  await userEvent.click(saveOf(v));
  await waitFor(() => expect(errorsOf(v)).toHaveLength(1));
  await expect(textOf(errorsOf(v)[0] as HTMLElement)).toBe(m.business.architecture.choiceRequired);
  await expectFitsAt360(canvasElement);
  await expectTypographyStartEdge(v);
  expectNoGlyphClip(errorsOf(v)[0] as HTMLElement, canvasElement);

  await userEvent.click(scriptsRadioOf(v, m, "thai-latin"));
  await userEvent.click(saveOf(v));
  await waitFor(() => expect(stateLineOf(v).dataset["nodeState"]).toBe("derived"));
  await expect(enter).toHaveBeenCalledTimes(1);
  await expectFitsAt360(canvasElement);
  await expectTypographyStartEdge(v);
  await expectTypographyDecided(v, m, "thai-latin");
  expectNoGlyphClip(v, canvasElement);
  for (const line of v.querySelectorAll<HTMLElement>(
    "[data-face] [data-value], [data-face] .ds-row__meta > p",
  )) {
    expectNoGlyphClip(line, canvasElement);
  }
  // ORV-329 P4: the licence name moves whole to the next line (never "1.1" alone), and each reason
  // breaks only between its phrases.
  const names = v.querySelectorAll<HTMLElement>("[data-licence]");
  await expect(names.length).toBeGreaterThan(0);
  for (const name of names) {
    const lh = parseFloat(getComputedStyle(name).lineHeight);
    await expect(name.getBoundingClientRect().height, textOf(name)).toBeLessThan(1.5 * lh);
  }
  const reasons = v.querySelectorAll<HTMLElement>("[data-because]");
  await expect(reasons.length).toBeGreaterThan(0);
  for (const reason of reasons) expectPhraseLines(reason);
  // ORV-329 R1-F5: the view's last note breaks between its phrases as the reasons do.
  const note = [...v.querySelectorAll<HTMLElement>("[data-labels] > p")].find(
    (line) => textOf(line) === m.business.typography.noPersonalityLink,
  );
  await expect(note, "the view's last note").toBeTruthy();
  expectPhraseLines(note as HTMLElement);
}

export const TypographyNarrow: Story = {
  render: typNarrowHost("th", asksScripts("th"), "light"),
  play: async ({ canvasElement }) => {
    await typographyNarrowPlay(canvasElement, th);
  },
};

export const TypographyNarrowDark: Story = {
  render: typNarrowHost("th", asksScripts("th"), "dark"),
  play: async ({ canvasElement }) => {
    await typographyNarrowPlay(canvasElement, th);
  },
};

/** English at 360: the longest lines of the question and of the decided view. */
export const TypographyNarrowEnglish: Story = {
  render: typNarrowHost("en", asksScripts("en"), "light"),
  play: async ({ canvasElement }) => {
    await typographyNarrowPlay(canvasElement, en);
  },
};

// ======================================================================================
// Logo type (ORV-298 PR 3, `logo-type-1`)
// ======================================================================================

const logoView = (root: ParentNode) => viewOf(root, "logo-type");
const logoAt = (canvasElement: HTMLElement, name: string) =>
  logoView(canvasElement.querySelector(`[data-case="${name}"]`) as HTMLElement);

/** A Logo type view held by the same host as Colour, with the stub saving on the Logo type project. */
const logoHosted =
  (locale: Lang, initial: BusinessView, options: { readOnly?: boolean; scroll?: boolean } = {}) =>
  () =>
    hosted(locale, initial, { ...options, nodeId: "logo-type" })();

const logoCases =
  (locale: Lang, build: (locale: Lang) => ReadonlyArray<readonly [string, BusinessView]>) => () =>
    inLocale(locale, <LabelledCases locale={locale} cases={build(locale)} nodeId="logo-type" />);

const appIconGroupOf = (v: HTMLElement, m: Messages) =>
  within(v).getByRole("radiogroup", { name: m.business.question.appIcon });
const appIconRadioOf = (v: HTMLElement, m: Messages, yes: boolean) =>
  within(appIconGroupOf(v, m)).getByRole("radio", {
    name: yes ? m.business.logoType.appIcon.yes : m.business.logoType.appIcon.no,
  });

/** What a decided Logo type view shows: the type, the reasons in the engine's order, the name and its count. */
interface LogoWant {
  type: "wordmark" | "symbol-plus-name";
  reasons: ReadonlyArray<"longName" | "appIcon" | "wordmark">;
  /** The stored answer, or null when none is stored (then the field is not shown for a long name). */
  appIcon: boolean | null;
  name: string;
  /** The count `name-length-1` gives, in grapheme clusters with the white space left out. */
  length: number;
}

/** The decided Logo type of one project, in one language (spec rows 29 to 31, design L6 to L9). */
async function expectLogoDecided(v: HTMLElement, m: Messages, want: LogoWant) {
  await expectState(v, "derived", m.business.state.derived);
  await expect(fieldKeys(v)).toEqual(
    want.appIcon === null ? ["logoType"] : ["appIcon", "logoType"],
  );
  if (want.appIcon !== null) {
    await expect(linesOf(fieldOf(v, "appIcon"))).toEqual([
      m.business.field.appIcon,
      want.appIcon ? m.business.logoType.appIcon.yes : m.business.logoType.appIcon.no,
    ]);
  }
  const field = fieldOf(v, "logoType");
  await expect(field.children[0]?.tagName).toBe("H3");
  await expect(linesOf(field)).toEqual([
    m.business.field.logoType,
    want.type === "wordmark" ? m.business.logoType.wordmark : m.business.logoType.symbolPlusName,
    ...want.reasons.map((reason) => m.business.logoType.because[reason]),
    fill(m.business.logoType.nameLength, { name: want.name, n: want.length, max: 12 }),
    fill(m.business.decision.rule, { rule: "logo-type-1" }),
  ]);
  await expect(field.querySelector("[data-value]")).toBe(field.children[1]);
  await expect(field.querySelector("[data-rule]")).toBe(field.lastElementChild);
  // The name is the literal text of one `bdi` in the length line, which is the line before the rule.
  const line = field.querySelector<HTMLElement>("[data-name-length]") as HTMLElement;
  await expect(line).toBe(field.children[field.children.length - 2]);
  await expect(line.querySelectorAll("bdi")).toHaveLength(1);
  await expect(line.querySelector("bdi")?.textContent).toBe(want.name);
  await expect(line.querySelector("bdi")?.children).toHaveLength(0);
  // The honesty lines, once each, after the decision.
  const labels = v.querySelectorAll("[data-labels]");
  await expect(labels).toHaveLength(1);
  await expect([...(labels[0] as HTMLElement).children].map(textOf)).toEqual([
    m.business.label.byRule,
    m.business.logoType.hypothesis,
    m.business.logoType.crowdingNotChecked,
    m.business.logoType.otherTypes,
  ]);
  await expect(textOf(v).split(m.business.label.byRule)).toHaveLength(2);
  await expect(v.querySelector("[role=radiogroup]")).toBeNull();
  await expect(v.querySelectorAll("button")).toHaveLength(0);
}

// ----- the question, then the decided logo type (spec rows 29 and 30) -----

/**
 * Spec rows 29 and 30: before, "Waits for your answer", the question with two answers and none
 * checked, one primary button, Logo type holding the empty line. Choosing an answer and saving makes
 * one call with the checked request; after it the state is "Worked out by a fixed rule", the type
 * and its reason show with the length line ("ORIVILO", 7, 12) and the rule line, the labels hold
 * the four honesty lines once each, no control is left and focus is on the scroll region, scrolled
 * to its top.
 */
async function logoDecidePlay(canvasElement: HTMLElement, m: Messages, yes: boolean) {
  enter.mockReset();
  enter.mockResolvedValue({ ok: true });
  const v = logoView(canvasElement);
  await expectState(v, "needsAnswer", m.business.state.needsAnswer);
  const radios = within(appIconGroupOf(v, m)).getAllByRole("radio");
  await expect(radios.map((r) => textOf(r.closest(".ds-radio") as HTMLElement))).toEqual([
    m.business.logoType.appIcon.yes,
    m.business.logoType.appIcon.no,
  ]);
  await expect(checkedIn(v)).toBe(0);
  const row = rowButtonsOf(v);
  await expect(row.map(textOf)).toEqual([m.business.architecture.save]);
  await expect(row[0]?.dataset["variant"]).toBe("primary");
  // The question is the group's name, so the Small square mark heading is not shown twice.
  await expect(v.querySelector('[data-field="appIcon"] h3')).toBeNull();
  // Before the answer the rules' type stands as a draft (ORV-374): no reason and no rule line.
  await expect(linesOf(fieldOf(v, "logoType"))).toEqual([
    m.business.field.logoType,
    m.business.logoType.symbolPlusName,
    m.business.mark.assumed,
  ]);
  await expect(v.querySelector("[data-name-length], [data-marks], [data-ask]")).toBeNull();

  await userEvent.click(appIconRadioOf(v, m, yes));
  await expect(checkedIn(v)).toBe(1);
  await expect(enter).toHaveBeenCalledTimes(0);
  const region = regionOf(canvasElement);
  region.scrollTop = region.scrollHeight;
  await userEvent.click(saveOf(v));
  await waitFor(() => expect(stateLineOf(v).dataset["nodeState"]).toBe("derived"));
  await expect(enter).toHaveBeenCalledTimes(1);
  await expect(enter).toHaveBeenCalledWith({
    node: "logo-type",
    kind: "answered",
    payload: { appIcon: yes },
  });
  await expectLogoDecided(v, m, {
    type: yes ? "symbol-plus-name" : "wordmark",
    reasons: [yes ? "appIcon" : "wordmark"],
    appIcon: yes,
    name: FIXTURE_NAME,
    length: 7,
  });
  await focusedIs(region);
  await waitFor(() => expect(region.scrollTop).toBe(0));
  // No heading took focus and none can: no h3 has a tabindex (design 4.4, F3).
  await expect(v.querySelectorAll("h3[tabindex]")).toHaveLength(0);
}

export const LogoTypeWordmark: Story = {
  render: logoHosted("th", asksAppIcon("th"), { scroll: true }),
  play: async ({ canvasElement }) => {
    await logoDecidePlay(canvasElement, th, false);
    const v = logoView(canvasElement);
    // The Thai lines of the top of the view sit whole inside the frame that clips them.
    expectNoGlyphClip(stateLineOf(v), canvasElement);
    expectNoGlyphClip(v.querySelector("[data-name-length]") as HTMLElement, canvasElement);
    expectNoGlyphClip(fieldOf(v, "logoType").children[2] as HTMLElement, canvasElement);
    await expectNoLetterSpacing(v);
    // The two Panels of the row keep their value under their label (design R3-I.2).
    expectPanelLinesAtHead(v);
  },
};

export const LogoTypeWordmarkEnglish: Story = {
  render: logoHosted("en", asksAppIcon("en"), { scroll: true }),
  play: async ({ canvasElement }) => {
    await logoDecidePlay(canvasElement, en, false);
  },
};

export const LogoTypeSymbol: Story = {
  render: logoHosted("th", asksAppIcon("th"), { scroll: true }),
  play: async ({ canvasElement }) => {
    await logoDecidePlay(canvasElement, th, true);
  },
};

export const LogoTypeSymbolEnglish: Story = {
  render: logoHosted("en", asksAppIcon("en"), { scroll: true }),
  play: async ({ canvasElement }) => {
    await logoDecidePlay(canvasElement, en, true);
  },
};

// ----- a long name (spec row 31, design L8 and L9) -----

const longNameCases = (locale: Lang): ReadonlyArray<readonly [string, BusinessView]> => [
  ["long-name", logoTypeLongName(locale)],
  ["long-name-yes", logoTypeLongNameYes(locale)],
];

/**
 * Spec row 31: a name of eighteen characters is long, so the logo type is symbol plus name with the
 * reason `longName`, the length line holds "Chase Manhattan Bank" and 18, and nothing is asked: no
 * radio, no button and no Small square mark field. Design L9: an answer "yes" stored before the name
 * was given shows too, with both reasons in the order of the rule.
 */
async function logoLongNamePlay(canvasElement: HTMLElement, m: Messages) {
  enter.mockReset();
  const long = logoAt(canvasElement, "long-name");
  await expectLogoDecided(long, m, {
    type: "symbol-plus-name",
    reasons: ["longName"],
    appIcon: null,
    name: CHASE_NAME,
    length: 18,
  });
  await expect(long.querySelector('[data-field="appIcon"]')).toBeNull();
  await expect(long.querySelector("[data-row], [role=radiogroup], [role=radio]")).toBeNull();
  await expect(long.querySelectorAll("button")).toHaveLength(0);

  const yes = logoAt(canvasElement, "long-name-yes");
  await expectLogoDecided(yes, m, {
    type: "symbol-plus-name",
    reasons: ["longName", "appIcon"],
    appIcon: true,
    name: CHASE_NAME,
    length: 18,
  });
  await expect(enter).toHaveBeenCalledTimes(0);
}

export const LogoTypeLongName: Story = {
  render: logoCases("th", longNameCases),
  play: async ({ canvasElement }) => {
    await logoLongNamePlay(canvasElement, th);
  },
};

export const LogoTypeLongNameEnglish: Story = {
  render: logoCases("en", longNameCases),
  play: async ({ canvasElement }) => {
    await logoLongNamePlay(canvasElement, en);
  },
};

// ----- a choice that cannot be saved (spec rows 29 and 34, design L2 to L5) -----

const logoInvalidCases = (locale: Lang): ReadonlyArray<readonly [string, BusinessView]> => [
  ["empty", asksAppIcon(locale)],
  ["limited", asksAppIcon(locale)],
  ["refused", asksAppIcon(locale)],
];

/**
 * Design L2 to L5, one case each, as `TypographyInvalid`. Saving with no choice shows
 * `choiceRequired` under the group, focuses the first radio, checks nothing and makes no call. A
 * rate limited answer keeps the choice and shows only the notice; a double press makes one call,
 * with Save inert and named. A refusal naming `payload.appIcon` clears the choice, shows the error
 * again and no notice, and focuses the first radio (F2).
 */
async function logoInvalidPlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  enter.mockReset();
  const at = (name: string) => logoAt(canvasElement, name);
  const empty = at("empty");
  await userEvent.click(saveOf(empty));
  await waitFor(() => expect(errorsOf(empty)).toHaveLength(1));
  await expect(textOf(errorsOf(empty)[0] as HTMLElement)).toBe(
    m.business.architecture.choiceRequired,
  );
  await expect(appIconGroupOf(empty, m)).toHaveAttribute("aria-invalid", "true");
  await focusedIs(within(appIconGroupOf(empty, m)).getAllByRole("radio")[0] as HTMLElement);
  await expect(checkedIn(empty)).toBe(0);
  await expect(enter).toHaveBeenCalledTimes(0);
  // Choosing takes the error away and still makes no call.
  await userEvent.click(appIconRadioOf(empty, m, false));
  await expect(errorsOf(empty)).toHaveLength(0);
  await expect(enter).toHaveBeenCalledTimes(0);

  // Rate limited, with a double press.
  const limited = at("limited");
  await userEvent.click(appIconRadioOf(limited, m, true));
  let release: (result: StubResult) => void = () => {};
  enter.mockImplementation(
    () =>
      new Promise<StubResult>((done) => {
        release = done;
      }),
  );
  await userEvent.click(saveOf(limited));
  await userEvent.click(saveOf(limited));
  await expect(enter).toHaveBeenCalledTimes(1);
  await expect(saveOf(limited)).toHaveAttribute("aria-disabled", "true");
  await expect(textOf(saveOf(limited))).toContain(m.business.positioning.saving);
  release({ ok: false, failure: RATE_LIMITED[locale] });
  await waitFor(() => expect(textOf(failureRegionOf(limited))).toContain(RATE_LIMITED[locale]));
  await expect(saveOf(limited)).not.toHaveAttribute("aria-disabled");
  await expect(checkedIn(limited)).toBe(1);
  await expect(appIconRadioOf(limited, m, true)).toHaveAttribute("aria-checked", "true");
  await expect(errorsOf(limited)).toHaveLength(0);
  await expect(enter).toHaveBeenCalledTimes(1);

  // A refusal naming the field: nothing checked, the error, no notice, focus on the first radio.
  const refused = at("refused");
  enter.mockReset();
  enter.mockResolvedValue({ ok: false, problems: [{ path: "payload.appIcon", kind: "invalid" }] });
  await userEvent.click(appIconRadioOf(refused, m, false));
  await expect(checkedIn(refused)).toBe(1);
  await userEvent.click(saveOf(refused));
  await waitFor(() => expect(errorsOf(refused)).toHaveLength(1));
  await expect(enter).toHaveBeenCalledTimes(1);
  await expect(textOf(errorsOf(refused)[0] as HTMLElement)).toBe(
    m.business.architecture.choiceRequired,
  );
  await expect(checkedIn(refused)).toBe(0);
  await expect(textOf(failureRegionOf(refused))).toBe("");
  await focusedIs(within(appIconGroupOf(refused, m)).getAllByRole("radio")[0] as HTMLElement);
}

export const LogoTypeInvalid: Story = {
  render: logoCases("th", logoInvalidCases),
  play: async ({ canvasElement }) => {
    await logoInvalidPlay(canvasElement, th, "th");
  },
};

export const LogoTypeInvalidEnglish: Story = {
  render: logoCases("en", logoInvalidCases),
  play: async ({ canvasElement }) => {
    await logoInvalidPlay(canvasElement, en, "en");
  },
};

// ----- waiting, and the read-only arm (spec row 32, design L10, L11 and L13) -----

const logoWaitsCases = (locale: Lang): ReadonlyArray<readonly [string, BusinessView]> => [
  ["waits-name", logoTypeWaitsForName(locale)],
  ["waits-architecture", logoTypeWaitsForArchitecture(locale)],
  ["waits-positioning", logoTypeWaitsForPositioning(locale)],
  ["waits-answered", logoTypeWaitsAnswered(locale)],
  ["asks-readonly", asksAppIcon(locale)],
  ["decided-readonly", logoTypeDecided(locale, false)],
];

/**
 * Spec row 32: with no name the node waits for Name, with Brand architecture open it waits for that,
 * with Positioning no longer agreed it waits for Positioning; the question is offered in all three,
 * none checked, with one primary button, and no decision shows. Design L11: a waiting node with a
 * stored answer shows the answer and no decision, and no question. L13: with no `controls` the same
 * fields show with the same fallbacks, no question, no button row and no failure region.
 */
async function logoWaitsPlay(canvasElement: HTMLElement, m: Messages) {
  for (const [name, waitsFor] of [
    ["waits-name", nodeTitle(m, "name")],
    ["waits-architecture", nodeTitle(m, "architecture")],
    ["waits-positioning", nodeTitle(m, "positioning")],
  ] as const) {
    const v = logoAt(canvasElement, name);
    await expectState(v, "waiting", fill(m.business.state.waiting, { nodes: waitsFor }));
    await expect(within(appIconGroupOf(v, m)).getAllByRole("radio")).toHaveLength(2);
    await expect(checkedIn(v)).toBe(0);
    await expect(rowButtonsOf(v).map(textOf)).toEqual([m.business.architecture.save]);
    await expect(rowButtonsOf(v)[0]?.dataset["variant"]).toBe("primary");
    // The form's name stands in while Name is open, so only that project has a type to draft.
    await expect(linesOf(fieldOf(v, "logoType"))).toEqual([
      m.business.field.logoType,
      ...(name === "waits-name"
        ? [
            // The run drafts a symbol with the name for every brand, a short name too.
            m.business.logoType.symbolPlusName,
            m.business.mark.assumed,
          ]
        : [m.business.state.empty]),
    ]);
    await expect(v.querySelector("[data-name-length], [data-marks], [data-ask]")).toBeNull();
  }

  const answered = logoAt(canvasElement, "waits-answered");
  await expectState(
    answered,
    "waiting",
    fill(m.business.state.waiting, { nodes: nodeTitle(m, "positioning") }),
  );
  await expect(linesOf(fieldOf(answered, "appIcon"))).toEqual([
    m.business.field.appIcon,
    m.business.logoType.appIcon.no,
  ]);
  await expect(linesOf(fieldOf(answered, "logoType"))).toEqual([
    m.business.field.logoType,
    m.business.state.empty,
  ]);
  await expect(answered.querySelector("[data-labels], [role=radiogroup]")).toBeNull();
  await expect(answered.querySelectorAll("button")).toHaveLength(0);

  const unanswered = logoAt(canvasElement, "asks-readonly");
  await expectState(unanswered, "needsAnswer", m.business.state.needsAnswer);
  await expect(linesOf(fieldOf(unanswered, "appIcon"))).toEqual([
    m.business.field.appIcon,
    m.business.state.empty,
  ]);
  await expect(linesOf(fieldOf(unanswered, "logoType"))).toEqual([
    m.business.field.logoType,
    m.business.logoType.symbolPlusName,
    m.business.mark.assumed,
  ]);
  const decided = logoAt(canvasElement, "decided-readonly");
  await expectLogoDecided(decided, m, {
    type: "wordmark",
    reasons: ["wordmark"],
    appIcon: false,
    name: FIXTURE_NAME,
    length: 7,
  });
  for (const v of [unanswered, decided]) {
    await expect(v.querySelector("[data-row]")).toBeNull();
    await expect(v.querySelector("[role=alert]")).toBeNull();
    await expect(v.querySelector("[role=radiogroup]")).toBeNull();
    await expect(v.querySelectorAll("button")).toHaveLength(0);
  }
}

export const LogoTypeWaits: Story = {
  render: logoCases("th", logoWaitsCases),
  play: async ({ canvasElement }) => {
    await logoWaitsPlay(canvasElement, th);
  },
};

export const LogoTypeWaitsEnglish: Story = {
  render: logoCases("en", logoWaitsCases),
  play: async ({ canvasElement }) => {
    await logoWaitsPlay(canvasElement, en);
  },
};

// ----- marks (spec row 33, design L12) -----

const logoMarksCases = (locale: Lang): ReadonlyArray<readonly [string, BusinessView]> => [
  ["skipped-positioning", logoTypeProvisional(locale)],
  ["marks-name", logoTypeMarksName(locale)],
];

/**
 * Spec row 33: a logo type that rests on a skipped Positioning says so in two lines under the state
 * line, 4 apart, and shows the decision as with no mark. A name whose Thai marks stack above the
 * line keeps the length line and the rule line apart and whole (design 4.5).
 */
async function logoMarksPlay(canvasElement: HTMLElement, m: Messages) {
  const v = logoAt(canvasElement, "skipped-positioning");
  await expectState(v, "derived", m.business.state.derived);
  await expect(v.querySelectorAll("[data-marks]")).toHaveLength(1);
  const marks = v.querySelector<HTMLElement>('[data-marks="provisional"]') as HTMLElement;
  await expect(marks.closest("[data-head]")).toBe(v.querySelector("[data-head]"));
  const lines = [...marks.children] as HTMLElement[];
  await expect(lines.map(textOf)).toEqual([
    m.strategy.provisional,
    fill(m.business.marks.restsOn, { nodes: nodeTitle(m, "positioning") }),
  ]);
  const gap =
    (lines[1] as HTMLElement).getBoundingClientRect().top -
    (lines[0] as HTMLElement).getBoundingClientRect().bottom;
  await expect(Math.abs(gap - 4)).toBeLessThanOrEqual(0.5);
  if (inVitest) await expectInkClearsAbove(lines[1] as HTMLElement, lines[0] as HTMLElement, 2);
  expectNoGlyphClip(lines[1] as HTMLElement, canvasElement);
  await expect(
    Math.abs(marks.getBoundingClientRect().left - stateLineOf(v).getBoundingClientRect().left),
  ).toBeLessThanOrEqual(0.5);
  await expectLogoDecided(v, m, {
    type: "wordmark",
    reasons: ["wordmark"],
    appIcon: false,
    name: FIXTURE_NAME,
    length: 7,
  });

  const stacked = logoAt(canvasElement, "marks-name");
  await expectLogoDecided(stacked, m, {
    type: "wordmark",
    reasons: ["wordmark"],
    appIcon: false,
    name: MARKS_NAME,
    length: 8,
  });
  const line = stacked.querySelector("[data-name-length]") as HTMLElement;
  expectNoGlyphClip(line, canvasElement);
  if (inVitest) {
    // The second case sits below the fold of the test page; the helper reads a screenshot of the
    // frame, so the line is brought into view first.
    line.scrollIntoView({ block: "center" });
    await expectInkClearsAbove(line, line.previousElementSibling as HTMLElement, 2);
    await expectInkClearsAbove(line.nextElementSibling as HTMLElement, line, 2);
  }
}

export const LogoTypeMarks: Story = {
  render: logoCases("th", logoMarksCases),
  play: async ({ canvasElement }) => {
    await logoMarksPlay(canvasElement, th);
  },
};

export const LogoTypeMarksEnglish: Story = {
  render: logoCases("en", logoMarksCases),
  play: async ({ canvasElement }) => {
    await logoMarksPlay(canvasElement, en);
  },
};

// ----- one project, the other language (spec row 36) -----

/**
 * The header's language switch for Logo type, as `TypographySwitchHost`: one decided view held by
 * one mounted host, and the catalog `Button` (secondary, sm) outside it that changes the locale
 * above it, inside a padded frame (F4).
 */
function LogoTypeSwitchHost({ from }: { from: Lang }) {
  const [locale, setLocale] = useState<Lang>(from);
  const next: Lang = locale === "th" ? "en" : "th";
  return (
    <LocaleProvider locale={locale}>
      <div className="p-4">
        <Button
          variant="secondary"
          size="sm"
          data-switch-locale={next}
          onClick={() => setLocale(next)}
        >
          {next.toUpperCase()}
        </Button>
      </div>
      <Host locale={locale} initial={logoTypeDecided(from, false)} nodeId="logo-type" heading />
    </LocaleProvider>
  );
}

/**
 * Spec row 36: one decided Logo type on one mounted view, shown in one language and then the other
 * with no remount: the title, the state line, the type, the reasons, the length line and the labels
 * come from the other catalog, the name stays exactly as typed in the same `bdi`, and no call is made.
 */
async function logoSwitchPlay(canvasElement: HTMLElement, from: Lang) {
  enter.mockReset();
  const first = from === "th" ? th : en;
  const second = from === "th" ? en : th;
  const v = logoView(canvasElement);
  const field = fieldOf(v, "logoType");
  const name = v.querySelector("[data-name-length] bdi") as HTMLElement;
  const decided: LogoWant = {
    type: "wordmark",
    reasons: ["wordmark"],
    appIcon: false,
    name: FIXTURE_NAME,
    length: 7,
  };
  await expect(
    within(v).getByRole("heading", { level: 2, name: nodeTitle(first, "logo-type") }),
  ).toBeVisible();
  await expectLogoDecided(v, first, decided);
  if (from === "th") await expectNoLetterSpacing(v);
  await userEvent.click(canvasElement.querySelector("[data-switch-locale]") as HTMLElement);
  await waitFor(() => expect(textOf(stateLineOf(v))).toBe(second.business.state.derived));
  await expect(logoView(canvasElement)).toBe(v);
  await expect(fieldOf(v, "logoType")).toBe(field);
  await expect(v.querySelector("[data-name-length] bdi")).toBe(name);
  await expect(
    within(v).getByRole("heading", { level: 2, name: nodeTitle(second, "logo-type") }),
  ).toBeVisible();
  await expectLogoDecided(v, second, decided);
  if (from === "en") await expectNoLetterSpacing(v);
  await expect(enter).toHaveBeenCalledTimes(0);
}

export const LogoTypeSwitchToEnglish: Story = {
  render: () => <LogoTypeSwitchHost from="th" />,
  play: async ({ canvasElement }) => {
    await logoSwitchPlay(canvasElement, "th");
  },
};

export const LogoTypeSwitchToThai: Story = {
  render: () => <LogoTypeSwitchHost from="en" />,
  play: async ({ canvasElement }) => {
    await logoSwitchPlay(canvasElement, "en");
  },
};

// ----- narrow (spec row 36) -----

const logoNarrowHost = (locale: Lang, initial: BusinessView, mode: "light" | "dark") => () => (
  <Under profile="neutral" mode={mode}>
    {inLocale(locale, <Host locale={locale} initial={initial} nodeId="logo-type" narrow />)}
  </Under>
);

/** Every block of the Logo type view starts at the state line's edge, at 360 (design 4.5). */
async function expectLogoStartEdge(v: HTMLElement) {
  const left = stateLineOf(v).getBoundingClientRect().left;
  for (const block of v.querySelectorAll<HTMLElement>(
    "[data-head] > p, [data-field] > h3, [data-field] > p, [data-labels] > p, .ds-field__label, [data-row] > button:first-child",
  )) {
    await expect(
      Math.abs(block.getBoundingClientRect().left - startEdgeOf(block, left)),
      textOf(block),
    ).toBeLessThanOrEqual(0.5);
  }
}

/** A working name of 60 Thai characters with no space is 47 grapheme clusters, so it is long. */
const LONG_NAME_LENGTH = 47;

/**
 * Spec row 36 at 360: a working name of 60 Thai characters with no space is long, so the view shows
 * symbol plus name with `longName` and no question, no button and no Small square mark field; the
 * length line wraps inside the column over several lines, the name whole in its `bdi`, with the
 * start edge of the head and no Thai text clipped, and nothing scrolls sideways.
 */
async function logoNarrowPlay(canvasElement: HTMLElement, m: Messages) {
  enter.mockReset();
  const v = logoView(canvasElement);
  await expectFitsAt360(canvasElement);
  await expectLogoStartEdge(v);
  await expectLogoDecided(v, m, {
    type: "symbol-plus-name",
    reasons: ["longName"],
    appIcon: null,
    name: LONG_WORKING_NAME,
    length: LONG_NAME_LENGTH,
  });
  const line = v.querySelector("[data-name-length]") as HTMLElement;
  const bdi = line.querySelector("bdi") as HTMLElement;
  const frame = canvasElement.querySelector("[data-narrow]") as HTMLElement;
  await expect(bdi.getBoundingClientRect().right).toBeLessThanOrEqual(
    frame.getBoundingClientRect().right + 0.5,
  );
  // The line wraps over more than two lines of its own height, inside the column.
  const lineHeight = parseFloat(getComputedStyle(line).lineHeight);
  await expect(line.getBoundingClientRect().height).toBeGreaterThan(lineHeight * 2);
  expectNoGlyphClip(line, canvasElement);
  expectNoGlyphClip(stateLineOf(v), canvasElement);
  for (const note of v.querySelectorAll<HTMLElement>("[data-field] > p")) {
    expectNoGlyphClip(note, canvasElement);
  }
  await expect(v.querySelector('[data-field="appIcon"]')).toBeNull();
  await expect(enter).toHaveBeenCalledTimes(0);
}

export const LogoTypeNarrow: Story = {
  render: logoNarrowHost("th", logoTypeThaiLongName("th"), "light"),
  play: async ({ canvasElement }) => {
    await logoNarrowPlay(canvasElement, th);
  },
};

export const LogoTypeNarrowDark: Story = {
  render: logoNarrowHost("th", logoTypeThaiLongName("th"), "dark"),
  play: async ({ canvasElement }) => {
    await logoNarrowPlay(canvasElement, th);
  },
};

/** English at 360: the longest English lines of the decided view. */
export const LogoTypeNarrowEnglish: Story = {
  render: logoNarrowHost("en", logoTypeThaiLongName("en"), "light"),
  play: async ({ canvasElement }) => {
    await logoNarrowPlay(canvasElement, en);
  },
};

/**
 * Spec row 36 at 360, the question: the two answers and Save fit the column and keep their Tab order
 * (the first radio while none is checked, then Save), each stop with the border form of focus; the
 * error under the group fits; the decided view fits, starts at one edge and no Thai text is clipped.
 */
async function logoAsksNarrowPlay(canvasElement: HTMLElement, m: Messages) {
  enter.mockReset();
  enter.mockResolvedValue({ ok: true });
  const v = logoView(canvasElement);
  await expectFitsAt360(canvasElement);
  await expectLogoStartEdge(v);
  expectNoGlyphClip(appIconGroupOf(v, m), canvasElement);
  expectNoGlyphClip(stateLineOf(v), canvasElement);

  const first = within(appIconGroupOf(v, m)).getAllByRole("radio")[0] as HTMLElement;
  first.focus();
  await focusedIs(first);
  await expectFocusBorderForm(first);
  // The group is one Tab stop, so the next Tab reaches Save.
  await userEvent.tab();
  await focusedIs(saveOf(v));
  await expect(saveOf(v).matches(":focus-visible")).toBe(true);
  await expectFocusBorderForm(saveOf(v));

  // The error under the group at 360.
  await userEvent.click(saveOf(v));
  await waitFor(() => expect(errorsOf(v)).toHaveLength(1));
  await expect(textOf(errorsOf(v)[0] as HTMLElement)).toBe(m.business.architecture.choiceRequired);
  await expectFitsAt360(canvasElement);
  await expectLogoStartEdge(v);
  expectNoGlyphClip(errorsOf(v)[0] as HTMLElement, canvasElement);

  await userEvent.click(appIconRadioOf(v, m, true));
  await userEvent.click(saveOf(v));
  await waitFor(() => expect(stateLineOf(v).dataset["nodeState"]).toBe("derived"));
  await expect(enter).toHaveBeenCalledTimes(1);
  await expectFitsAt360(canvasElement);
  await expectLogoStartEdge(v);
  await expectLogoDecided(v, m, {
    type: "symbol-plus-name",
    reasons: ["appIcon"],
    appIcon: true,
    name: FIXTURE_NAME,
    length: 7,
  });
  expectNoGlyphClip(v, canvasElement);
  for (const line of v.querySelectorAll<HTMLElement>("[data-field] > p")) {
    expectNoGlyphClip(line, canvasElement);
  }
}

export const LogoTypeNarrowAsks: Story = {
  render: logoNarrowHost("th", asksAppIcon("th"), "light"),
  play: async ({ canvasElement }) => {
    await logoAsksNarrowPlay(canvasElement, th);
  },
};

export const LogoTypeNarrowAsksEnglish: Story = {
  render: logoNarrowHost("en", asksAppIcon("en"), "light"),
  play: async ({ canvasElement }) => {
    await logoAsksNarrowPlay(canvasElement, en);
  },
};

// ----- no AI, over all three views (spec row 37) -----

/** Fixture projects that hold every result of `expression-marks-1` on the three nodes (spec row 37). */
const NO_AI_PROJECTS: ReadonlyArray<
  readonly [name: string, label: { th: string; en: string }, build: (locale: Lang) => BusinessView]
> = [
  ["colour-partly", { th: "สีทำได้บางส่วน", en: "Colour partly worked out" }, partly],
  ["colour-decided", { th: "สีตัดสินแล้ว", en: "Colour decided" }, decided],
  ["colour-crowded", { th: "สีซ้ำกันทั้งคู่", en: "Both colours crowded" }, bothCrowded],
  // ORV-321: the owner's colour with its checks, and the same block with its cautions.
  ["colour-own", { th: "สีที่เลือกเอง", en: "The owner's colour" }, ownColour],
  [
    "colour-caution",
    { th: "สีที่เลือกเองกับข้อควรพิจารณา", en: "The owner's colour, cautioned" },
    ownCaution,
  ],
  ["colour-asks", { th: "สีขอบุคลิก", en: "Colour asks for personality" }, asksPersonality],
  ["colour-waits", { th: "สีรอบุคลิก", en: "Colour waits for personality" }, waitsForPersonality],
  [
    "colour-waits-positioning",
    { th: "สีรอจุดยืน", en: "Colour waits for Positioning" },
    waitsForPositioning,
  ],
  ["colour-provisional", { th: "สีชั่วคราว", en: "Colour provisional" }, provisional],
  ["colour-unchecked", { th: "สียังไม่ได้ตรวจ", en: "Colour not yet checked" }, unchecked],
  ["typography-asks", { th: "ตัวอักษรถามอักษร", en: "Typography asks" }, asksScripts],
  [
    "typography-decided",
    { th: "ตัวอักษรตัดสินแล้ว", en: "Typography decided" },
    (locale) => typographyDecided(locale),
  ],
  [
    "typography-provisional",
    { th: "ตัวอักษรชั่วคราว", en: "Typography provisional" },
    typographyProvisional,
  ],
  [
    "typography-unchecked",
    { th: "ตัวอักษรยังไม่ได้ตรวจ", en: "Typography not yet checked" },
    typographyUnchecked,
  ],
  ["logo-asks", { th: "ประเภทโลโก้ถามคำตอบ", en: "Logo type asks" }, asksAppIcon],
  [
    "logo-wordmark",
    { th: "โลโก้ตัวอักษร", en: "Logo type wordmark" },
    (locale) => logoTypeDecided(locale, false),
  ],
  [
    "logo-symbol",
    { th: "สัญลักษณ์คู่กับชื่อ", en: "Logo type symbol plus name" },
    (locale) => logoTypeDecided(locale, true),
  ],
  ["logo-long", { th: "ชื่อยาว", en: "Logo type, long name" }, logoTypeLongName],
  [
    "logo-long-yes",
    { th: "ชื่อยาวและตอบว่าต้องมี", en: "Logo type, long name and yes" },
    logoTypeLongNameYes,
  ],
  [
    "logo-waits-name",
    { th: "ประเภทโลโก้รอชื่อ", en: "Logo type waits for Name" },
    logoTypeWaitsForName,
  ],
  [
    "logo-waits-architecture",
    { th: "ประเภทโลโก้รอโครงสร้าง", en: "Logo type waits for architecture" },
    logoTypeWaitsForArchitecture,
  ],
  [
    "logo-waits-positioning",
    { th: "ประเภทโลโก้รอจุดยืน", en: "Logo type waits for Positioning" },
    logoTypeWaitsForPositioning,
  ],
  [
    "logo-provisional",
    { th: "ประเภทโลโก้ชั่วคราว", en: "Logo type provisional" },
    logoTypeProvisional,
  ],
  ["all-decided", { th: "ทั้งสามตัดสินแล้ว", en: "All three decided" }, allDecided],
];

/** Each project shows its three expression views, read only, in a labelled frame (design F5). */
function NoAiCases({ locale }: { locale: Lang }) {
  return (
    <>
      {NO_AI_PROJECTS.map(([name, label, build]) => {
        const view = build(locale);
        return (
          <div key={name} data-case={name}>
            <p className="px-4 text-label-md" data-case-label>
              {pick(label, locale)}
            </p>
            <div className="flex flex-col gap-6 p-4">
              {(["logo-type", "color", "typography"] as const).map((id) => (
                <FoundationNodeView
                  key={id}
                  node={view.foundation.find((n) => n.id === id) as FoundationNode}
                  heading={false}
                />
              ))}
            </div>
          </div>
        );
      })}
      {/* ORV-321 row 46: the change control, then the open change editor, read like the rest. */}
      <div data-change-case="control" className="flex flex-col gap-6 p-4">
        <Host locale={locale} initial={decided(locale)} saved={CHANGE_BEFORE} />
      </div>
      <div data-change-case="editor" className="flex flex-col gap-6 p-4">
        <OpenChangeEditor locale={locale} />
      </div>
    </>
  );
}

/** The grapheme clusters of a name with its white space left out: the length `name-length-1` counts. */
const lengthOf = (name: string) =>
  [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(name.replace(/\s/gu, ""))]
    .length;

/**
 * Spec row 37: over fixture projects that hold every result of `expression-marks-1` on the three
 * nodes, the play reads the text of each view and finds no AI wording anywhere but the by-rule label
 * (which says the decisions are not AI's), none of the words final, verified, tested, screened or
 * registered but in the three honesty lines that deny them, no hex outside the colours the person
 * gave and no number other than a scale point, the name length and its bound. A decision shows no
 * badge, no swatch and no inline style. The Colour palette of ORV-320 is the one exception, and it is
 * set apart: its checks, its roles and its signature colour tiles carry numbers and hexes by design
 * and are read by their own plays; around them the rule above holds, the one success badge is the
 * checks verdict, and an inline style is a curated colour on a swatch or a strip segment.
 */
async function noAiPlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  // The honesty lines that deny a claim: the only text that holds one of the words below.
  const denials = [m.business.color.hypothesis, m.business.typography.noPersonalityLink];
  // The colours the fixture projects give: the stand-in lineup and the crowded one.
  const given = new Set(
    [...STAND_IN, ...EVERY_CANDIDATE_CROWDED].map((row) => row.hex.toUpperCase()),
  );
  let views = 0;
  let decisions = 0;
  let names = 0;
  const readFrames = canvasElement.querySelectorAll<HTMLElement>("[data-case], [data-change-case]");
  for (const project of readFrames) {
    for (const v of project.querySelectorAll<HTMLElement>("[data-node]")) {
      if (project.matches("[data-case]")) views += 1;
      const id = v.dataset["node"];
      // The open change editor: its rows are labelled "Brand 1" and so on, a number the catalog gives
      // each row, not a figure the view states; the labels are set apart from the digit check below.
      const editing = v.querySelector("[data-editor]") !== null;
      const lineup = v.querySelector<HTMLElement>("[data-lineup]");
      const hexes = [...(lineup?.textContent ?? "").matchAll(/#[0-9A-Fa-f]{3,8}\b/g)].map((x) =>
        x[0].toUpperCase(),
      );
      for (const hex of hexes) await expect(given.has(hex), `${id} ${hex}`).toBe(true);
      if (v.querySelector("[data-rule]") !== null) decisions += 1;

      // The length line: the name as typed, its length and the bound, and no other number.
      const length = v.querySelector<HTMLElement>("[data-name-length]");
      if (length !== null) {
        names += 1;
        const name = length.querySelector("bdi")?.textContent ?? "";
        const rest = textOf(length).replace(name, "");
        await expect(rest.match(/\d+/g)).toEqual([String(lengthOf(name)), "12"]);
      }

      // The text the rest of the checks read: the rule lines, the lineup, the families (licence
      // numbers) and the length line are set apart, and the three denials are cut out.
      const clone = v.cloneNode(true) as HTMLElement;
      for (const part of clone.querySelectorAll(
        `[data-rule], [data-lineup], [data-face], [data-name-length], [data-checks], [data-roles], [data-signature-lead], [data-roles-open], [data-own]${editing ? ", [data-row-head]" : ""}`,
      )) {
        part.remove();
      }
      // The palette's own panels are not left unread: no AI wording in them either.
      // ORV-321: the owner's colour block too, with its checks' numbers and its cautions' source.
      for (const panel of v.querySelectorAll<HTMLElement>(
        "[data-checks], [data-roles], [data-own]",
      )) {
        await expect(textOf(panel), `${id}: no AI wording in a panel`).not.toMatch(/\bAI\b/);
      }
      await expect(textOf(v), `${id}: familyOnly is the guidebook's`).not.toContain(
        m.business.color.familyOnly,
      );
      let text = textOf(clone).replaceAll(m.business.label.byRule, "");
      await expect(text, `${id}: no AI wording`).not.toMatch(/\bAI\b/);
      for (const denial of denials) text = text.replaceAll(denial, "");
      if (locale === "en") {
        await expect(text, `${id}: no claim`).not.toMatch(
          /\b(final|verified|tested|screened|registered)\b/i,
        );
      }
      await expect(text, `${id}: no colour value`).not.toMatch(/#[0-9A-Fa-f]{3,8}\b/);
      for (const number of text.match(/\d+/g) ?? []) {
        await expect(["1", "2", "3", "4", "5"], `${id}: ${number}`).toContain(number);
      }
      await expect(
        v.querySelectorAll(
          "[style]:not([data-swatch], [data-segment], .ds-collapsible__content), .ds-badge:not([data-verdict] .ds-badge, [data-own] .ds-badge), svg:not(.ds-collapsible__trigger svg, [data-culture] svg, [data-editor] button svg), img, a",
        ),
      ).toHaveLength(0);
    }
  }
  await expect(views).toBe(NO_AI_PROJECTS.length * 3);
  // ORV-321 row 46: the change control and the open change editor are read too, and no lineup colour
  // is drawn in either (`colour-swatch-1`); the editor replaces the view, so it holds the note.
  const control = canvasElement.querySelector('[data-change-case="control"]') as HTMLElement;
  const editor = canvasElement.querySelector('[data-change-case="editor"]') as HTMLElement;
  await expectChangeControl(viewOf(control), m, "lineup");
  await expect(editorOf(viewOf(editor))).not.toBeNull();
  await expect(textOf(editor)).toContain(m.business.color.lineupChange.note);
  for (const frame of [control, editor]) await expectNoLineupFill(viewOf(frame), STAND_IN);
  // The projects hold decisions of every node and the length line of the Logo type ones.
  await expect(decisions).toBeGreaterThanOrEqual(12);
  await expect(names).toBeGreaterThanOrEqual(6);
  await expect(
    canvasElement.querySelector(".ds-badge:not([data-verdict] .ds-badge, [data-own] .ds-badge)"),
  ).toBeNull();
  // The owner's colour block is on screen, with its cautions, so its selector stays guarded.
  await expect(canvasElement.querySelector("[data-own] [data-culture]")).not.toBeNull();
}

export const ExpressionNoAi: Story = {
  render: () => inLocale("th", <NoAiCases locale="th" />),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await noAiPlay(canvasElement, th, "th");
  },
};

export const ExpressionNoAiEnglish: Story = {
  render: () => inLocale("en", <NoAiCases locale="en" />),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await noAiPlay(canvasElement, en, "en");
  },
};

// ======================================================================================
// A competitor's colour from an image (ORV-338, slice 4 of ORV-314, rows 24 to 29; design C6 to C13)
// ======================================================================================

/**
 * What the measure of `ICON_FIXTURE` gives, recorded here from a run in headless Chromium (row 25):
 * the fixture's cyan area (53 percent of it) is the colour, and the families' shares are the bands'
 * widths over 512, to whole percents. The fixture is a flat PNG painted by code, so the number
 * is the browser's own downscale of known bands, not a guess.
 */
const MEASURED = {
  hex: "#00C8E0",
  family: "cyan",
  share: "53%",
  shares: [
    ["cyan", "53%"],
    ["violet", "22%"],
    ["blue", "16%"],
    ["paper", "9%"],
  ],
} as const;

/** The most pixels a measure may read: 128 by 128 (`image-local-1`, W4). */
const RASTER_EDGE = 128;

const NO_BREAK = String.fromCharCode(0xa0);
/** The tallest a row with no proposal may be at the editor's wide layout (design C7, sign-off F1). */
const ROW_NO_PROPOSAL_MAX = 168;

const imageZoneOf = (row: HTMLElement) =>
  row.querySelector<HTMLElement>("[data-image]") as HTMLElement;
const imageInputOf = (row: HTMLElement) =>
  imageZoneOf(row).querySelector<HTMLInputElement>('input[type="file"]') as HTMLInputElement;
const imageButtonOf = (row: HTMLElement) =>
  row.querySelector<HTMLElement>("[data-choice=image]") as HTMLElement;
const imageErrorOf = (row: HTMLElement) => row.querySelector<HTMLElement>("[data-image-error]");
const proposalOf = (row: HTMLElement) => row.querySelector<HTMLElement>("[data-proposal]");
/** A pick as the browser sends it; `applyAccept: false` lets a wrong type reach the view's own judging. */
const pickImage = (row: HTMLElement, file: File) =>
  userEvent.setup({ applyAccept: false }).upload(imageInputOf(row), file);
/** The proposal appears once the browser has decoded and measured the file. */
const proposalAppears = (row: HTMLElement) =>
  waitFor(() => expect(proposalOf(row)).not.toBeNull(), { timeout: 4000 });

/**
 * The lines of a block as the browser set them (design C12): every character's box is read and
 * grouped by its top, so a part that wraps inside itself and a line that ends between two parts both
 * show. A space at a line's end has no box and is trimmed; a U+00A0 reads as a plain space.
 */
function renderedLinesOf(block: HTMLElement): string[] {
  const lh = parseFloat(getComputedStyle(block).lineHeight);
  const lines: Array<{ top: number; text: string }> = [];
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const text = node.textContent ?? "";
    for (let at = 0; at < text.length; at += 1) {
      const range = document.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + 1);
      const box = range.getClientRects()[0];
      if (box === undefined) continue;
      const last = lines[lines.length - 1];
      const char = (text[at] as string).replaceAll(NO_BREAK, " ");
      if (last !== undefined && Math.abs(box.top - last.top) < lh / 2) last.text += char;
      else lines.push({ top: box.top, text: char });
    }
  }
  return lines.map((line) => line.text.trim()).filter((line) => line !== "");
}

/** The parts of a `Phrases` block join to its text and none wraps inside itself, so no word is cut. */
function expectPartsWhole(block: HTMLElement) {
  const lh = parseFloat(getComputedStyle(block).lineHeight);
  const spans = [...block.children] as HTMLElement[];
  expect(textOf(block), "the text is the parts joined with single spaces").toBe(
    spans.map((span) => textOf(span)).join(" "),
  );
  for (const span of spans) {
    expect(
      span.getBoundingClientRect().height,
      `${textOf(span)}: no part wraps inside itself`,
    ).toBeLessThan(1.5 * lh);
  }
}

/**
 * The break rules of design C12 read from the rendered lines of one block, with the text of every line
 * in each message: no line ends on ORIVILO (F3) and none starts on a lone "AI" (F4); no line ends on a
 * bare number, so a count is never left apart from its unit, and none starts on a share or a count,
 * so a number is never left apart from the word it counts (F2).
 */
function expectNoTornLines(block: HTMLElement) {
  const lines = renderedLinesOf(block);
  expect(lines.length, `${textOf(block)}: the block has lines`).toBeGreaterThan(0);
  for (const line of lines) {
    const tokens = line.split(" ");
    const first = tokens[0] as string;
    const last = tokens[tokens.length - 1] as string;
    expect(last, `${line}: no line ends on ORIVILO`).not.toBe("ORIVILO");
    expect(/^\d[\d.,]*$/.test(last), `${line}: no line ends on a count apart from its unit`).toBe(
      false,
    );
    expect(
      /^\d[\d.,]*%?[,.]?$/.test(first),
      `${line}: no line starts on a number apart from its word`,
    ).toBe(false);
    expect(/^AI[.,]?$/.test(first), `${line}: no line starts on a lone AI`).toBe(false);
  }
}

/**
 * Counts what leaves the page while a play runs, by wrapping `fetch` and `XMLHttpRequest.send`
 * (row 28), and the rasters `getImageData` hands out (row 25); `stop` puts the real ones back.
 */
function watchPage() {
  const seen = { fetch: 0, xhr: 0, rasters: [] as Array<{ width: number; height: number }> };
  const realFetch = window.fetch;
  const realSend = XMLHttpRequest.prototype.send;
  const realRead = CanvasRenderingContext2D.prototype.getImageData;
  window.fetch = (...args: Parameters<typeof fetch>) => {
    seen.fetch += 1;
    return realFetch(...args);
  };
  XMLHttpRequest.prototype.send = function (
    this: XMLHttpRequest,
    ...args: Parameters<XMLHttpRequest["send"]>
  ) {
    seen.xhr += 1;
    return realSend.apply(this, args);
  };
  CanvasRenderingContext2D.prototype.getImageData = function (
    this: CanvasRenderingContext2D,
    ...args: Parameters<CanvasRenderingContext2D["getImageData"]>
  ) {
    const data = realRead.apply(this, args);
    seen.rasters.push({ width: data.width, height: data.height });
    return data;
  };
  return {
    seen,
    stop: () => {
      window.fetch = realFetch;
      XMLHttpRequest.prototype.send = realSend;
      CanvasRenderingContext2D.prototype.getImageData = realRead;
    },
  };
}

/** The first-give editor of the partly project, opened, with its one row. */
async function openImageEditor(canvasElement: HTMLElement) {
  enter.mockReset();
  enter.mockResolvedValue({ ok: true });
  const v = viewOf(canvasElement);
  await userEvent.click(giveOf(v));
  await waitFor(() => expect(rowsOf(v)).toHaveLength(1));
  return { v, row: rowsOf(v)[0] as HTMLElement };
}

/**
 * Rows 25, 26 and 28 (`image-local-1`, `icon-colour-1`, `honest-colour-1`; design C6 to C8, C11):
 * before a pick the editor's head ends with one line, `image.hint`, one space and the filled
 * `image.limits`, and the row holds one quiet button and no `FileUpload`; the fixture picked gives,
 * under the button and in the same row, the proposal with its hex, family and share, the shares, the
 * rule, `business.label.byRule` and `image.use`, as text with nothing drawn, while the row's colour
 * stays empty; `image.use` puts the hex in the field with focus and it stays editable; the raster
 * handed to the engine is 128 by 128; the lineup saved is the one a typed colour makes, and no
 * `fetch` and no `XMLHttpRequest` ran from the pick to the save.
 */
async function imagePlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  const c = m.business.color;
  const { image } = c;
  const { v, row } = await openImageEditor(canvasElement);
  const editor = editorOf(v) as HTMLElement;
  const [name, hex] = inputsOf(row);

  // C6: one head line, the hint and the limits, last in the head, before any pick.
  await expect(editor.querySelectorAll("[data-image-hint]")).toHaveLength(1);
  await expect(linesOf(editor.firstElementChild as HTMLElement)).toEqual([
    m.business.question.lineup,
    c.crowdRule,
    // With no colour of the rules, a list compares and changes no colour (design section 5).
    c.compareNote,
    imageHeadLineOf(m, locale),
  ]);
  const hint = editor.querySelector<HTMLElement>("[data-image-hint]") as HTMLElement;
  await expect(textOf(hint)).toBe(imageHeadLineOf(m, locale));
  expectPhraseLines(hint);
  // C7: one button per row, secondary and small, no icon, no upload control, no drop zone.
  await expect(editor.querySelectorAll(".ds-file-upload")).toHaveLength(0);
  await expect(editor.querySelectorAll("[data-image]")).toHaveLength(1);
  await expect(editor.querySelectorAll("[data-choice=image]")).toHaveLength(1);
  const button = imageButtonOf(row);
  await expect(textOf(button)).toBe(image.choose);
  await expect(button.dataset["size"]).toBe("sm");
  await expect(button.dataset["variant"]).toBe("secondary");
  await expect(button.querySelectorAll("svg")).toHaveLength(0);
  await expect(button.getAttribute("aria-describedby")).toBe(hint.id);
  await expect(imageZoneOf(row).parentElement?.lastElementChild).toBe(imageZoneOf(row));
  // With no proposal and no error line the zone is as tall as its button.
  await expect(imageZoneOf(row).getBoundingClientRect().height).toBeLessThanOrEqual(
    button.getBoundingClientRect().height + 0.5,
  );
  await expect(proposalOf(row)).toBeNull();
  await expect(imageErrorOf(row)).toBeNull();
  // Keyboard: Tab from the colour field lands on the row's button, in its border form of focus.
  hex.focus();
  await userEvent.tab();
  await focusedIs(button);
  await expectFocusBorderForm(button);
  await expect(imageInputOf(row).getAttribute("aria-hidden")).toBe("true");
  await expect(imageInputOf(row).tabIndex).toBe(-1);
  await expect(imageInputOf(row).multiple).toBe(false);

  await put(name, "Canva");
  const watch = watchPage();
  try {
    await pickImage(row, await iconFixture());
    await proposalAppears(row);
    // The input lets go of the file, so the same file can be picked again (ORV-227 `upload-input-1`).
    await expect(imageInputOf(row).value).toBe("");
    const proposal = proposalOf(row) as HTMLElement;
    await expect(proposal.getAttribute("role")).toBe("status");
    // C8: the proposal sits in the picked row, in the zone, under the button.
    await expect(proposal.parentElement).toBe(imageZoneOf(row));
    await expect(
      proposal.getBoundingClientRect().top >= button.getBoundingClientRect().bottom,
    ).toBe(true);

    // Row 25: one raster of at most 128 pixels on its long edge, here the fixture's 512 by 512 cut to 128.
    await expect(watch.seen.rasters).toEqual([{ width: RASTER_EDGE, height: RASTER_EDGE }]);

    // Row 26: the four lines and the button, as text, the colour field still empty.
    const [proposalLine, sharesLine, ruleLine, byRuleLine] = [
      ...proposal.children,
    ] as HTMLElement[];
    await expect(textOf(proposalLine as HTMLElement)).toBe(
      fill(image.proposal, {
        hex: MEASURED.hex,
        family: familyOf(m, MEASURED.family).toLocaleLowerCase(locale),
        share: MEASURED.share,
      }),
    );
    // Each family word with its share is one item that never breaks, and the English words are lower case.
    const listed = MEASURED.shares.map(([family, share]) => {
      const word = familyOf(m, family).toLocaleLowerCase(locale);
      return textOf(sharesLine as HTMLElement).indexOf(
        `${word} ${share}`.replaceAll(" ", NO_BREAK),
      );
    });
    await expect(listed.every((at) => at >= 0)).toBe(true);
    await expect([...listed].sort((a, b) => a - b)).toEqual(listed);
    await expect(
      textOf(sharesLine as HTMLElement).startsWith(fill(image.shares, { list: "" })),
    ).toBe(true);
    if (locale === "th") {
      // S2: Thai joins the last two items with `และ` and no space after it.
      await expect(textOf(sharesLine as HTMLElement)).toContain(
        `${NO_BREAK}${MEASURED.shares[2][1]} และ${familyOf(m, "paper")}`,
      );
    } else {
      await expect(textOf(sharesLine as HTMLElement)).toContain(", and near");
    }
    await expect(textOf(ruleLine as HTMLElement)).toBe(image.rule);
    await expect(byRuleLine?.matches("[data-by-rule]")).toBe(true);
    await expect(textOf(byRuleLine as HTMLElement)).toBe(m.business.label.byRule);
    await expect(proposal.querySelector(".ds-field__description, [data-by-rule] a")).toBeNull();
    const use = within(proposal).getByRole("button", { name: image.use });
    await expect(use.dataset["variant"]).toBe("secondary");
    await expect(use.dataset["size"]).toBe("sm");
    await expect(proposal.querySelectorAll("button")).toHaveLength(1);
    await expect(hex.value).toBe("");
    await expect(name.value).toBe("Canva");
    // Text only (`colour-swatch-1`): the measured hex is nowhere a fill, and the only AI-free line says so.
    await expectNoLineupFill(v, [{ hex: MEASURED.hex }]);
    await expect(proposal.querySelectorAll("[style], svg, img, canvas")).toHaveLength(0);
    await expect(textOf(editor).replace(m.business.label.byRule, "")).not.toMatch(/\bAI\b/);
    await expect(editor.querySelectorAll("[data-image-hint]")).toHaveLength(1);

    // C11: `image.use` puts the hex into the row's colour with focus, the proposal goes, the button stays.
    await userEvent.click(use);
    await waitFor(() => expect(hex.value).toBe(MEASURED.hex));
    await focusedIs(hex);
    await expect(proposalOf(row)).toBeNull();
    await expect(imageButtonOf(row)).toBeVisible();
    await userEvent.keyboard("0");
    await expect(hex.value).toBe(`${MEASURED.hex}0`);
    await userEvent.keyboard("{Backspace}");
    await expect(hex.value).toBe(MEASURED.hex);

    // Row 28: saved, it is the lineup of a typed colour, and nothing left the browser.
    await userEvent.click(saveOf(v));
    await waitFor(() => expect(enter).toHaveBeenCalledTimes(1));
    await expect(enter).toHaveBeenCalledWith(requestOf([{ name: "Canva", hex: MEASURED.hex }]));
    await expect(watch.seen.fetch).toBe(0);
    await expect(watch.seen.xhr).toBe(0);
  } finally {
    watch.stop();
  }
}

export const ColorLineupImage: Story = {
  name: "Lineup colour from an image",
  render: hosted("th", partly("th")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await imagePlay(canvasElement, th, "th");
  },
};

export const ColorLineupImageEnglish: Story = {
  name: "Lineup colour from an image, English",
  render: hosted("en", partly("en")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await imagePlay(canvasElement, en, "en");
  },
};

/**
 * Design C7 and C8 over three rows: every row holds one button and is as tall as the fields grid
 * and its button with no proposal (F1: at most 168 px); a pick in the second row shows its proposal
 * in that row, 8 px under its button, and the gap from the button to the proposal is at most a
 * third of the gap from that row's end to the next row's head (S1); the other rows have none.
 */
async function imageRowsPlay(canvasElement: HTMLElement, m: Messages) {
  const { v } = await openImageEditor(canvasElement);
  await userEvent.click(addOf(v, m) as HTMLElement);
  await userEvent.click(addOf(v, m) as HTMLElement);
  await waitFor(() => expect(rowsOf(v)).toHaveLength(3));
  const rows = rowsOf(v);
  await expect(v.querySelectorAll("[data-choice=image]")).toHaveLength(3);
  for (const row of rows) {
    await expect(row.querySelectorAll("[data-choice=image]")).toHaveLength(1);
    await expect(row.getBoundingClientRect().height).toBeLessThanOrEqual(ROW_NO_PROPOSAL_MAX);
    await expect(imageZoneOf(row).getBoundingClientRect().height).toBeLessThanOrEqual(
      imageButtonOf(row).getBoundingClientRect().height + 0.5,
    );
  }
  const [, second, third] = rows as [HTMLElement, HTMLElement, HTMLElement];
  await pickImage(second, await iconFixture());
  await proposalAppears(second);
  await expect(v.querySelectorAll("[data-proposal]")).toHaveLength(1);
  const proposal = proposalOf(second) as HTMLElement;
  // Where the proposal's text starts, so a padding that pushes it down counts as distance.
  const firstLine = proposal.firstElementChild as HTMLElement;
  const inside =
    firstLine.getBoundingClientRect().top - imageButtonOf(second).getBoundingClientRect().bottom;
  const between = third.getBoundingClientRect().top - second.getBoundingClientRect().bottom;
  await expect(inside).toBeGreaterThanOrEqual(0);
  await expect(
    inside,
    `the button-to-proposal gap ${inside} is at most a third of the row gap ${between}`,
  ).toBeLessThanOrEqual(between / 3);
  // The row with a proposal grows; its neighbours stay the height they had.
  await expect(rows[0]?.getBoundingClientRect().height).toBeLessThanOrEqual(ROW_NO_PROPOSAL_MAX);
  await expect(third.getBoundingClientRect().height).toBeLessThanOrEqual(ROW_NO_PROPOSAL_MAX);
}

export const ColorLineupImageRows: Story = {
  name: "Lineup colour from an image, rows",
  render: hosted("th", partly("th")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await imageRowsPlay(canvasElement, th);
  },
};

/**
 * Row 27 (design C9): an SVG and a PNG one byte over 4,000,000 get `FileUpload`'s own type and size
 * lines, filled as it fills them, and a text file named `icon.png` is taken and shows
 * `image.unreadable`, each as that row's own error line under its button; the button's
 * `aria-describedby` names the head line and then the error line; no row's colour changes and no
 * proposal shows; a good pick after it takes the line away.
 */
async function imageRefusedPlay(canvasElement: HTMLElement, m: Messages) {
  const { image } = m.business.color;
  const { v, row } = await openImageEditor(canvasElement);
  const [name, hex] = inputsOf(row);
  const button = imageButtonOf(row);
  const head = (v.querySelector("[data-image-hint]") as HTMLElement).id;
  const showsLine = async (text: string) => {
    const line = imageErrorOf(row) as HTMLElement;
    await expect(textOf(line)).toBe(text);
    await expect(line.getAttribute("role")).toBe("alert");
    await expect(line.parentElement).toBe(imageZoneOf(row));
    await expect(line.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      button.getBoundingClientRect().bottom,
    );
    await expect(button.getAttribute("aria-describedby")).toBe(`${head} ${line.id}`);
    await expect(row.querySelectorAll("[data-image-error]")).toHaveLength(1);
    await expect(proposalOf(row)).toBeNull();
    await expect([name.value, hex.value]).toEqual(["", ""]);
  };

  await pickImage(row, REFUSED_FIXTURES.svg());
  await waitFor(() => expect(imageErrorOf(row)).not.toBeNull());
  await showsLine(fill(m.fileUpload.rejectType, { name: "logo.svg", types: "PNG, JPEG, WebP" }));

  await pickImage(row, REFUSED_FIXTURES.large());
  await waitFor(() =>
    expect(textOf(imageErrorOf(row) as HTMLElement)).toBe(
      fill(m.fileUpload.rejectSize, { name: "large.png", size: "4.1 MB", max: "4 MB" }),
    ),
  );
  await showsLine(
    fill(m.fileUpload.rejectSize, { name: "large.png", size: "4.1 MB", max: "4 MB" }),
  );

  await pickImage(row, REFUSED_FIXTURES.text());
  await waitFor(() => expect(textOf(imageErrorOf(row) as HTMLElement)).toBe(image.unreadable), {
    timeout: 4000,
  });
  await showsLine(image.unreadable);

  // A readable image after it: the line goes, the button names the head only, and the proposal comes.
  await pickImage(row, await iconFixture());
  await proposalAppears(row);
  await expect(imageErrorOf(row)).toBeNull();
  await expect(button.getAttribute("aria-describedby")).toBe(head);
  await expect(hex.value).toBe("");
  await expect(enter).toHaveBeenCalledTimes(0);
  await expect(v.querySelectorAll("[data-image]")).toHaveLength(1);
  // A refusal after a proposal takes the proposal away as well.
  await pickImage(row, REFUSED_FIXTURES.svg());
  await waitFor(() => expect(imageErrorOf(row)).not.toBeNull());
  await expect(proposalOf(row)).toBeNull();
}

export const ColorLineupImageRefused: Story = {
  name: "Lineup colour from an image, refused",
  render: hosted("th", partly("th")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await imageRefusedPlay(canvasElement, th);
  },
};

export const ColorLineupImageRefusedEnglish: Story = {
  name: "Lineup colour from an image, refused, English",
  render: hosted("en", partly("en")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await imageRefusedPlay(canvasElement, en);
  },
};

/**
 * Row 29 (design C10): five colour families of about a fifth each and no near-black or near-white
 * area give `image.unsure` as a status line under the button, no `image.use` and no change to the
 * row's colour.
 */
async function imageUnsurePlay(canvasElement: HTMLElement, m: Messages) {
  const { image } = m.business.color;
  const { row } = await openImageEditor(canvasElement);
  const [, hex] = inputsOf(row);
  await put(hex, "#112233");
  await pickImage(row, await fiveFamiliesFixture());
  await proposalAppears(row);
  const proposal = proposalOf(row) as HTMLElement;
  await expect(proposal.tagName).toBe("P");
  await expect(proposal.getAttribute("role")).toBe("status");
  await expect(textOf(proposal)).toBe(image.unsure);
  await expect(within(row).queryByRole("button", { name: image.use })).toBeNull();
  await expect(proposal.querySelectorAll("button")).toHaveLength(0);
  await expect(hex.value).toBe("#112233");
}

export const ColorLineupImageUnsure: Story = {
  name: "Lineup colour from an image, not sure",
  render: hosted("th", partly("th")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await imageUnsurePlay(canvasElement, th);
  },
};

export const ColorLineupImageUnsureEnglish: Story = {
  name: "Lineup colour from an image, not sure, English",
  render: hosted("en", partly("en")),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await imageUnsurePlay(canvasElement, en);
  },
};

/**
 * The image control at 360, 390 and 414 (design C6 to C9, C12; rows 26 and 27): the head, the row
 * with its button, its proposal and each refusal fit the phone column with one start edge, and every
 * Thai block breaks between its phrases: no line of the head, the proposal or a refusal ends on
 * ORIVILO or leaves a count apart from its unit or a number apart from its word, no part is cut and
 * no glyph is clipped.
 */
async function imageNarrowPlay(canvasElement: HTMLElement, width: 360 | 390 | 414) {
  const { v, row } = await openImageEditor(canvasElement);
  const frame = canvasElement.querySelector<HTMLElement>("[data-narrow]") as HTMLElement;
  await expect(frame.getBoundingClientRect().width).toBe(width);
  await expect(frame.scrollWidth).toBeLessThanOrEqual(frame.clientWidth);
  await expectOneStartEdge(v);
  const hint = v.querySelector<HTMLElement>("[data-image-hint]") as HTMLElement;
  expectPhraseLines(hint);
  expectNoTornLines(hint);

  await pickImage(row, await iconFixture());
  await proposalAppears(row);
  await expect(frame.scrollWidth).toBeLessThanOrEqual(frame.clientWidth);
  await expectOneStartEdge(v);
  const proposal = proposalOf(row) as HTMLElement;
  for (const block of [...proposal.children].slice(0, 4) as HTMLElement[]) {
    expectPhraseLines(block);
    expectNoTornLines(block);
  }
  expectNoGlyphClip(row, canvasElement);

  for (const [file, line] of [
    [
      REFUSED_FIXTURES.svg(),
      fill(th.fileUpload.rejectType, { name: "logo.svg", types: "PNG, JPEG, WebP" }),
    ],
    [
      REFUSED_FIXTURES.large(),
      fill(th.fileUpload.rejectSize, { name: "large.png", size: "4.1 MB", max: "4 MB" }),
    ],
    [REFUSED_FIXTURES.text(), th.business.color.image.unreadable],
  ] as const) {
    await pickImage(row, file);
    await waitFor(() => expect(textOf(imageErrorOf(row) as HTMLElement)).toBe(line), {
      timeout: 4000,
    });
    // `expectPhraseLines` is not asked of a refusal: the type line ends on its own last word "แทน",
    // which that helper reads as a lone short word at a line's end. The rest of its rules are held
    // here: the parts joined are the text, no part wraps inside itself, and the C12 rules below.
    const error = imageErrorOf(row) as HTMLElement;
    expectPartsWhole(error);
    expectNoTornLines(error);
    await expect(frame.scrollWidth).toBeLessThanOrEqual(frame.clientWidth);
  }

  await pickImage(row, await fiveFamiliesFixture());
  await waitFor(() => expect(proposalOf(row)?.tagName).toBe("P"), { timeout: 4000 });
  expectPhraseLines(proposalOf(row) as HTMLElement);
  expectNoTornLines(proposalOf(row) as HTMLElement);
  await expect(frame.scrollWidth).toBeLessThanOrEqual(frame.clientWidth);
}

export const ColorLineupImageNarrow: Story = {
  name: "Lineup colour from an image, narrow",
  render: narrowHost("th", partly("th"), "light"),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await imageNarrowPlay(canvasElement, 360);
  },
};

export const ColorLineupImageNarrowDark: Story = {
  name: "Lineup colour from an image, narrow, dark",
  render: narrowHost("th", partly("th"), "dark"),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await imageNarrowPlay(canvasElement, 360);
  },
};

export const ColorLineupImage390: Story = {
  name: "Lineup colour from an image, 390",
  render: narrowHost("th", partly("th"), "light", 390),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await imageNarrowPlay(canvasElement, 390);
  },
};

export const ColorLineupImage414: Story = {
  name: "Lineup colour from an image, 414",
  render: narrowHost("th", partly("th"), "light", 414),
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await imageNarrowPlay(canvasElement, 414);
  },
};

// ----- the drafted values of the rule-made nodes (ORV-374, ORV-368 design section 7) -----

/**
 * The run has ended and nobody answered: each value the rules drafted stands where the settled one
 * stands, `business.mark.assumed` in place of the reason, and no answer is chosen for the person.
 */
function DraftedHost({ locale, nodeId }: { locale: Lang; nodeId: ExpressionNodeId }) {
  return (
    <LocaleProvider locale={locale}>
      <Host locale={locale} nodeId={nodeId} initial={runFixture(locale, "done")} />
    </LocaleProvider>
  );
}

const draftedNode = <Id extends ExpressionNodeId>(locale: Lang, id: Id) =>
  runFixture(locale, "done").foundation.find((n) => n.id === id) as Extract<
    FoundationNode,
    { id: Id }
  >;

async function draftedLogoTypePlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  const v = viewOf(canvasElement, "logo-type");
  const drafted = draftedNode(locale, "logo-type").drafted;
  if (drafted === null) throw new Error("fixture: no drafted logo type");
  await expect(linesOf(fieldOf(v, "logoType"))).toEqual([
    foundationFieldLabel(m, "logoType"),
    logoTypeWord(m, drafted.type),
    m.business.mark.assumed,
  ]);
  await expect(v.querySelectorAll('[role="radio"]')).toHaveLength(2);
  await expect(v.querySelectorAll('[aria-checked="true"]')).toHaveLength(0);
  await expect(textOf(v.querySelector("[data-labels]") as Element)).toContain(
    m.business.label.byRule,
  );
}

async function draftedColorPlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  const v = viewOf(canvasElement, "color");
  const node = draftedNode(locale, "color");
  const { drafted, carried } = node;
  if (drafted?.neutral == null || drafted.canvas === null || carried === null) {
    throw new Error("fixture: no drafted colour");
  }
  // The colour that goes on is AI's first offer (ORV-363): compared with nobody, and says so. It is
  // no rules' draft, so the rules' set-for-now line stands under their first value, the greys.
  await expect([carried.from, carried.crowd?.result]).toEqual(["draft", "not-run"]);
  // The last block of the signature field is the owner's own colour control, as before.
  await expect(linesOf(fieldOf(v, "signature")).slice(0, 3)).toEqual([
    foundationFieldLabel(m, "signature"),
    familyWord(m, carried.family),
    m.business.mark.notCompared,
  ]);
  await expect(linesOf(fieldOf(v, "neutral"))).toEqual([
    foundationFieldLabel(m, "neutral"),
    neutralWord(m, drafted.neutral.value),
    m.business.mark.assumedColor,
  ]);
  await expect(linesOf(fieldOf(v, "canvas"))).toEqual([
    foundationFieldLabel(m, "canvas"),
    canvasWord(m, drafted.canvas.value),
  ]);
  await expect(textOf(v.querySelector("[data-labels]") as Element)).toContain(
    m.business.label.byRule,
  );
  await expect(giveOf(v)).not.toBeNull();
}

async function draftedTypographyPlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  const v = viewOf(canvasElement, "typography");
  const drafted = draftedNode(locale, "typography").drafted;
  if (drafted === null) throw new Error("fixture: no drafted typography");
  for (const [field, faces] of [
    ["readingFace", drafted.reading],
    ["displayFace", drafted.display],
  ] as const) {
    await expect(
      [...fieldOf(v, field).querySelectorAll("[data-value]")].map((el) => textOf(el)),
    ).toEqual(faces.map((face) => face.family));
  }
  await expect(v.querySelectorAll("[data-because]")).toHaveLength(0);
  await expect(textOf(v.querySelector("[data-decision-foot]") as Element)).toBe(
    m.business.mark.assumed,
  );
  await expect(v.querySelectorAll('[role="radio"]')).toHaveLength(TYPOGRAPHY_SCRIPTS.length);
  await expect(v.querySelectorAll('[aria-checked="true"]')).toHaveLength(0);
}

/**
 * D5: the personality is the person's own and no competitors' colours are given. The colour that
 * goes on, the one the card shows, stands in the panel too.
 */
function CarriedHost({ locale }: { locale: Lang }) {
  return (
    <LocaleProvider locale={locale}>
      <Host locale={locale} nodeId="color" initial={runFixture(locale, "nameLeft")} />
    </LocaleProvider>
  );
}

async function carriedColorPlay(canvasElement: HTMLElement, m: Messages, locale: Lang) {
  const v = viewOf(canvasElement, "color");
  const node = runFixture(locale, "nameLeft").foundation.find((n) => n.id === "color");
  if (node?.id !== "color" || node.drafted !== null || node.carried?.from !== "draft") {
    throw new Error("fixture: not the person's personality with AI's offered colour");
  }
  await expect(linesOf(fieldOf(v, "signature")).slice(0, 3)).toEqual([
    foundationFieldLabel(m, "signature"),
    familyWord(m, node.carried.family),
    m.business.mark.notCompared,
  ]);
  await expect(giveOf(v)).not.toBeNull();
}

export const ColorCarriedOwnPersonality: Story = {
  name: "Colour, carried on from the person's own personality",
  render: () => <CarriedHost locale="th" />,
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await carriedColorPlay(canvasElement, th, "th");
  },
};
export const ColorCarriedOwnPersonalityEnglish: Story = {
  name: "Colour, carried on from the person's own personality, English",
  render: () => <CarriedHost locale="en" />,
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await carriedColorPlay(canvasElement, en, "en");
  },
};

export const LogoTypeDrafted: Story = {
  name: "Logo type, drafted by the rules",
  render: () => <DraftedHost locale="th" nodeId="logo-type" />,
  play: async ({ canvasElement }) => {
    await draftedLogoTypePlay(canvasElement, th, "th");
  },
};

export const LogoTypeDraftedEnglish: Story = {
  name: "Logo type, drafted by the rules, English",
  render: () => <DraftedHost locale="en" nodeId="logo-type" />,
  play: async ({ canvasElement }) => {
    await draftedLogoTypePlay(canvasElement, en, "en");
  },
};

export const ColorDrafted: Story = {
  name: "Colour, drafted by the rules",
  render: () => <DraftedHost locale="th" nodeId="color" />,
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await draftedColorPlay(canvasElement, th, "th");
  },
};

export const ColorDraftedEnglish: Story = {
  name: "Colour, drafted by the rules, English",
  render: () => <DraftedHost locale="en" nodeId="color" />,
  play: async ({ canvasElement }) => {
    await openClosed(canvasElement);
    await draftedColorPlay(canvasElement, en, "en");
  },
};

export const TypographyDrafted: Story = {
  name: "Typography, drafted by the rules",
  render: () => <DraftedHost locale="th" nodeId="typography" />,
  play: async ({ canvasElement }) => {
    await draftedTypographyPlay(canvasElement, th, "th");
  },
};

export const TypographyDraftedEnglish: Story = {
  name: "Typography, drafted by the rules, English",
  render: () => <DraftedHost locale="en" nodeId="typography" />,
  play: async ({ canvasElement }) => {
    await draftedTypographyPlay(canvasElement, en, "en");
  },
};

/** The questions are answered and an earlier step is still a draft: the note says what waits. */
const answeredAheadPlay = async (canvasElement: HTMLElement, m: Messages) => {
  for (const [id, field] of [
    ["logo-type", "logoType"],
    ["color", "signature"],
    ["color", "neutral"],
    ["color", "canvas"],
    ["typography", "readingFace"],
  ] as const) {
    const v = viewOf(canvasElement, id);
    await expect(fieldOf(v, field)).not.toBeNull();
    const notes = [...v.querySelectorAll("[data-assumed]")].map((el) => textOf(el));
    await expect(notes.length, `${id} has a note`).toBeGreaterThan(0);
    await expect(new Set(notes), id).toEqual(new Set([m.business.mark.before]));
  }
};

export const DraftedAnswered: Story = {
  name: "Answered, waiting for an earlier step",
  render: () => (
    <>
      {(["logo-type", "color", "typography"] as const).map((id) => (
        <Host key={id} locale="th" nodeId={id} initial={runFixture("th", "answeredAhead")} />
      ))}
    </>
  ),
  play: async ({ canvasElement }) => {
    await answeredAheadPlay(canvasElement, th);
  },
};
