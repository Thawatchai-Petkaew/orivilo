import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { FoundationNodeId } from "@orivilo/intent-engine";
import { LocaleProvider } from "../i18n/LocaleProvider";
import { messagesFor } from "../i18n/messages/index";
import { nextStepOf } from "./next-step";
import { nodeFrameFor, NodeSlot, railMarkOf, type RunHeld } from "./node-mark";
import { heldForMarks } from "./run-frame";
import { runFixture, type RunMoment } from "./run-fixtures";
import { runLineOf } from "./run-line";
import { RunLines } from "./run-lines.test-support";

/**
 * ORV-374 design section 11: every moment of the run against every surface that speaks of it. Each
 * row is a row of that table, read from the engine's view of a typed sample. No model wrote a draft.
 */

const m = messagesFor("th");
const run = m.business.run;
const mark = m.business.mark;
const rail = m.business.next.rail;

const free: RunHeld = { halted: null, pending: null };
const lost: RunHeld = { halted: "unreachable", pending: null, again: "retry" };
const goLost: RunHeld = { halted: "unreachable", pending: null, again: "go" };
const refused: RunHeld = { halted: "refused", pending: null, again: "go" };
const stopping: RunHeld = { halted: null, pending: "stop" };
const stopLost: RunHeld = { halted: null, pending: null, stopLost: true, again: "stop" };
const NOOP = () => {};

const IDENTITY = "บุคลิกของแบรนด์";
const CORE = "แนวคิดหลัก";
const BOTH = `${IDENTITY}และ${CORE}`;
const drafting = (nodes: string) => `กำลังร่าง${nodes}`;
const notDrafted = (nodes: string) => `ยังร่างไม่ได้: ${nodes}`;
const DRAWING = `${run.drawing} ${run.usual.logo}`;

const html = (element: ReactElement) =>
  renderToStaticMarkup(createElement(LocaleProvider, { locale: "th", children: element }));
/** The words of the markup: a sentence is split into phrase spans, so the tags are taken out. */
const text = (markup: string) => markup.replace(/<[^>]*>/g, "");
const all = (markup: string, pattern: RegExp) =>
  [...markup.matchAll(pattern)].map((found) => text(found[1] ?? ""));
const titles = (markup: string) => all(markup, /data-line-title="">(.*?)<\/p>/g);

interface Row {
  moment: string;
  fixture: RunMoment;
  held?: RunHeld;
  /** The node whose card, row and slot are read, and which stands open beside the floating line. */
  node: string;
  /** The open step beside the floating line, where it is another one than `node`. */
  beside?: string;
  /** The region's state and words it must hold; null where the board shows today's next step. */
  region: [kind: string, ...words: string[]] | null;
  /** The floating line's words, or null for none. */
  line: string | null;
  /** The list row's word, or null for one that says nothing of the run. */
  row: string | null;
  /** Words of the framed card (ORV-380): header word, reason, maker, note or action; or "". */
  card: string;
  /** What the slot says under its pill's line. */
  slot: string[];
  /** The titles of the alerts beside the board's list. */
  alerts: string[];
  /** What none of the surfaces may say. */
  never?: string[];
}

