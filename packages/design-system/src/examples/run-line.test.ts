import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LocaleProvider } from "../i18n/LocaleProvider";
import { messagesFor } from "../i18n/messages/index";
import { nextStepOf } from "./next-step";
import { NodeSlot, type RunHeld } from "./node-mark";
import { runFixture, type RunMoment } from "./run-fixtures";
import { RunFailures, RunLine, runLineOf, RunOffer, RunRegion } from "./run-line";

/** ORV-374 rows 4, 7, 8, 12 as pieces (ORV-368 design sections 5 and 8). Sample data. */

const th = messagesFor("th");
const free: RunHeld = { halted: null, pending: null };
const lost: RunHeld = { halted: "unreachable", pending: null };
const refused: RunHeld = { halted: "refused", pending: null };
const stopPressed: RunHeld = { halted: null, pending: "stop" };
const NOOP = () => {};

const at = (moment: RunMoment) => {
  const view = runFixture("th", moment);
  return { view, step: nextStepOf(view) };
};
const withText = (element: ReactElement) => {
  const markup = html(element);
  return markup + text(markup);
};
const state = (moment: RunMoment, held = free) => {
  const { view, step } = at(moment);
  return runLineOf(view, step, held)?.kind ?? null;
};
const html = (element: ReactElement) =>
  renderToStaticMarkup(createElement(LocaleProvider, { locale: "th", children: element }));
const region = (moment: RunMoment, held = free) =>
  withText(
    createElement(RunRegion, {
      ...at(moment),
      held,
      onStop: NOOP,
      onGo: NOOP,
      onOpen: NOOP,
      onRetry: NOOP,
    }),
  );
const line = (moment: RunMoment, held = free, openNode?: string) =>
  html(
    createElement(RunLine, {
      ...at(moment),
      held,
      openNode,
      onStop: NOOP,
      onGo: NOOP,
      onRetry: NOOP,
    }),
  );
/** The words of the markup: a sentence is split into phrase spans, so the tags are taken out. */
const text = (markup: string) => markup.replace(/<[^>]*>/g, "");
const buttons = (markup: string) =>
  [...markup.matchAll(/<(?:button|a)\b[^>]*data-variant="(\w+)"[^>]*>(.*?)<\/(?:button|a)>/g)].map(
    ([, variant, inner]) => `${variant}:${(inner ?? "").replace(/<[^>]*>/g, "")}`,
  );

describe("runLineOf: which state of the table the run is in", () => {
  it.each([
    ["offer", free, null],
    ["start", free, "on"],
    ["brand", free, "on"],
    ["stopping", free, "stopping"],
    ["brand", stopPressed, "stopping"],
    ["start", stopPressed, "stopping"],
    ["stopped", free, "stopped"],
    ["brand", lost, "offline"],
    // D1: a refused call has the say over stop, running or not, as no answer does.
    ["brand", refused, "refused"],
    ["stopped", refused, "refused"],
    ["stopping", refused, "refused"],
    // D19: what did not get through is said in every state, also when the run has ended.
    ["done", refused, "refused"],
    ["done", free, "done"],
    ["part", free, "part"],
    ["failed", free, "part"],
    ["stoppedNoValue", free, "part"],
    ["chosen", free, null],
    ["nameSaved", free, null],
    ["done", lost, "offline"],
  ] as const)("%s %o is %s", (moment, held, kind) => {
    expect(state(moment, held)).toBe(kind);
  });
  it("says a lost stop while the run is on, over a lost look (D21)", () => {
    for (const moment of ["brand", "start"] as const)
      expect(state(moment, { ...lost, stopLost: true })).toBe("notStopped");
    // Nothing is left to stop once the run has ended, or where there never was one.
    expect(state("done", { ...free, stopLost: true })).toBe("done");
    expect(state("done", { ...lost, stopLost: true })).toBe("offline");
    expect(state("offer", { ...free, stopLost: true })).toBeNull();
  });
  it("leaves a lost press on a board with no run to the offer", () => {
    expect(state("offer", { ...lost, again: "go" })).toBeNull();
    expect(state("offer", { ...lost, again: "retry" })).toBe("offline");
  });
  it("names the step the person asked for where the run has no say (D24)", () => {
    const { view, step } = at("done");
    const run = view.run;
    if (run === undefined) throw new Error("no run");
    const asked = { ...view, run: { ...run, asked: "logo" as const } };
    expect(runLineOf(asked, step, free)).toMatchObject({ kind: "asked", node: "logo-mark" });
  });
});

