import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LocaleProvider } from "../i18n/LocaleProvider";
import type { Locale } from "../i18n/locale";
import { fill, messagesFor } from "../i18n/messages/index";
import { nodeTitle } from "./business-text";
import { nextStepOf } from "./next-step";
import {
  draftedFor,
  failureTitle,
  nodeMarkOf,
  NodeSlot,
  retryLabel,
  type RunHeld,
} from "./node-mark";
import { runFixture, type RunMoment } from "./run-fixtures";
import { boardLineOf, runLineOf } from "./run-line";
import { RunLines } from "./run-lines.test-support";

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
  withText(createElement(RunLines, { ...at(moment), held }));
/** The lines beside an open step whose slot says nothing of them. */
const line = (moment: RunMoment, held = free, openNode = "situation") =>
  html(createElement(RunLines, { ...at(moment), held, openNode }));
/** The words of the markup: a sentence is split into phrase spans, so the tags are taken out. */
const text = (markup: string) => markup.replace(/<[^>]*>/g, "");
const buttons = (markup: string) =>
  [...markup.matchAll(/<(?:button|a)\b[^>]*data-variant="(\w+)"[^>]*>(.*?)<\/(?:button|a)>/g)].map(
    ([, variant, inner]) => `${variant}:${(inner ?? "").replace(/<[^>]*>/g, "")}`,
  );

describe("while the colour is made (ORV-363 review R6, R7)", () => {
  const made = (locale: Locale, moment: RunMoment) => {
    const view = runFixture(locale, moment);
    const step = nextStepOf(view);
    return { view, line: boardLineOf(messagesFor(locale), locale, { view, step, held: free }) };
  };
  it("names the Colour node and marks its card, over the rules' colour", () => {
    for (const locale of ["th", "en"] as const) {
      const m = messagesFor(locale);
      const { view, line } = made(locale, "colorMakingRuled");
      expect(line?.quiet).toBe(fill(m.business.run.drafting, { nodes: nodeTitle(m, "color") }));
      expect(nodeMarkOf(view, "color", free)).toEqual({ kind: "making" });
    }
  });
  it("over the rules' colour, the rules' colour is what stands", () => {
    expect(
      runFixture("th", "colorMakingRuled").foundation.find((n) => n.id === "color"),
    ).toMatchObject({ standing: { is: "person", by: "rules" } });
  });
  it("leaves the rules' colour as it is once the step is over", () => {
    expect(draftedFor(runFixture("th", "settled"), "color")).toBe(false);
  });
  it("says a colour that failed, with its price on the button", () => {
    const view = runFixture("th", "colorFailed");
    expect(nodeMarkOf(view, "color", free)).toMatchObject({ kind: "failed", step: "color" });
    expect(failureTitle(th, "th", view, "color")).toContain(nodeTitle(th, "color"));
  });
});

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
  it("offers to open the words the person asked for", () => {
    const { view, step } = at("done");
    if (view.run === undefined) throw new Error("no run");
    const words: typeof view = { ...view, run: { ...view.run, asked: "verbal" } };
    expect(runLineOf(words, step, free)).toMatchObject({ kind: "asked", node: "verbal" });
  });
});

describe("the line with no step open", () => {
  it("says what is being made, with one stop and the meter (row 2)", () => {
    const out = region("brand");
    expect(out).toContain("AI กำลังร่าง เติมแล้ว 4 จาก 10");
    expect(out).toContain("กำลังร่างบุคลิกของแบรนด์และแนวคิดหลัก");
    expect(buttons(out)).toEqual([`secondary:${th.business.run.stop}`]);
    // The one live status; the meter's own is hidden with it.
    expect(out.match(/<div role="status"/g)).toHaveLength(1);
    expect(out).toContain('data-live=""');
    expect(out).toContain('role="progressbar"');
    expect(out).not.toContain(th.business.next.title);
  });
  it("says the usual time for the steps that have been timed", () => {
    expect(region("start")).toContain(`กำลังร่างจุดยืน ${th.business.run.usual.positioning}`);
    expect(region("logo")).toContain(`${th.business.run.drawing} ${th.business.run.usual.logo}`);
    expect(region("brand")).not.toContain("ปกติ");
  });
  it.each([
    ["stopping", "stopping", "stoppingLine"],
    ["stopped", "lineStopped", "kept"],
  ] as const)("%s offers to go on with one button (row 4)", (moment, a, b) => {
    const out = region(moment);
    expect(out).toContain(th.business.run[a].replace("{filled}", "4").replace("{total}", "10"));
    expect(out).toContain(th.business.run[b]);
    expect(buttons(out)).toEqual([`primary:${th.business.run.go}`]);
  });
  it("keeps Stop as the button after a stop that did not get through (D21)", () => {
    const out = region("brand", { ...free, stopLost: true });
    expect(out).toContain(th.business.run.lineNotStopped);
    expect(out).toContain(th.business.run.notStoppedLine);
    expect(buttons(out)).toEqual([`secondary:${th.business.run.stop}`]);
    expect(out).toContain("data-run-failed");
  });
  it.each([
    ["no answer", lost, "offline", "offlineLine", "retry"],
    ["a refusal", refused, "refused", "refusedLine", "go"],
  ] as const)("with %s it says what did not get through", (_, held, key, under, button) => {
    const out = region("brand", held);
    expect(out).toContain(th.business.run[key]);
    expect(out).toContain(th.business.run[under]);
    expect(out).not.toContain(th.business.run.kept);
    expect(buttons(out)).toEqual([`primary:${th.business.run[button]}`]);
  });
  it("breaks its words between phrases only", () => {
    const phrase = /<span class="inline-block max-w-full">/g;
    expect(region("limit").match(phrase)?.length).toBeGreaterThan(3);
  });
  it("hands over when the run ends with nothing agreed (row 8)", () => {
    const out = region("done");
    expect(out).toContain(th.business.run.doneTitle);
    expect(out).toContain("ต่อไปเป็นตาคุณ เริ่มที่จุดยืน");
    expect(buttons(out)).toEqual(["primary:ไปที่จุดยืน"]);
    expect(region("part")).toContain("ร่างได้ 9 จาก 10 ขั้น");
  });
  it("names the next step where the run has no say", () => {
    const out = region("chosen");
    expect(out).toContain("data-next-step=");
    expect(out).not.toContain("data-run-region");
  });
});

