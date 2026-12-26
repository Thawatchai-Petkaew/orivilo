import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LocaleProvider } from "../i18n/LocaleProvider";
import type { Locale } from "../i18n/locale";
import { fill, messagesFor } from "../i18n/messages/index";
import { CardBody } from "./board-card";
import { type BoardGraphOptions, boardGraphOf } from "./business-graph";
import { BRAND_DRAFTS, foundationProject, POSITIONING_DRAFTS, SAVED_AT } from "./business-fixtures";
import { EVERY_CANDIDATE_CROWDED } from "./expression-fixtures";
import { lineupEntry, ownColorEntry } from "./foundation-fixtures";
import {
  MAX_TIMER_MS,
  nodeFrameFor,
  type NodeFrameOptions,
  NodeSlot,
  retryLabel,
  failureReason,
  failureTitle,
  failedSteps,
  slotSaysFailure,
  nodeMarkOf,
  railMarkOf,
  type RunHeld,
  timerDelay,
} from "./node-mark";
import {
  type BusinessNodeId,
  type BusinessView,
  type FoundationNodeId,
  INTAKE_VERSION,
  toBusinessView,
} from "@orivilo/intent-engine";
import { blackRoundOf } from "./logo-mark-fixtures";
import { colourFixture } from "./color-fixtures";
import { type ColourChoice, OWN_COLOUR, runFixture, type RunMoment } from "./run-fixtures";
import { ColorView } from "./color-view";
import { nodeTitle } from "./business-text";
import { nextStepOf } from "./next-step";
import { nextStepView } from "./next-step-fixtures";
import { RunLines } from "./run-lines.test-support";
import { StepFoot } from "./step-panel";
import type { NodeFrame } from "../components/canvas-board/graph";
import { heldForMarks } from "./run-frame";

/** ORV-374 rows 2, 3, 7, 8, 10, 11 as pieces (ORV-368 design sections 6 and 7). Sample data. */

type NodeId = BusinessNodeId | FoundationNodeId;

/** Sample answers, typed by hand: nobody gave them. */
const runAnswers = {
  idea: "a",
  industry: "b",
  customers: "c",
  problem: "d",
  competitors: "e",
  value: "f",
};

const th = messagesFor("th");
const en = messagesFor("en");
const free: RunHeld = { halted: null, pending: null };

const markOf = (moment: RunMoment, id: string, held: RunHeld = free, locale: Locale = "th") =>
  nodeMarkOf(runFixture(locale, moment), id, held);
const kind = (moment: RunMoment, id: string, held: RunHeld = free) => markOf(moment, id, held).kind;

const frameOf = (
  moment: RunMoment,
  id: NodeId,
  locale: Locale = "th",
  options: NodeFrameOptions = {},
) => nodeFrameFor(locale === "th" ? th : en, locale, runFixture(locale, moment), id, options);

const html = (element: ReactElement, locale: Locale = "th") =>
  renderToStaticMarkup(createElement(LocaleProvider, { locale, children: element }));

const bodyHtml = (moment: RunMoment, id: NodeId) =>
  html(createElement(CardBody, { id, view: runFixture("th", moment), held: free }));

/** The markup and its words: a sentence is split into phrase spans, so the tags are taken out too. */
const slotHtml = (moment: RunMoment, id: string, locale: Locale = "th", onRun = true) => {
  const markup = html(
    createElement(NodeSlot, {
      view: runFixture(locale, moment),
      id,
      held: free,
      ...(onRun ? { onRun: () => {} } : {}),
    }),
    locale,
  );
  return markup + markup.replace(/<[^>]*>/g, "");
};

describe("nodeMarkOf: what a node is while the run is on (row 2)", () => {
  it("marks the step the run is about to start as made from the first paint", () => {
    expect(kind("start", "positioning")).toBe("making");
    expect(kind("start", "core-idea")).toBe("plain");
  });
  it("never rings a node the person has settled (row 6)", () => {
    expect(kind("brandAnswered", "identity-frame")).not.toBe("making");
    expect(kind("brandAnswered", "core-idea")).toBe("making");
  });
  it("marks both nodes of a running step", () => {
    expect(kind("brand", "identity-frame")).toBe("making");
    expect(kind("brand", "core-idea")).toBe("making");
    expect(kind("logo", "logo-mark")).toBe("making");
    expect(kind("brand", "positioning")).toBe("draft");
  });
  it("keeps the ring on a step under way after stop, and starts no next one (row 4)", () => {
    expect(kind("stopping", "core-idea")).toBe("making");
    expect(kind("stopped", "core-idea")).toBe("plain");
    expect(kind("start", "positioning", { halted: null, pending: "stop" })).toBe("plain");
  });
  it("stops every ring with no answer from the server, and starts none after a refusal", () => {
    // D19: the card that said it was being made says the server cannot be reached.
    expect(kind("brand", "core-idea", { halted: "unreachable", pending: null })).toBe("offline");
    // D26: after a refusal nothing claims to work, and nothing says the server is away.
    const marks: RunHeld = { halted: "unreachable", pending: null, refused: true };
    expect(kind("brand", "core-idea", marks)).toBe("plain");
    expect(kind("start", "positioning", { halted: "refused", pending: null })).toBe("plain");
    expect(kind("brand", "core-idea", { halted: "refused", pending: null })).toBe("making");
  });
});

