import { describe, expect, it, vi } from "vitest";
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
    ["a name of digits after a name of the table", "nike 100 shop", ["100"], "sports brand   shop"],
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
    ["อะไหล่โตโยต้า", "อะไหล่รถ"],
    ["เสื้อผ้าแบบ Zara", "เสื้อผ้าแบบ fashion"],
    ["ร้านเสื้อผ้าแบบ H&M", "ร้านเสื้อผ้าแบบ fashion"],
    ["clothes like H & M", "clothes like fashion"],
    ["next to 7-Eleven", "next to convenience store"],
    ["next to 7 eleven", "next to convenience store"],
    ["WE LOVE STARBUCKS HERE", "we love coffee shop here"],
    ["กาแฟแบบStarbucksแท้", "กาแฟแบบcoffee shopแท้"],
    ["เบอร์เกอร์แบบ McDonald’s", "เบอร์เกอร์แบบ restaurant"],
    ["a case for my iPhone 15", "a case for my smartphone 15"],
    ["ร้านแบบคาเฟ่อเมซอน", "ร้านแบบร้านกาแฟ"],
    ["ขายเเมคบุ๊ค", "ขายคอมพิวเตอร์"],
    ["like Cafe\nAmazon", "like coffee shop"],
    ["รองเท้า Nike และอาดิดาส", "รองเท้า sports brand และแบรนด์กีฬา"],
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

describe("the time grows with the length of the answer and of the list", () => {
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

  // The form takes 20 competitors of 60 characters, and each is looked for by itself.
  it.each([
    ["a Thai letter", "ก"],
    ["a letter that normalisation writes as three", "\ufb2c"],
  ])("and with the list's: 20 names of 60 of %s", (_name, letter) => {
    const names = Array.from(
      { length: 20 },
      (_, i) => letter.repeat(59) + String.fromCharCode(0xe10 + i),
    );
    const start = performance.now();
    withoutNames(letter.repeat(2000), names);
    expect(performance.now() - start).toBeLessThan(2000);
  });
});

