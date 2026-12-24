import {
  BUSINESS_FIELDS,
  type BusinessView,
  type CultureFlag,
  type OwnCheck,
  PALETTE_ROLES,
  type PaletteCheck,
  type Face,
  type FoundationNode,
} from "@orivilo/intent-engine";
import { describe, expect, it } from "vitest";
import { formatNumber } from "../i18n/format";
import { LOCALES } from "../i18n/locale";
import { fill, messagesFor } from "../i18n/messages/index";
import { ENGLISH_READ_VIEW, THAI_READ_VIEW, THAI_VIEW } from "./business-fixtures";
import {
  appIconWord,
  axisWords,
  canvasWord,
  colorReason,
  crowdedLine,
  decisionRule,
  faceBecause,
  familyWord,
  foundationStateLine,
  labelOfKey,
  licenceLine,
  listOfNodes,
  listOfWords,
  logoTypeReason,
  logoTypeWord,
  nameLengthLine,
  nextActionLine,
  nextPlaneLines,
  neutralWord,
  nodeStateLine,
  nodeTitle,
  ownCheckLines,
  provisionalLines,
  railWord,
  readingQuotes,
  scriptsWord,
  signatureOpenLine,
  styleWord,
  uncheckedLine,
  checkLines,
  cultureLine,
  failureLine,
  hexFill,
  PALETTE_GROUP_KEYS,
  paletteGroupLabel,
  phraseParts,
  rolePathsOf,
  rolesOpenCount,
  signatureGroups,
  traceLine,
  traceRuns,
} from "./business-text";
import {
  asksPersonality,
  bothCrowded,
  decided,
  cyan,
  fallback,
  logoTypeDecided,
  partly,
  typographyDecided,
  waitsForPersonality,
} from "./expression-fixtures";
import { nextStepOf, type NextStateId, PATH_NODES, pathStateOf, type PathState } from "./next-step";
import { NEXT_STATE_IDS, nextStepView, type NextFixtureId } from "./next-step-fixtures";
import { en } from "../i18n/messages/en";
import { th } from "../i18n/messages/th";

/**
 * ORV-281 design row D6 (ORV-283): the quotes a reading drew on are shown with the reading's own
 * provenance, so a model reading's quote rows say an AI model read them, as its pill card does.
 * The saved record is not touched: each span item keeps the `fromModel` the rule that located it
 * gave it.
 */
describe.each([
  ["Thai", THAI_READ_VIEW],
  ["English", ENGLISH_READ_VIEW],
])("readingQuotes, %s readings fixture", (_name, view) => {
  const readings = view.nodes.flatMap((n) => n.fields).flatMap((f) => f.readings);

  it("has readings with more than one quote to look at", () => {
    expect(readings.length).toBeGreaterThan(0);
    expect(readings.some((r) => r.spans.length > 1)).toBe(true);
  });

  it("gives every quote the reading's provenance and the span's own ids, in order", () => {
    for (const r of readings) {
      const quotes = readingQuotes(r);
      expect(quotes.map((q) => q.id)).toEqual(r.spans.map((s) => s.id));
      expect(quotes.every((q) => q.fromModel === r.item.fromModel)).toBe(true);
      expect(quotes.every((q) => q.fromModel)).toBe(true);
    }
  });

  it("leaves the record's span items as the rule made them", () => {
    for (const r of readings) {
      expect(r.spans.every((s) => !s.fromModel)).toBe(true);
    }
  });
});

/**
 * ORV-292 row 17: a drafted option's quote is labelled with the field its answer sits on. The
 * engine hands a label key; the screen turns it to the catalog line of the same name, in both
 * languages.
 */
describe("labelOfKey", () => {
  it.each([
    ["Thai", th],
    ["English", en],
  ])("gives every field label key its catalog line, %s", (_name, m) => {
    for (const field of BUSINESS_FIELDS) {
      const name = field.labelKey.slice("business.field.".length) as keyof typeof m.business.field;
      expect(labelOfKey(m, field.labelKey)).toBe(m.business.field[name]);
      expect(labelOfKey(m, field.labelKey).length).toBeGreaterThan(0);
    }
  });
});

/**
 * ORV-291 tech notes T25, spec rows 5 and 10: `business.state.waiting` and the two mark lines fill
 * `{nodes}` with the node titles joined by `Intl.ListFormat`, type `conjunction`, in the page's
 * locale. PR 1 has one node name in each line (`positioning`); the join is proven on two and three
 * names so a comma join, which only shows with more than one, goes red.
 */
describe("foundation lines", () => {
  type Personality = Extract<FoundationNode, { id: "identity-frame" }>;
  const personality = THAI_VIEW.foundation[0] as Personality;
  const given = (over: Partial<Personality>): Personality => ({ ...personality, ...over });

  it("joins the node titles with the locale's conjunction", () => {
    const en = messagesFor("en");
    const th = messagesFor("th");
    expect(listOfNodes(en, "en", ["positioning"])).toBe("Positioning");
    expect(listOfNodes(en, "en", ["positioning", "identity-frame"])).toBe(
      "Positioning and Brand personality",
    );
    expect(listOfNodes(en, "en", ["situation", "positioning", "identity-frame"])).toBe(
      "Situation, Positioning, and Brand personality",
    );
    expect(listOfNodes(th, "th", ["positioning", "identity-frame"])).toBe(
      "จุดยืนและบุคลิกของแบรนด์",
    );
    expect(listOfNodes(th, "th", ["situation", "positioning", "identity-frame"])).toBe(
      "สถานการณ์ตั้งต้น จุดยืน และบุคลิกของแบรนด์",
    );
  });

  it("fills `{nodes}` of the waiting line with what the node waits for", () => {
    expect(personality.state).toBe("waiting");
    expect(foundationStateLine(messagesFor("th"), "th", personality)).toBe("รอ จุดยืน ก่อน");
    expect(foundationStateLine(messagesFor("en"), "en", personality)).toBe("Waits for Positioning");
    const two = given({ waitingFor: ["positioning", "identity-frame"] });
    expect(foundationStateLine(messagesFor("en"), "en", two)).toBe(
      "Waits for Positioning and Brand personality",
    );
  });

  it("gives the other state lines as the catalog's own words, with no slot", () => {
    for (const locale of ["th", "en"] as const) {
      const m = messagesFor(locale);
      expect(foundationStateLine(m, locale, given({ state: "given", waitingFor: [] }))).toBe(
        m.business.state.given,
      );
      expect(foundationStateLine(m, locale, given({ state: "skipped", waitingFor: [] }))).toBe(
        m.business.state.skipped,
      );
      expect(foundationStateLine(m, locale, given({ state: "empty", waitingFor: [] }))).toBe(
        m.business.state.empty,
      );
    }
  });

  // PR 2 replaces PR 1's pin "has no line for a derived state before PR 2 gives it one".
  it("gives the derived and not-in-version states their own catalog lines (PR 2)", () => {
    for (const locale of ["th", "en"] as const) {
      const m = messagesFor(locale);
      expect(foundationStateLine(m, locale, given({ state: "derived", waitingFor: [] }))).toBe(
        m.business.state.derived,
      );
      expect(foundationStateLine(m, locale, given({ state: "notInVersion", waitingFor: [] }))).toBe(
        m.business.state.notInVersion,
      );
    }
    expect(
      foundationStateLine(messagesFor("en"), "en", given({ state: "derived", waitingFor: [] })),
    ).toBe("Worked out by a fixed rule");
    expect(
      foundationStateLine(messagesFor("th"), "th", given({ state: "derived", waitingFor: [] })),
    ).toBe("ได้จากกฎที่กำหนดไว้");
  });

  it("gives the unchecked line with its nodes, and none when there is nothing unchecked", () => {
    const unchecked = given({ state: "given", waitingFor: [], unchecked: ["positioning"] });
    expect(uncheckedLine(messagesFor("en"), "en", unchecked)).toBe(
      "Not yet checked against: Positioning",
    );
    expect(uncheckedLine(messagesFor("th"), "th", unchecked)).toBe("ยังไม่ได้ตรวจทานกับ: จุดยืน");
    const two = given({ unchecked: ["positioning", "identity-frame"] });
    expect(uncheckedLine(messagesFor("en"), "en", two)).toBe(
      "Not yet checked against: Positioning and Brand personality",
    );
    expect(uncheckedLine(messagesFor("en"), "en", given({ unchecked: [] }))).toBeNull();
  });
});

/**
 * ORV-291 tech notes T34, spec row 17 (PR 2): for a derived result `strategy.provisional` and
 * `business.marks.restsOn` resolve together, the second with its nodes joined in the page's locale.
 * Neither shows alone: no "rests on" line without the provisional line, and none for a result that
 * rests on nothing.
 */
