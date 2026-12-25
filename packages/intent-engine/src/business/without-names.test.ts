import { describe, expect, it } from "vitest";
import { WELL_KNOWN } from "./well-known-names";
import { withoutNames } from "./without-names";

// `without-names-1` (ORV-370 tech notes section 3). A tripwire, no proof: the last block lists
// what passes. A competitor's name leaves one space in its place; a well-known name of our table
// leaves the plain word for its kind.

describe("a name on the competitors list", () => {
  it.each([
    ["a Thai name, inside a run of Thai", "ร้านกาแฟนกฮูกสามตาหอม", ["นกฮูกสามตา"], "ร้านกาแฟ หอม"],
    ["a Latin name, letter case ignored", "like Acme Roast here", ["ACME ROAST"], "like   here"],
    ["a name whose spaces the text lacks", "like acmeroast here", ["acme roast"], "like   here"],
    ["a name whose spaces the list lacks", "like acme  roast here", ["acmeroast"], "like   here"],
    ["a name with a hyphen in the text", "like acme-roast here", ["acme roast"], "like   here"],
    ["a name with an apostrophe in the list", "like malees here", ["Malee's"], "like   here"],
    ["a name with stops in the text", "like a.b.c. here", ["abc"], "like  . here"],
    ["a name with a sign & in the list", "like acme roast here", ["acme & roast"], "like   here"],
    ["a name of two letters and a sign, as written", "like S & P here", ["S&P"], "like   here"],
    ["a name of three characters", "the abc shop", ["abc"], "the   shop"],
    ["a name with a sign of a pattern", "a c++ class", ["c++"], "a   class"],
    ["a Latin name beside Thai letters", "ร้านmalee อร่อย", ["malee"], "ร้าน  อร่อย"],
    ["a name split by a zero width space", "แบบนกฮูก\u200bสามตา", ["นกฮูกสามตา"], "แบบ "],
    ["a listed name that holds a zero width space", "แบบนกฮูกสามตา", ["นกฮูก\u200bสามตา"], "แบบ "],
    ["a name split by a soft hyphen", "like mal\u00adee here", ["malee"], "like   here"],
    ["a listed name that holds a soft hyphen", "like malee here", ["mal\u00adee"], "like   here"],
    ["a name split by a control character", "แบบนกฮูก\u0007สามตา", ["นกฮูกสามตา"], "แบบ "],
    ["a name typed with two เ for แ", "แบบเเก้วสามตา", ["แก้วสามตา"], "แบบ "],
    ["a name listed with two เ for แ", "แบบแก้วสามตา", ["เเก้วสามตา"], "แบบ "],
    ["a name typed with ํ and า for ำ", "แบบบ้านคํามา", ["บ้านคำมา"], "แบบ "],
    [
      "the longer of two names first",
      "at doi chaang farm",
      ["doi chaang", "doi chaang farm"],
      "at  ",
    ],
    ["a name of digits after a name of the table", "nike 100 shop", ["100"], "sports shoes   shop"],
    ["a name that our table holds too", "like starbucks", ["Starbucks"], "like  "],
  ])("takes out %s", (_name, text, names, expected) => {
    expect(withoutNames(text, names)).toBe(expected);
  });

  it.each([
    ["a name of two characters", "the ab shop", ["ab"]],
    ["two characters and a space", "the a b shop", ["a b"]],
    ["two letters and a sign, without the sign", "the sp shop", ["s&p"]],
    ["a Latin name inside a longer word", "the breadshop", ["bread"]],
    ["a Latin name before a digit", "the abc1 room", ["abc"]],
    ["a Latin name at the end of a longer word", "the shortbread", ["bread"]],
    ["a name of signs alone", "the ... shop", ["..."]],
  ])("keeps %s", (_name, text, names) => {
    expect(withoutNames(text, names)).toBe(text);
  });
});

describe("a well-known name of our table", () => {
  it.each([
    ["ซ่อม iPhone", "ซ่อม smartphone"],
    ["อะไหล่โตโยต้า", "อะไหล่รถยนต์"],
    ["เสื้อผ้าแบบ Zara", "เสื้อผ้าแบบ fashion"],
    ["ร้านเสื้อผ้าแบบ H&M", "ร้านเสื้อผ้าแบบ fashion"],
    ["clothes like H & M", "clothes like fashion"],
    ["next to 7-Eleven", "next to convenience store"],
    ["next to 7 eleven", "next to convenience store"],
    ["WE LOVE STARBUCKS HERE", "we love coffee shop here"],
    ["กาแฟแบบStarbucksแท้", "กาแฟแบบcoffee shopแท้"],
    ["เบอร์เกอร์แบบ McDonald’s", "เบอร์เกอร์แบบ restaurant"],
    ["a case for my iPhone 15", "a case for my smartphone 15"],
    ["โต โยต้า มือสอง", "รถยนต์ มือสอง"],
    ["ร้านแบบคาเฟ่อเมซอน", "ร้านแบบร้านกาแฟ"],
    ["ขายเเฟนต้า", "ขายเครื่องดื่ม"],
    ["like Cafe\nAmazon", "like coffee shop"],
    ["รองเท้า Nike และอาดิดาส", "รองเท้า sports shoes และรองเท้ากีฬา"],
  ])("%s", (text, expected) => {
    expect(withoutNames(text, [])).toBe(expected);
  });

  const inLetters = (thai: boolean) =>
    WELL_KNOWN.map((kind) => {
      const name = kind.names.find((n) => /\p{Script=Thai}/u.test(n) === thai);
      return [kind.en, name, thai ? kind.th : kind.en] as const;
    }).filter((row): row is readonly [string, string, string] => row[1] !== undefined);

  it.each(inLetters(false))("gives the English word of %s for %s", (_kind, name, word) => {
    expect(withoutNames(`ขาย ${name}`, [])).toBe(`ขาย ${word}`);
  });

  it.each(inLetters(true))("gives the Thai word of %s for %s", (_kind, name, word) => {
    expect(withoutNames(`ขาย ${name}`, [])).toBe(`ขาย ${word}`);
  });

  it("finds every name of the table, in the letters it is written in", () => {
    const missed = WELL_KNOWN.flatMap((kind) =>
      kind.names.filter((name) => {
        const word = /\p{Script=Thai}/u.test(name) ? kind.th : kind.en;
        return withoutNames(name, []) !== word;
      }),
    );
    expect(missed).toEqual([]);
  });

  it("is found as whole words only in Latin letters", () => {
    for (const text of ["nikes", "unikey", "sony2", "the zarathustra club", "iphonecase"]) {
      expect(withoutNames(text, [])).toBe(text);
    }
  });
});

