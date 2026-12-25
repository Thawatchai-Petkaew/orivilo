import {
  logoFrameOf,
  type SavedBusiness,
  storedEntrySchema,
  storedIntakeSchema,
  toBusinessView,
} from "@orivilo/intent-engine";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LOCALES } from "../i18n/locale";
import { messagesFor } from "../i18n/messages/index";
import { LocaleProvider } from "../i18n/LocaleProvider";
import { pickedAfterColourView, readyFrameOf, roundOf, sourcesOf } from "./logo-mark-fixtures";
import {
  type LogoDrawOutcome,
  logoDraftAlt,
  logoDrawAnswerOf,
  logoEstimateLines,
  logoFrameRows,
  logoPickAnswerOf,
  logoStopLines,
} from "./logo-mark-text";
import { LogoMarkView } from "./logo-mark-view";
import { nextStepView } from "./next-step-fixtures";

/**
 * The words of the logo mark node (ORV-339 rows 20, 22 and 24, worked example W1): the estimate is the
 * engine's own, formatted by `Intl` with the dollar; each stopped round has its own kind, title and
 * description; the frame rows come in the design's order; the alt text holds the name as text.
 */
describe("the estimate of a round", () => {
  it("is $0.23 in English and US$0.23 in Thai, rounded up, for 4 images, with the caveat under it", () => {
    expect(logoEstimateLines(messagesFor("en"), "en")).toEqual({
      line: "Estimated cost: $0.23 for 4 images.",
      note: "This figure was measured on one test run. The real charge can differ.",
    });
    expect(logoEstimateLines(messagesFor("th"), "th")).toEqual({
      line: "ค่าใช้จ่ายโดยประมาณ US$0.23 สำหรับภาพ 4 ภาพ",
      note: "ตัวเลขนี้วัดจากการทดสอบครั้งเดียว ค่าใช้จ่ายจริงอาจต่างออกไป",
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
    { kind: "ai-failed" },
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
      // A model with no price: the unavailable line, never the counted line (row 24, step 6).
      {
        variant: "danger",
        title: "Logo drafts cannot be drawn right now. Try again later.",
        description: "",
      },
    ]);
  });

  it("gives ai-failed the unavailable lines in Thai too, and never the counted line", () => {
    for (const locale of LOCALES) {
      const m = messagesFor(locale);
      const failed = logoStopLines(m, locale, { kind: "ai-failed" });
      expect(failed).toEqual(logoStopLines(m, locale, { kind: "unavailable" }));
      expect(failed.description).not.toBe(m.business.logoMark.counted);
      expect(failed.description).toBe("");
    }
  });

  // The time and its unit are joined by U+00A0 on both sides of the time (design C7), so they never part.
  it("says the rate limit's Bangkok time in Thai, with the unit of time", () => {
    const lines = logoStopLines(messagesFor("th"), "th", { kind: "ai-rate-limited", retryAt });
    expect(lines.title).toBe(
      "คุณใช้รอบวาดโลโก้ครบแล้วในตอนนี้ จึงยังไม่ได้วาด วาดใหม่ได้หลังเวลา\u00a014:00\u00a0น.",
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

  it("shows the hex under the brand colour's label, and not the one-colour sentence", () => {
    const frame = readyFrameOf("en", "ready");
    for (const [locale, label] of [
      ["en", "Brand colour"],
      ["th", "สีของแบรนด์"],
    ] as const) {
      const rows = logoFrameRows(messagesFor(locale), frame);
      expect(rows.find((r) => r.id === "signature")).toEqual({
        id: "signature",
        label,
        text: frame.colour,
        own: false,
        drafted: false,
      });
    }
    expect(frame.colour).toMatch(/^#[0-9A-F]{6}$/);
  });

  it("keeps the family word for a picture drawn before the frame held a hex", () => {
    const { colour, ...older } = readyFrameOf("en", "ready");
    expect(colour).toBeDefined();
    const row = logoFrameRows(messagesFor("en"), older).find((r) => r.id === "signature");
    expect(row).toMatchObject({ label: "Signature colour family" });
  });

  it("lists what the business sells after a skipped core idea, as the person's own", () => {
    const m = messagesFor("en");
    const frame = readyFrameOf("en", "skipped");
    expect(logoFrameRows(m, frame).find((r) => r.id === "offer")).toEqual({
      id: "offer",
      label: "What you offer",
      text: frame.offer,
      own: true,
      drafted: false,
    });
    expect(logoFrameRows(m, readyFrameOf("en", "ready")).map((r) => r.id)).not.toContain("offer");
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

/**
 * `drawLogoDrafts`'s answers as the view reads them (tech notes 7.1, spec row 24), one case per row of
 * the table, with the time as a number so no clock is read.
 */
describe("the draw answer of the action", () => {
  const now = Date.parse("2026-12-07T06:00:00.000Z");
  const refused = (error: string, retryAfter?: number): LogoDrawOutcome =>
    retryAfter === undefined ? { ok: false, error } : { ok: false, error, retryAfter };
  const ok = (status: "drawn" | "partial" | "failed"): LogoDrawOutcome => ({
    ok: true,
    value: { status },
  });

  it("is drawn for a round that came back whole or partial", () => {
    expect(logoDrawAnswerOf(ok("drawn"), now)).toEqual({ kind: "drawn" });
    expect(logoDrawAnswerOf(ok("partial"), now)).toEqual({ kind: "drawn" });
  });

  it("is failed for a stored round with no draft, and for a failed save, both counted", () => {
    expect(logoDrawAnswerOf(ok("failed"), now)).toEqual({ kind: "failed" });
    expect(logoDrawAnswerOf(refused("failed"), now)).toEqual({ kind: "failed" });
  });

  it("is ai-failed for a model with no price, never failed, since nothing was counted", () => {
    const answer = logoDrawAnswerOf(refused("ai-failed"), now);
    expect(answer).toEqual({ kind: "ai-failed" });
    expect(answer.kind).not.toBe("failed");
  });

  it("names the stops that a rule gave, and gives the retry time as the ISO time now plus the seconds", () => {
    expect(logoDrawAnswerOf(refused("ai-not-configured"), now)).toEqual({
      kind: "ai-not-configured",
    });
    expect(logoDrawAnswerOf(refused("ai-spend-cap"), now)).toEqual({ kind: "ai-spend-cap" });
    expect(logoDrawAnswerOf(refused("ai-rate-limited", 90), now)).toEqual({
      kind: "ai-rate-limited",
      retryAt: "2026-12-07T06:01:30.000Z",
    });
    expect(logoDrawAnswerOf(refused("unavailable"), now)).toEqual({ kind: "unavailable" });
  });

  it("is unavailable for every other refusal and for an error it does not name", () => {
    for (const error of [
      "signed-out",
      "rate-limited",
      "forbidden",
      "not-found",
      "workspace-not-found",
      "invalid-input",
      "not-configured",
      "something-new",
    ]) {
      expect(logoDrawAnswerOf(refused(error), now), error).toEqual({ kind: "unavailable" });
    }
  });

  it("never throws, and is unavailable for a retry time that is not a time", () => {
    expect(logoDrawAnswerOf(refused("ai-rate-limited", Number.NaN), now)).toEqual({
      kind: "unavailable",
    });
    expect(logoDrawAnswerOf(refused("ai-rate-limited", Number.POSITIVE_INFINITY), now)).toEqual({
      kind: "unavailable",
    });
    expect(logoDrawAnswerOf(refused("ai-rate-limited", 1e15), now)).toEqual({
      kind: "unavailable",
    });
  });
});

describe("the pick answer of the action", () => {
  it("is picked for an ok answer and failed for every other (logo-pick-1)", () => {
    expect(logoPickAnswerOf({ ok: true })).toEqual({ kind: "picked" });
    for (const error of ["signed-out", "forbidden", "invalid-input", "unavailable", "failed"]) {
      const refusal = { ok: false, error };
      expect(logoPickAnswerOf(refusal), error).toEqual({ kind: "failed" });
    }
  });
});

// ORV-368 review R2: a frame may hold drafted values, so what it says about them must hold.
describe.each(LOCALES)("a drafted value of the frame in %s", (locale) => {
  const m = messagesFor(locale);
  const render = (view: ReturnType<typeof pickedAfterColourView>) => {
    const node = view.foundation.find((n) => n.id === "logo-mark");
    if (node?.id !== "logo-mark") throw new Error("no logo mark node");
    const logo = {
      sources: sourcesOf(view),
      onDraw: async () => ({ kind: "drawn" as const }),
      onPick: async () => ({ kind: "picked" as const }),
    };
    const element = createElement(LogoMarkView, { node, logo, top: null });
    return renderToStaticMarkup(createElement(LocaleProvider, { locale, children: element }));
  };

  it("never says the colour is decided while the frame of now drafts it", () => {
    const view = pickedAfterColourView(locale);
    const drafted = {
      ...view,
      foundation: view.foundation.map((n) =>
        n.id === "logo-mark" && n.frame.status === "ready"
          ? { ...n, frame: { ...n.frame, drafts: ["color" as const] } }
          : n,
      ),
    };
    const markup = render(drafted);
    expect(markup).toContain('data-choice="draw"');
    expect(markup).not.toContain("data-colour-after");
  });

  // No family is guessed from the personality alone (ORV-363, colour-carry-2).
  it("says nothing of a colour with no competitors' colours yet (fixture N13)", () => {
    const view = nextStepView("N13", locale);
    const node = view.foundation.find((n) => n.id === "logo-mark");
    expect(
      node?.id === "logo-mark" && node.frame.status === "ready" && node.frame.madeWithout,
    ).toContain("color");
    expect(render(view)).not.toContain("data-colour-after");
  });

  it("still says it once the colour is decided", () => {
    expect(render(pickedAfterColourView(locale))).toContain("data-colour-after");
  });

  // An own colour is the brand's, competitors' colours or none, and is no draft (ORV-363 tech notes
  // sections 5 and 8), so a black and white round is offered again in it.
  it("says it for an own colour with no competitors' colours, and marks nothing drafted", () => {
    const at = "2026-11-19T04:00:00.000Z";
    const entry = (node: string, kind: string, payload: object) =>
      storedEntrySchema.parse({ id: `e-${node}`, createdAt: at, node, kind, payload });
    const saved: SavedBusiness = {
      project: { id: "p", name: "Shop", createdAt: at },
      intake: storedIntakeSchema.parse({ version: "intake-1", idea: "Coffee", value: "Fresh" }),
      positioning: {
        intakeId: "i",
        choice: {
          id: "c",
          intakeId: "i",
          createdAt: at,
          kind: "written",
          statement: "Ours",
          draftId: null,
          option: null,
        },
      },
      foundation: [
        entry("identity-frame", "given", {
          axes: { playful: 75, expressive: 25, structured: 50, warm: 100, premium: 0 },
          person: "calm neighbour",
        }),
        entry("architecture", "answered", { subBrands: false }),
        entry("name", "given", { name: "Shop" }),
        entry("core-idea", "written", { statement: "Coffee first" }),
        entry("logo-type", "answered", { appIcon: false }),
        entry("typography", "answered", { scripts: "latin" }),
        entry("color", "own", { hex: "#123ABC" }),
      ],
    };
    const now = logoFrameOf(toBusinessView(saved));
    if (now.status !== "ready") throw new Error("the frame is waiting");
    // The stored round is black on white, with no mark of a draft, as one drawn before this card.
    const blackOnWhite = {
      ...now,
      signature: null,
      madeWithout: ["color" as const],
      drafts: [],
    };
    const view = toBusinessView({
      ...saved,
      logo: { newest: roundOf(blackOnWhite), picked: null },
    });
    expect(render(view)).toContain('data-choice="draw"');
    expect(render(view)).toContain("data-colour-after");
    expect(now).toMatchObject({ colour: "#123ABC", signature: null });
    expect(logoFrameRows(m, now).filter((row) => row.drafted)).toEqual([]);
  });

  it("marks each drafted value under Drawn from, and no other", () => {
    const frame = readyFrameOf(locale, "ready");
    const marked = (drafts: NonNullable<typeof frame.drafts>) =>
      logoFrameRows(m, { ...frame, drafts })
        .filter((row) => row.drafted)
        .map((row) => row.id);
    expect(logoFrameRows(m, frame).some((row) => row.drafted)).toBe(false);
    expect(marked(["name"])).toEqual(["workingName"]);
    expect(marked(["core-idea"])).toEqual(["coreIdea"]);
    expect(marked(["logo-type"])).toEqual(["logoType"]);
    expect(marked(["color"])).toEqual(["signature"]);
    expect(marked(["typography"])).toEqual(["displayFace"]);
    expect(m.business.logoMark.frame.draft).toBe(locale === "th" ? "ร่าง" : "draft");
  });
});