describe("rests on", () => {
  type Architecture = Extract<FoundationNode, { id: "architecture" }>;
  const architecture = THAI_VIEW.foundation[1] as Architecture;
  const derived = (over: Partial<Architecture>): Architecture => ({
    ...architecture,
    state: "derived",
    waitingFor: [],
    ...over,
  });

  it("gives the provisional line and the rests-on line together, in each language", () => {
    const node = derived({ restsOn: ["positioning"] });
    expect(provisionalLines(messagesFor("en"), "en", node)).toEqual({
      provisional: "Provisional. This rests on a step you skipped.",
      restsOn: "Rests on: Positioning",
    });
    expect(provisionalLines(messagesFor("th"), "th", node)).toEqual({
      provisional: "ชั่วคราว เพราะอิงกับขั้นตอนที่คุณข้ามไว้",
      restsOn: "อิงกับ: จุดยืน",
    });
  });

  it("joins several nodes with the locale's conjunction", () => {
    const node = derived({ restsOn: ["situation", "positioning"] });
    expect(provisionalLines(messagesFor("en"), "en", node)?.restsOn).toBe(
      "Rests on: Situation and Positioning",
    );
    expect(provisionalLines(messagesFor("th"), "th", node)?.restsOn).toBe(
      "อิงกับ: สถานการณ์ตั้งต้นและจุดยืน",
    );
  });

  it("gives no line, neither of the two, when the node rests on nothing", () => {
    expect(provisionalLines(messagesFor("en"), "en", derived({ restsOn: [] }))).toBeNull();
  });
});

/**
 * ORV-298 PR 1, spec rows 2, 3, 5 and 8 (T21): the Colour node's lines. The reasons fill the scale
 * points and the family words of the catalog, the crowded families join through `Intl.ListFormat`
 * (type `conjunction`, the page's locale), the rule line carries the rule id as the engine gave it,
 * and the open lines of the signature name the families they quote. A reason is never filled from
 * a value the engine did not give: with no points a reason throws, so a view cannot print a guess.
 */
describe("expression lines", () => {
  type Color = Extract<FoundationNode, { id: "color" }>;
  const colorOf = (view: BusinessView) => view.foundation.find((n) => n.id === "color") as Color;
  const en = messagesFor("en");
  const th = messagesFor("th");

  it("fills the signature reason with the points and the family word, in each language", () => {
    const node = colorOf(decided("en"));
    expect(node.decisions?.signature?.value).toBe("lime");
    expect(colorReason(en, node, "signature")).toBe(
      "Bold at 4 of 5 and warm at 4 of 5 point to Lime, and Lime is not crowded among the colours you gave.",
    );
    expect(colorReason(th, node, "signature")).toBe(
      "ความโดดเด่นระดับ 4 จาก 5 และความอบอุ่นระดับ 4 จาก 5 ชี้ไปที่กลุ่มสี เขียวมะนาว และกลุ่มสีนี้ไม่ซ้ำกับสีที่คุณระบุ",
    );
  });

  it("fills the fallback reason with the preferred family and the family used", () => {
    const node = colorOf(fallback("en"));
    expect(node.decisions?.signature).toMatchObject({ value: "cyan", preferred: "lime" });
    expect(colorReason(en, node, "fallback")).toBe(
      "Bold at 4 of 5 and warm at 4 of 5 point first to Lime, which is crowded among the colours you gave, so the next candidate, Cyan, is used.",
    );
    expect(colorReason(th, node, "fallback")).toBe(
      "ความโดดเด่นระดับ 4 จาก 5 และความอบอุ่นระดับ 4 จาก 5 ชี้ไปที่กลุ่มสี เขียวมะนาว ก่อน แต่กลุ่มสีนั้นซ้ำกับสีที่คุณระบุ จึงใช้ตัวเลือกถัดไป คือ ฟ้าอมเขียว",
    );
  });

  it("fills the greys and the background with the warm and the premium points", () => {
    const node = colorOf(partly("en"));
    expect(colorReason(en, node, "neutral")).toBe("Warm at 4 of 5 sets the greys.");
    expect(colorReason(en, node, "canvas")).toBe("Premium at 4 of 5 sets the background.");
    expect(colorReason(th, node, "neutral")).toBe("ความอบอุ่นระดับ 4 จาก 5 กำหนดสีเทา");
    expect(colorReason(th, node, "canvas")).toBe("ความหรูหราระดับ 4 จาก 5 กำหนดพื้นหลัง");
    expect(neutralWord(en, "warm")).toBe("Warm greys");
    expect(canvasWord(th, "soft")).toBe("ขาวนวล มีการ์ดสีขาววางอยู่ด้านบน");
  });

  it("gives a reason only for a decision the engine made, and never prints a guess", () => {
    const open = colorOf(waitsForPersonality("en"));
    expect(open.points).toBeNull();
    expect(() => colorReason(en, open, "neutral")).toThrow();
    const noLineup = colorOf(partly("en"));
    expect(() => colorReason(en, noLineup, "signature")).toThrow();
    expect(() => colorReason(en, noLineup, "fallback")).toThrow();
  });

  it("joins the crowded families with the locale's conjunction, in the audit's order", () => {
    const node = colorOf(decided("en"));
    expect(node.crowded).toEqual(["ink", "orange", "violet"]);
    expect(crowdedLine(en, "en", node.crowded ?? [])).toBe("Near black, Orange, and Violet");
    expect(crowdedLine(th, "th", node.crowded ?? [])).toBe("เกือบดำ ส้ม และม่วง");
    expect(listOfWords("en", ["Lime", "Cyan"])).toBe("Lime and Cyan");
    expect(listOfWords("th", ["เขียว", "ฟ้า"])).toBe("เขียวและฟ้า");
    expect(listOfWords("en", ["Lime"])).toBe("Lime");
  });

  it("says none when no family is crowded, and knows every family word", () => {
    expect(crowdedLine(en, "en", [])).toBe("None");
    expect(crowdedLine(th, "th", [])).toBe("ไม่มี");
    expect(familyWord(en, "magenta")).toBe("Magenta");
    expect(familyWord(th, "paper")).toBe("เกือบขาว");
  });

  it("gives the rule line the rule id as it is", () => {
    expect(decisionRule(en, "color.neutral.warm")).toBe("Rule: color.neutral.warm");
    expect(decisionRule(th, "color.signature.cyan-warm-fallback")).toBe(
      "กฎ: color.signature.cyan-warm-fallback",
    );
  });

  it("gives the signature's open line, the lineup wait or both families quoted", () => {
    const waits = colorOf(partly("en"));
    expect(waits.signatureOpen).toEqual({ why: "waitsForLineup" });
    expect(signatureOpenLine(en, waits.signatureOpen)).toBe(
      "The signature colour waits for your competitors' colours.",
    );
    const both = colorOf(bothCrowded("en"));
    expect(signatureOpenLine(en, both.signatureOpen)).toBe(
      "Both candidate families for this personality, Lime and Cyan, are crowded among the colours you gave, so no signature colour is chosen.",
    );
    expect(signatureOpenLine(th, both.signatureOpen)).toBe(
      "กลุ่มสีตัวเลือกทั้งสองของบุคลิกนี้ คือ เขียวมะนาว และ ฟ้าอมเขียว ซ้ำกับสีที่คุณระบุ จึงยังไม่เลือกสีประจำแบรนด์",
    );
    expect(signatureOpenLine(en, null)).toBeNull();
  });

  it("titles the Colour node from the catalog, and gives its partly and needs-answer state lines", () => {
    const node = colorOf(partly("en"));
    expect(node.state).toBe("partly");
    expect(nodeTitle(en, "color")).toBe("Colour");
    expect(nodeTitle(th, "color")).toBe("สี");
    expect(foundationStateLine(en, "en", node)).toBe("Partly worked out by fixed rules");
    expect(foundationStateLine(th, "th", node)).toBe("ได้จากกฎที่กำหนดไว้บางส่วน");
    const asks = colorOf(asksPersonality("en"));
    expect(asks.state).toBe("needsAnswer");
    expect(foundationStateLine(th, "th", asks)).toBe("รอคำตอบของคุณ");
  });
});

/**
 * ORV-298 PR 2 (`typography-node-1`): the words of the Typography view come from the catalog keys
 * they name, the family and licence names pass through as written in both languages.
 */
describe("Typography words", () => {
  const en = messagesFor("en");
  const th = messagesFor("th");
  const facesOf = (view: BusinessView) => {
    const node = view.foundation.find((n) => n.id === "typography");
    if (node?.id !== "typography" || node.faces === null) throw new Error("no faces");
    return node.faces;
  };

  it("names the three scripts answers from their own catalog keys", () => {
    expect(scriptsWord(en, "thai-latin")).toBe("Thai and Latin");
    expect(scriptsWord(en, "thai")).toBe("Thai only");
    expect(scriptsWord(en, "latin")).toBe("Latin only");
    expect(scriptsWord(th, "thai-latin")).toBe("อักษรไทยและอักษรละติน");
    expect(scriptsWord(th, "thai")).toBe(th.business.typography.scripts.thai);
    expect(scriptsWord(th, "latin")).toBe(th.business.typography.scripts.latin);
  });

  it("gives each family its style, its licence as written and, for a Thai family, its reason", () => {
    const { reading, display } = facesOf(typographyDecided("en", "thai-latin"));
    const [sarabun, inter] = reading;
    const [anuphan] = display;
    expect(sarabun?.family).toBe("Sarabun");
    expect(styleWord(en, sarabun?.style ?? "looped")).toBe("Thai, looped");
    expect(styleWord(en, anuphan?.style ?? "looped")).toBe("Thai, loopless");
    expect(styleWord(en, inter?.style ?? "looped")).toBe("Latin, sans serif");
    expect(faceBecause(en, sarabun as Face)).toBe(en.business.typography.because.reading);
    expect(faceBecause(en, anuphan as Face)).toBe(en.business.typography.because.display);
    expect(faceBecause(en, inter as Face)).toBeNull();
    for (const face of [sarabun, inter, anuphan]) {
      const licence = (face as NonNullable<typeof face>).licence;
      expect(licence).not.toBe("");
      expect(licenceLine(en, face as Face)).toBe(`Licence: ${licence}`);
      expect(licenceLine(th, face as Face)).toBe(
        th.business.typography.licence.replace("{licence}", licence),
      );
    }
  });
});

