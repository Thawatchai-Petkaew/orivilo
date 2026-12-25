import { describe, expect, it } from "vitest";
import { WELL_KNOWN } from "./well-known-names";

// The table of `without-names-1` (ORV-370 tech notes section 3): the shape its rules ask of it.
// That no ordinary word is lost to it stands in `without-names.test.ts`.

const names = WELL_KNOWN.flatMap((kind) => [...kind.names]);
/** A name as it is looked for: what the finder ignores is gone. */
const found = (name: string) => name.replace(/[\s\p{Pd}'’.&]/gu, "");
const THAI = /\p{Script=Thai}/u;
const LATIN = /\p{Script=Latin}/u;

describe("the table of well-known names", () => {
  it("holds some hundreds of names, counted in each spelling", () => {
    expect(names.length).toBeGreaterThan(200);
    expect(names.length).toBeLessThan(600);
  });

  it("stands its groups by their English word, and the names of each in code order", () => {
    const kinds = WELL_KNOWN.map((kind) => kind.en);
    expect(kinds).toEqual([...kinds].sort());
    for (const kind of WELL_KNOWN) expect(kind.names).toEqual([...kind.names].sort());
  });

  it("holds no kind twice and no name twice, also as it is looked for", () => {
    for (const list of [
      WELL_KNOWN.map((kind) => kind.en),
      WELL_KNOWN.map((kind) => kind.th),
      names.map(found),
    ]) {
      expect(list.filter((item, at) => list.indexOf(item) !== at)).toEqual([]);
    }
  });

  it("gives each kind a small English word and a Thai word", () => {
    for (const { en, th } of WELL_KNOWN) {
      expect(en).toMatch(/^[a-z]+(?: [a-z]+)*$/);
      expect(th).toMatch(/^[฀-๿]+$/u);
    }
  });

  it("writes each name in one kind of letters, Latin ones in small letters", () => {
    expect(names.filter((n) => THAI.test(n) === LATIN.test(n))).toEqual([]);
    expect(names.filter((n) => n !== n.toLowerCase() || n !== n.normalize("NFC"))).toEqual([]);
  });

  it("holds no Thai name under four characters and no name under two beside its signs", () => {
    expect(names.filter((n) => THAI.test(n) && [...found(n)].length < 4)).toEqual([]);
    // A name of two letters is found only with the sign it is written with, as "h&m".
    expect(names.filter((n) => [...found(n)].length < 3)).toEqual(["h&m", "s&p"]);
  });

  it.each(["apple", "target", "shell", "line", "ช้าง", "สิงห์"])(
    "leaves off %s, an ordinary word",
    (word) => {
      expect(names).not.toContain(word);
    },
  );
});
