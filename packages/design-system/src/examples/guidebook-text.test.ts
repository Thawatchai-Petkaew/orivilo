import {
  GUIDEBOOK_FOUNDATION,
  GUIDEBOOK_HYPOTHESIS,
  GUIDEBOOK_LEAD,
  GUIDEBOOK_NOT_HELD,
  GUIDEBOOK_QUESTIONS,
  GUIDEBOOK_VISUAL,
  guidebookOf,
  type GuidebookNote,
  PERSONALITY_AXES,
} from "@orivilo/intent-engine";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DATE_TAGS, LOCALES } from "../i18n/locale";
import { LocaleProvider } from "../i18n/LocaleProvider";
import { messagesFor } from "../i18n/messages/index";
import {
  axisLegendLine,
  guidebookStateLine,
  hypothesisLine,
  itemTitle,
  noteLine,
  notHeldLines,
  questionLine,
} from "./guidebook-text";
import { colourFixture } from "./color-fixtures";
import { ownColour, decided } from "./expression-fixtures";
import { GuidebookScreen } from "./guidebook";

/**
 * ORV-302 tech notes T19 (spec rows 1 and 14): the guidebook's text helpers look the engine's keys
 * up in the catalog in both languages. Each helper resolves every key the engine's closed lists
 * name, so a key with no line fails here and not on a page.
 */

const ALL_ITEMS = [...GUIDEBOOK_FOUNDATION, ...GUIDEBOOK_VISUAL] as const;

const NOTES: GuidebookNote[] = [
  { key: "business.architecture.notInVersion" },
  { key: "business.guidebook.logoMarkOpen" },
  { key: "business.positioning.stale" },
  { key: "business.color.needsPersonality" },
];

describe.each(LOCALES)("the guidebook's text helpers in %s", (locale) => {
  const m = messagesFor(locale);

  it("titles all thirteen ids, each with a line of its own", () => {
    const ids = [...GUIDEBOOK_LEAD, ...ALL_ITEMS];
    expect(ids).toHaveLength(13);
    const titles = ids.map((id) => itemTitle(m, id));
    for (const title of titles) expect(title).not.toBe("");
    expect(new Set(titles).size).toBe(13);
    expect(itemTitle(m, "logo-mark")).toBe(m.business.node.logoMark);
    expect(itemTitle(m, "situation")).toBe(m.business.node.situation);
    expect(itemTitle(m, "color")).toBe(m.business.node.color);
  });

  it("fills the nodes a waiting item waits for with the page's list format", () => {
    const line = guidebookStateLine(m, locale, {
      state: "waiting",
      waitingFor: ["positioning", "name"],
    });
    const list = new Intl.ListFormat(DATE_TAGS[locale], { type: "conjunction" }).format([
      m.business.node.positioning,
      m.business.node.name,
    ]);
    expect(line).toBe(m.business.state.waiting.replace("{nodes}", list));
    expect(line).toContain(list);
  });

  it("resolves partly, needsAnswer and every other state to the board's line", () => {
    for (const state of [
      "agreed",
      "given",
      "derived",
      "partly",
      "needsAnswer",
      "skipped",
      "empty",
      "notInVersion",
      "proposed",
      "awaitingChoice",
    ] as const) {
      expect(guidebookStateLine(m, locale, { state })).toBe(m.business.state[state]);
    }
    expect(guidebookStateLine(m, locale, { state: "partly" })).not.toBe(
      guidebookStateLine(m, locale, { state: "derived" }),
    );
  });

  it("resolves every question key of the closed table", () => {
    const keys = [...new Set(Object.values(GUIDEBOOK_QUESTIONS).flat())];
    expect(keys).toHaveLength(7);
    for (const key of keys) {
      const line = questionLine(m, key);
      expect(line).not.toBe("");
      expect(line).toBe(m.business.question[key.slice("business.question.".length) as never]);
    }
  });

  it("resolves every note", () => {
    const lines = NOTES.map((note) => noteLine(m, note));
    for (const line of lines) expect(line).not.toBe("");
    expect(new Set(lines).size).toBe(NOTES.length);
    // The Logo mark's open item says where to draw and pick (ORV-339 G2), not the page's title.
    expect(noteLine(m, { key: "business.guidebook.logoMarkOpen" })).toBe(
      m.business.guidebook.logoMarkOpen,
    );
  });

  it("resolves each hypothesis key of the closed table", () => {
    for (const key of Object.values(GUIDEBOOK_HYPOTHESIS)) {
      expect(hypothesisLine(m, key)).not.toBe("");
    }
    expect(hypothesisLine(m, "business.identity.hypothesis")).toBe(m.business.identity.hypothesis);
  });

  it("names the two ends of each of the five personality scales", () => {
    const legends = PERSONALITY_AXES.map((axis) => axisLegendLine(m, axis));
    expect(new Set(legends).size).toBe(5);
    expect(axisLegendLine(m, "warm")).toBe(
      m.business.identity.axisLegend
        .replace("{low}", m.business.axis.warm.low)
        .replace("{high}", m.business.axis.warm.high),
    );
  });

  it("gives each of the eight nodes not held a title and a reason", () => {
    expect(GUIDEBOOK_NOT_HELD).toHaveLength(8);
    for (const id of GUIDEBOOK_NOT_HELD) {
      const { title, reason } = notHeldLines(m, id);
      expect(title).toBe(m.business.guidebook.notHeld[id].title);
      expect(reason).toBe(m.business.guidebook.notHeld[id].reason);
      expect(title).not.toBe("");
      expect(reason).not.toBe("");
    }
  });

  it("throws on a key with no line, and on a key that names a group instead of a line", () => {
    expect(() => questionLine(m, "business.question.nope" as never)).toThrow(
      "guidebook: no catalog line for business.question.nope",
    );
    expect(() => questionLine(m, "business.question" as never)).toThrow(
      "guidebook: no catalog line for business.question",
    );
    expect(() => hypothesisLine(m, "business.nope.nope" as never)).toThrow(
      "guidebook: no catalog line for business.nope.nope",
    );
  });
});