/**
 * ORV-298 PR 3 (`logo-type-1`): the words of the Logo type view come from the catalog keys they
 * name. The name length line splits at the person's name, which is never filled into the template
 * or parsed: a name that spells a slot stays literal.
 */
describe("Logo type words", () => {
  const en = messagesFor("en");
  const th = messagesFor("th");
  const outcomeOf = (view: BusinessView) => {
    const node = view.foundation.find((n) => n.id === "logo-type");
    if (node?.id !== "logo-type" || node.decision === null) throw new Error("no decision");
    return node.decision;
  };

  it("names the two logo types and the three reasons from their own catalog keys", () => {
    expect(logoTypeWord(en, "wordmark")).toBe("Wordmark: the name itself is the logo");
    expect(logoTypeWord(en, "symbol-plus-name")).toBe("Symbol plus name");
    expect(logoTypeWord(th, "wordmark")).toBe(th.business.logoType.wordmark);
    expect(logoTypeWord(th, "symbol-plus-name")).toBe(th.business.logoType.symbolPlusName);
    expect(logoTypeReason(en, "longName")).toBe(en.business.logoType.because.longName);
    expect(logoTypeReason(en, "appIcon")).toBe(en.business.logoType.because.appIcon);
    expect(logoTypeReason(th, "wordmark")).toBe(th.business.logoType.because.wordmark);
    expect(logoTypeReason(th, "book")).toBe(
      "ระบบเลือกแบบนี้ให้ก่อน เพราะ Brand Book และไอคอนแอปต้องใช้สัญลักษณ์ คุณเปลี่ยนเป็นชื่ออย่างเดียวได้",
    );
    expect(logoTypeReason(en, "book")).toBe(
      "Chosen for you, because the Brand Book and an app icon need a symbol. You can change it to the name alone.",
    );
    expect(
      new Set(["longName", "appIcon", "wordmark"].map((r) => logoTypeReason(en, r as never))),
    ).toHaveProperty("size", 3);
  });

  it("names the two answers of the app icon question", () => {
    expect(appIconWord(en, true)).toBe("Yes, it needs one");
    expect(appIconWord(en, false)).toBe("No, the name is enough");
    expect(appIconWord(th, true)).toBe(th.business.logoType.appIcon.yes);
    expect(appIconWord(th, false)).toBe(th.business.logoType.appIcon.no);
  });

  it("splits the name length line at the name and fills the length and the bound", () => {
    const outcome = outcomeOf(logoTypeDecided("en", false));
    const { before, after } = nameLengthLine(en, outcome);
    expect(before + outcome.name + after).toBe(
      "Your working name ORIVILO has 7 characters; more than 12 counts as long.",
    );
    const thai = nameLengthLine(th, outcome);
    expect(thai.before + outcome.name + thai.after).toBe(
      "ชื่อใช้งาน ORIVILO มี 7 ตัวอักษร เกิน 12 ตัวนับว่ายาว",
    );
  });

  it("never fills a slot the name itself spells", () => {
    const outcome = { ...outcomeOf(logoTypeDecided("en", false)), name: "{max}{n}{name}" };
    const { before, after } = nameLengthLine(en, outcome);
    expect(before.includes("{")).toBe(false);
    expect(after.includes("{")).toBe(false);
    expect(before + outcome.name + after).toContain("Your working name {max}{n}{name} has 7");
  });
});

/**
 * ORV-302 (A2): the guidebook item holds the same keys the board's nodes hold but is not a node, so
 * the three line helpers take only the fields they read. A bare object with that one field gives the
 * same line as a whole node, and a field that is empty gives no line.
 */
describe("lines of a guidebook item", () => {
  const en = messagesFor("en");
  const th = messagesFor("th");

  it("gives the provisional pair from `restsOn` alone", () => {
    expect(provisionalLines(en, "en", { restsOn: ["positioning"] })).toEqual({
      provisional: "Provisional. This rests on a step you skipped.",
      restsOn: "Rests on: Positioning",
    });
    expect(provisionalLines(th, "th", { restsOn: [] })).toBeNull();
  });

  it("gives the unchecked line from `unchecked` alone", () => {
    expect(uncheckedLine(th, "th", { unchecked: ["positioning"] })).toBe(
      "ยังไม่ได้ตรวจทานกับ: จุดยืน",
    );
    expect(uncheckedLine(en, "en", { unchecked: [] })).toBeNull();
  });

  it("gives a colour reason from `points` and `decisions` alone", () => {
    const node = (view: BusinessView) =>
      view.foundation.find((n) => n.id === "color") as Extract<FoundationNode, { id: "color" }>;
    const whole = node(decided("en"));
    const bare = { points: whole.points, decisions: whole.decisions };
    expect(colorReason(en, bare, "neutral")).toBe(colorReason(en, whole, "neutral"));
    expect(colorReason(en, bare, "neutral")).toBe("Warm at 4 of 5 sets the greys.");
    expect(() => colorReason(en, { points: null, decisions: null }, "neutral")).toThrow(
      "colorReason: no decision to explain",
    );
  });
});

/**
 * ORV-320 (design A4, A9, A10, A13, A17 to A19; parent rules `colour-swatch-1`, `palette-board-1`):
 * the helpers that turn the colour node's roles and checks into what the view draws. Every set of
 * roles below is the engine's own, read from the row 12 fixture project, so a change in the palette
 * reaches these tests; the samples that are not the engine's are labelled.
 */