describe("RunRegion", () => {
  it("says what is being made, with one stop and the note (row 2)", () => {
    const out = region("brand");
    expect(out).toContain(th.business.run.title);
    expect(out).toContain("เติมแล้ว 4 จาก 9 ขั้น");
    expect(out).toContain("กำลังร่างบุคลิกของแบรนด์และแนวคิดหลัก");
    expect(out).toContain(th.business.run.note);
    expect(buttons(out)).toEqual([`secondary:${th.business.run.stop}`]);
    expect(out.match(/role="status"/g)).toHaveLength(1);
    expect(out.match(/data-variant="emphasis"/g)).toHaveLength(1);
    expect(out).not.toContain(th.business.next.title);
  });
  it("says the usual time for the steps that have been timed", () => {
    expect(region("start")).toContain(`กำลังร่างจุดยืน ${th.business.run.usual.positioning}`);
    expect(region("logo")).toContain(`${th.business.run.drawing} ${th.business.run.usual.logo}`);
    expect(region("brand")).not.toContain("ปกติ");
  });
  it.each([
    ["stopping", free, "stopping", "stoppingLine"],
    ["stopped", free, "stopped", "kept"],
  ] as const)("%s offers to go on, then to open the next step (row 4)", (moment, held, a, b) => {
    const out = region(moment, held);
    expect(out).toContain(th.business.run[a]);
    expect(out).toContain(th.business.run[b]);
    expect(buttons(out).slice(0, 2)).toEqual([
      `primary:${th.business.run.go}`,
      "secondary:ไปที่จุดยืน",
    ]);
  });
  it("keeps Stop as the button after a stop that did not get through (D21)", () => {
    const out = region("brand", { ...free, stopLost: true });
    expect(out).toContain(th.business.run.notStopped);
    expect(out).toContain(th.business.run.notStoppedLine);
    expect(buttons(out)).toEqual([`secondary:${th.business.run.stop}`]);
    expect(out.match(/ds-alert"/g)).toHaveLength(1);
  });
  it.each([
    ["no answer", lost, "offline", "retry"],
    ["a refusal", refused, "refused", "go"],
  ] as const)(
    "with %s the plane says the alert's own title, never that the person stopped it",
    (_, held, key, button) => {
      const out = region("brand", held);
      const plane = text(out.slice(0, out.indexOf("data-run-action")));
      expect(plane).toContain(th.business.run[key]);
      expect(plane).toContain("เติมแล้ว 4 จาก 9 ขั้น");
      expect(plane).not.toContain(th.business.run.stopped);
      expect(text(out)).not.toContain(th.business.run.kept);
      expect(buttons(out).slice(0, 2)).toEqual([
        `primary:${th.business.run[button]}`,
        "secondary:ไปที่จุดยืน",
      ]);
    },
  );
  it("breaks the alerts between phrases only", () => {
    const phrase = /<span class="inline-block max-w-full">/g;
    const alertOf = (out: string) => out.slice(out.indexOf("ds-alert"));
    // The title and the text are each more than one phrase.
    expect(alertOf(region("limit")).match(phrase)?.length).toBeGreaterThan(3);
    expect(alertOf(region("brand", lost)).match(phrase)?.length).toBeGreaterThan(1);
  });
  it("adds the no-connection alert, and no other", () => {
    const out = region("brand", lost);
    expect(out).toContain(th.business.run.offline);
    expect(out).toContain(th.business.run.offlineLine);
    expect(out.match(/ds-alert"/g)).toHaveLength(1);
  });
  it("says a refused call could not go on, not that the server is away (D1)", () => {
    const out = region("brand", refused);
    expect(out).toContain(th.business.run.refused);
    expect(out).toContain(th.business.run.refusedLine);
    expect(out).not.toContain(th.business.run.offline);
    expect(out).toContain('data-variant="danger"');
    expect(out.match(/ds-alert"/g)).toHaveLength(1);
    expect(buttons(out).slice(0, 2)).toEqual([
      `primary:${th.business.run.go}`,
      "secondary:ไปที่จุดยืน",
    ]);
  });
  it("hands over when the run ends with nothing agreed (row 8)", () => {
    const out = region("done");
    expect(out).toContain(th.business.run.doneTitle);
    expect(out).toContain("ต่อไปเป็นตาคุณ เริ่มที่จุดยืน");
    expect(out).toContain(th.business.next.byRule);
    expect(buttons(out)).toEqual(["primary:ไปที่จุดยืน"]);
    expect(region("part")).toContain("ร่างได้ 8 จาก 9 ขั้น");
  });
  it("renders nothing where the board shows today's next step", () => {
    expect(region("chosen")).toBe("");
    expect(region("offer")).toBe("");
  });
});

describe("RunFailures (row 7)", () => {
  const failures = (moment: RunMoment) =>
    html(createElement(RunFailures, { view: at(moment).view, onRetry: NOOP }));
  it.each([
    ["failed", "danger", th.business.run.failed, true],
    ["limit", "warning", "14:40", true],
    ["budget", "warning", th.business.run.budget, false],
    ["limitAhead", "warning", "14:40", false],
    ["notSetUp", "warning", th.business.run.notSetUp, false],
  ] as const)("%s is a %s alert", (moment, variant, words, retry) => {
    const out = failures(moment);
    expect(out).toContain(`data-variant="${variant}"`);
    expect(text(out)).toContain("ยังร่างไม่ได้: บุคลิกของแบรนด์และแนวคิดหลัก");
    expect(text(out)).toContain(words);
    expect(text(out).includes(th.business.run.retry)).toBe(retry);
    // The box around them speaks; the alert itself has no role of its own.
    expect(out.match(/role="alert"/g)).toHaveLength(1);
    expect(out).toContain('<div role="alert" class="contents">');
  });
  it("names the logo's own title, and shows nothing with no failure", () => {
    expect(failures("logoFailed")).toContain(th.business.run.notDrawn);
    expect(failures("done")).toBe('<div role="alert" class="contents"></div>');
  });
  it("stands in the region under an ended or a running run", () => {
    expect(text(region("failed"))).toContain("ยังร่างไม่ได้: บุคลิกของแบรนด์และแนวคิดหลัก");
  });
});

describe("RunLine: the floating line", () => {
  it.each([
    ["brand", free, "AI กำลังร่าง เติมแล้ว 4 จาก 9", th.business.run.stop],
    ["stopping", free, th.business.run.stopping, th.business.run.go],
    ["stopped", free, "หยุดไว้ที่ 4 จาก 9", th.business.run.go],
    ["brand", lost, th.business.run.offline, th.business.run.retry],
    ["failed", free, "ยังร่างไม่ได้: บุคลิกของแบรนด์และแนวคิดหลัก", "ลองอีกครั้ง ราว US$0.02"],
    ["brand", refused, th.business.run.refused, th.business.run.go],
  ] as const)("%s says it in one line", (moment, held, words, button) => {
    const out = line(moment, held);
    expect(out).toContain(words);
    expect(buttons(out)).toEqual([`secondary:${button}`]);
    expect(out.match(/role="status"/g)).toHaveLength(1);
  });
  it.each(["budget", "limitAhead"] as const)(
    "%s: a sign of failure where the spinner stands, and no button that cannot work",
    (moment) => {
      const out = line(moment);
      expect(out).toContain("data-run-failed");
      expect(out).not.toContain("ds-spin");
      expect(buttons(out)).toEqual([]);
    },
  );
  it.each(["budget", "limitAhead"] as const)("%s: no try again in the step's slot", (moment) => {
    const slot = html(
      createElement(NodeSlot, { view: at(moment).view, id: "core-idea", held: free, onRun: NOOP }),
    );
    expect(buttons(slot)).toEqual([]);
  });
  it("turns a spinner only while something is working", () => {
    expect(line("brand")).toContain("ds-spin");
    expect(line("brand", lost)).not.toContain("ds-spin");
    expect(line("stopped")).not.toContain("ds-spin");
    expect(line("brand", refused)).not.toContain("ds-spin");
  });
  it("leaves out a failure the open step's slot shows, and goes when the run ends well", () => {
    expect(line("failed", free, "core-idea")).toBe("");
    expect(line("failed", free, "positioning")).not.toBe("");
    expect(line("done")).toBe("");
    expect(line("offer")).toBe("");
  });
});

describe("RunOffer: the old board (row 12)", () => {
  const offer = (moment: RunMoment, held = free) =>
    withText(createElement(RunOffer, { view: at(moment).view, held, onGo: NOOP }));
  it("offers the empty steps with their cost, as a secondary button", () => {
    const out = offer("offer");
    expect(out).toContain(th.business.run.offerTitle);
    expect(out).toContain(th.business.run.offerPictures);
    expect(out).toContain("US$0.24");
    expect(buttons(out)).toEqual([`secondary:${th.business.run.offer}`]);
  });
  it("says so when the press got no answer", () => {
    expect(offer("offer", lost)).toContain(th.business.run.offline);
  });
  it("says so when the press was refused (D1)", () => {
    const out = offer("offer", refused);
    expect(out).toContain(th.business.run.refused);
    expect(out).toContain(th.business.run.refusedLine);
    expect(out).not.toContain(th.business.run.offline);
  });
  it("keeps a box that speaks on the page before anything did not get through", () => {
    expect(offer("offer")).toContain('<div role="alert" class="contents"></div>');
  });
  it("is gone once the run is the region's", () => {
    expect(offer("brand")).toBe("");
    expect(offer("stopped")).toBe("");
    expect(offer("done")).toBe("");
  });
});