describe("nodeMarkOf: how a node stands (rows 3, 7, 10)", () => {
  it("names who drafted", () => {
    expect(markOf("done", "positioning")).toEqual({ kind: "draft", by: "ai" });
    expect(markOf("done", "color")).toEqual({ kind: "draft", by: "ai" });
    expect(markOf("done", "name")).toEqual({ kind: "draft", by: "form" });
  });
  it("marks what the person settled, and a chosen draft", () => {
    expect(markOf("chosen", "positioning")).toEqual({ kind: "settled", chosen: true });
    expect(markOf("nameSaved", "name")).toEqual({ kind: "settled", chosen: false });
  });
  it("keeps today's card for an answer this version cannot work from", () => {
    expect(kind("subBrands", "architecture")).toBe("plain");
  });
  it("marks both nodes of a failed step, with its reason and time", () => {
    expect(markOf("failed", "core-idea")).toMatchObject({ kind: "failed", reason: "ai-failed" });
    expect(markOf("limit", "identity-frame")).toMatchObject({
      kind: "failed",
      reason: "ai-rate-limited",
      step: "brand",
    });
    expect(kind("failed", "positioning")).toBe("draft");
  });
  it("marks an out of date node", () => {
    expect(markOf("logoChanged", "logo-mark")).toEqual({
      kind: "changed",
      by: "ai",
      again: "logo",
    });
  });
});

describe("nodeFrameFor: state, word and action, by the table of design section 4", () => {
  const mark = th.business.mark;
  const rail = th.business.next.rail;
  const state = th.business.state;
  it.each([
    ["start", "positioning", "drafting", rail.drafting, undefined],
    ["logo", "logo-mark", "drafting", rail.drawing, undefined],
    ["done", "positioning", "waiting", mark.choose, mark.openPick],
    ["done", "identity-frame", "waiting", rail.drafted, mark.open],
    ["done", "logo-mark", "waiting", rail.drafted, mark.open],
    ["chosen", "identity-frame", "waiting", mark.check, mark.look],
    ["chosen", "name", "waiting", mark.confirm, mark.openConfirm],
    ["chosen", "core-idea", "waiting", mark.choose, mark.openPick],
    ["chosen", "architecture", "waiting", state.needsAnswer, mark.openAnswer],
    ["chosen", "typography", "waiting", state.needsAnswer, mark.openAnswer],
    ["chosen", "logo-type", "waiting", state.needsAnswer, mark.openAnswer],
    ["chosen", "color", "waiting", mark.choose, mark.open],
    ["chosen", "positioning", "done", rail.done, mark.open],
    ["chosen", "situation", "done", rail.done, mark.open],
    ["logoChanged", "logo-mark", "changed", mark.changed, mark.drawAgain],
    ["failed", "core-idea", "failed", mark.notDrafted, mark.tryAgain],
    ["limit", "core-idea", "failed", mark.notDrafted, mark.open],
    ["notSetUp", "core-idea", "failed", mark.notDrafted, mark.open],
    ["budget", "core-idea", "failed", mark.notDrafted, mark.open],
  ] as const)("%s, %s: %s", (moment, id, want, word, action) => {
    const frame = frameOf(moment, id);
    expect([frame.state, frame.word, frame.action?.label]).toEqual([want, word, action]);
  });

  it("says under the maker what a draft waits for, and lets unsaved text win", () => {
    expect(frameOf("done", "identity-frame").note).toEqual({ word: "รอคุณเห็นชอบจุดยืน" });
    expect(frameOf("done", "identity-frame", "en").note?.word).toBe("Waits for Positioning");
    expect(frameOf("done", "identity-frame", "th", { unsaved: true }).note).toEqual({
      word: th.business.panel.unsavedCard,
      strong: true,
    });
  });

  it("names who made it", () => {
    expect(frameOf("done", "positioning").made).toEqual({ by: "ai", word: th.business.draft.by });
    expect(frameOf("done", "color").made).toEqual({ by: "ai", word: th.business.draft.by });
    expect(frameOf("done", "name").made).toEqual({ by: "person", word: mark.form });
    expect(frameOf("chosen", "positioning").made).toEqual({
      by: "ai",
      word: th.business.draft.chosen,
    });
    expect(frameOf("done", "situation").made).toEqual({
      by: "answers",
      word: state.fromAnswers,
    });
    expect(frameOf("failed", "core-idea").made).toBeUndefined();
  });

  it("gives the action in ink to the node whose turn it is, and to no other", () => {
    expect(frameOf("done", "positioning", "th", { turn: true }).action?.turn).toBe(true);
    expect(frameOf("done", "positioning").action?.turn).toBe(false);
  });

  it("says why a node is out of date or was not made", () => {
    expect(frameOf("logoChanged", "logo-mark").reason).toBe(th.business.panel.sourceChanged);
    expect(frameOf("failed", "core-idea").reason).toBe(th.business.run.failed);
  });
});

describe("CardBody: what a node's tray holds", () => {
  it.each(["positioning", "identity-frame", "core-idea", "logo-mark"] as const)(
    "shows grey shapes while %s is made",
    (id) => {
      const moment = id === "positioning" ? "start" : id === "logo-mark" ? "logo" : "brand";
      expect(bodyHtml(moment, id)).toContain("data-shape=");
    },
  );
  it("holds the draft that goes on, in the body of its kind", () => {
    const view = runFixture("th", "done");
    expect(bodyHtml("done", "positioning")).toContain("ds-node-statement");
    expect(bodyHtml("done", "positioning")).toContain(
      view.positioning.options?.items[0]?.statement.slice(0, 6) ?? "no option",
    );
    expect(bodyHtml("done", "identity-frame")).toContain("ds-node-scales");
    expect(bodyHtml("done", "identity-frame")).toContain("อบอุ่น");
    expect(bodyHtml("done", "name")).toContain("คาเฟ่ริมคลอง");
    expect(bodyHtml("done", "architecture")).toContain(th.business.architecture.single);
    expect(bodyHtml("done", "logo-type")).toContain("data-picture=");
    expect(bodyHtml("done", "typography")).toContain("data-faces");
    expect(bodyHtml("done", "situation")).toContain("ds-node-quotes");
  });
  it("names a scale's row by its axis and then its point", () => {
    expect(bodyHtml("done", "identity-frame")).toContain(
      `>${fill(th.business.identity.axisLegend, th.business.axis.playful)}, `,
    );
  });
  it("holds one colour, the one that goes on (row 11)", () => {
    const color = bodyHtml("done", "color");
    expect(color.match(/data-colour-field=/g)).toHaveLength(1);
  });
  it("holds the carried picture large and the three others beside it (row 11)", () => {
    const logo = bodyHtml("done", "logo-mark");
    expect(logo.match(/data-draft-image=/g)).toHaveLength(4);
    expect(logo).toContain('data-carried=""');
  });
  it("arrives under data-card-rest, which the run's frame fades in", () => {
    expect(bodyHtml("done", "positioning")).toMatch(/^<div[^>]* data-card-rest=""/);
  });
});