describe("the palette helpers", () => {
  type ColorNode = Extract<FoundationNode, { id: "color" }>;
  const nodeOf = (view: BusinessView) => view.foundation.find((n) => n.id === "color") as ColorNode;
  const row12 = nodeOf(decided("en"));
  const roles = row12.roles;

  describe("hexFill (colour-swatch-1: a fill only for ^#[0-9A-F]{6}$)", () => {
    it("gives the value of a hex the engine writes", () => {
      expect(hexFill("#4A6108")).toBe("#4A6108");
      expect(hexFill("#000000")).toBe("#000000");
      expect(hexFill("#FFFFFF")).toBe("#FFFFFF");
    });

    // One failing sample per clause of the pattern: the start, the hash, the upper case, the
    // digit set, the length from below and from above, and the end.
    it.each([
      ["transparent", "the one value the engine gives that is not a hex"],
      ["#4a6108", "lower case"],
      ["#4A610", "five digits"],
      ["#4A61088", "seven digits"],
      [" #4A6108", "a space before"],
      ["#4A6108 ", "a space after"],
      ["#4A6108\n", "a newline after"],
      ["4A6108", "no hash"],
      ["#4A610G", "a letter outside A to F"],
      ["#4A6108; background: url(x)", "a declaration after the hex"],
      ["red", "a colour name"],
      ["", "empty"],
    ])("gives no fill for %j (%s)", (value) => {
      expect(hexFill(value)).toBeNull();
    });
  });

  describe("rolePathsOf", () => {
    it("lists the roles a decision sets in PALETTE_ROLES order, by the role's first decision", () => {
      expect(rolePathsOf(roles, "signature")).toHaveLength(15);
      expect(rolePathsOf(roles, "neutral")).toHaveLength(19);
      expect(rolePathsOf(roles, "canvas")).toEqual(["surface.canvas"]);
      expect(rolePathsOf(roles, "signature")[0]).toBe("brand.signature");
      // Every role belongs to exactly one list.
      expect(
        rolePathsOf(roles, "signature").length +
          rolePathsOf(roles, "neutral").length +
          rolePathsOf(roles, "canvas").length,
      ).toBe(Object.keys(roles).length);
    });

    it("keeps PALETTE_ROLES order whatever order the record was built in", () => {
      const reversed = Object.fromEntries(Object.entries(roles).reverse());
      expect(rolePathsOf(reversed, "neutral")).toEqual(rolePathsOf(roles, "neutral"));
    });

    it("lists nothing for a decision with no role", () => {
      expect(rolePathsOf({}, "signature")).toEqual([]);
    });
  });

  describe("signatureGroups (A18, W8)", () => {
    it("derives the six groups of row 12 by the first path segment, with the signature colour left out", () => {
      const groups = signatureGroups(roles);
      expect(groups.map((g) => [g.segment, g.paths.length])).toEqual([
        ["brand", 2],
        ["text", 4],
        ["action", 4],
        ["selection", 2],
        ["surface", 1],
        ["focus", 1],
      ]);
      expect(groups.flatMap((g) => g.paths)).not.toContain("brand.signature");
      expect(groups[1]?.paths).toEqual([
        "text.brand",
        "text.link",
        "text.link-hover",
        "text.on-action",
      ]);
    });

    it("moves with the data: a cyan signature has the same six groups, from its own values", () => {
      const cyanRoles = nodeOf(cyan("en")).roles;
      expect(signatureGroups(cyanRoles).map((g) => g.segment)).toEqual([...PALETTE_GROUP_KEYS]);
    });

    it("skips a role the palette does not hold and a role another decision set", () => {
      const sample = {
        "brand.signature": roles["brand.signature"],
        "brand.ink": roles["brand.ink"],
        "text.link": roles["text.link"],
        // A neutral role is never a signature group.
        "text.primary": roles["text.primary"],
      } as ColorNode["roles"];
      expect(signatureGroups(sample)).toEqual([
        { segment: "brand", paths: ["brand.ink"] },
        { segment: "text", paths: ["text.link"] },
      ]);
    });

    it("has no group while no signature role is present", () => {
      expect(signatureGroups({})).toEqual([]);
    });

    it("orders groups by the first path of each, whatever order the record holds", () => {
      const reversed = Object.fromEntries(Object.entries(roles).reverse());
      expect(signatureGroups(reversed).map((g) => g.segment)).toEqual([...PALETTE_GROUP_KEYS]);
    });
  });

  describe("the six group labels, the one list (A18)", () => {
    it("is the engine's six first segments, in the order they first appear", () => {
      expect([...PALETTE_GROUP_KEYS]).toEqual([
        "brand",
        "text",
        "action",
        "selection",
        "surface",
        "focus",
      ]);
    });

    it.each(LOCALES)(
      "%s: every first segment of row 12's signature roles has a label key",
      (locale) => {
        const m = messagesFor(locale);
        expect(Object.keys(m.business.color.palette.group)).toEqual([...PALETTE_GROUP_KEYS]);
        for (const group of signatureGroups(roles)) {
          expect(paletteGroupLabel(m, group.segment)).toBe(
            m.business.color.palette.group[group.segment as (typeof PALETTE_GROUP_KEYS)[number]],
          );
        }
      },
    );

    it("fails on a segment with no label instead of showing a raw key", () => {
      expect(() => paletteGroupLabel(messagesFor("en"), "icon")).toThrow(
        'paletteGroupLabel: no label for the group "icon"',
      );
      expect(() => paletteGroupLabel(messagesFor("th"), "toString")).toThrow();
    });
  });

  describe("traceRuns (A13)", () => {
    it("states the trace once per run of one decision with the same rules and reasons", () => {
      const signature = traceRuns(roles, "signature");
      expect(signature.map((run) => run.paths.length)).toEqual([10, 5]);
      expect(signature[1]?.paths).toEqual([
        "action.primary",
        "action.primary-hover",
        "action.primary-press",
        "action.primary-disabled",
        "focus.ring",
      ]);
      expect(signature[1]?.because).toContain("color.action-is-functional");
      expect(signature[0]?.because).not.toContain("color.action-is-functional");
      expect(traceRuns(roles, "neutral").map((run) => run.paths.length)).toEqual([19]);
      expect(traceRuns(roles, "canvas").map((run) => run.paths)).toEqual([["surface.canvas"]]);
    });

    it("gives each run the rules and reasons of its roles, as the engine holds them", () => {
      for (const key of ["signature", "neutral", "canvas"] as const) {
        for (const run of traceRuns(roles, key)) {
          for (const path of run.paths) {
            expect(roles[path]?.rules).toEqual(run.rules);
            expect(roles[path]?.because).toEqual(run.because);
          }
        }
      }
    });

    it("splits two roles that differ only in their reasons, and only in their rules", () => {
      const a = roles["brand.ink"] as NonNullable<(typeof roles)[string]>;
      const sample = {
        "brand.signature": a,
        "brand.ink": { ...a, because: [...a.because, "extra.reason"] },
        "brand.dot-small": { ...a, rules: [...a.rules, "extra.rule"] },
      } as ColorNode["roles"];
      expect(traceRuns(sample, "signature").map((run) => run.paths)).toEqual([
        ["brand.signature"],
        ["brand.ink"],
        ["brand.dot-small"],
      ]);
    });

    it("runs in the order the first role of each appears", () => {
      const a = roles["brand.ink"] as NonNullable<(typeof roles)[string]>;
      const sample = {
        "brand.signature": { ...a, because: ["z"] },
        "brand.ink": { ...a, because: ["a"] },
        "brand.dot-small": { ...a, because: ["z"] },
      } as ColorNode["roles"];
      expect(traceRuns(sample, "signature").map((run) => run.paths)).toEqual([
        ["brand.signature", "brand.dot-small"],
        ["brand.ink"],
      ]);
    });

    it.each(LOCALES)("%s: the trace line joins ids with a comma in both languages", (locale) => {
      const m = messagesFor(locale);
      const run = { rules: ["a.one", "b.two"], because: ["x.y"], paths: ["brand.ink"] };
      const line = traceLine(m, run);
      expect(line).toContain("a.one, b.two");
      expect(line).toContain("x.y");
      expect(line).not.toContain("{");
    });
  });

  describe("rolesOpenCount (A14)", () => {
    it("is the roles the palette lacks: 15 for the greys and the background alone, none for a whole palette", () => {
      const neutralOnly = Object.fromEntries(
        Object.entries(roles).filter(([, role]) => role.decisions[0] !== "signature"),
      );
      expect(rolesOpenCount(neutralOnly)).toBe(15);
      expect(rolesOpenCount(roles)).toBe(0);
      expect(rolesOpenCount({})).toBe(PALETTE_ROLES.length);
    });
  });

  describe("checkLines (A10)", () => {
    const check = (over: Partial<PaletteCheck> & Pick<PaletteCheck, "id">): PaletteCheck => ({
      result: "pass",
      judged: 0,
      failures: [],
      ...over,
    });

    it.each(LOCALES)(
      "%s: names every check with the catalog's line, E7 and E8 with their count",
      (locale) => {
        const m = messagesFor(locale);
        const c = m.business.color.checks;
        expect(checkLines(m, locale, check({ id: "E1" })).name).toBe(c.E1);
        expect(checkLines(m, locale, check({ id: "E2" })).name).toBe(c.E2);
        expect(checkLines(m, locale, check({ id: "E3" })).name).toBe(c.E3);
        expect(checkLines(m, locale, check({ id: "E4" })).name).toBe(c.E4);
        expect(checkLines(m, locale, check({ id: "E5" })).name).toBe(c.E5);
        expect(checkLines(m, locale, check({ id: "E7", judged: 1234 })).name).toBe(
          c.E7.replace("{judged}", "1,234"),
        );
        expect(checkLines(m, locale, check({ id: "E8", judged: 48 })).name).toBe(
          c.E8.replace("{judged}", "48"),
        );
      },
    );

    it("says why a check did not run, by the check: no signature for E1 and E5, no pair for E7 and E8", () => {
      const m = messagesFor("en");
      const notRun = (id: PaletteCheck["id"]) =>
        checkLines(m, "en", check({ id, result: "not-run" })).notRun;
      expect(notRun("E1")).toBe("Not run: there is no signature colour yet");
      expect(notRun("E5")).toBe("Not run: there is no signature colour yet");
      expect(notRun("E7")).toBe("Not run: there is no colour pair to compare yet");
      expect(notRun("E8")).toBe("Not run: there is no colour pair to compare yet");
      expect(checkLines(m, "en", check({ id: "E7" })).notRun).toBeNull();
      expect(checkLines(m, "en", check({ id: "E7", result: "fail" })).notRun).toBeNull();
    });

    it("refuses a not-run reason it was not given, instead of guessing one", () => {
      expect(() =>
        checkLines(messagesFor("en"), "en", check({ id: "E3", result: "not-run" })),
      ).toThrow("checkLines: E3 has no not-run reason");
    });

    it("carries the result and one line per failure, in order", () => {
      const m = messagesFor("en");
      const lines = checkLines(
        m,
        "en",
        check({
          id: "E1",
          result: "fail",
          failures: [
            { family: "violet", entries: 3 },
            { family: "orange", entries: 2 },
          ],
        }),
      );
      expect(lines.result).toBe("fail");
      expect(lines.failures).toEqual([
        "Violet: 3 of the competitors you gave use it.",
        "Orange: 2 of the competitors you gave use it.",
      ]);
    });
  });

  describe("ownCheckLines (ORV-321, design B2 and B4)", () => {
    const crowd: OwnCheck = { id: "crowd", result: "fail", family: "violet", entries: 3 };
    const text: OwnCheck = {
      id: "text",
      result: "pass",
      ink: "light",
      inkHex: "#FFFFFF",
      ratio: 7.289,
      floor: 4.5,
    };
    const page = (mode: "light" | "dark", ratio: number, result: "pass" | "fail"): OwnCheck => ({
      id: "page",
      mode,
      result,
      canvasHex: "#16151D",
      ratio,
      floor: 3,
    });

    it.each(LOCALES)(
      "%s: a text check names its ink and its ratio in the catalog's format",
      (locale) => {
        const m = messagesFor(locale);
        const lines = ownCheckLines(m, locale, text);
        expect(lines.name).toBe(
          fill(m.business.color.own.check.text, {
            ink: m.business.color.own.ink.light,
            ratio: formatNumber(7.289, locale),
          }),
        );
        expect(lines.name).toContain("7.289");
        expect(lines.result).toBe("pass");
        expect(lines.notRun).toBeNull();
        expect(lines.failures).toEqual([]);
        const dark = ownCheckLines(m, locale, {
          ...text,
          ink: "dark",
          inkHex: "#16151D",
        } as OwnCheck);
        expect(dark.name).toContain(m.business.color.own.ink.dark);
      },
    );

    it.each(LOCALES)("%s: a page check names its mode and its ratio, once per mode", (locale) => {
      const m = messagesFor(locale);
      const light = ownCheckLines(m, locale, page("light", 6.611, "pass"));
      const dark = ownCheckLines(m, locale, page("dark", 2.486, "fail"));
      expect(light.name).toContain(m.business.color.palette.light);
      expect(light.name).toContain("6.611");
      expect(dark.name).toContain(m.business.color.palette.dark);
      expect(dark.name).toContain("2.486");
      expect(dark.result).toBe("fail");
      expect(dark.failures).toEqual([]);
    });

    it("a page check that did not run has no ratio: its name stops at the colon, and it says why", () => {
      for (const locale of LOCALES) {
        const m = messagesFor(locale);
        const lines = ownCheckLines(m, locale, {
          id: "page",
          mode: "light",
          result: "not-run",
          why: "noCanvas",
        });
        expect(lines.name).not.toMatch(/[{}:]/);
        expect(lines.name).toContain(m.business.color.palette.light);
        expect(lines.notRun).toBe(
          fill(m.business.color.checks.notRun, { why: m.business.color.own.notRunNoCanvas }),
        );
        expect(lines.result).toBe("not-run");
      }
      expect(
        ownCheckLines(messagesFor("en"), "en", {
          id: "page",
          mode: "dark",
          result: "not-run",
          why: "noCanvas",
        }).name,
      ).toBe("Stands out from the background, Dark");
    });

    it("a crowd check says how many competitors use the family, only when it failed; not run says why", () => {
      const en = messagesFor("en");
      const th = messagesFor("th");
      expect(ownCheckLines(en, "en", crowd).failures).toEqual([
        "Violet: 3 of the competitors you gave use it.",
      ]);
      expect(ownCheckLines(th, "th", crowd).failures).toEqual([
        fill(th.business.color.fail.crowded, {
          family: th.business.color.family.violet,
          entries: "3",
        }),
      ]);
      expect(ownCheckLines(en, "en", { ...crowd, result: "pass", entries: 1 }).failures).toEqual(
        [],
      );
      const notRun = ownCheckLines(en, "en", { id: "crowd", result: "not-run", why: "noLineup" });
      expect(notRun.notRun).toBe("Not run: no competitors given yet");
      expect(notRun.name).toBe(en.business.color.own.check.crowd);
      expect(notRun.failures).toEqual([]);
    });

    it("the feedback check is its own line, with no failure line", () => {
      const m = messagesFor("en");
      const lines = ownCheckLines(m, "en", { id: "feedback", result: "fail", family: "red" });
      expect(lines.name).toBe(m.business.color.own.check.feedback);
      expect(lines.failures).toEqual([]);
    });

    it("refuses a check id the catalog does not hold, instead of showing a raw key", () => {
      expect(() =>
        ownCheckLines(messagesFor("en"), "en", {
          id: "contrast",
          result: "pass",
        } as unknown as OwnCheck),
      ).toThrow('ownCheckName: no own check "contrast"');
      expect(() =>
        ownCheckLines(messagesFor("th"), "th", {
          id: "toString",
          result: "pass",
        } as unknown as OwnCheck),
      ).toThrow("ownCheckName");
    });

    it("refuses a not-run reason the catalog does not hold", () => {
      expect(() =>
        ownCheckLines(messagesFor("en"), "en", {
          id: "crowd",
          result: "not-run",
          why: "noPalette",
        } as unknown as OwnCheck),
      ).toThrow("ownLine");
    });
  });

  describe("cultureLine (ORV-321, color-culture-1)", () => {
    it.each(LOCALES)("%s: each flag gives its own catalog line", (locale) => {
      const m = messagesFor(locale);
      expect(cultureLine(m, "culture.yellow")).toBe(m.business.color.culture.yellow);
      expect(cultureLine(m, "culture.political")).toBe(m.business.color.culture.political);
      expect(cultureLine(m, "culture.yellow")).not.toBe(cultureLine(m, "culture.political"));
    });

    it("refuses a flag the catalog does not hold, and the source line is no flag", () => {
      const m = messagesFor("en");
      expect(() => cultureLine(m, "culture.religious" as CultureFlag)).toThrow(
        'cultureLine: no culture line for "culture.religious"',
      );
      expect(() => cultureLine(m, "culture.source" as CultureFlag)).toThrow("cultureLine");
      expect(() => cultureLine(m, "culture.toString" as CultureFlag)).toThrow("cultureLine");
    });
  });

  describe("failureLine, one sample of each kind a failed check names", () => {
    const en = messagesFor("en");
    const th = messagesFor("th");

    it("crowded: the family word and the count", () => {
      expect(failureLine(en, "en", { family: "violet", entries: 3 })).toBe(
        "Violet: 3 of the competitors you gave use it.",
      );
      expect(failureLine(th, "th", { family: "violet", entries: 3 })).toBe(
        "ม่วง: คู่แข่งที่คุณระบุใช้กลุ่มสีนี้ 3 ราย",
      );
    });

    it("order, trace, open and open role", () => {
      expect(failureLine(en, "en", { first: "A", second: "B" })).toBe(
        "The same input in another order gave a different result (A, B).",
      );
      expect(failureLine(en, "en", { item: "text.link" })).toBe(
        "text.link has no rule or no reason.",
      );
      expect(failureLine(en, "en", { key: "signature" })).toBe(
        "Signature colour family is not decided, yet a colour was filled in.",
      );
      expect(failureLine(en, "en", { key: "canvas", role: "surface.canvas" })).toBe(
        "Background is not decided, yet surface.canvas has a colour.",
      );
    });

    it("feedback: the mode word, the hex and the family word", () => {
      expect(failureLine(en, "en", { mode: "dark", hex: "#4A6108", family: "green" })).toBe(
        "Dark: #4A6108 is in the Green family, which the warning, error, success and info colours use.",
      );
      expect(failureLine(th, "th", { mode: "light", hex: "#4A6108", family: "green" })).toContain(
        "โหมดสว่าง: #4A6108 อยู่ในกลุ่มสีเขียว",
      );
    });

    it("pair: both roles, the mode, both hexes, the ratio cut to two places and the floor", () => {
      const pair = {
        fg: "text.secondary",
        bg: "surface.canvas",
        mode: "light" as const,
        fgHex: "#9A99A3",
        bgHex: "#F4F4F4",
        ratio: 2.5596,
        floor: 4.5,
      };
      expect(failureLine(en, "en", pair)).toBe(
        "text.secondary on surface.canvas, Light: #9A99A3 on #F4F4F4 gives 2.55 to 1, needs 4.5.",
      );
      expect(failureLine(th, "th", { ...pair, mode: "dark" })).toBe(
        "text.secondary บน surface.canvas โหมดมืด: #9A99A3 บน #F4F4F4 ได้ 2.55 ต่อ 1 ต้องได้ 4.5",
      );
    });

    it("never rounds a failing ratio up to its floor", () => {
      const pair = {
        fg: "a",
        bg: "b",
        mode: "light" as const,
        fgHex: "#000000",
        bgHex: "#FFFFFF",
        floor: 4.5,
      };
      expect(failureLine(en, "en", { ...pair, ratio: 4.4999 })).toContain("gives 4.49 to 1");
      expect(failureLine(en, "en", { ...pair, ratio: 2.3 })).toContain("gives 2.3 to 1");
      expect(failureLine(en, "en", { ...pair, ratio: 3 })).toContain("gives 3 to 1");
    });
  });
});

