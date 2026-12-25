import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LocaleProvider } from "../i18n/LocaleProvider";
import type { Locale } from "../i18n/locale";
import { messagesFor } from "../i18n/messages/index";
import {
  firstLineOf,
  NodeDraft,
  NodeSlot,
  nodeMarkOf,
  railMarkOf,
  type RunHeld,
  MAX_TIMER_MS,
  timerDelay,
} from "./node-mark";
import { blackRoundOf } from "./logo-mark-fixtures";
import { runFixture, type RunMoment } from "./run-fixtures";

/** ORV-374 rows 2, 3, 7, 8, 10, 11 as pieces (ORV-368 design sections 6 and 7). Sample data. */

const th = messagesFor("th");
const en = messagesFor("en");
const free: RunHeld = { halted: null, pending: null };

const markOf = (moment: RunMoment, id: string, held: RunHeld = free, locale: Locale = "th") =>
  nodeMarkOf(runFixture(locale, moment), id, held);
const kind = (moment: RunMoment, id: string, held: RunHeld = free) => markOf(moment, id, held).kind;

const lineOf = (moment: RunMoment, id: string, locale: Locale = "th", full = false) => {
  const view = runFixture(locale, moment);
  const m = locale === "th" ? th : en;
  return firstLineOf(m, locale, view, id, nodeMarkOf(view, id, free), full);
};

const html = (element: ReactElement, locale: Locale = "th") =>
  renderToStaticMarkup(createElement(LocaleProvider, { locale, children: element }));

const draftHtml = (moment: RunMoment, id: string) => {
  const view = runFixture("th", moment);
  return html(createElement(NodeDraft, { view, id, mark: nodeMarkOf(view, id, free) }));
};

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

describe("firstLineOf: the card's first line (rows 3, 7, 8, 10)", () => {
  it.each([
    ["start", "positioning", th.business.mark.making],
    ["logo", "logo-mark", th.business.run.drawing],
    ["done", "positioning", "รอให้คุณเลือก"],
    ["done", "identity-frame", "รอคุณเห็นชอบจุดยืน"],
    ["done", "logo-mark", "รอคุณเห็นชอบจุดยืนและแนวคิดหลัก"],
    ["chosen", "identity-frame", "รอให้คุณตรวจ"],
    ["chosen", "name", "รอให้คุณยืนยัน"],
    ["chosen", "core-idea", "รอให้คุณเลือก"],
    ["chosen", "architecture", th.business.state.needsAnswer],
    ["chosen", "typography", th.business.state.needsAnswer],
    ["chosen", "logo-type", th.business.state.needsAnswer],
    ["chosen", "color", "รอคำตอบของคุณ"],
    ["chosen", "positioning", th.business.draft.chosen],
    ["logoChanged", "logo-mark", "เปิดเพื่อวาดใหม่"],
    ["failed", "core-idea", "เปิดเพื่อลองอีกครั้ง"],
    ["limit", "core-idea", "ลองได้หลังเวลา 14:40 น."],
    // D2: no retry is offered in the panel, so the card does not send the person to try again.
    ["notSetUp", "core-idea", th.business.mark.look],
    ["notSetUp", "identity-frame", "เปิดเพื่อตรวจ"],
    // The same with the month's budget used up: no retry is offered.
    ["budget", "core-idea", th.business.mark.look],
  ] as const)("%s, %s", (moment, id, line) => {
    expect(lineOf(moment, id)).toBe(line);
  });
  it("spells the gate out in the panel, in English", () => {
    expect(lineOf("done", "identity-frame", "en")).toBe("Waits for Positioning");
    expect(lineOf("done", "identity-frame", "en", true)).toBe(
      "Waits for you to agree to Positioning",
    );
  });
});

describe("NodeDraft: what the card holds", () => {
  it.each([
    ["start", "positioning", 3],
    ["brand", "identity-frame", 2],
    ["brand", "core-idea", 2],
    ["logo", "logo-mark", 4],
  ] as const)("%s, %s keeps the room with %i grey shapes", (moment, id, count) => {
    expect(draftHtml(moment, id).match(/data-shape=/g)).toHaveLength(count);
  });
  it("holds the draft that goes on", () => {
    const view = runFixture("th", "done");
    expect(draftHtml("done", "positioning")).toContain(
      view.positioning.options?.items[0]?.statement ?? "no option",
    );
    expect(draftHtml("done", "identity-frame")).toContain("อบอุ่น เรียบง่าย และใส่ใจ");
    expect(draftHtml("done", "core-idea")).toContain("เช้าที่ได้นั่งพักจริง ๆ ริมคลอง");
    expect(draftHtml("done", "name")).toContain("คาเฟ่ริมคลอง");
    expect(draftHtml("done", "architecture")).toContain(th.business.architecture.single);
    expect(draftHtml("done", "logo-type")).not.toBe("");
    expect(draftHtml("done", "typography")).toContain("data-faces");
  });
  it("holds one colour, marked as not compared where so (row 11)", () => {
    const color = draftHtml("done", "color");
    expect(color.match(/data-segment=/g)).toHaveLength(1);
    expect(color).toContain(th.business.mark.notCompared);
  });
  it("holds the carried picture large and the three others beside it (row 11)", () => {
    const logo = draftHtml("done", "logo-mark");
    expect(logo.match(/data-draft-image=/g)).toHaveLength(4);
    expect(logo).toContain('data-carried=""');
  });
  it("holds nothing for a settled, a failed or an empty node", () => {
    expect(draftHtml("chosen", "positioning")).toBe("");
    expect(draftHtml("failed", "core-idea")).toBe("");
    expect(draftHtml("offer", "name")).toBe("");
  });
});

describe("railMarkOf: the list's glyph and word", () => {
  const word = (moment: RunMoment, id: string) => railMarkOf(th, markOf(moment, id), id);
  it("gives a glyph and a word to what the run marks", () => {
    expect(word("brand", "core-idea")).toMatchObject({ word: "กำลังร่าง", ink: "primary" });
    expect(word("logo", "logo-mark")).toMatchObject({ word: "กำลังวาด" });
    expect(word("done", "positioning")).toMatchObject({ word: "ร่างแล้ว", ink: "secondary" });
    expect(word("logoChanged", "logo-mark")).toMatchObject({ word: "ต้องดูใหม่" });
    expect(word("failed", "core-idea")).toMatchObject({ word: "ไม่สำเร็จ" });
  });
  it("leaves the rest to today's list", () => {
    expect(word("chosen", "positioning")).toBeNull();
    expect(word("offer", "core-idea")).toBeNull();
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
    const mark = { kind: "changed", by: "person", again: null } as const;
    return firstLineOf(th, "th", changed, "logo-mark", mark);
  };
  it("asks for a pick, says it waits, or only to look", () => {
    expect(said({ round: true })).toBe(words.choose);
    expect(said({ held: true })).toBe(words.before);
    expect(said({})).toBe(words.look);
  });
});
