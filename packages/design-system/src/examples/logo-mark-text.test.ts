import { describe, expect, it } from "vitest";
import { LOCALES } from "../i18n/locale";
import { messagesFor } from "../i18n/messages/index";
import { readyFrameOf } from "./logo-mark-fixtures";
import { logoDraftAlt, logoEstimateLines, logoFrameRows, logoStopLines } from "./logo-mark-text";

/**
 * The words of the logo mark node (ORV-339 rows 20, 22 and 24, worked example W1): the estimate is the
 * engine's own, formatted by `Intl` with the dollar; each stopped round has its own kind, title and
 * description; the frame rows come in the design's order; the alt text holds the name as text.
 */
describe("the estimate of a round", () => {
  it("is $0.21 in English and US$0.21 in Thai, for 4 images, with the caveat under it", () => {
    expect(logoEstimateLines(messagesFor("en"), "en")).toEqual({
      line: "Estimated cost: $0.21 for 4 images.",
      note: "It leaves out the charge for the request text, which the provider does not list.",
    });
    expect(logoEstimateLines(messagesFor("th"), "th")).toEqual({
      line: "ค่าใช้จ่ายโดยประมาณ US$0.21 สำหรับภาพ 4 ภาพ",
      note: "ยังไม่รวมค่าข้อความที่ส่งไปกับคำขอ เพราะผู้ให้บริการไม่ได้แจ้งราคาไว้",
    });
  });
});

describe("the outcome of a stopped round", () => {
  const retryAt = "2026-12-07T07:00:00.000Z";
  const stops = [
    { kind: "failed" },
    { kind: "ai-not-configured" },
    { kind: "ai-rate-limited", retryAt },
    { kind: "ai-spend-cap" },
    { kind: "unavailable" },
  ] as const;

  it("is danger for a round that broke and info for one a rule stopped, in English", () => {
    const m = messagesFor("en");
    expect(stops.map((stop) => logoStopLines(m, "en", stop))).toEqual([
      {
        variant: "danger",
        title: "AI could not draw logo drafts this time. Try again later.",
        description: "This round counts toward your limit.",
      },
      {
        variant: "info",
        title: "AI is not set up in this environment, so no logo drafts were drawn.",
        description: "",
      },
      {
        variant: "info",
        title:
          "You have used your logo rounds for now, so nothing was drawn. You can draw again after 14:00.",
        description: "",
      },
      {
        variant: "info",
        title:
          "This round would go past this workspace's AI budget for this month, so nothing was drawn.",
        description: "",
      },
      {
        variant: "danger",
        title: "Logo drafts cannot be drawn right now. Try again later.",
        description: "",
      },
    ]);
  });

  it("says the rate limit's Bangkok time in Thai, with the unit of time", () => {
    const lines = logoStopLines(messagesFor("th"), "th", { kind: "ai-rate-limited", retryAt });
    expect(lines.title).toBe(
      "คุณใช้รอบวาดโลโก้ครบแล้วในตอนนี้ จึงยังไม่ได้วาด วาดใหม่ได้หลังเวลา 14:00 น.",
    );
  });

  it.each(LOCALES)("%s: no title or description has a middot or an em dash", (locale) => {
    const m = messagesFor(locale);
    for (const stop of stops) {
      const { title, description } = logoStopLines(m, locale, stop);
      expect(`${title}${description}`).not.toMatch(
        new RegExp(`[${String.fromCharCode(0xb7, 0x2014)}]`),
      );
    }
  });
});

describe("the frame rows", () => {
  it("come in the design's order, with the person's words flagged as their own", () => {
    const m = messagesFor("en");
    expect(logoFrameRows(m, readyFrameOf("en", "ready")).map((r) => [r.id, r.own])).toEqual([
      ["logoType", false],
      ["workingName", true],
      ["coreIdea", true],
      ["signature", false],
      ["displayFace", false],
    ]);
  });

  it("says one colour in the colour row of a frame with no colour, and a headline row only with a style", () => {
    const m = messagesFor("en");
    const rows = logoFrameRows(m, readyFrameOf("en", "one-colour"));
    expect(rows.find((r) => r.id === "signature")?.text).toBe(
      "One colour, black on white, because the brand colour is not decided yet.",
    );
    expect(rows.map((r) => r.id)).toContain("displayFace");
    const plain = logoFrameRows(m, { ...readyFrameOf("en", "one-colour"), displayStyle: null });
    expect(plain.map((r) => r.id)).toEqual(["logoType", "workingName", "coreIdea", "signature"]);
  });

  it("says Skipped for now in place of a skipped core idea, and not as the person's own", () => {
    const rows = logoFrameRows(messagesFor("en"), readyFrameOf("en", "skipped"));
    expect(rows.find((r) => r.id === "coreIdea")).toMatchObject({
      text: "Skipped for now",
      own: false,
    });
  });
});

describe("the alt text of a draft", () => {
  it("is the catalog's line with the number and the name, the name as text", () => {
    expect(logoDraftAlt(messagesFor("en"), 1, "ORIVILO")).toBe(
      "Logo draft 1 for ORIVILO, drawn by AI",
    );
    expect(logoDraftAlt(messagesFor("th"), 2, "ORIVILO")).toBe(
      "ภาพร่างโลโก้ที่ 2 ของ ORIVILO วาดโดย AI",
    );
    // A name that spells a slot stays literal: the line is filled once.
    expect(logoDraftAlt(messagesFor("en"), 1, "{n}<b>")).toBe(
      "Logo draft 1 for {n}<b>, drawn by AI",
    );
  });
});