// ORV-363: a brand with a colour of its own has no rules' signature, so the book names none.
describe.each(LOCALES)("the colour item in %s", (locale) => {
  const render = (view: Parameters<typeof guidebookOf>[0]) =>
    renderToStaticMarkup(
      createElement(LocaleProvider, {
        locale,
        children: createElement(GuidebookScreen, {
          access: "ready",
          signInHref: "/sign-in",
          boardHref: "/b",
          guidebook: guidebookOf(view),
        }),
      }),
    );
  const item = (markup: string) =>
    markup.slice(markup.indexOf('data-item="color"')).split("data-item=")[1];

  // ORV-389 row 12: the colour is named on the page, with who made it.
  it("names the rules' colour and an own colour, each with who made it", () => {
    const m = messagesFor(locale);
    const rules = item(render(decided(locale)));
    expect(rules).toContain('data-field="colour"');
    expect(rules).toContain("#D9F66F");
    expect(rules).toContain(m.business.state.derived);
    const own = item(render(ownColour(locale)));
    expect(own).toContain('data-field="colour"');
    expect(own).toContain("#7A22C7");
    expect(own).toContain(m.business.state.given);
    expect(own).toContain('data-field="neutral"');
    expect(own).not.toContain('data-field="signature"');
    // The line about candidate families is about a colour the rules chose.
    const families = m.business.color.hypothesis.slice(0, 12);
    expect(rules).toContain(families);
    expect(own).not.toContain(families);
    // A picked offer is not one of the rules' families either.
    const picked = item(render(colourFixture(locale, "picked")));
    expect(picked).toContain('data-field="neutral"');
    expect(picked).not.toContain(families);
    // The greys and the background are not the person's: the page says who worked them out.
    expect(own).toContain(m.business.color.rest.replace("\u00a0", "\u00a0").slice(0, 12));
  });

  // An own colour with the personality skipped or only drafted: the rules decide nothing.
  it("asks for no personality under an own colour, and shows no signature field", () => {
    const view = ownColour(locale);
    const noDecision = {
      ...view,
      foundation: view.foundation.map((n) =>
        n.id === "color"
          ? {
              ...n,
              needsPersonality: true,
              decisions: { signature: null, neutral: null, canvas: null },
            }
          : n,
      ),
    };
    const own = item(render(noDecision));
    expect(own).not.toContain('data-field="signature"');
    expect(own).not.toContain(messagesFor(locale).business.color.needsPersonality);
  });
});