describe("the second line: a step that failed (row 7)", () => {
  const failures = (moment: RunMoment) => region(moment);
  it.each([
    ["failed", "danger", th.business.run.failed, true],
    ["limit", "warning", "14:40", true],
    ["budget", "warning", th.business.run.budget, false],
    ["limitAhead", "warning", "14:40", false],
    ["notSetUp", "warning", th.business.run.notSetUp, false],
  ] as const)("%s is a %s line", (moment, tone, words, retry) => {
    const out = failures(moment);
    expect(out).toContain(`data-run-failed="${tone}"`);
    expect(text(out)).toContain("ยังร่างไม่ได้: บุคลิกของแบรนด์และแนวคิดหลัก");
    expect(text(out)).toContain(words);
    expect(text(out).includes(th.business.run.retry)).toBe(retry);
    expect(out.match(/role="alert"/g)).toHaveLength(1);
  });
  it("names the logo's own title, and leaves the box empty with no failure", () => {
    expect(failures("logoFailed")).toContain(th.business.run.notDrawn);
    expect(failures("done")).toContain('<div role="alert" class="contents"></div>');
  });
});

describe("the line beside an open step", () => {
  it.each([
    ["brand", free, "AI กำลังร่าง เติมแล้ว 4 จาก 10", th.business.run.stop],
    ["stopping", free, th.business.run.stopping, th.business.run.go],
    ["stopped", free, "หยุดไว้ที่ 4 จาก 10", th.business.run.go],
    ["brand", lost, th.business.run.offline, th.business.run.retry],
    ["brand", refused, th.business.run.refused, th.business.run.go],
  ] as const)("%s says it with a quiet button", (moment, held, words, button) => {
    const out = line(moment, held);
    expect(text(out)).toContain(words);
    expect(buttons(out)).toEqual([`secondary:${button}`]);
    // The one live status; the meter's own is hidden with it.
    expect(out.match(/<div role="status"/g)).toHaveLength(1);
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
  it("leaves out a failure the open step's slot shows, and says no next step", () => {
    // Both boxes that speak stay, empty: the next words arrive inside them.
    const empty =
      /^<div><div role="alert" class="contents"><\/div><div[^>]*data-line-empty=""[^>]*><div role="status"[^>]*><\/div><\/div><\/div>$/;
    expect(line("failed", free, "core-idea")).toMatch(empty);
    expect(line("failed", free, "positioning")).not.toMatch(empty);
    expect(line("done")).toMatch(empty);
    expect(line("offer")).toMatch(empty);
    expect(line("chosen")).toMatch(empty);
  });
});

describe("the second line: the offer on an old board (row 12)", () => {
  const offer = (moment: RunMoment, held = free) => region(moment, held);
  it("offers the empty steps with their cost, as a secondary button", () => {
    const out = offer("offer");
    expect(out).toContain(th.business.run.offerTitle);
    expect(out).toContain(th.business.run.offerPictures);
    expect(out).toContain("US$0.29");
    expect(out).toContain("data-run-offer");
    expect(buttons(out).at(-1)).toBe(`secondary:${th.business.run.offer}`);
  });
  it("stands outside the box that interrupts, under the next step (design 12)", () => {
    const out = offer("offer");
    expect(out).toContain('<div role="alert" class="contents"></div>');
    expect(out.indexOf("data-run-offer")).toBeGreaterThan(out.indexOf('role="status"'));
  });
  it("is a failure, over the line, once its press did not get through", () => {
    const out = offer("offer", lost);
    expect(out.indexOf('role="alert"')).toBeLessThan(out.indexOf("data-run-offer"));
    expect(out.indexOf("data-run-offer")).toBeLessThan(out.indexOf('role="status"'));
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
  it("is gone once the run has the say", () => {
    for (const moment of ["brand", "stopped", "done"] as const)
      expect(offer(moment)).not.toContain("data-run-offer");
  });
});

describe("a failed try over a colour of the rules (ORV-396 R8)", () => {
  it("is said by the card alone: no line and no retry over the board", () => {
    const tight = (s: string) => s.replaceAll(" ", "");
    const out = tight(region("colorFailedRuled"));
    for (const words of [
      retryLabel(th, "th", "color") as string,
      th.business.run.failed,
      fill(th.business.run.notDrafted, { nodes: "" }).trim(),
    ])
      expect(out).not.toContain(tight(words));
  });
});