// Whole ordinary answers, those of the second review among them: names across two words, two
// ordinary words that look like a name, common nicknames and brands of more than one trade.
describe("an ordinary answer goes on whole", () => {
  const answers = [
    "ขายหมูจิ้มจุ่ม",
    "ร้านหมูจิ้มจุ่มริมทาง",
    "ลูกชิ้นหมูจิ้มแจ่ว",
    "เนื้อ หมู จิ้มจุ่ม",
    "ขายผักดองกิมจิ",
    "ขายของดอง กิมจิ",
    "ผักดอง กิมจิ โฮมเมด",
    "ซาลาเปาหมูมินิ",
    "ซาลาเปาไส้หมู มินิเบอร์เกอร์",
    "กำไลหินสายมู มินิมอล",
    "เครื่องประดับสายมูมินิมอล",
    "ฟิตเนส กาแฟ และอาหารคลีน",
    "โฮสเทลมีฟิตเนส กาแฟ และอาหารเช้า",
    "ต้นคริสต์มาส ดาว และของแต่งบ้าน",
    "เค้กคริสต์มาส ดาร์กช็อกโกแลต",
    "เค้กคริสต์มาสดาร์กช็อกโกแลต",
    "รถตู้อุดรธานี-เวียงจันทน์",
    "ทัวร์อุดรธานี เวียงจันทน์ วังเวียง",
    "โฮมสเตย์สุราษฎร์ธานี เวียงสระ",
    "อาหารอุดรธานี เวียดนาม",
    "คลินิคอนามัย",
    "สอนเทคนิคอนิเมชัน",
    "เทคนิคอนุรักษ์ผ้าโบราณ",
    "ทำไมโลกต้องรีบ",
    "โซฟาเชสเตอร์ฟิลด์",
    "รับเทสลายผ้า",
    "กาแฟเทสลาเต้",
    "ห้องพักแอร์พอดี ไม่หนาว",
    "ชุดประกวดมิสทีน",
    "ถังบิ๊กซีฟู้ด",
    "แป้งอะไมโลส",
    "ข้าวแกงพี่เบนซ์",
    "ขนมไทยน้องแฟนต้า",
    "หมูกระทะน้องเป๊ปซี่",
    "ล้างแอร์มิตซูบิชิ",
    "รับล้างแอร์ Mitsubishi",
    "จำหน่ายและติดตั้งแอร์มิตซูบิชิ",
    "ขายเปียโน Yamaha มือสอง",
    "ขายเปียโนยามาฮ่ามือสอง",
    "สอนไวโอลินแบบซูซูกิ",
    "สอนไวโอลิน Suzuki Method",
    "ซ่อมตู้เย็นซัมซุง",
    "เฟอร์นิเจอร์สไตล์มูจิ",
    "คาเฟ่สไตล์มูจิ",
    "เลนส์แว่นตา Nikon",
    "Yoga and massage to find a new balance in life",
    "A new balance between work and rest",
    "Dresses for the real me",
    "Be the real me, every day",
    "Clothes for parents as tired as us",
    "Homes for families the same size as us",
    "Biscuits to dunk in tea",
    "Cookies made to dunk in milk",
    "Where office workers grab food before the train",
    "Breakfast at our inn is free",
    "Thai silk in modern form",
    "Traditional craft in a modern form",
    "Cute press-on nails for students",
    "Cute press on nails",
    "Indoor play station for toddlers",
    "Gift set: 1 x box of tea, 2 x mugs",
    "Handmade rings by D",
    "We've spa rooms for two",
    "We make your dream works",
    "Cakes made mini so kids can finish them",
    "Violin lessons, Suzuki method",
    "Used Yamaha pianos",
    "Mitsubishi air conditioner cleaning",
    "S.P. Auto Parts",
    "Unicorn cakes",
    "Acer trees and bonsai",
    "Dress shoes by Marshall",
    "ปูดองกิโลละ 200 บาท",
    "ผลไม้ดอง กิโลละ 80",
    "ซักพรม บันได โซฟา ที่นอน",
    "ขายส่ง คลังโคมไฟ",
    "คลังโคมไฟราคาโรงงาน",
    "วอลเปเปอร์ เช่น ลายดอกไม้",
    "ท็อปเปอร์ เช่น หนา 3 นิ้ว",
    "สอนเทนนิส สันกำแพง เชียงใหม่",
    "สอนเทนนิสสันทราย",
    "สลัดผัก ดิ ออร์แกนิก",
    "ดิ ออร์คิด รีสอร์ท",
    "เค้กยูนิคอน",
    "ถ่านโค้กสำหรับช่างตีเหล็ก",
    "กำไลก้ามปู",
    "เคลือบนาโน เกียร์ ช่วงล่าง",
    "ซาลาเปาหมู มินิพิซซ่า",
    "หมูจิ๋วทอด",
    "ขนมปังไส้หมู จิ๊บจิ๊บ",
    "ขายดอกไม้ คริสต์มาส ดาวเรือง",
    "ของขวัญคริสต์มาส ด้ายถัก",
    "หมูกระทะ",
    "จิ้มจุ่ม",
    "กิมจิ",
    "ผักดอง",
    "ฟิตเนส",
    "กาแฟ",
    "ดาร์กช็อกโกแลต",
    "เวียงจันทน์",
    "new shoes, good balance",
    "คลังโคมไฟราคาส่ง",
    "Yoga to find a new balance in life",
    "Cute press-on nails",
    "A place to grab food before the train",
    "Gift set: 1 x box of tea",
    "Piano lessons, my melody and yours",
    "find a new balance in life",
    "the real me",
    "as tired as us",
    "biscuits to dunk in tea",
    "grab food before the train",
    "breakfast at our inn is free",
    "thai silk in modern form",
    "cute press-on nails",
    "indoor play station for toddlers",
    "2 x box of tea",
    "rings by d",
    "s.p. auto parts",
    "ร้านกาแฟคั่วเองหน้าปากซอย",
    "ขายส่งเสื้อผ้าเด็กมือสอง",
    "รับจัดดอกไม้งานแต่งและงานศพ",
    "ร้านก๋วยเตี๋ยวเรือสูตรคุณตา",
    "สอนทำขนมไทยวันเสาร์อาทิตย์",
    "คลินิกกายภาพบำบัดใกล้บ้าน",
    "โรงงานเย็บกระเป๋าผ้าตามสั่ง",
    "อาบน้ำตัดขนสุนัขและแมว",
    "A small bakery that bakes before sunrise",
    "We repair old radios and clocks",
    "Hand dyed cotton from our village",
    "Tax help for people who sell online",
    // Those of the third review.
    "วาราบิโมจิราดคุโรมิตสึ",
    "ราเมงใส่นารูโตะ",
    "ไขควงหัวฟิลิปส์",
    "เซเว่นอัพผสมมะนาว",
    "สอนทำยูทูบชาแนล",
    "เบเกอรี่น้องกุชชี่",
    "ร้านเสริมสวยเจ๊คิตตี้",
    "A mom and pop mart",
    "Food truck, hot wheels and cold beer",
    "Padding worn under armour",
    "Wood fired pizza hut on the beach",
    "โชว์รูมฮอนด้า",
    "ขายฮอนด้ามือสอง",
    "เช่ามอเตอร์ไซค์ Honda Wave",
  ];

  it("is tried over at least 120 answers", () => {
    expect(answers.length).toBeGreaterThanOrEqual(120);
  });

  it.each(answers)("%s", (answer) => {
    expect(withoutNames(answer, [])).toBe(answer.toLowerCase());
    const joined = answer.replace(/ /g, "");
    expect(withoutNames(joined, [])).toBe(joined.toLowerCase());
  });
});

