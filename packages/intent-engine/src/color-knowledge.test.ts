import { describe, expect, it } from "vitest";
import { COLOR_KNOWLEDGE } from "./color-knowledge";
import { checkCorpus, freshness, knowledgeEntrySchema } from "./knowledge";

const EXPECTED_IDS = [
  "color.action-is-functional",
  "color.audit-the-category",
  "color.contrast-computed",
  "color.expressive-signature",
  "color.hue-families",
  "color.light-chroma-gamut",
  "color.premium-canvas",
  "color.roles-before-values",
  "color.semantics-separate",
  "color.warm-leans-hue",
];

describe("color knowledge", () => {
  it("entries parse and hold together", () => {
    expect(COLOR_KNOWLEDGE.map((e) => e.id).sort()).toEqual(EXPECTED_IDS);
    for (const entry of COLOR_KNOWLEDGE) {
      const round = knowledgeEntrySchema.parse(JSON.parse(JSON.stringify(entry)));
      expect(round).toEqual(entry);
      expect(entry.statement.th).toBeTruthy();
      expect(entry.statement.en).toBeTruthy();
      expect(entry.appliesTo.topics).toContain("color");
      expect(entry.appliesTo.industries).toEqual([]);
      expect(entry.status).toBe("draft");
      expect(freshness(entry, "2026-10-26")).toBe("unverified");
    }
    expect(checkCorpus(COLOR_KNOWLEDGE)).toEqual([]);
  });

  it("the two statements that order the candidates are ORV-318's (tech.md section 8.1)", () => {
    const statementOf = (id: string) => COLOR_KNOWLEDGE.find((e) => e.id === id)?.statement;
    expect(statementOf("color.warm-leans-hue")).toEqual({
      th: "ความอบอุ่น 50 ขึ้นไปเลือกตัวเลือกที่อุ่นกว่า: เขียวมะนาวก่อนฟ้าอมเขียวในกลุ่มสีสว่าง และเขียวมะนาวเป็นตัวสำรองในกลุ่มสีเข้ม ต่ำกว่า 50 ฟ้าอมเขียวมาก่อนในกลุ่มสีสว่างและเป็นตัวสำรองในกลุ่มสีเข้ม ความอบอุ่นยังเลื่อนสีกลาง: 25 ลงไปเย็น 75 ขึ้นไปอุ่น ช่วงกลางใกล้เป็นกลาง",
      en: "Warm 50 or more prefers the warmer candidate: lime over cyan in the light band, and lime as the fallback in the deep band; under 50, cyan comes first in the light band and is the fallback in the deep band. Warm also moves neutrals: 25 or less cool, 75 or more warm, near in between.",
    });
    expect(statementOf("color.expressive-signature")).toEqual({
      th: "แบรนด์ที่มีความโดดเด่น 55 ขึ้นไปใช้สีลายเซ็นสว่างและสดจัดที่รองรับตัวอักษรสีเข้ม ต่ำกว่า 55 ใช้สีลายเซ็นเข้มที่รองรับตัวอักษรสีอ่อน ม่วงแดงเป็นตัวเลือกสีเข้มเพียงตัวเดียว เมื่อม่วงแดงแออัด ตัวเลือกสีสว่างจะมาแทน เพราะความแออัดของหมวดสำคัญกว่าระดับความโดดเด่น",
      en: "Expressive 55 or more takes one light, high-chroma signature that carries ink. Under 55, a deep signature that carries paper; magenta is the one deep candidate, and when it is crowded a light candidate stands in, because the crowd outranks the band.",
    });
    expect(JSON.stringify(COLOR_KNOWLEDGE)).not.toMatch(/magenta over teal|เขียวน้ำทะเล/);
  });

  it("do and avoid items carry Thai and English", () => {
    for (const entry of COLOR_KNOWLEDGE) {
      for (const item of [...entry.do, ...entry.avoid]) {
        expect(item.th).toBeTruthy();
        expect(item.en).toBeTruthy();
      }
    }
  });

  it("contrast cites WCAG 1.4.11", () => {
    const entry = COLOR_KNOWLEDGE.find((e) => e.id === "color.contrast-computed");
    const urls = entry?.sources.map((s) => ("url" in s ? s.url : undefined));
    expect(urls?.some((u) => u?.includes("#non-text-contrast"))).toBe(true);
  });

  it("thresholds are hypotheses capped at 0.4", () => {
    for (const id of [
      "color.hue-families",
      "color.expressive-signature",
      "color.warm-leans-hue",
      "color.premium-canvas",
      "color.action-is-functional",
    ]) {
      const entry = COLOR_KNOWLEDGE.find((e) => e.id === id);
      expect(entry?.confidenceBasis).toBe("hypothesis");
      expect(entry?.confidence).toBeLessThanOrEqual(0.4);
    }
  });

  it("copy has no middot or em dash", () => {
    expect(JSON.stringify(COLOR_KNOWLEDGE)).not.toMatch(/[·—]/);
  });
});