/**
 * ORV-320 sign-off F1, design A20: the parts a Thai line breaks between. One pass over the string's
 * space-separated tokens: (a) a ratio, (b) a count with its unit and the plain word before it,
 * (c) a short Thai lead word with the part after it. The text is never changed.
 */
describe("phraseParts (A20)", () => {
  const colour = (locale: (typeof LOCALES)[number]) => messagesFor(locale).business.color;
  /** Each string the three blocks and the two check names show, filled with the fixtures' counts. */
  const samples = (locale: (typeof LOCALES)[number]): Record<string, string> => {
    const c = colour(locale);
    const n = (value: number) => formatNumber(value, locale);
    return {
      "thin, 2": fill(c.lineupThin, { count: n(2) }),
      "thin, 3": fill(c.lineupThin, { count: n(3) }),
      curated: c.palette.curated,
      "roles open": fill(c.palette.signatureRolesOpen, { count: n(15) }),
      E7: fill(c.checks.E7, { judged: n(58) }),
      E8: fill(c.checks.E8, { judged: n(12) }),
      "E7, 1,234": fill(c.checks.E7, { judged: n(1234) }),
    };
  };

  it.each(LOCALES)(
    "%s: the parts joined with single spaces are the string, none empty",
    (locale) => {
      for (const [name, text] of Object.entries(samples(locale))) {
        const parts = phraseParts(text);
        expect(parts.join(" "), name).toBe(text);
        expect(
          parts.every((part) => part !== ""),
          name,
        ).toBe(true);
      }
    },
  );

  describe("(a) a ratio is one part: a number token, any one token, a token that starts with a digit", () => {
    it("keeps '4.5 ต่อ 1:' and '3 ต่อ 1:' whole, apart from the words around them", () => {
      expect(phraseParts(samples("th")["E7"] as string)).toEqual([
        "ตัวอักษรต่างจากพื้นตั้งแต่",
        "4.5 ต่อ 1:",
        "ตรวจ 58 ครั้ง",
        "ทั้งโหมดสว่างและโหมดมืด",
      ]);
      expect(phraseParts(samples("th")["E8"] as string)).toEqual([
        "ขอบและรูปทรงต่างจากพื้นตั้งแต่",
        "3 ต่อ 1:",
        "ตรวจ 12 ครั้ง",
        "ทั้งโหมดสว่างและโหมดมืด",
      ]);
    });

    it("keeps '4.5 to 1' whole in English", () => {
      expect(phraseParts(samples("en")["E7"] as string)).toEqual([
        "Text",
        "contrast",
        "of",
        "4.5 to 1",
        "or",
        "more:",
        "58 checks",
        "in",
        "light",
        "and",
        "dark",
      ]);
    });

    it("takes a number token with a decimal point or a thousands comma", () => {
      expect(phraseParts("ผลลัพธ์ 1,234.5 ต่อ 1 พอดี")).toEqual([
        "ผลลัพธ์",
        "1,234.5 ต่อ 1",
        "พอดี",
      ]);
    });

    it("needs a digit at the start of the third token", () => {
      expect(phraseParts("ผลลัพธ์ 4.5 ต่อ x ผลลัพธ์")).toEqual(["ผลลัพธ์ 4.5 ต่อ", "x", "ผลลัพธ์"]);
    });

    it("is read before a count, so '2 ต่อ 3 ราย' is a ratio and not a count", () => {
      expect(phraseParts("ผลลัพธ์ 2 ต่อ 3 ราย")).toEqual(["ผลลัพธ์", "2 ต่อ 3", "ราย"]);
    });
  });

  describe("(b) a count takes the token after it and the one plain word before it", () => {
    it("holds 'ตรวจ 58 ครั้ง' and the count of the thin line with its unit", () => {
      expect(phraseParts(samples("th")["thin, 2"] as string)).toEqual([
        "คุณระบุคู่แข่ง 2 ราย",
        "ถ้าน้อยกว่า 3 ราย",
        "การตรวจสีซ้ำมีข้อมูลน้อย",
        "ควรอ่านสีประจำแบรนด์อย่างระวัง",
        "ตัวเลข 3 เป็นค่าที่",
        "ORIVILO",
        "ตั้งไว้ใช้งาน",
        "ยังไม่ได้ทดสอบ",
      ]);
      expect(phraseParts(samples("th")["roles open"] as string)).toContain(
        "สี 15 รายการที่ขึ้นกับสีประจำแบรนด์",
      );
    });

    it("holds the English count with its unit and the word before it", () => {
      expect(phraseParts(samples("en")["thin, 2"] as string).slice(0, 5)).toEqual([
        "You",
        "gave 2 competitors.",
        "With",
        "fewer",
        "than 3 the",
      ]);
      expect(phraseParts(samples("en")["roles open"] as string).slice(0, 2)).toEqual([
        "The 15 colours",
        "that",
      ]);
    });

    it("takes a thousands comma into the count", () => {
      expect(phraseParts(samples("th")["E7, 1,234"] as string)).toContain("ตรวจ 1,234 ครั้ง");
    });

    it("does not join a word that ends in punctuation ('more:' may break from its count)", () => {
      expect(phraseParts("or more: 32 checks")).toEqual(["or", "more:", "32 checks"]);
      expect(phraseParts("ผล: 3 ราย")).toEqual(["ผล:", "3 ราย"]);
      expect(phraseParts("with care, 3 ราย")).toEqual(["with", "care,", "3 ราย"]);
    });

    it("looks only at the end of the word before: an inner apostrophe still joins", () => {
      expect(phraseParts("is ORIVILO's 3 ราย")).toEqual(["is", "ORIVILO's 3 ราย"]);
    });

    it("does not join a part that is not one plain word, such as a ratio", () => {
      expect(phraseParts("ผลลัพธ์ 4.5 ต่อ 1 58 ครั้ง")).toEqual([
        "ผลลัพธ์",
        "4.5 ต่อ 1",
        "58 ครั้ง",
      ]);
    });

    it("leaves a number that ends the string on its own", () => {
      expect(phraseParts("ทั้งหมด 5")).toEqual(["ทั้งหมด", "5"]);
    });
  });

  describe("(c) a lead of one to four Thai characters joins the part after it", () => {
    it("holds 'เช่น ปุ่มและลิงก์' in the roles-open line", () => {
      expect(phraseParts(samples("th")["roles open"] as string)).toEqual([
        "สี 15 รายการที่ขึ้นกับสีประจำแบรนด์",
        "เช่น ปุ่มและลิงก์",
        "ยังรอสีประจำแบรนด์",
      ]);
    });

    it("joins at one character, at four and not at five", () => {
      expect(phraseParts("ก ปุ่มและลิงก์")).toEqual(["ก ปุ่มและลิงก์"]);
      expect(phraseParts("เช่น ปุ่มและลิงก์")).toEqual(["เช่น ปุ่มและลิงก์"]);
      expect(phraseParts("แต่ละ ปุ่มและลิงก์")).toEqual(["แต่ละ", "ปุ่มและลิงก์"]);
    });

    it("joins nothing at the end of the string", () => {
      expect(phraseParts("ปุ่มและลิงก์ เช่น")).toEqual(["ปุ่มและลิงก์", "เช่น"]);
    });

    it("is for Thai script only: a short Latin word stands alone", () => {
      expect(phraseParts("ok ปุ่มและลิงก์")).toEqual(["ok", "ปุ่มและลิงก์"]);
      expect(phraseParts("Three is ORIVILO's working guess, not a tested number.")).toEqual([
        "Three",
        "is",
        "ORIVILO's",
        "working",
        "guess,",
        "not",
        "a",
        "tested",
        "number.",
      ]);
    });

    it("is one token: a part that already joined a lead is not a lead itself", () => {
      expect(phraseParts("เช่น ปุ่ม ลิงก์และอื่นๆ")).toEqual(["เช่น ปุ่ม", "ลิงก์และอื่นๆ"]);
    });
  });

  it.each(LOCALES)(
    "%s: the strings the parts held before keep them (second colour, six group labels, E1 to E5)",
    (locale) => {
      const m = messagesFor(locale);
      const checks = m.business.color.checks;
      const strings = [
        m.business.color.palette.secondColour,
        ...PALETTE_GROUP_KEYS.map((key) => paletteGroupLabel(m, key)),
        checks.E1,
        checks.E2,
        checks.E3,
        checks.E4,
        checks.E5,
      ];
      const before = (text: string) => text.match(/\d+(?:\.\d+)?\s\S+\s\d+\S*|\S+/g) ?? [];
      for (const text of strings) expect(phraseParts(text), text).toEqual(before(text));
    },
  );

  describe("the Thai culture cautions (ORV-321 B7): the parts the design lists", () => {
    const culture = () => messagesFor("th").business.color.culture;
    const yellow = [
      "ในไทย",
      "สีเหลืองมักถูกเชื่อมโยง",
      "กับสถาบันพระมหากษัตริย์",
      "บางคนอาจมองแบรนด์ของคุณ",
      "ในแง่นี้",
      "นี่เป็นข้อควรพิจารณา",
      "ไม่ใช่ข้อห้าม",
    ];
    const political = [
      "ในไทย",
      "สีแดงหรือสีเหลือง",
      "ที่ใช้เพียงสีเดียว",
      "เป็นสัญลักษณ์ของกลุ่มการเมือง",
      "ตั้งแต่ปี 2548 เป็นต้นมา",
      "บางคนอาจมองแบรนด์ของคุณ",
      "ในแง่นี้",
      "นี่เป็นข้อควรพิจารณา",
      "ไม่ใช่ข้อห้าม",
    ];
    const source = [
      "ที่มา:",
      "บันทึกค้นคว้าของ",
      "ORIVILO",
      "เรื่องสีในวัฒนธรรมไทย",
      "(K-0040)",
      "ความมั่นใจ 0.7 มาจากสองแหล่ง",
      "คือรายงานข่าวหนึ่งชิ้น",
      "และบทความอธิบายหนึ่งชิ้น",
    ];

    it("culture.yellow gives 7 parts, culture.political 9 and culture.source 8", () => {
      expect(phraseParts(culture().yellow)).toEqual(yellow);
      expect(phraseParts(culture().political)).toEqual(political);
      expect(phraseParts(culture().source)).toEqual(source);
    });

    it("keeps the word of respect whole, the year with its noun and the count with its noun", () => {
      const holds = (text: string, needle: string) =>
        phraseParts(text).filter((part) => part.includes(needle));
      expect(holds(culture().yellow, "พระมหากษัตริย์")).toEqual(["กับสถาบันพระมหากษัตริย์"]);
      expect(holds(culture().political, "2548")).toEqual(["ตั้งแต่ปี 2548 เป็นต้นมา"]);
      expect(holds(culture().source, "0.7")).toEqual(["ความมั่นใจ 0.7 มาจากสองแหล่ง"]);
    });

    it("holds no character that is not a plain space between the parts", () => {
      for (const text of [culture().yellow, culture().political, culture().source]) {
        expect(text).not.toMatch(/[\u200B-\u200D\u2060\uFEFF\u00A0]/);
      }
    });
  });
});