// What the second review found at fault and no answer above holds, and the other names that
// ordinary words make or people are nicknamed.
describe("a name that ordinary words make, or a common nickname, stays off the table", () => {
  it.each([
    "หมู จิ้มจุ่ม",
    "my melody",
    "new balance",
    "cute press",
    "สไตล์มูจิ",
    "muji style",
    "พี่โค้ก",
    "น้องเป๊ปซี่",
    "โซฟา เชสเตอร์ ฟิลด์",
    "แฟน ต้าเหนิง",
    "ซ่อมไอโฟน",
    "a big c clamp",
    "s&p 500",
    "sizzler plate",
    "milo the cat",
    "in vivo testing",
    "clinique dentaire",
    "bonsai of acer",
    "fire marshall",
  ])("%s", (text) => {
    expect(withoutNames(text, [])).toBe(text);
  });
});

describe("the word for the kind is right for every trade of its brand", () => {
  it.each([
    ["ติดตั้งแอร์มิตซูบิชิ ตามบ้าน", "ติดตั้งแอร์มิตซูบิชิ ตามบ้าน"],
    ["ขายเปียโนยามาฮ่ามือสอง", "ขายเปียโนยามาฮ่ามือสอง"],
    ["สอนไวโอลินแบบซูซูกิ", "สอนไวโอลินแบบซูซูกิ"],
    ["เลนส์แว่นตา nikon", "เลนส์แว่นตา nikon"],
    ["กล้องสำรวจ leica", "กล้องสำรวจ leica"],
    ["เครื่องถ่ายเอกสาร fujifilm", "เครื่องถ่ายเอกสาร fujifilm"],
    ["รถขุดฮิตาชิ", "รถขุดฮิตาชิ"],
    ["ปั๊มน้ำเครื่อง subaru", "ปั๊มน้ำเครื่อง subaru"],
    ["ไม้แบด kawasaki", "ไม้แบด kawasaki"],
    ["ติดตั้งที่ชาร์จ tesla", "ติดตั้งที่ชาร์จ tesla"],
    ["รับยิงแอด google", "รับยิงแอด google"],
    ["ซ่อมตู้เย็น Samsung", "ซ่อมตู้เย็น electronics"],
    ["อินเวอร์เตอร์ Huawei", "อินเวอร์เตอร์ electronics"],
    ["อินเวอร์เตอร์ หัวเว่ย", "อินเวอร์เตอร์ เครื่องใช้ไฟฟ้า"],
    ["เครื่องคิดเลข Casio", "เครื่องคิดเลข electronics"],
    ["ซ่อมมือถือ Asus และ Xiaomi", "ซ่อมมือถือ electronics และ electronics"],
    ["ซ่อมเครื่องตัดหญ้าฮอนด้า", "ซ่อมเครื่องตัดหญ้าฮอนด้า"],
    ["ซ่อมมอเตอร์ไซค์ BMW", "ซ่อมมอเตอร์ไซค์ vehicle"],
    ["โฟล์คลิฟท์โตโยต้า", "โฟล์คลิฟท์รถ"],
    ["น้ำหอม Hermes", "น้ำหอม fashion"],
    ["หูฟัง JBL", "หูฟัง electronics"],
    ["เสื้อ adidas", "เสื้อ sports brand"],
    ["รองเท้า Birkenstock", "รองเท้า shoes"],
  ])("%s", (text, expected) => {
    expect(withoutNames(text, [])).toBe(expected);
  });
});

describe("a space or a sign counts only where the table writes one", () => {
  it.each([
    ["7-Eleven", "convenience store"],
    ["7eleven", "convenience store"],
    ["H & M", "fashion"],
    ["McDonalds", "restaurant"],
    ["McDonald\u00b4s", "restaurant"],
    ["McDonald\u0060s", "restaurant"],
    ["McDonald\u2032s", "restaurant"],
    ["McDonald\uff07s", "restaurant"],
    ["Levi\u0060s", "fashion"],
    ["Star\ufe0fbucks", "coffee shop"],
    ["Dr. Martens", "shoes"],
    ["Coca-Cola", "drinks"],
  ])("finds %s", (text, expected) => {
    expect(withoutNames(text, [])).toBe(expected);
  });

  it.each(["h m", "h.m.", "star bucks", "i phone", "สตาร์ บัคส์", "โต โยต้า", "dream works"])(
    "leaves %s",
    (text) => {
      expect(withoutNames(text, [])).toBe(text);
    },
  );

  it("reads น้ำ with its tone mark typed between the two parts of ำ", () => {
    expect(withoutNames("แบบบ้านน\u0e4d\u0e49\u0e32ใส", ["บ้านน้ำใส"])).toBe("แบบ ");
    expect(withoutNames("แบบบ้านน้ำใส", ["บ้านน\u0e4d\u0e49\u0e32ใส"])).toBe("แบบ ");
  });
});

describe("the table's patterns", () => {
  it("are built at the first call and not when the module loads", async () => {
    let built = 0;
    class Counted extends RegExp {
      constructor(pattern: string | RegExp, flags?: string) {
        super(pattern, flags);
        built += 1;
      }
    }
    vi.resetModules();
    vi.stubGlobal("RegExp", Counted);
    try {
      const fresh = await import("./without-names");
      expect(built).toBe(0);
      fresh.withoutNames("a", []);
      expect(built).toBeGreaterThan(200);
    } finally {
      vi.unstubAllGlobals();
    }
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