const TABLE: Row[] = [
  {
    moment: "making by the run",
    fixture: "brand",
    node: "core-idea",
    beside: "positioning",
    region: ["on", drafting(BOTH)],
    line: "AI กำลังร่าง เติมแล้ว 4 จาก 10",
    row: rail.drafting,
    card: rail.drafting,
    slot: [],
    alerts: [],
  },
  {
    moment: "asked by the person, run ended, an own personality out of date",
    fixture: "repickedDrafting",
    node: "core-idea",
    beside: "positioning",
    region: ["asked", drafting(CORE), `ไปที่${CORE}`],
    line: null,
    row: rail.drafting,
    card: rail.drafting,
    slot: [m.business.panel.sourceChanged, m.business.panel.keeps],
    alerts: [],
    never: [drafting(BOTH), drafting(IDENTITY), `ไปที่${IDENTITY}`],
  },
  {
    moment: "asked by the person, run stopped",
    fixture: "stoppedAsked",
    node: "core-idea",
    beside: "positioning",
    region: ["asked", drafting(BOTH), run.goRest, run.restStopped],
    line: drafting(BOTH),
    row: rail.drafting,
    card: rail.drafting,
    slot: [],
    alerts: [],
    // Nothing says the run itself is on.
    never: [run.stopping, run.stoppingLine, run.go, run.lineOn.split(" {")[0] as string],
  },
  {
    moment: "asked by the person, run on with steps left",
    fixture: "retriedRunOn",
    node: "core-idea",
    beside: "positioning",
    region: ["on", drafting(BOTH), run.stop],
    line: "AI กำลังร่าง เติมแล้ว 4 จาก 10",
    row: rail.drafting,
    card: rail.drafting,
    slot: [],
    alerts: [],
  },
  {
    moment: "go on beside the person's own retry",
    fixture: "goOnRetried",
    node: "core-idea",
    beside: "positioning",
    region: ["on", drafting(BOTH), run.stop],
    line: "AI กำลังร่าง เติมแล้ว 4 จาก 10",
    row: rail.drafting,
    card: rail.drafting,
    slot: [],
    alerts: [],
    never: [run.goRest],
  },
  {
    moment: "stopping",
    fixture: "stopping",
    node: "core-idea",
    beside: "positioning",
    region: ["stopping", run.stoppingLine],
    line: run.stopping,
    row: rail.drafting,
    card: rail.drafting,
    slot: [],
    alerts: [],
  },
  {
    moment: "stopping with nothing under way",
    fixture: "start",
    held: stopping,
    node: "positioning",
    beside: "situation",
    region: ["stopping"],
    line: run.stopping,
    row: null,
    card: "",
    slot: [],
    alerts: [],
    never: [run.stoppingLine, run.kept],
  },
  {
    moment: "stopped",
    fixture: "stopped",
    node: "core-idea",
    beside: "positioning",
    region: ["stopped", run.kept],
    line: "หยุดไว้ที่ 4 จาก 10",
    row: null,
    card: "",
    slot: [],
    alerts: [],
  },
  {
    moment: "stop lost with a step under way",
    fixture: "brand",
    held: stopLost,
    node: "core-idea",
    beside: "positioning",
    region: ["notStopped", run.notStoppedLine],
    line: run.lineNotStopped,
    row: rail.drafting,
    card: rail.drafting,
    slot: [],
    alerts: [run.lineNotStopped],
  },
  {
    moment: "stop lost with nothing under way",
    fixture: "start",
    held: stopLost,
    node: "positioning",
    beside: "situation",
    region: ["notStopped", run.notStoppedIdleLine, run.stop],
    line: run.lineNotStoppedIdle,
    row: null,
    card: "",
    slot: [],
    alerts: [run.lineNotStoppedIdle],
    never: [run.notStoppedLine, run.lineNotStopped, drafting("")],
  },
  {
    moment: "stop lost, and the run has ended since",
    fixture: "done",
    held: stopLost,
    node: "core-idea",
    beside: "positioning",
    region: ["done", run.doneTitle],
    line: null,
    row: rail.drafted,
    card: "รอคุณเห็นชอบจุดยืน",
    slot: [m.business.panel.replaces, m.business.panel.together],
    alerts: [],
    never: [run.notStopped, run.notStoppedLine],
  },
  {
    moment: "connection lost while the run makes",
    fixture: "brand",
    held: lost,
    node: "core-idea",
    beside: "positioning",
    region: ["offline", run.offlineLine],
    line: run.offline,
    row: run.offline,
    card: run.offline,
    slot: [run.offlineLine],
    alerts: [run.offline],
  },
  {
    moment: "connection lost while the person's own step is made",
    fixture: "repickedDrafting",
    held: lost,
    node: "core-idea",
    region: ["offline", run.offlineLine],
    // The open slot says it, so no line does.
    line: null,
    row: run.offline,
    card: run.offline,
    slot: [run.offlineLine],
    alerts: [run.offline],
    never: [rail.done],
  },
  {
    moment: "go lost",
    fixture: "stopped",
    held: goLost,
    node: "core-idea",
    beside: "positioning",
    region: ["offline", run.go],
    line: run.offline,
    row: null,
    card: "",
    slot: [],
    alerts: [run.offline],
  },
  {
    moment: "refused",
    fixture: "brand",
    held: refused,
    node: "core-idea",
    beside: "positioning",
    region: ["refused", run.refusedLine],
    line: run.refused,
    row: null,
    card: "",
    slot: [],
    alerts: [run.refused],
    never: [run.offline, drafting(BOTH)],
  },
  {
    moment: "failed",
    fixture: "failed",
    node: "core-idea",
    beside: "positioning",
    region: ["part"],
    line: notDrafted(BOTH),
    row: mark.notDrafted,
    card: mark.tryAgain,
    slot: [run.failed],
    alerts: [notDrafted(BOTH)],
  },
  {
    moment: "failed over an out of date answer",
    fixture: "redraftFailed",
    node: "core-idea",
    beside: "positioning",
    region: null,
    line: notDrafted(CORE),
    row: mark.changed,
    card: mark.draftAgain,
    // The reason under the red line already says what is safe.
    slot: [m.business.panel.sourceChanged, notDrafted(CORE), run.failed],
    alerts: [notDrafted(CORE)],
  },
  {
    moment: "failed beside it, the own personality open",
    fixture: "redraftFailed",
    node: "identity-frame",
    region: null,
    line: notDrafted(CORE),
    row: mark.changed,
    card: mark.look,
    slot: [m.business.panel.sourceChanged, m.business.panel.keeps],
    alerts: [notDrafted(CORE)],
  },
  {
    moment: "a failure the person has answered since, out of date after another positioning",
    fixture: "answeredAfterFailure",
    node: "core-idea",
    beside: "positioning",
    region: null,
    line: null,
    row: mark.changed,
    card: mark.draftAgain,
    slot: [m.business.panel.sourceChanged, m.business.panel.keeps],
    alerts: [],
    never: [notDrafted(CORE), run.failed],
  },
  {
    moment: "a logo round that failed",
    fixture: "logoFailed",
    node: "logo-mark",
    beside: "positioning",
    region: ["part"],
    line: run.notDrawn,
    // The row says the card's own word (ORV-380), which says drawing too.
    row: mark.notDrawn,
    card: mark.tryAgain,
    slot: [run.failed],
    alerts: [run.notDrawn],
  },
  {
    moment: "over a picked logo, drawing",
    fixture: "redrawing",
    node: "logo-mark",
    beside: "positioning",
    region: ["asked", DRAWING],
    line: null,
    row: null,
    card: "",
    slot: [DRAWING],
    alerts: [],
  },
  {
    moment: "over a picked logo, drawing, connection lost",
    fixture: "redrawing",
    held: lost,
    node: "logo-mark",
    region: ["offline"],
    line: null,
    row: null,
    card: "",
    slot: [run.offline, run.offlineLine],
    alerts: [run.offline],
    never: [run.drawing],
  },
  {
    moment: "over a picked logo, drawing, refused",
    fixture: "redrawing",
    held: refused,
    node: "logo-mark",
    region: ["refused"],
    line: run.refused,
    row: null,
    card: "",
    slot: [],
    alerts: [run.refused],
    never: [run.drawing],
  },
  {
    moment: "over a picked logo, a round that gave nothing",
    fixture: "redrawFailed",
    node: "logo-mark",
    beside: "positioning",
    region: null,
    line: run.notDrawn,
    row: null,
    card: "",
    slot: [run.notDrawn, run.failed],
    alerts: [run.notDrawn],
  },
  {
    moment: "a pick made after a round that gave nothing, now out of date",
    fixture: "failedThenPicked",
    node: "logo-mark",
    beside: "positioning",
    region: null,
    line: null,
    row: mark.changed,
    card: mark.drawAgain,
    slot: [m.business.panel.sourceChanged, m.business.panel.keeps],
    alerts: [],
    never: [run.notDrawn],
  },
  {
    moment: "ended",
    fixture: "done",
    node: "core-idea",
    beside: "positioning",
    region: ["done", run.doneTitle],
    line: null,
    row: rail.drafted,
    card: "รอคุณเห็นชอบจุดยืน",
    slot: [m.business.panel.replaces, m.business.panel.together],
    alerts: [],
  },
  {
    moment: "never had a run",
    fixture: "offer",
    node: "core-idea",
    beside: "positioning",
    region: null,
    line: null,
    row: null,
    card: "",
    slot: [],
    alerts: [],
  },
  {
    moment: "never had a run, the offer's press lost",
    fixture: "offer",
    held: goLost,
    node: "core-idea",
    beside: "positioning",
    region: null,
    line: null,
    row: null,
    card: "",
    slot: [],
    alerts: [run.offline],
  },
  {
    moment: "never had a run, a round over the pick gave nothing",
    fixture: "pickedNoRun",
    node: "logo-mark",
    beside: "positioning",
    region: null,
    line: run.notDrawn,
    row: null,
    card: "",
    slot: [run.notDrawn, run.failed],
    alerts: [run.notDrawn],
  },
];