/**
 * ORV-338 design C12 (sign-off F2 to F4): `phraseParts` splits on ASCII white space only, so a U+00A0
 * written in a catalog string keeps its two words in one part and the browser never breaks a line
 * there. The five characters of the set (space, tab, newline, carriage return, form feed) each split;
 * the no-break space, the vertical tab and the wide spaces do not.
 */
describe("phraseParts splits on ASCII white space only (C12)", () => {
  const nb = String.fromCharCode(0xa0);
  const colour = (locale: (typeof LOCALES)[number]) => messagesFor(locale).business.color;

  it("keeps a no-break space inside its part", () => {
    expect(phraseParts(`a${nb}b c`)).toEqual([`a${nb}b`, "c"]);
  });

  it.each([
    ["a space", " "],
    ["a tab", "\t"],
    ["a line feed", "\n"],
    ["a carriage return", "\r"],
    ["a form feed", "\f"],
  ])("splits at %s", (_name, mark) => {
    expect(phraseParts(`one${mark}two`)).toEqual(["one", "two"]);
    expect(phraseParts(`one${mark}${mark}two`)).toEqual(["one", "two"]);
  });

  it.each([
    ["a vertical tab", String.fromCharCode(0x0b)],
    ["an em space", String.fromCharCode(0x2003)],
    ["an ideographic space", String.fromCharCode(0x3000)],
  ])("does not split at %s", (_name, mark) => {
    expect(phraseParts(`one${mark}two`)).toEqual([`one${mark}two`]);
  });

  it("th: the part holding ORIVILO also holds the word after it, in hint, rule and givenByYou", () => {
    const c = colour("th");
    for (const [name, text] of [
      ["image.hint", c.image.hint],
      ["image.rule", c.image.rule],
      ["givenByYou", c.givenByYou],
    ] as const) {
      const holding = phraseParts(text).filter((part) => part.includes("ORIVILO"));
      expect(holding, name).toHaveLength(1);
      expect(holding[0], name).toMatch(new RegExp(`ORIVILO${nb}\\p{Script=Thai}+`, "u"));
    }
  });

  it("th: byRule keeps โดย with AI, and English keeps by with AI", () => {
    expect(phraseParts(messagesFor("th").business.label.byRule)).toContain(
      `ไม่ได้ตัดสินโดย${nb}AI`,
    );
    expect(phraseParts(messagesFor("en").business.label.byRule).at(-1)).toBe(`by${nb}AI.`);
  });

  it("th: the filled proposal holds the share with its words in one part", () => {
    const line = fill(colour("th").image.proposal, {
      hex: "#00C8E0",
      family: "ฟ้าอมเขียว",
      share: "53%",
    });
    expect(phraseParts(line)).toEqual([
      "สีที่วัดได้จากภาพ:",
      "#00C8E0",
      "กลุ่มสีฟ้าอมเขียว",
      `กินพื้นที่${nb}53%${nb}ของภาพ`,
    ]);
  });

  it("en: the filled proposal holds the share with the word after it", () => {
    const line = fill(colour("en").image.proposal, {
      hex: "#00C8E0",
      family: "cyan",
      share: "53%",
    });
    expect(phraseParts(line)).toContain(`53%${nb}of`);
  });
});

