import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PhraseText } from "./PhraseText";

// ORV-376 design 2.1: a Thai line ends between two phrases first. Mock words.
const html = (text: string, most?: number) =>
  renderToStaticMarkup(createElement(PhraseText, { text, most }));
const nowrap = (phrase: string) => `<span class="whitespace-nowrap">${phrase}</span>`;
const box = (phrase: string) =>
  `<span class="inline-block max-w-full text-balance">${phrase}</span>`;

describe("PhraseText", () => {
  const four = "กาแฟ";

  it("keeps a phrase of so many letters on one line", () => {
    expect(html(four, 4)).toBe(nowrap(four));
    expect(html(four, 5)).toBe(nowrap(four));
  });
  it("lets a phrase of one letter more break as it will", () => {
    expect(html(four, 3)).toBe(four);
  });
  it("counts letters as read, a mark with its consonant", () => {
    expect(html("ที่นี่", 2)).toBe(nowrap("ที่นี่"));
  });
  it("gives each phrase its own box with no number", () => {
    expect(html("กาแฟ หอม")).toBe(`${box("กาแฟ")} ${box("หอม")}`);
  });
  it("leaves Latin text as it is", () => {
    expect(html("We fix it", 30)).toBe("We fix it");
    expect(html("We fix it")).toBe("We fix it");
  });
  it("takes a text with no space as one phrase", () => {
    expect(html("กาแฟคั่วเองทุกเช้า")).toBe(box("กาแฟคั่วเองทุกเช้า"));
  });
  it("keeps a line break between two phrases", () => {
    expect(html("กาแฟ\nหอม", 30)).toBe(`${nowrap("กาแฟ")}\n${nowrap("หอม")}`);
  });
  it("ends no phrase before a repeat sign", () => {
    expect(html("ดี ๆ ครับ")).toBe(`${box("ดี ๆ")} ${box("ครับ")}`);
  });
  it("draws markup as text", () => {
    expect(html('<img src="x">')).toBe("&lt;img src=&quot;x&quot;&gt;");
  });
});