/** The two lines with no step open: the run's, and the failed step or the offer under it. */
function column(row: Row, held: RunHeld): string {
  const view = runFixture("th", row.fixture);
  const step = nextStepOf(view, { drafts: true });
  return html(createElement(RunLines, { view, step, held }));
}

describe("every moment against every surface (ORV-374 design section 11)", () => {
  // ORV-374 sign-off S1, as the sign-off wrote them.
  it("says what is still wrong after a stop lost with nothing under way", () => {
    expect([run.notStoppedIdleLine, run.lineNotStoppedIdle]).toEqual([
      "หน้านี้จะไม่เริ่มขั้นใหม่ แต่คำสั่งหยุดยังไม่ถูกบันทึก ลองกดหยุดอีกครั้ง",
      "ยังหยุดไม่ได้ แต่หน้านี้จะไม่เริ่มขั้นใหม่",
    ]);
  });

  it.each(TABLE.map((row) => [row.moment, row] as const))("%s", (_, row) => {
    const held = row.held ?? free;
    const marks = heldForMarks(held, held.stopLost);
    const view = runFixture("th", row.fixture);
    const step = nextStepOf(view, { drafts: true });
    const list = column(row, held);
    const float = html(
      createElement(RunLines, { view, step, held, openNode: row.beside ?? row.node }),
    );
    const slot = html(
      createElement(NodeSlot, { view, id: row.node, held: marks, onRun: NOOP, onLook: NOOP }),
    );
    // Every node the run works on is a node of the board.
    const frame = nodeFrameFor(m, "th", view, row.node as FoundationNodeId, { held: marks });
    const word = railMarkOf(m, frame).word;
    const card = [frame.word, frame.reason, frame.made?.word, frame.note?.word, frame.action?.label]
      .filter((words) => words !== undefined)
      .join(" ");
    /** The words that claim something of the run. */
    const ofTheRun = [rail.drafting, rail.drawing, run.offline, mark.notDrafted, mark.notDrawn];

    expect(runLineOf(view, step, held)?.kind ?? null, "region").toBe(row.region?.[0] ?? null);
    for (const words of row.region?.slice(1) ?? []) expect(text(list), "region").toContain(words);
    // The run's words, else the second line's.
    const [said] = all(float, /data-line-words=""[^>]*>(.*?)<\/p>/g);
    expect(said ?? titles(float)[0] ?? null, "line").toBe(row.line);
    if (row.row !== null) expect(word, "row").toBe(row.row);
    else expect(ofTheRun, "row").not.toContain(word);
    expect(frame.state === "drafting", "ring").toBe(row.card === rail.drafting);
    if (row.card !== "") expect(card, "card").toContain(row.card);
    else expect(ofTheRun, "card").not.toContain(frame.word);
    // Every paragraph of the slot under the line of its pill.
    const under = slot.replace(/<div class="[^"]*" data-node-mark=".*?<\/div>/, "");
    const lines = all(under, /<p class="text-[^"]*"[^>]*>(.*?)<\/p>/g);
    const drawn = all(slot, /data-drawing="">.*?<p[^>]*>(.*?)<\/p>/g);
    expect([...new Set([...drawn, ...lines])], "slot").toEqual(row.slot);
    expect(titles(list), "alerts").toEqual(row.alerts);
    // Spoken: every alert stands in a box that is always there to say it, or in the region's line.
    const boxes = list.split('role="alert"');
    for (const title of row.alerts)
      expect(
        text(boxes.slice(1).join("")).includes(title) ||
          all(list, /role="status"[^>]*>(.*?)<\/div>/g).some((said) => said.includes(title)),
        `spoken: ${title}`,
      ).toBe(true);
    for (const words of row.never ?? [])
      expect([text(list), text(float), text(slot), word, card].join(" "), words).not.toContain(
        words,
      );
  });
});