// ----- ORV-346 PR 1: the words of the next step (design 3.3, 3.2 and 4; spec rows 2, 10 to 13, 24) -----

/** The action's words per state, as `next-action-1` names them in each language. */
const ACTION_WORDS: Record<Extract<NextStateId, `N${number}`>, { en: string; th: string }> = {
  N1: { en: "Draft options from my answers", th: "ร่างตัวเลือกจากคำตอบของฉัน" },
  N2: { en: "Write my own", th: "เขียนเอง" },
  N3: { en: "Pick one of the drafted options", th: "เลือกหนึ่งข้อจากที่ร่างไว้" },
  N4: { en: "Describe the personality", th: "บอกบุคลิกของแบรนด์" },
  N5: {
    en: "Does this brand sit above or below other brands?",
    th: "แบรนด์นี้อยู่เหนือหรืออยู่ใต้แบรนด์อื่นหรือไม่",
  },
  N6: { en: "Give a working name", th: "ตั้งชื่อใช้งาน" },
  N7: { en: "Write my own", th: "เขียนเอง" },
  N8: {
    en: "Will your brand need a small square mark on its own, for example an app icon or a profile picture?",
    th: messagesFor("th").business.question.appIcon,
  },
  N9: { en: "Draw four logo drafts", th: "วาดภาพร่างโลโก้สี่แบบ" },
  N10: { en: "Pick one of the logo drafts", th: "เลือกภาพร่างโลโก้หนึ่งแบบ" },
  N11: { en: "Draw four more drafts", th: "วาดภาพร่างใหม่อีกสี่แบบ" },
  N12: { en: "Describe the personality", th: "บอกบุคลิกของแบรนด์" },
  N13: { en: "Give competitors' colours", th: "ระบุสีของคู่แข่ง" },
  N14: {
    en: "Which scripts will your brand write in?",
    th: messagesFor("th").business.question.scripts,
  },
};

describe.each(LOCALES)("next step words, %s", (locale) => {
  const m = messagesFor(locale);
  const stepOf = (id: NextFixtureId) => nextStepOf(nextStepView(id, locale));

  it.each(NEXT_STATE_IDS.filter((id) => id.startsWith("N")))(
    "%s: the action line is the words next-action-1 names, and the plane names the node",
    (id) => {
      const step = stepOf(id);
      if (step.kind !== "next") throw new Error(`${id} gave no step`);
      expect(nextActionLine(m, step)).toBe(ACTION_WORDS[step.state][locale]);
      expect(nextPlaneLines(m, locale, step, nextStepView(id, locale))).toEqual({
        eyebrow: m.business.next.title,
        headline: nodeTitle(m, step.node),
        line: ACTION_WORDS[step.state][locale],
        reason: id === "N12" ? m.business.color.needsPersonality : null,
      });
    },
  );

  it("N1 reads the owner's case word for word (spec row 1)", () => {
    const step = stepOf("N1");
    if (step.kind !== "next") throw new Error("no step");
    expect(nextPlaneLines(m, locale, step, nextStepView("N1", locale))).toMatchObject({
      eyebrow: locale === "th" ? "ขั้นต่อไป" : "Next step",
      headline: locale === "th" ? "จุดยืน" : "Positioning",
      line: locale === "th" ? "ร่างตัวเลือกจากคำตอบของฉัน" : "Draft options from my answers",
    });
    expect(fill(m.business.next.open, { node: nodeTitle(m, step.node) })).toBe(
      locale === "th" ? "ไปที่จุดยืน" : "Open Positioning",
    );
  });

  it("D1 reads the done title over the done line, with no eyebrow and no node", () => {
    expect(nextPlaneLines(m, locale, stepOf("D1"), nextStepView("D1", locale))).toEqual({
      eyebrow: null,
      headline: locale === "th" ? "ครบทุกขั้นแล้ว" : "Every step is done",
      line: locale === "th" ? "ดูทั้งหมดได้ในคู่มือแบรนด์" : "See it all in your brand guidebook.",
      reason: null,
    });
  });

  it("D2 counts the skipped nodes in the title", () => {
    expect(nextPlaneLines(m, locale, stepOf("D2"), nextStepView("D2", locale))).toEqual({
      eyebrow: null,
      headline:
        locale === "th"
          ? "ครบทุกขั้นแล้ว ข้ามไว้ 1 ขั้น"
          : "Every step is done or skipped (1 skipped)",
      line:
        locale === "th"
          ? "เปิดคู่มือแบรนด์ได้เลย ขั้นที่ข้ามไว้กลับมาทำเมื่อไรก็ได้"
          : "Open your brand guidebook now, or come back to a skipped step any time.",
      reason: null,
    });
  });

  it("X1 names Brand architecture and the node's own reason (spec row 12)", () => {
    expect(nextPlaneLines(m, locale, stepOf("X1"), nextStepView("X1", locale))).toEqual({
      eyebrow: null,
      headline:
        locale === "th"
          ? "เวอร์ชันนี้ไปต่อจากโครงสร้างแบรนด์ไม่ได้"
          : "This version cannot go on from Brand architecture.",
      line: m.business.architecture.notInVersion,
      reason: null,
    });
  });

  it("X1's Thai reason holds one zero width space, after the first phrase, and the visible words are the spec's (design row X1)", () => {
    const thai = th.business.architecture.notInVersion;
    expect(thai.split("\u200b")).toEqual([
      "แบรนด์ที่อยู่เหนือหรือใต้แบรนด์อื่น",
      "ต้องศึกษาโครงสร้างแบรนด์ ซึ่งเวอร์ชันนี้ยังไม่ได้ทำ",
    ]);
    // Without the space the words are the spec's.
    expect(thai.replace("\u200b", "")).toBe(
      "แบรนด์ที่อยู่เหนือหรือใต้แบรนด์อื่นต้องศึกษาโครงสร้างแบรนด์ ซึ่งเวอร์ชันนี้ยังไม่ได้ทำ",
    );
    // English is unchanged and holds none.
    expect(en.business.architecture.notInVersion).not.toContain("\u200b");
  });

  it("X2 names Colour and its own reason", () => {
    expect(nextPlaneLines(m, locale, stepOf("X2"), nextStepView("X2", locale))).toEqual({
      eyebrow: null,
      headline: fill(m.business.next.stopped, { node: nodeTitle(m, "color") }),
      line: m.business.color.notDecided,
      reason: null,
    });
  });

  it("X3 shows the state line of the node it stops on", () => {
    const view = nextStepView("D1", locale);
    const stuck = {
      ...view,
      foundation: view.foundation.map((n) =>
        n.id === "typography" ? { ...n, state: "needsAnswer" as const, controls: [] } : n,
      ),
    } as BusinessView;
    const step = nextStepOf(stuck);
    expect(nextPlaneLines(m, locale, step, stuck)).toMatchObject({
      headline: fill(m.business.next.stopped, { node: nodeTitle(m, "typography") }),
      line: m.business.state.needsAnswer,
    });
  });

  it("X3 on Positioning shows the state line its card shows", () => {
    const view = nextStepView("D1", locale);
    const stuck = {
      ...view,
      positioning: { ...view.positioning, gate: "awaiting-choice", controls: [] },
    } as BusinessView;
    const step = nextStepOf(stuck);
    expect(step).toMatchObject({ state: "X3", node: "positioning" });
    const card = stuck.nodes.find((n) => n.id === "positioning");
    if (card === undefined) throw new Error("no positioning node");
    expect(nextPlaneLines(m, locale, step, stuck).line).toBe(m.business.state[card.state]);
  });

  it("the plane lines hold no middot and no em dash and no unfilled placeholder", () => {
    for (const id of NEXT_STATE_IDS) {
      const lines = nextPlaneLines(m, locale, stepOf(id), nextStepView(id, locale));
      for (const text of [lines.eyebrow, lines.headline, lines.line, lines.reason]) {
        expect(text ?? "").not.toMatch(/[\u00b7\u2014{}]/);
      }
    }
  });
});