describe("Latin letters go in small letters, in every value", () => {
  it.each([
    ["Handmade Jackets for Women", "handmade jackets for women"],
    ["WEDDING PHOTOGRAPHY", "wedding photography"],
    ["ขาย Kombucha", "ขาย kombucha"],
    ["Ice Cream and Cakes", "ice cream and cakes"],
    ["Same Day Courier for Small Shops", "same day courier for small shops"],
    ["ÉCLAIR", "éclair"],
  ])("%s", (text, expected) => {
    expect(withoutNames(text, [])).toBe(expected);
  });
});

describe("runs of spaces and new lines", () => {
  it("become one before a name is looked for", () => {
    expect(withoutNames("one\n\n  two \t three", [])).toBe("one two three");
  });

  it("a soft hyphen splits no word", () => {
    expect(withoutNames("hand\u00admade", [])).toBe("handmade");
  });
});

describe("no ordinary word is lost", () => {
  it.each(
    `apple target shell line amazon mango orange boots coach next gap lotus puma vans converse canon
swatch subway sprite dove mini jaguar jeep grab zoom ford sharp dell crocs omega marvel frozen
lays dominos photoshop canvas guess supreme fossil diesel central true leo chang singha mac beats
galaxy messenger bolt tinder discord telegram pandora citizen triumph`.split(/\s+/),
  )("keeps the English word %s", (word) => {
    expect(withoutNames(word, [])).toBe(word);
  });

  it.each(
    `ออนไลน์ ไลน์ ช้าง สิงห์ เกียร์ เกียรติ คาสิโน บันได มินิโซฟา แคนวาส อ็อกซ์ฟอร์ด บาร์บีคิว แฟนตาซี
ช้อปปิ้ง คลีนิก แมคโคร โอเมก้า อินทนิล ชาวดอย พันธุ์ไทย โลตัส อเมซอน ชินจัง วันพีซ เอาดีทางนี้ ซิลิโคน
กระเป๋า รองเท้า เสื้อผ้า กาแฟ ขนมปัง เบเกอรี่ ร้านอาหาร เครื่องดื่ม ก๋วยเตี๋ยว ชาอู่หลง ครัวคุณยาย
จักรยาน มอเตอร์ไซค์ รถยนต์ อะไหล่ ซ่อมแซม เครื่องสำอาง สกินแคร์ เครื่องประดับ นาฬิกา ของเล่น ตุ๊กตา
การ์ตูน ภาพยนตร์ ศิลปิน แฟชั่น คอมพิวเตอร์ โทรศัพท์ สมาร์ทโฟน แอปพลิเคชัน เฟอร์นิเจอร์ ดอกไม้ ต้นไม้
สตูดิโอ ถ่ายภาพ งานแต่งงาน บัญชี ทำความสะอาด ซักอบรีด นวดแผนไทย สัตว์เลี้ยง โรงแรม โฮมสเตย์`.split(
      /\s+/,
    ),
  )("keeps the Thai word %s", (word) => {
    expect(withoutNames(word, [])).toBe(word);
  });
});

describe("the time grows with the length of the answer alone", () => {
  it.each([
    ["new lines", `ab${"\n".repeat(1996)}x`],
    ["spaces between the letters of a name", "s t a r b u c k  ".repeat(118)],
    ["stops between the letters of a name", `s${".".repeat(1990)}tar`],
    ["the first letters of a name again and again", "starbuc".repeat(286)],
    ["the first letters of a Thai name again and again", "สตาร์บั".repeat(286)],
  ])("of 2,000 characters of %s", (_name, text) => {
    const start = performance.now();
    withoutNames(text, ["starbucky", "นกฮูกสามตา"]);
    // Sized for a slow runner; the growth it guards against took seconds.
    expect(performance.now() - start).toBeLessThan(500);
  });
});

describe("what passes, by the rule's own limits", () => {
  it.each([
    ["a name on neither list, in Thai letters", "ขนมปังแบบร้านนกฮูกสามตา"],
    ["a name on neither list, in Latin letters", "like acme roast"],
    ["a name of the table with a number stuck to it", "ซ่อม iphone15"],
    ["the brand's own name, an everyday word", "loft bakery"],
  ])("%s", (_name, text) => {
    expect(withoutNames(text, [])).toBe(text);
  });
});
