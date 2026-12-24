import { describe, expect, it } from "vitest";
import { EVERYDAY_WORDS, withoutNames } from "./without-names";

// `without-names-1` (ORV-370 tech notes section 3). A tripwire, no proof: the last block lists
// what passes. A name that is taken out leaves one space in its place.

describe("rule 1: a name on the competitors list", () => {
  it.each([
    ["a Thai name, inside a run of Thai", "ร้านกาแฟนกฮูกสามตาหอม", ["นกฮูกสามตา"], "ร้านกาแฟ หอม"],
    ["a Latin name, letter case ignored", "like cafe amazon here", ["CAFE AMAZON"], "like   here"],
    [
      "a Latin name, its spaces ignored in the text",
      "like cafeamazon here",
      ["cafe amazon"],
      "like   here",
    ],
    [
      "a Latin name, its spaces ignored in the list",
      "like cafe  amazon here",
      ["cafeamazon"],
      "like   here",
    ],
    ["a name of three characters", "the abc shop", ["abc"], "the   shop"],
    ["a name with a sign of a pattern", "a c++ class", ["c++"], "a   class"],
    ["a Latin name beside Thai letters", "ร้านmalee อร่อย", ["malee"], "ร้าน  อร่อย"],
  ])("takes out %s", (_name, text, names, expected) => {
    expect(withoutNames(text, names)).toBe(expected);
  });

  it.each([
    ["a name of two characters", "the ab shop", ["ab"]],
    ["two characters and a space", "the a b shop", ["a b"]],
    ["a Latin name inside a longer word", "the breadshop", ["bread"]],
    ["a Latin name before a digit", "the abc1 room", ["abc"]],
    ["a Latin name at the end of a longer word", "the shortbread", ["bread"]],
  ])("keeps %s", (_name, text, names) => {
    expect(withoutNames(text, names)).toBe(text);
  });
});

describe("rule 2: a word in Latin letters that holds a capital", () => {
  it.each([
    ["in the middle of an English sentence", "we love Starbucks here", "we love   here"],
    ["with a capital inside", "my iPhone case", "my   case"],
    ["all capitals", "made with IKEA parts", "made with   parts"],
    ["with an apostrophe", "like McDonald's does", "like   does"],
    ["with a digit", "near the 7Eleven door", "near the   door"],
    ["first word with two capitals", "IKEA style tables", "  style tables"],
    ["first word of a text with Thai", "Starbucks สาขาใกล้บ้าน", "  สาขาใกล้บ้าน"],
    ["inside Thai letters", "กาแฟแบบStarbucksแท้", "กาแฟแบบ แท้"],
    ["a capital with a mark", "near Éclair road", "near   road"],
  ])("takes out a word %s", (_name, text, expected) => {
    expect(withoutNames(text, [])).toBe(expected);
  });

  it.each([
    [
      "an everyday word, put in small letters",
      "the Thai BAKERY, Loft style",
      "the thai bakery, loft style",
    ],
    ["the word I", "when I bake", "when I bake"],
    ["the first word of a text with no Thai", "Fresh at your door", "Fresh at your door"],
    [
      "the first word of each sentence",
      "Daily. Come early! Why not? Stay",
      "Daily. Come early! Why not? Stay",
    ],
    ["the first word of a line, after a quote", 'one\n"Fresh" bread', 'one\n"Fresh" bread'],
    ["an everyday word that opens a sentence", "Bicycle repair", "bicycle repair"],
    ["a word in small letters", "we love starbucks", "we love starbucks"],
  ])("keeps %s", (_name, text, expected) => {
    expect(withoutNames(text, [])).toBe(expected);
  });

  it("does not make a new first word of the word after a listed name", () => {
    expect(withoutNames("Acme Somchai bread", ["acme"])).toBe("    bread");
  });
});

describe("the everyday words", () => {
  it("is this closed list: trades, styles and kitchens", () => {
    expect([...EVERYDAY_WORDS]).toEqual(
      `bakery bread cake coffee cafe café tea restaurant kitchen food noodle noodles rice bar shop
  store market clinic dental care spa massage salon hair nail nails beauty yoga pilates fitness gym
  studio school class hotel hostel resort homestay garden flower flowers florist farm organic
  handmade craft crafts pottery ceramic ceramics leather wood furniture clothing clothes fashion bag
  bags shoes jewelry candle candles soap perfume pet dog cat bicycle bike car repair laundry
  cleaning delivery online app software service design photo printing accounting
  loft minimal minimalist vintage retro modern classic cozy natural rustic industrial boho zen
  luxury premium casual simple warm
  thai japanese chinese korean italian french indian vietnamese mexican western isan lanna
  halal vegan vegetarian`.split(/\s+/),
    );
    expect(new Set(EVERYDAY_WORDS).size).toBe(EVERYDAY_WORDS.length);
  });
});

describe("two listed names, one inside the other", () => {
  it("takes the longer out first, so none of it is left", () => {
    expect(withoutNames("at doi chaang farm", ["doi chaang", "doi chaang farm"])).toBe("at  ");
  });
});

describe("what passes, by the rule's own limits", () => {
  it.each([
    ["a name in Thai letters that nobody listed", "ขนมปังแบบร้านนกฮูกสามตา"],
    ["a name in small letters", "like starbucks"],
    ["the first word of an English sentence", "Starbucks is near"],
    ["the brand's own name, an everyday word", "Loft bakery"],
  ])("%s", (_name, text) => {
    expect(withoutNames(text, []).toLowerCase()).toBe(text.toLowerCase());
  });
});