describe.each(LOCALES)("railWord, %s (spec row 24)", (locale) => {
  const m = messagesFor(locale);
  const WORDS: Record<PathState, { en: string; th: string }> = {
    next: { en: "Next step", th: "ขั้นต่อไป" },
    done: { en: "Done", th: "เสร็จแล้ว" },
    waiting: { en: "Waiting", th: "รอขั้นก่อนหน้า" },
    skipped: { en: "Skipped for now", th: "ข้ามไว้ก่อน" },
    stopped: { en: "Stops here", th: "หยุดที่นี่" },
    open: { en: "Not done yet", th: "ยังไม่ได้ทำ" },
  };

  it.each(Object.keys(WORDS) as PathState[])("%s", (state) => {
    expect(railWord(m, state)).toBe(WORDS[state][locale]);
  });

  it("gives the nine rows of N4 their words, in path order", () => {
    const view = nextStepView("N4", locale);
    const step = nextStepOf(view);
    expect(PATH_NODES.map((node) => railWord(m, pathStateOf(view, step, node)))).toEqual(
      (["done", "next", "open", ...Array(6).fill("waiting")] as PathState[]).map(
        (s) => WORDS[s][locale],
      ),
    );
  });
});

// ----- the catalog's words for PR 1, as the spec's Strings table gives them (ORV-346) -----

const STRINGS: Array<[string, (m: ReturnType<typeof messagesFor>) => string, string, string]> = [
  [
    "business.board.lede",
    (m) => m.business.board.lede,
    "Built from what you told us. Each step builds on the ones before it.",
    "สร้างจากสิ่งที่คุณเล่า แต่ละขั้นต่อยอดจากขั้นก่อนหน้า",
  ],
  ["business.next.title", (m) => m.business.next.title, "Next step", "ขั้นต่อไป"],
  ["business.next.open", (m) => m.business.next.open, "Open {node}", "ไปที่{node}"],
  [
    "business.next.pickOption",
    (m) => m.business.next.pickOption,
    "Pick one of the drafted options",
    "เลือกหนึ่งข้อจากที่ร่างไว้",
  ],
  [
    "business.next.pickDraft",
    (m) => m.business.next.pickDraft,
    "Pick one of the logo drafts",
    "เลือกภาพร่างโลโก้หนึ่งแบบ",
  ],
  [
    "business.next.byRule",
    (m) => m.business.next.byRule,
    "Picked by fixed rules from your board, not by AI.",
    "เลือกขั้นนี้ตามกฎที่ตั้งไว้จากสิ่งที่อยู่บนกระดาน ไม่ได้ใช้ AI",
  ],
  [
    "business.next.doneTitle",
    (m) => m.business.next.doneTitle,
    "Every step is done",
    "ครบทุกขั้นแล้ว",
  ],
  [
    "business.next.done",
    (m) => m.business.next.done,
    "See it all in your brand guidebook.",
    "ดูทั้งหมดได้ในคู่มือแบรนด์",
  ],
  [
    "business.next.doneSkippedTitle",
    (m) => m.business.next.doneSkippedTitle,
    "Every step is done or skipped ({count} skipped)",
    "ครบทุกขั้นแล้ว ข้ามไว้ {count} ขั้น",
  ],
  [
    "business.next.doneSkipped",
    (m) => m.business.next.doneSkipped,
    "Open your brand guidebook now, or come back to a skipped step any time.",
    "เปิดคู่มือแบรนด์ได้เลย ขั้นที่ข้ามไว้กลับมาทำเมื่อไรก็ได้",
  ],
  [
    "business.next.stopped",
    (m) => m.business.next.stopped,
    "This version cannot go on from {node}.",
    "เวอร์ชันนี้ไปต่อจาก{node}ไม่ได้",
  ],
  [
    "business.next.path",
    (m) => m.business.next.path,
    "Your path to the guidebook",
    "ทางสู่คู่มือแบรนด์",
  ],
  ["business.next.rail.done", (m) => m.business.next.rail.done, "Done", "เสร็จแล้ว"],
  ["business.next.rail.waiting", (m) => m.business.next.rail.waiting, "Waiting", "รอขั้นก่อนหน้า"],
  ["business.next.rail.stopped", (m) => m.business.next.rail.stopped, "Stops here", "หยุดที่นี่"],
  ["business.next.rail.open", (m) => m.business.next.rail.open, "Not done yet", "ยังไม่ได้ทำ"],
  // PR 2 (ORV-355 rows 6 and 7).
  ["business.next.inView", (m) => m.business.next.inView, "Next step: {node}", "ขั้นต่อไป: {node}"],
  [
    "business.state.fromAnswers",
    (m) => m.business.state.fromAnswers,
    "From your answers",
    "จากคำตอบของคุณ",
  ],
];

describe("the PR 1 words of the spec's Strings table (ORV-346)", () => {
  it.each(STRINGS)("%s in English and in Thai", (_key, read, english, thai) => {
    expect(read(messagesFor("en"))).toBe(english);
    expect(read(messagesFor("th"))).toBe(thai);
  });
});

// ----- the lead nodes' word (ORV-355 row 7, open question 2 of ORV-346) -----

describe.each(LOCALES)("nodeStateLine, %s (ORV-355 row 7)", (locale) => {
  const m = messagesFor(locale);
  const LEAD = ["situation", "business-core", "audience", "competitive-frame"] as const;

  it.each(LEAD)("%s reads From your answers where it was Not confirmed yet", (id) => {
    expect(nodeStateLine(m, id, "proposed")).toBe(m.business.state.fromAnswers);
    expect(nodeStateLine(m, id, "proposed")).not.toBe(m.business.state.proposed);
  });

  it.each(LEAD)("%s keeps Skipped for now and Nothing given yet", (id) => {
    expect(nodeStateLine(m, id, "skipped")).toBe(m.business.state.skipped);
    expect(nodeStateLine(m, id, "empty")).toBe(m.business.state.empty);
  });

  it("Positioning keeps Not confirmed yet", () => {
    expect(nodeStateLine(m, "positioning", "proposed")).toBe(m.business.state.proposed);
  });
});

describe("axis-words-1 (ORV-362 row 2)", () => {
  const words = (locale: "th" | "en") =>
    ([1, 2, 3, 4, 5] as const).map((n) => axisWords(messagesFor(locale), "expressive", n));

  it("reads the five points in Thai", () => {
    expect(words("th")).toEqual([
      "เรียบนิ่ง",
      "ค่อนไปทาง เรียบนิ่ง",
      "อยู่กลางระหว่าง เรียบนิ่ง กับ โดดเด่น",
      "ค่อนไปทาง โดดเด่น",
      "โดดเด่น",
    ]);
  });

  it("reads the five points in English", () => {
    expect(words("en")).toEqual([
      "Quiet",
      "Leans towards quiet",
      "Halfway from quiet to bold",
      "Leans towards bold",
      "Bold",
    ]);
  });

  it("keeps an end that holds 'and' readable, and a bare end its capital", () => {
    const m = messagesFor("en");
    expect(axisWords(m, "structured", 1)).toBe("Free and loose");
    expect(axisWords(m, "structured", 3)).toBe(
      "Halfway from free and loose to orderly and precise",
    );
  });
});