describe("the Colour card shows the colour that stands (ORV-363 F1)", () => {
  const cardOf = (view: BusinessView, locale: Locale = "th") =>
    html(createElement(CardBody, { id: "color", view, held: free }), locale);
  const carriedOf = (view: BusinessView) => {
    const node = view.foundation.find((n) => n.id === "color");
    if (node?.id !== "color" || node.carried?.hex == null || node.carried.palette === null)
      throw new Error("the fixture holds no colour");
    return { ...node.carried, hex: node.carried.hex, palette: node.carried.palette };
  };

  it.each([
    ["drafted", undefined],
    ["picked", "picked"],
    ["given by the person", "own"],
    ["out of date", "stale"],
  ] as const)("%s: the palette, and never the competitors' question", (_, choice) => {
    for (const locale of ["th", "en"] as const) {
      const m = locale === "th" ? th : en;
      const view = runFixture(locale, "done", choice as ColourChoice | undefined);
      const { hex, palette, name } = carriedOf(view);
      const out = cardOf(view, locale);
      expect(out).toContain("data-colour-sheet");
      expect(out).not.toContain(m.business.question.lineup);
      // Every value of the palette the engine holds, and no other.
      const held = [
        hex,
        palette.onSignature.light,
        palette.signature.dark,
        palette.onSignature.dark,
        ...Object.values(palette.greys ?? {}).flatMap((v) => [v.light, v.dark]),
        palette.background?.light,
        palette.background?.dark,
      ].filter((v) => v !== undefined);
      for (const value of held) expect(out).toContain(value);
      const drawn = out.match(/>#[0-9A-F]{6}</g) ?? [];
      for (const value of drawn) expect(held).toContain(value.slice(1, -1));
      expect(out).toContain(name ?? hex);
      const frame = nodeFrameFor(m, locale, view, "color");
      expect(frame.word).not.toBe(m.business.state.needsAnswer);
      expect(frame.action?.label).not.toBe(m.business.mark.openAnswer);
    }
  });

  it("stands the hex in the name's place for a colour with no name, once", () => {
    const view = runFixture("th", "done", "own");
    const out = cardOf(view);
    // Large in the name's place, not again under it; the dark band may keep the same hex.
    expect(out).toMatch(new RegExp(`data-colour-name=""><span[^>]*>${OWN_COLOUR}<`));
    const dark = carriedOf(view).palette.signature.dark === OWN_COLOUR ? 1 : 0;
    expect(out.match(new RegExp(`>${OWN_COLOUR}<`, "g"))).toHaveLength(1 + dark);
  });

  it("draws the field and the band alone where the engine holds no grey and no background", () => {
    const view = foundationProject("th", "agreed", [ownColorEntry(OWN_COLOUR)]);
    expect(carriedOf(view).palette).toMatchObject({ greys: null, background: null });
    const out = cardOf(view);
    expect(out).toContain("data-colour-band");
    expect(out).not.toContain("data-colour-strip");
  });

  it("says the draft waits for the person to choose", () => {
    const view = runFixture("th", "offerAgreed");
    const frame = nodeFrameFor(th, "th", view, "color");
    expect(frame.word).not.toBe(th.business.state.needsAnswer);
  });

  it("keeps the colour in the ring while it is made again", () => {
    const view = runFixture("th", "colorMakingRuled");
    expect(cardOf(view)).toContain("data-colour-sheet");
  });
});

describe("a failed colour step over a colour of the rules (ORV-396 row 15)", () => {
  it.each(["th", "en"] as const)(
    "keeps the colour, says what failed and why, offers a retry (%s)",
    (locale) => {
      const m = locale === "th" ? th : en;
      const view = runFixture(locale, "colorFailedRuled");
      const node = view.foundation.find((n) => n.id === "color");
      expect(node?.id === "color" && node.carried?.from).toBe("rules");
      const frame = nodeFrameFor(m, locale, view, "color");
      expect([frame.state, frame.word, frame.reason, frame.action?.label]).toEqual([
        "changed",
        m.business.mark.notDrafted,
        m.business.run.failed,
        m.business.mark.tryAgain,
      ]);
      const body = html(createElement(CardBody, { id: "color", view, held: free }), locale);
      expect(body).toContain("data-colour-sheet");
      const slot = html(
        createElement(NodeSlot, { view, id: "color", held: free, onRun: () => {} }),
        locale,
      ).replace(/<[^>]+>/g, "");
      expect(slot).toContain(m.business.run.failed);
      expect(slot).toContain(retryLabel(m, locale, "color"));
    },
  );
});

const slotWords = (view: BusinessView, locale: Locale) =>
  html(createElement(NodeSlot, { view, id: "color", held: free, onRun: () => {} }), locale)
    .replace(/<[^>]+>/g, "")
    .replaceAll("&#x27;", "'");

/** `colorFailedRuled` whose colour try ended with another reason. */
const ruledWith = (locale: Locale, reason: "ai-spend-cap"): BusinessView => {
  const view = runFixture(locale, "colorFailedRuled");
  if (view.run === undefined) throw new Error("no run");
  const steps = view.run.steps.map((s) => (s.id === "color" ? { ...s, reason } : s));
  return { ...view, run: { ...view.run, steps } };
};

describe("what a failed colour step over the rules says (ORV-396 review)", () => {
  it.each(["th", "en"] as const)("F1 S2: reason, then takes place, no red (%s)", (locale) => {
    const m = locale === "th" ? th : en;
    const slot = slotWords(runFixture(locale, "colorFailedRuled"), locale);
    const at = slot.indexOf(m.business.color.takesPlace);
    expect(at).toBeGreaterThan(slot.indexOf(m.business.run.failed));
    expect(slot).not.toContain(fill(m.business.run.notDrafted, { nodes: "" }).trim());
    expect(slot).toContain(retryLabel(m, locale, "color"));
  });

  it.each(["th", "en"] as const)("R3: budget used up offers no try (%s)", (locale) => {
    const m = locale === "th" ? th : en;
    const view = ruledWith(locale, "ai-spend-cap");
    const slot = slotWords(view, locale);
    expect(slot).toContain(m.business.run.budget);
    expect(slot).not.toContain(m.business.color.takesPlace);
    expect(slot).not.toContain(retryLabel(m, locale, "color"));
    expect(nodeFrameFor(m, locale, view, "color").action?.label).toBe(m.business.mark.open);
  });

  it("R5: keeps the maker's words the colour had", () => {
    const view = runFixture("th", "colorFailedRuled");
    expect(nodeFrameFor(th, "th", view, "color").made?.word).toBe(th.business.state.derived);
  });

  it("R7: is one of the lines over the board, Colour named", () => {
    const view = runFixture("th", "colorFailedRuled");
    expect(failedSteps(view).map((s) => s.id)).toEqual(["color"]);
    expect(failureTitle(th, "th", view, "color")).toBe(
      fill(th.business.run.notDrafted, { nodes: nodeTitle(th, "color") }),
    );
    expect(slotSaysFailure(view, "color")).toBe(true);
  });

  it.each(["th", "en"] as const)("R6: with no colour the card says row 6 (%s)", (locale) => {
    const m = locale === "th" ? th : en;
    const view = colourFixture(locale, "failed");
    expect(nodeFrameFor(m, locale, view, "color").reason).toBe(m.business.color.failed);
  });

  it.each(["rulesFailed", "failedOverOffers"] as const)("R4: %s holds a failure", (state) => {
    const run = colourFixture("th", state).run;
    expect(run?.steps.find((s) => s.id === "color")?.reason).toBe("ai-failed");
  });

  it.each([
    ["colorFailed", "business.color.failed"],
    ["colorFailedRuled", "business.run.failed"],
  ] as const)("R6 R7: the line over the board, %s", (moment, key) => {
    const view = runFixture("th", moment);
    const step = nextStepOf(view, { drafts: true });
    const out = html(createElement(RunLines, { view, step, held: free }))
      .replace(/<[^>]+>/g, "")
      .replaceAll(" ", "");
    const line =
      key === "business.color.failed" ? th.business.color.failed : th.business.run.failed;
    expect(out).toContain(line.replaceAll(" ", ""));
  });

  it("S1: an out of date colour is suggested again", () => {
    const view = colourFixture("th", "outOfDate");
    const amount = /\{amount\}/;
    const words = th.business.color.again.split(amount)[0] as string;
    expect(slotWords(view, "th")).toContain(words.trim().split(" ")[0]);
    expect(slotWords(view, "th")).not.toContain(th.business.panel.draftAgain.split(amount)[0]);
  });

  it("S4: the foot is not the primary while Colour holds no colour", () => {
    const view = colourFixture("th", "none");
    const step = nextStepOf(view, { drafts: true });
    const foot = html(
      createElement(StepFoot, {
        step,
        view,
        shown: "color",
        editing: false,
        guidebookHref: "/g",
        onNext: () => {},
      }),
    );
    expect(foot).toContain('data-variant="secondary"');
  });
});

describe("a colour node with no main colour and nothing to wait for (ORV-396 R1, R2)", () => {
  const views = {
    none: (l: Locale) => colourFixture(l, "none"),
    N12: (l: Locale) => nextStepView("N12", l),
    N13: (l: Locale) => nextStepView("N13", l),
  };
  it.each(Object.keys(views) as (keyof typeof views)[])("%s", (name) => {
    for (const locale of ["th", "en"] as const) {
      const m = locale === "th" ? th : en;
      const view = views[name](locale);
      const frame = nodeFrameFor(m, locale, view, "color");
      expect([frame.word, frame.action?.label, frame.made]).toEqual([
        m.business.color.none,
        m.business.mark.open,
        undefined,
      ]);
      const body = html(createElement(CardBody, { id: "color", view, held: free }), locale);
      expect(body.replace(/<[^>]+>/g, "")).not.toContain(m.business.color.needsPersonality);
    }
  });
});

describe("a colour of the rules that the personality does not hold up (ORV-389)", () => {
  it.each(["th", "en"] as const)("is said to be worked out, not waiting (%s)", (locale) => {
    const view = colourFixture(locale, "rivalsOnly");
    const m = locale === "th" ? th : en;
    expect(nodeMarkOf(view, "color", free)).toEqual({ kind: "settled", chosen: false });
    const frame = nodeFrameFor(m, locale, view, "color");
    expect([frame.state, frame.made?.word]).toEqual(["done", m.business.state.derived]);
  });
});

describe("the Colour card with both families crowded (ORV-380 R3)", () => {
  const view = toBusinessView({
    project: { id: "x", name: "Sample", createdAt: SAVED_AT },
    intake: { version: INTAKE_VERSION, ...runAnswers },
    positioning: {
      intakeId: "i",
      choice: null,
      draft: { ...POSITIONING_DRAFTS.th, intakeId: "i" },
    },
    brandDraft: {
      ...BRAND_DRAFTS.th,
      intakeId: "i",
      brand: {
        ...BRAND_DRAFTS.th.brand,
        on: { positioning: POSITIONING_DRAFTS.th.options[0]?.statement ?? "", personality: null },
      },
    },
    foundation: [lineupEntry(EVERY_CANDIDATE_CROWDED)],
  });

  it("says that no signature colour is chosen, never only that it waits", () => {
    const node = view.foundation.find((n) => n.id === "color");
    expect(node?.id === "color" && node.drafted?.signature).toBeNull();
    const body = html(createElement(CardBody, { id: "color", view, held: free }));
    expect(body).toContain(th.business.color.noSignature);
  });
});

describe("the drawing of a kind (ORV-380 F5)", () => {
  it.each(["architecture", "logo-type"] as const)("%s is drawn in full ink", (id) => {
    expect(bodyHtml("done", id)).toMatch(/<svg[^>]*class="text-text-primary"/);
  });
});

describe("railMarkOf: the list's mark and word, the card's own", () => {
  const word = (moment: RunMoment, id: NodeId) => railMarkOf(th, frameOf(moment, id));
  it("gives the card's word to every node", () => {
    expect(word("brand", "core-idea")).toMatchObject({ word: "กำลังร่าง", ink: "primary" });
    expect(word("logo", "logo-mark")).toMatchObject({ word: "กำลังวาด" });
    expect(word("done", "positioning")).toMatchObject({ word: "รอให้คุณเลือก", ink: "primary" });
    expect(word("done", "identity-frame")).toMatchObject({ word: "ร่างแล้ว", ink: "secondary" });
    expect(word("logoChanged", "logo-mark")).toMatchObject({ word: "ต้องดูใหม่" });
    expect(word("failed", "core-idea")).toMatchObject({ word: "ร่างไม่สำเร็จ" });
    expect(word("done", "situation")).toMatchObject({ word: "เสร็จแล้ว", ink: "secondary" });
  });
});

describe("NodeSlot: the panel's state line (rows 7, 10)", () => {
  it("is a status that carries the node's state", () => {
    const out = slotHtml("done", "positioning");
    expect(out).toContain('role="status"');
    expect(out).toContain('data-node-state="awaitingChoice"');
    expect(out).toContain("รอให้คุณเลือก");
    expect(out).not.toContain("<button");
  });
  // D16: where the draw button is the slot's, the line about the next colour stands beside it.
  it("names a drafted colour before the paid draw over a black on white round", () => {
    const view = blackRoundOf(runFixture("th", "logoChanged"));
    const out = html(
      createElement(NodeSlot, { view, id: "logo-mark", held: free, onRun: () => {} }),
    );
    expect(out).toContain("<button");
    expect(out).toContain("ร่างชุดถัดไปจะวาดด้วยสี");
    expect(slotHtml("logoChanged", "logo-mark")).not.toContain("ร่างชุดถัดไปจะวาดด้วยสี");
  });
  it("offers to draw again with the price on the button", () => {
    const out = slotHtml("logoChanged", "logo-mark");
    // AI drew what stands there, so the line says who.
    expect(out).toContain(th.business.panel.draftChanged);
    expect(out).not.toContain(th.business.panel.keeps);
    expect(out).toContain("วาดใหม่ ราว US$0.23");
    expect(slotHtml("logoChanged", "logo-mark", "th", false)).not.toContain("<button");
  });
  it.each([
    ["failed", th.business.run.failed, true],
    ["budget", th.business.run.budget, false],
    ["notSetUp", th.business.run.notSetUp, false],
  ] as const)("says why %s was not made", (moment, reason, retry) => {
    const out = slotHtml(moment, "core-idea");
    expect(out).toContain(reason);
    expect(out.includes(th.business.run.retry)).toBe(retry);
  });
  it("names the time of a limit", () => {
    expect(slotHtml("limit", "core-idea")).toContain("14:40");
  });
  it("shows a spinner while the step is made", () => {
    expect(slotHtml("brand", "core-idea")).toContain("ds-spin");
  });
});

// ----- the early read of the nodes on the board (ORV-380) -----

const bodyOf = (view: BusinessView, id: NodeId, locale: Locale = "th") =>
  html(createElement(CardBody, { id, view, held: free }), locale);
const frameFor = (view: BusinessView, id: NodeId) => nodeFrameFor(th, "th", view, id);

/** The view with one foundation node changed. */
const withNode = (view: BusinessView, id: string, change: object): BusinessView => ({
  ...view,
  foundation: view.foundation.map((n) => (n.id === id ? ({ ...n, ...change } as typeof n) : n)),
});
const withPositioning = (view: BusinessView, change: object): BusinessView => ({
  ...view,
  positioning: { ...view.positioning, ...change } as BusinessView["positioning"],
  // The board reads Positioning's state from its node.
  nodes: view.nodes.map((n) =>
    n.id === "positioning" && "state" in change ? ({ ...n, state: change.state } as typeof n) : n,
  ),
});
const nodeIn = <Id extends FoundationNodeId>(view: BusinessView, id: Id) =>
  view.foundation.find((n) => n.id === id) as Extract<
    BusinessView["foundation"][number],
    { id: Id }
  >;

const NOBODY = { is: "none", by: null, waitsFor: [], again: null } as const;
const skip = { state: "skipped", skipped: true, standing: NOBODY } as const;

describe("a skipped step shows no draft AI still holds", () => {
  const done = runFixture("th", "done");
  it("Positioning: the tray names the step's action, not option 1", () => {
    const view = withPositioning(done, { ...skip, statement: null, controls: ["writeOwn"] });
    const out = bodyOf(view, "positioning");
    expect(out).not.toContain("ds-node-statement");
    expect(out).toContain(th.business.positioning.writeOwn);
  });
  it("the core idea: no idea 1, and an answered question is not asked again", () => {
    const view = withNode(done, "core-idea", { ...skip, statement: null, remember: "กาแฟ" });
    const out = bodyOf(view, "core-idea");
    expect(out).not.toContain("ds-node-statement");
    expect(out).not.toContain(th.business.question.remember);
    expect(out).toContain(th.business.positioning.writeOwn);
  });
  it("the personality: no words, feeling or scales", () => {
    const view = withNode(done, "identity-frame", {
      ...skip,
      person: null,
      never: null,
      axes: null,
    });
    const out = bodyOf(view, "identity-frame");
    expect(out).not.toContain("ds-node-scales");
    expect(out).toContain(th.business.question.person);
  });
});

describe("the person's words are only those they wrote", () => {
  const phrase = "ทำด้วยมืออย่างตั้งใจ";
  const saved = (label: string) => {
    let view = withPositioning(runFixture("th", "done"), {});
    view = withNode(view, "identity-frame", {
      standing: { ...NOBODY, is: "person", by: "person" },
      state: "given",
      person: phrase,
      never: null,
      axes: null,
      by: { label },
    });
    const items = [{ ...view.positioning.options?.items[0], statement: phrase }];
    return withPositioning(view, { options: { ...view.positioning.options, items } });
  };
  it("claims none of AI's words the person picked, and draws no bar beside them", () => {
    const view = saved("business.positioning.by.picked");
    expect(bodyOf(view, "positioning")).not.toContain(th.business.state.fromAnswers);
    expect(bodyOf(view, "identity-frame")).not.toContain("data-own");
  });
  it("marks and bars words they wrote", () => {
    const view = saved("business.positioning.by.own");
    expect(bodyOf(view, "positioning")).toContain(th.business.state.fromAnswers);
    const quoted = withNode(view, "identity-frame", { person: `${phrase} ${phrase} ${phrase}` });
    expect(bodyOf(quoted, "identity-frame")).toContain("data-own");
  });
  it("names the field of the three words where they were not given", () => {
    const view = withNode(saved("business.positioning.by.own"), "identity-frame", {
      person: null,
      never: "x",
    });
    expect(bodyOf(view, "identity-frame")).toContain(th.business.field.person);
  });
});

describe("who made it", () => {
  it("never says the person drew a logo they picked, once it is out of date", () => {
    for (const moment of ["logoStale", "repicked"] as const) {
      expect(frameOf(moment, "logo-mark").made).toEqual({
        by: "ai",
        word: th.business.draft.chosen,
      });
    }
  });
  it("names nobody for a stale Positioning", () => {
    const done = runFixture("th", "done");
    const view = withPositioning(done, {
      standing: { is: "changed", by: "person", waitsFor: [], again: null },
      statement: { text: "x", label: "business.positioning.stale" },
    });
    expect(frameFor(view, "positioning").made).toBeUndefined();
  });
  it("says a colour they gave is theirs while the personality is still a draft", () => {
    const color = nodeIn(runFixture("th", "done"), "color");
    const view = withNode(runFixture("th", "done"), "color", {
      carried: { ...color.carried, from: "own" },
    });
    expect(frameFor(view, "color").made).toEqual({ by: "person", word: th.business.state.given });
  });
});

describe("whose turn it is, and what an empty tray says", () => {
  const mark = th.business.mark;
  const done = runFixture("th", "done");

  it("Positioning with its question open waits for the answer, on the card and in the slot", () => {
    const view = withPositioning(done, {
      state: "skipped",
      standing: NOBODY,
      needsValue: true,
      skipped: false,
      statement: null,
      options: null,
    });
    const frame = frameFor(view, "positioning");
    expect([frame.state, frame.word, frame.action?.label]).toEqual([
      "waiting",
      th.business.state.needsAnswer,
      mark.openAnswer,
    ]);
    const slot = html(createElement(NodeSlot, { view, id: "positioning", held: free }));
    expect(slot).not.toContain(th.business.state.skipped);
  });

  it.each(["identity-frame", "core-idea"] as const)("an empty %s is open to answer", (id) => {
    const view = withNode(done, id, { state: "empty", standing: NOBODY });
    expect(frameFor(view, id).action?.label).toBe(mark.openAnswer);
  });

  it("a logo round with no picture is open to draw again", () => {
    const logo = nodeIn(done, "logo-mark");
    const view = withNode(done, "logo-mark", {
      state: "awaitingChoice",
      standing: NOBODY,
      drafted: null,
      pick: null,
      round: { ...logo.round, drafts: [] },
    });
    const frame = frameFor(view, "logo-mark");
    // One word goes with one mark: "Not drawn" is the failed state, with its reason (F6).
    expect([frame.state, frame.word, frame.action?.label]).toEqual([
      "failed",
      mark.notDrawn,
      mark.drawAgain,
    ]);
    expect(frame.reason).toBe(th.business.logoMark.errors.aiFailed);
  });

  it("promises no answer where the question is not asked yet", () => {
    const view = withNode(done, "logo-type", {
      state: "waiting",
      appIcon: null,
      decision: null,
      drafted: null,
      controls: [],
      standing: NOBODY,
    });
    expect(frameFor(view, "logo-type").action?.label).toBe(mark.open);
  });

  it("an answered architecture question is not asked again", () => {
    const view = withNode(done, "architecture", {
      state: "notInVersion",
      subBrands: true,
      value: null,
      drafted: null,
      standing: NOBODY,
    });
    const out = bodyOf(view, "architecture");
    expect(out).toContain(th.business.architecture.notInVersion);
    expect(out).not.toContain(th.business.question.subBrands);
  });

  it.each([
    // Nothing holds the step: the line about the personality shows only while it waits (ORV-396 R2).
    ["the personality is missing", true, false, th.business.color.none, th.business.color.none],
    // The line that said so went with the offers (ORV-389): the card says there is no colour.
    ["the rules gave no result", false, true, th.business.color.none, th.business.color.none],
  ] as const)(
    "Colour with its lineup given, where %s",
    (_, needsPersonality, notDecided, line, word) => {
      const view = withNode(done, "color", {
        state: "needsAnswer",
        standing: NOBODY,
        roles: {},
        carried: null,
        lineup: [],
        needsPersonality,
        notDecided,
      });
      expect(bodyOf(view, "color")).toContain(line);
      expect(bodyOf(view, "color")).not.toContain(th.business.question.lineup);
      const frame = frameFor(view, "color");
      expect([frame.word, frame.action?.label]).toEqual([word, mark.open]);
    },
  );
});

describe("a retry time past what one timer holds (D32)", () => {
  it("waits no longer than a timer can, and the whole way where it can", () => {
    expect(timerDelay(MAX_TIMER_MS + 1_000, 0)).toBe(2_147_483_647);
    expect(timerDelay(2_147_483_647, 0)).toBe(2_147_483_647);
    expect(timerDelay(5_000, 2_000)).toBe(3_000);
  });
});

// ORV-374 D34: an out of date logo's card says what there is to do.
describe("an out of date logo's card", () => {
  const words = th.business.mark;
  const said = (change: { round?: boolean; held?: boolean }) => {
    const view = runFixture("th", "logoStale");
    const changed = {
      ...view,
      foundation: view.foundation.map((n) =>
        n.id !== "logo-mark" || !change.round || n.round === null
          ? n
          : {
              ...n,
              round: {
                ...n.round,
                drafts: n.round.drafts.map((d) => ({ ...d, id: `new-${d.id}` })),
              },
            },
      ),
      ...(view.run && {
        run: {
          ...view.run,
          steps: view.run.steps.map((s) =>
            s.id === "logo" ? { ...s, held: change.held === true } : s,
          ),
        },
      }),
    };
    const stale = {
      ...changed,
      foundation: changed.foundation.map((n) =>
        n.id === "logo-mark"
          ? { ...n, standing: { ...n.standing, is: "changed", again: null } }
          : n,
      ),
    } as BusinessView;
    const frame = nodeFrameFor(th, "th", stale, "logo-mark");
    return [frame.action?.label, frame.note?.word];
  };
  it("asks for a pick, says it waits, or only to look", () => {
    expect(said({ round: true })).toEqual([words.openPick, undefined]);
    expect(said({ held: true })).toEqual([words.look, words.before]);
    expect(said({})).toEqual([words.look, undefined]);
  });
});

// The rules of the run on the framed node (ORV-379 design section 5).
describe("what the run holds back, on the board's cards", () => {
  const boardFrame = (moment: RunMoment, id: NodeId, options: BoardGraphOptions) =>
    boardGraphOf(runFixture("th", moment), th, options).nodes.find((n) => n.id === id)?.data
      .frame as NodeFrame | undefined;

  it("D26: says nothing of a lost server after a refusal", () => {
    const refused = heldForMarks({ halted: "refused", pending: null });
    expect(boardFrame("brand", "core-idea", { held: refused })?.word).not.toBe(
      th.business.run.offline,
    );
  });

  it("D33: names no act the step of the turn does not hold", () => {
    const words = th.business.positioning.writeOwn;
    const options = { turnWords: words };
    expect(boardFrame("done", "positioning", { ...options, turn: "positioning" })?.action).toEqual({
      label: words,
      turn: true,
    });
    expect(boardFrame("done", "core-idea", options)?.action?.label).not.toBe(words);
  });

  it("D19: keeps the row's own glyph for a node that is only not reached", () => {
    const lost: RunHeld = { halted: "unreachable", pending: null };
    const frame = frameOf("brand", "core-idea", "th", { held: lost });
    expect([frame.state, frame.word]).toEqual(["empty", th.business.run.offline]);
    expect(railMarkOf(th, frame)).toEqual({
      Glyph: null,
      word: th.business.run.offline,
      ink: "primary",
    });
  });
});

/** ORV-376 design 2.3: every line of the node of the brand words. Parts typed by hand. */
describe("the brand words' node", () => {
  const m = messagesFor("en");
  type Words = Extract<BusinessView["foundation"][number], { id: "verbal" }>;
  type Part = Words["parts"][number];
  const own = "business.positioning.by.own";
  const picked = "business.positioning.by.picked";
  const part = (id: Part["id"], is: Part["is"], by: Part["by"], label?: string): Part => ({
    id,
    is,
    by,
    label: label === undefined ? null : ({ label, modelId: "m" } as Part["label"]),
    words: by === null ? null : { vision: "A sentence" },
    drafted: null,
  });
  const IDS = ["vision", "values", "voice", "messages"] as const;
  const all = (is: Part["is"], by: Part["by"], label?: string) =>
    IDS.map((id) => part(id, is, by, label));
  const frameOf = (parts: Part[], over: Partial<Words> = {}, waitsFor: string[] = []) => {
    const base = runFixture("en", "done");
    // No run on this view: nothing is being made, so the node's standing alone speaks.
    const view: BusinessView = {
      projectName: base.projectName,
      savedAt: base.savedAt,
      reading: base.reading,
      nodes: base.nodes,
      positioning: base.positioning,
      foundation: base.foundation.map((node) => {
        if (node.id !== "verbal") return node;
        const is = (["changed", "draft", "person"] as const).find((one) =>
          parts.some((p) => p.is === one),
        );
        const by = parts.find((p) => p.is === is)?.by ?? null;
        return {
          ...node,
          parts,
          state: parts.some((p) => p.by === "ai")
            ? "awaitingChoice"
            : parts.some((p) => p.by === "person")
              ? "given"
              : "empty",
          standing: { is: is ?? "none", by, again: null, waitsFor },
          ...over,
        } as Words;
      }),
    };
    return nodeFrameFor(m, "en", view, "verbal");
  };
  const none = { draft: null, controls: ["edit"] } as Partial<Words>;

  it("waits for the personality and the core idea where no draft is offered", () => {
    expect(frameOf(all("none", null), none)).toMatchObject({
      state: "empty",
      word: m.business.mark.before,
      action: { label: m.business.mark.open },
    });
  });
  it("asks to be answered with nothing drafted", () => {
    const frame = frameOf(all("none", null), { draft: null, controls: ["draft", "edit"] });
    expect(frame).toMatchObject({
      state: "empty",
      word: m.business.state.empty,
      action: { label: m.business.mark.openAnswer },
    });
  });
  it("says a draft behind a gate is drafted, and names the gate", () => {
    const frame = frameOf(all("draft", "ai"), {}, ["positioning"]);
    expect(frame).toMatchObject({ state: "waiting", word: m.business.next.rail.drafted });
    expect(frame.made?.word).toBe(m.business.draft.by);
    expect(frame.note?.word).toContain("Positioning");
  });
  it("waits for a check, and counts the parts that hold something", () => {
    expect(frameOf(all("draft", "ai"))).toMatchObject({
      state: "waiting",
      word: m.business.mark.check,
    });
    expect(frameOf(all("draft", "ai")).note).toBeUndefined();
    const half = [
      part("vision", "person", "person", picked),
      part("values", "draft", "ai"),
      part("voice", "none", null),
      part("messages", "draft", "ai"),
    ];
    expect(frameOf(half).note?.word).toBe("1 of 3 parts checked");
  });
  it("is done once no part waits, and says who made it", () => {
    expect(frameOf(all("person", "person", picked))).toMatchObject({
      state: "done",
      word: m.business.next.rail.done,
      made: { by: "ai", word: m.business.draft.chosen },
    });
    expect(frameOf(all("person", "person", own)).made?.word).toBe(m.business.positioning.by.own);
    const mixed = [
      part("vision", "person", "person", own),
      part("values", "person", "person", picked),
    ];
    expect(frameOf(mixed).made?.word).toBe(m.business.draft.edited);
  });
  it("is out of date with one part, and says AI's while one part is nobody's", () => {
    const parts = [part("vision", "changed", "person", picked), part("values", "draft", "ai")];
    expect(frameOf(parts)).toMatchObject({
      state: "changed",
      word: m.business.mark.changed,
      reason: m.business.panel.sourceChanged,
      made: { by: "ai", word: m.business.draft.by },
    });
  });

  it.each([
    ["failed", null],
    ["ai-failed", null],
    ["ai-rate-limited", Date.parse("2099-01-01T07:40:00.000Z")],
    ["ai-rate-limited", null],
    ["ai-spend-cap", null],
  ] as const)("says the person can write it after %s (%s)", (reason, retryAt) => {
    const base = runFixture("en", "done");
    const run = base.run;
    if (!run) throw new Error("no run");
    const view: BusinessView = {
      ...base,
      foundation: base.foundation.map((node) =>
        node.id === "verbal"
          ? ({
              ...node,
              parts: all("none", null),
              draft: null,
              state: "empty",
              standing: { is: "none", by: null, again: null, waitsFor: [] },
            } as Words)
          : node,
      ),
      run: {
        ...run,
        steps: run.steps.map((step) =>
          step.id === "verbal" ? { ...step, state: "failed", reason, retryAt } : step,
        ),
      },
    };
    expect(nodeFrameFor(m, "en", view, "verbal")).toMatchObject({
      state: "failed",
      reason: m.business.verbal.failed,
    });
  });
});

// ORV-376 review U1b-2: what the words' slot adds under "you can write it".
describe("the brand words' slot after a limit and a used-up budget", () => {
  const slotAfter = (reason: "ai-rate-limited" | "ai-spend-cap", retryAt: number | null) => {
    const base = runFixture("en", "done");
    const run = base.run;
    if (!run) throw new Error("no run");
    const view: BusinessView = {
      ...base,
      foundation: base.foundation.map((node) =>
        node.id === "verbal"
          ? {
              ...node,
              parts: node.parts.map((p) => ({ ...p, is: "none", by: null, words: null })),
              draft: null,
              state: "empty",
              standing: { is: "none", by: null, again: null, waitsFor: [] },
            }
          : node,
      ),
      run: {
        ...run,
        steps: run.steps.map((step) =>
          step.id === "verbal" ? { ...step, state: "failed", reason, retryAt } : step,
        ),
      },
    };
    const markup = html(
      createElement(NodeSlot, { view, id: "verbal", held: free, onRun: () => {} }),
      "en",
    );
    return markup.replace(/<[^>]*>/g, "").replaceAll("\u200B", "");
  };

  it("says when AI works again at a limit with a time", () => {
    const at = Date.parse("2099-01-01T07:40:00.000Z");
    const out = slotAfter("ai-rate-limited", at);
    expect(out).toContain(en.business.verbal.failed);
    expect(out).toContain(failureReason(en, "en", "ai-rate-limited", at));
  });

  it("says the month's AI budget is used up, and nothing of a draft", () => {
    const out = slotAfter("ai-spend-cap", Date.parse("2099-01-01T07:40:00.000Z"));
    expect(out).toContain(en.business.verbal.failed);
    expect(out).toContain(en.business.errors.aiSpendCapRun);
    expect(out).not.toContain(en.business.run.budget);
  });
});

// ORV-363 review R2: a colour the rules carry has no words of its own in the signature field. Since
// ORV-389 the step holds no signature field at all for it, so no heading can stand alone.
describe("the signature field of a colour carried from the rules", () => {
  const markupOf = (change: object) => {
    const base = runFixture("th", "done");
    const node = base.foundation.find((n) => n.id === "color");
    if (node?.id !== "color") throw new Error("no colour node");
    const bare = {
      ...node,
      points: null,
      drafted: null,
      signatureOpen: null,
      own: null,
      offers: null,
      carried: { from: "rules", hex: null, family: "cyan" },
      ...change,
    } as typeof node;
    return html(createElement(ColorView, { node: bare }));
  };

  it.each([
    ["no offers", {}],
    [
      "offers and no control to give a colour",
      { offers: { draftId: "d", modelId: "m", items: [] } },
    ],
  ])("never a heading alone: %s", (_, change) => {
    const markup = markupOf(change);
    expect(markup).not.toContain('data-field="signature"');
    expect(markup).toContain(th.business.color.all);
  });
});
