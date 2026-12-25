import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LocaleProvider } from "../i18n/LocaleProvider";
import type { Locale } from "../i18n/locale";
import { fill, messagesFor } from "../i18n/messages/index";
import { CardBody } from "./board-card";
import { nodeFrameFor, NodeSlot, nodeMarkOf, railMarkOf, type RunHeld } from "./node-mark";
import type { NodeFrameOptions } from "./node-mark";
import type { BusinessNodeId, FoundationNodeId } from "@orivilo/intent-engine";
import { blackRoundOf } from "./logo-mark-fixtures";
import { runFixture, type RunMoment } from "./run-fixtures";

/** ORV-374 rows 2, 3, 7, 8, 10, 11 as pieces (ORV-368 design sections 6 and 7). Sample data. */

type NodeId = BusinessNodeId | FoundationNodeId;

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

const slotHtml = (moment: RunMoment, id: string, locale: Locale = "th", onRun = true) =>
  html(
    createElement(NodeSlot, {
      view: runFixture(locale, moment),
      id,
      held: free,
      ...(onRun ? { onRun: () => {} } : {}),
    }),
    locale,
  );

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
    expect(kind("brand", "core-idea", { halted: "unreachable", pending: null })).toBe("plain");
    expect(kind("start", "positioning", { halted: "refused", pending: null })).toBe("plain");
    expect(kind("brand", "core-idea", { halted: "refused", pending: null })).toBe("making");
  });
});

describe("nodeMarkOf: how a node stands (rows 3, 7, 10)", () => {
  it("names who drafted", () => {
    expect(markOf("done", "positioning")).toEqual({ kind: "draft", by: "ai" });
    expect(markOf("done", "color")).toEqual({ kind: "draft", by: "rules" });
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
    ["chosen", "color", "waiting", state.needsAnswer, mark.openAnswer],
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
    expect(frameOf("done", "color").made).toEqual({ by: "rules", word: mark.rules });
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
  it("holds one colour, marked as not compared where so (row 11)", () => {
    const color = bodyHtml("done", "color");
    expect(color.match(/data-segment=/g)).toHaveLength(1);
    expect(color).toContain(th.business.mark.notCompared);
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
    expect(out).toContain("วาดใหม่ ราว US$0.22");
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
