import { nameSpans } from "./verbal-name";
import { describe, expect, it } from "vitest";
import { BUSINESS_ANSWER_KEYS, type BusinessAnswers } from "./reading";
import { CLAIM_KINDS, claimsIn, type ClaimKind } from "./verbal-claims";

// ORV-376 tech notes section 4, `verbal-claims-1`; spec row 2. The lists here are written out again
// on purpose: a form that leaves the module's list must turn a test here red.

/** Answers that hold no claim of any kind. */
const PLAIN_TH: BusinessAnswers = { idea: "ร้านขนมในซอย", value: "อบใหม่ในเตาถ่าน" };
const PLAIN_EN: BusinessAnswers = { idea: "a small bakery in a lane" };
const words = (list: string) => list.split(" ");

/** A form of the list, the sentence that holds it, and an answer that holds the same form. */
type Form = [form: string, sentence: string, held: string];
const thai = (form: string): Form => [form, `ขนม ${form} ของเรา`, `ที่ร้านมี ${form} อยู่`];
const english = (form: string): Form => [form, `our ${form} bread`, `it is ${form} here`];
const COUNTING = words(
  "ปี เดือน สัปดาห์ วัน ชั่วโมง นาที คน ราย ครั้ง รอบ เท่า สาขา แห่ง ร้าน บาท เปอร์เซ็นต์ ชิ้น ใบ คู่ แก้ว ขวด กล่อง จาน ตัว ดาว ประเทศ จังหวัด",
);
const NUMBER_WORDS = words(
  "หนึ่ง สอง สาม สี่ ห้า หก เจ็ด แปด เก้า สิบ ยี่ ร้อย พัน หมื่น แสน ล้าน ครึ่ง",
);
const PROVINCES = words(
  "กระบี่ กาญจนบุรี กาฬสินธุ์ กำแพงเพชร ขอนแก่น จันทบุรี ฉะเชิงเทรา ชลบุรี ชัยนาท ชัยภูมิ ชุมพร เชียงราย เชียงใหม่ ตรัง ตราด นครนายก นครปฐม นครพนม นครราชสีมา นครศรีธรรมราช นครสวรรค์ นนทบุรี นราธิวาส บึงกาฬ บุรีรัมย์ ปทุมธานี ประจวบคีรีขันธ์ ปราจีนบุรี ปัตตานี อยุธยา พะเยา พังงา พัทลุง พิจิตร พิษณุโลก เพชรบุรี เพชรบูรณ์ ภูเก็ต มหาสารคาม มุกดาหาร แม่ฮ่องสอน ยโสธร ยะลา ร้อยเอ็ด ระนอง ระยอง ราชบุรี ลพบุรี ลำปาง ลำพูน ศรีสะเกษ สกลนคร สงขลา สมุทรปราการ สมุทรสงคราม สมุทรสาคร สระแก้ว สระบุรี สิงห์บุรี สุโขทัย สุพรรณบุรี สุราษฎร์ธานี สุรินทร์ หนองคาย หนองบัวลำภู อ่างทอง อำนาจเจริญ อุดรธานี อุตรดิตถ์ อุทัยธานี อุบลราชธานี",
);

const FORMS: Record<ClaimKind, Form[]> = {
  number: [
    ["digits", "open for 20 years", "20 years of bread"],
    ["Thai digits", "เปิดมาแล้ว ๒๐ ปี", "เปิดมา 20 ปี"],
    ...NUMBER_WORDS.map((n): Form => [`${n}ปี`, `รอ ${n}ปี แล้ว`, `ตั้ง ${n}ปี มา`]),
    ...COUNTING.map((u): Form => [`สาม${u}`, `มี สาม${u} แล้ว`, `ครบ สาม${u} แล้ว`]),
    ["a space before the counting word", "มีสาม สาขา", "สามสาขา"],
    ...["หลาย", "นับ", "กว่า"].flatMap((lead) =>
      words("สิบ ร้อย พัน หมื่น แสน ล้าน").map((n): Form => thai(`${lead}${n}`)),
    ),
    ...words(
      "two three four five six seven eight nine ten eleven twelve twenty thirty forty fifty sixty seventy eighty ninety hundred hundreds thousand thousands million millions dozen dozens twice",
    ).map(english),
  ],
  award: [
    ...words("รางวัล ชนะเลิศ แชมป์ เหรียญทอง").map(thai),
    ...words(
      "award awards award-winning prize prizes medal medals winner winners champion champions",
    ).map(english),
  ],
  certificate: [
    ...words(
      "ใบรับรอง ได้รับการรับรอง ผ่านการรับรอง ได้มาตรฐาน มาตรฐานสากล ใบอนุญาต สิทธิบัตร จดทะเบียน ออร์แกนิก ฮาลาล อย.",
    ).map(thai),
    ...words(
      "certified certificate certificates certification accredited licensed licenced patented organic halal",
    ).map(english),
  ],
  rank: [
    ...words(
      "ที่สุด อันดับ เบอร์หนึ่ง ที่หนึ่ง หนึ่งเดียว ชั้นนำ แถวหน้า ผู้นำ เหนือกว่า ไม่มีใครเทียบ กว่าใคร กว่าที่อื่น กว่าเจ้าอื่น กว่าร้านอื่น เจ้าแรก รายแรก แห่งแรก เจ้าเดียว รายเดียว แห่งเดียว",
    ).map(thai),
    ...[
      ...words(
        "best finest greatest fastest cheapest freshest largest biggest safest leading leader leaders top-rated world-class first-class unrivalled unrivaled unmatched",
      ),
      "number one",
      "world class",
      "first class",
      "the only",
      "better than",
    ].map(english),
  ],
  guarantee: [
    ...words("รับประกัน การันตี คืนเงิน ส่วนลด ลดราคา ฟรี สัญญาว่า เราสัญญา").map(thai),
    ...[
      ...words(
        "guarantee guaranteed warranty warranties money-back refund refunds discount discounts risk-free promise promises promised",
      ),
      "money back",
      "free of charge",
      "for free",
      "risk free",
    ].map(english),
  ],
  testimonial: [
    ...words("ลูกค้าบอก ลูกค้าพูด ลูกค้าชม ลูกค้าเล่า ลูกค้าของเราบอก รีวิว คำชม").map(thai),
    ...["customers", "clients", "people"].flatMap((who) =>
      ["say", "said", "tell us", "told us", "love", "rate"].map((v) => english(`${who} ${v}`)),
    ),
    ...["customer", "client"].map((who) => english(`${who} said`)),
    ...words("review reviews testimonial testimonials rated rating ratings").map(english),
  ],
  place: [
    ...[...PROVINCES, "กรุงเทพ", "กทม"].map(thai),
    ...words(
      "ญี่ปุ่น เกาหลี จีน ไต้หวัน อินเดีย เวียดนาม ฝรั่งเศส อิตาลี เยอรมัน สวิส อังกฤษ อเมริกา ออสเตรเลีย",
    ).map(thai),
    ...words("จังหวัด อำเภอ ตำบล สาขา ทั่วประเทศ ทั่วไทย ทั่วโลก ต่างประเทศ").map(thai),
    ...words("branch branches nationwide worldwide").map(english),
    ["a Latin word in a Thai text", "ผ่าน GMP ทุกรอบ", "ใช้ gmp"],
    ["a capital after a small letter", "we bake in Bangkok", "near bangkok"],
    ["a capital after a comma", "Fresh, Bangkok bread", "near bangkok"],
  ],
  often: [
    ...words("ทุกวัน ทุกครั้ง ทุกเช้า ทุกคืน เสมอ ตลอดเวลา").map(thai),
    thai("ตลอด 24 ชั่วโมง"),
    ...[
      "every day",
      "every time",
      "every morning",
      "every night",
      "always",
      "never",
      "around the clock",
    ].map(english),
  ],
};

describe("the closed list", () => {
  it("has eight kinds, in order", () => {
    expect(CLAIM_KINDS).toEqual([
      "number",
      "award",
      "certificate",
      "rank",
      "guarantee",
      "testimonial",
      "place",
      "often",
    ]);
  });

  it("holds 71 provinces beside Bangkok", () => {
    expect(new Set(PROVINCES).size).toBe(71);
  });

  const all = CLAIM_KINDS.flatMap((kind) => FORMS[kind].map((form) => [kind, ...form] as const));

  it.each(all)("%s: %s is found with no answer that holds it", (kind, _form, sentence) => {
    const plain = /[฀-๿]/.test(sentence) ? PLAIN_TH : PLAIN_EN;
    expect(claimsIn(sentence, plain, null)).toContain(kind);
  });

  it.each(all)("%s: %s is kept when an answer holds it", (kind, _form, sentence, held) => {
    // Nothing at all is left: the form is in no other list that would still drop it.
    expect(claimsIn(sentence, { ...PLAIN_EN, problem: held }, null)).toEqual([]);
  });

  it.each(["เลย", "ตาก", "แพร่", "น่าน", "สตูล"])("leaves the everyday word %s", (word) => {
    expect(claimsIn(`ขนม${word}อบ`, PLAIN_TH, null)).toEqual([]);
  });

  it.each([`"`, "“", "”", "„", "‟", "«", "»", "＂", "〝", "〞", "〟"])(
    "finds the double quotation mark %s, which no answer can hold",
    (mark) => {
      expect(claimsIn(`หอม ${mark}มาก`, { value: `หอม ${mark}มาก` }, null)).toEqual([
        "testimonial",
      ]);
    },
  );
});

// Section 4: two everyday words that only begin with a form of `often`.
describe("a longer word is no `often`", () => {
  it.each(["ทุกวันนี้คนดื่มกาแฟ", "เราเชื่อในความเสมอภาค"])("leaves %s", (text) => {
    expect(claimsIn(text, PLAIN_TH, null)).toEqual([]);
  });

  it.each(["เปิดทุกวัน นี้คือร้านเรา", "อบทุกวันเสมอ"])("still finds it in %s", (text) => {
    expect(claimsIn(text, PLAIN_TH, null)).toEqual(["often"]);
  });
});

describe("how a form is held", () => {
  it("holds digits only as the same whole number", () => {
    const answers = { idea: "since 2567, for 1,000 homes, ๓๐ a day" };
    expect(claimsIn("for 25 homes", answers, null)).toEqual(["number"]);
    expect(claimsIn("2567", answers, null)).toEqual([]);
    expect(claimsIn("1000 homes", answers, null)).toEqual([]);
    expect(claimsIn("30 and 1,000", answers, null)).toEqual([]);
    expect(claimsIn("๓๐ บ้าน ๑๐๐๐ หลัง", answers, null)).toEqual([]);
  });

  it("holds a Latin word only as the same whole word, in any case", () => {
    expect(claimsIn("ten years", { idea: "it is written down" }, null)).toEqual(["number"]);
    expect(claimsIn("ten years", { idea: "TEN of us" }, null)).toEqual([]);
    expect(claimsIn("the best", { idea: "Best-loved bread" }, null)).toEqual(["rank"]);
  });

  it("holds a Thai form in one answer with the spaces taken out", () => {
    expect(claimsIn("ได้รางวัลสามปี", { idea: "รอ สาม ปี", value: "ได้ ราง วัล" }, null)).toEqual(
      [],
    );
    // Two answers are not one text: the end of one and the start of the next hold nothing.
    expect(claimsIn("ขนมรางวัล", { idea: "ราง", value: "วัล" }, null)).toEqual(["award"]);
  });

  it.each(BUSINESS_ANSWER_KEYS)("reads the answer %s", (key) => {
    expect(claimsIn("organic", { [key]: "organic" }, null)).toEqual([]);
  });

  it("takes the brand's name out of the text first", () => {
    const text = "สวัสดี ที่นี่ Morning Mist วันนี้รับอะไรดี";
    expect(claimsIn(text, PLAIN_TH, "Morning Mist")).toEqual([]);
    expect(claimsIn(text, PLAIN_TH, null)).toEqual(["place"]);
    expect(claimsIn("Hello from Best Bakes", PLAIN_EN, "Best Bakes")).toEqual([]);
  });

  it("gives each kind once, in the order of the list", () => {
    expect(claimsIn("Ten awards, two medals in Bangkok", PLAIN_EN, null)).toEqual([
      "number",
      "award",
      "place",
    ]);
  });
});

describe("a day or a month is no place", () => {
  const DAYS = words("Monday Tuesday Wednesday Thursday Friday Saturday Sunday");
  const MONTHS = words(
    "January February March April May June July August September October November December",
  );

  it.each([...DAYS, ...MONTHS])("%s, alone, as a plural or an owner's", (name) => {
    for (const form of [name, `${name}s`, `${name}'s`]) {
      expect(claimsIn(`we bake on ${form} here`, PLAIN_EN, null), form).toEqual([]);
      expect(claimsIn(`อบทุก ${form}`, PLAIN_TH, null), form).toEqual([]);
    }
  });

  it("is no cover for a word that only starts like one", () => {
    expect(claimsIn("we bake in Marchington", PLAIN_EN, null)).toEqual(["place"]);
    expect(claimsIn("Baked at home, sold in Mayfair", PLAIN_EN, null)).toEqual(["place"]);
  });
});

describe("a plural is held by its singular", () => {
  it.each([
    ["awards", "award"],
    ["branches", "branch"],
    ["warranties", "warranty"],
    ["promises", "promise"],
    ["dozens", "dozen"],
  ])("%s by %s", (plural, singular) => {
    expect(claimsIn(`our ${plural} here`, { idea: `one ${singular}` }, null)).toEqual([]);
  });

  it("holds a name in its plural too", () => {
    expect(claimsIn("we serve the Smiths", { idea: "for the smith family" }, null)).toEqual([]);
  });

  it("does not hold a singular by its plural, or another word", () => {
    expect(claimsIn("one award here", { idea: "awards" }, null)).toEqual(["award"]);
    expect(claimsIn("our medals here", { idea: "a meda" }, null)).toEqual(["award"]);
  });
});

describe("innocent sentences are kept", () => {
  it.each([
    "ในที่สุดก็ได้พัก",
    "วันหนึ่งที่ช้าลง",
    "เก้าอี้ตัวเดิม",
    "เรียบร้อยก่อนถึงมือ",
    "คนที่ผูกพันกับใบเดิม",
    "ชาทุกถ้วยเริ่มจากไร่เดียว",
    "ใบชาตากในร่ม",
    "ไม่เร่งเลยสักถ้วย",
    "We fix one bike at a time.",
    "Honest work, written down.",
    "First we look, then we fix.",
    "Rest easy, it is written down.",
    "Hello. We are outside your office.",
    "Not sure yet? That's fine, I'll write it down.",
    "Take your time, I will wait, I'm here.",
    "Bread for everyday meals.",
  ])("%s", (text) => {
    expect(claimsIn(text, PLAIN_EN, null)).toEqual([]);
  });
});

// The owner's own words, copied letter for letter, are held however they are glued together.
describe("the owner's words copied from a hyphen or a digit", () => {
  it.each([
    ["Two-hour pottery class", "Two-hour pottery class for adults"],
    ["น้ำผึ้งขวด 250ml", "น้ำผึ้งขวด 250ml"],
    ["น้ำผึ้งขวด 250 ml", "น้ำผึ้งขวด 250ml"],
    ["งานตามแบบ ISO9001", "โรงงาน ISO9001"],
    ["we are ISO9001 here", "our ISO9001 shop"],
    ["two hours at the wheel", "a Two-hour class"],
    ["made in Bangkok", "a Bangkok-based shop"],
    ["halal snacks", "Halal-certified snacks"],
    ["eggs for free-range farms", "for free-range farms"],
    // A rank is not read with the hyphens taken out, so only the whole run holds it.
    ["our best-loved bread", "Best-loved bread"],
  ])("keeps %s", (text, idea) => {
    expect(claimsIn(text, { idea }, null)).toEqual([]);
  });

  it.each([
    ["organic bread", "Non-organic flour", "certificate"],
    ["halal bread", "a no-halal menu", "certificate"],
    ["the best", "Best-loved bread", "rank"],
  ])("still drops %s", (text, idea, kind) => {
    expect(claimsIn(text, { idea }, null)).toEqual([kind]);
  });
});

// The closed table of pairs, written out again: a name that leaves the module's table turns red.
const PLACE_PAIRS =
  `กระบี่=Krabi;กาญจนบุรี=Kanchanaburi;กาฬสินธุ์=Kalasin;กำแพงเพชร=Kamphaeng Phet;ขอนแก่น=Khon Kaen;จันทบุรี=Chanthaburi;ฉะเชิงเทรา=Chachoengsao;ชลบุรี=Chonburi;ชัยนาท=Chai Nat;ชัยภูมิ=Chaiyaphum;ชุมพร=Chumphon;เชียงราย=Chiang Rai;เชียงใหม่=Chiang Mai;ตรัง=Trang;ตราด=Trat;นครนายก=Nakhon Nayok;นครปฐม=Nakhon Pathom;นครพนม=Nakhon Phanom;นครราชสีมา=Nakhon Ratchasima;นครศรีธรรมราช=Nakhon Si Thammarat;นครสวรรค์=Nakhon Sawan;นนทบุรี=Nonthaburi;นราธิวาส=Narathiwat;บึงกาฬ=Bueng Kan;บุรีรัมย์=Buriram;ปทุมธานี=Pathum Thani;ประจวบคีรีขันธ์=Prachuap Khiri Khan;ปราจีนบุรี=Prachinburi;ปัตตานี=Pattani;อยุธยา=Ayutthaya;พะเยา=Phayao;พังงา=Phang Nga;พัทลุง=Phatthalung;พิจิตร=Phichit;พิษณุโลก=Phitsanulok;เพชรบุรี=Phetchaburi;เพชรบูรณ์=Phetchabun;ภูเก็ต=Phuket;มหาสารคาม=Maha Sarakham;มุกดาหาร=Mukdahan;แม่ฮ่องสอน=Mae Hong Son;ยโสธร=Yasothon;ยะลา=Yala;ร้อยเอ็ด=Roi Et;ระนอง=Ranong;ระยอง=Rayong;ราชบุรี=Ratchaburi;ลพบุรี=Lopburi;ลำปาง=Lampang;ลำพูน=Lamphun;ศรีสะเกษ=Sisaket;สกลนคร=Sakon Nakhon;สงขลา=Songkhla;สมุทรปราการ=Samut Prakan;สมุทรสงคราม=Samut Songkhram;สมุทรสาคร=Samut Sakhon;สระแก้ว=Sa Kaeo;สระบุรี=Saraburi;สิงห์บุรี=Sing Buri;สุโขทัย=Sukhothai;สุพรรณบุรี=Suphan Buri;สุราษฎร์ธานี=Surat Thani;สุรินทร์=Surin;หนองคาย=Nong Khai;หนองบัวลำภู=Nong Bua Lamphu;อ่างทอง=Ang Thong;อำนาจเจริญ=Amnat Charoen;อุดรธานี=Udon Thani;อุตรดิตถ์=Uttaradit;อุทัยธานี=Uthai Thani;อุบลราชธานี=Ubon Ratchathani;กรุงเทพ=Bangkok;กทม=Bangkok;ญี่ปุ่น=Japan,Japanese;เกาหลี=Korea,Korean;จีน=China,Chinese;ไต้หวัน=Taiwan,Taiwanese;อินเดีย=India,Indian;เวียดนาม=Vietnam,Vietnamese;ฝรั่งเศส=France,French;อิตาลี=Italy,Italian;เยอรมัน=Germany,German;สวิส=Switzerland,Swiss;อังกฤษ=England,English,Britain,British;อเมริกา=America,American;ออสเตรเลีย=Australia,Australian`
    .split(";")
    .flatMap((row) => {
      const [thaiName, latin] = row.split("=") as [string, string];
      return latin.split(",").map((name): [string, string] => [thaiName, name]);
    });
const NUMBER_PAIRS: [string | null, string | null, string][] = [
  ["หนึ่ง", null, "1"],
  ["สอง", "two", "2"],
  ["สาม", "three", "3"],
  ["สี่", "four", "4"],
  ["ห้า", "five", "5"],
  ["หก", "six", "6"],
  ["เจ็ด", "seven", "7"],
  ["แปด", "eight", "8"],
  ["เก้า", "nine", "9"],
  ["สิบ", "ten", "10"],
  [null, "eleven", "11"],
  [null, "twelve", "12"],
  [null, "twenty", "20"],
  [null, "thirty", "30"],
  [null, "forty", "40"],
  [null, "fifty", "50"],
  [null, "sixty", "60"],
  [null, "seventy", "70"],
  [null, "eighty", "80"],
  [null, "ninety", "90"],
];

describe("a fact written in the other script", () => {
  const both = (a: string, inA: string, b: string, inB: string) => {
    expect(claimsIn(inA, { idea: inB }, null), `${a} held by ${b}`).toEqual([]);
    expect(claimsIn(inB, { idea: inA }, null), `${b} held by ${a}`).toEqual([]);
  };

  it.each(PLACE_PAIRS)("%s and %s", (thaiName, latin) => {
    both(thaiName, `ขนมจาก ${thaiName}`, latin, `our bread from ${latin}`);
    expect(claimsIn(`ขนมจาก ${latin}`, { idea: `ที่ร้าน ${thaiName}` }, null)).toEqual([]);
  });

  it.each([
    ["ออร์แกนิก", "organic"],
    ["ฮาลาล", "halal"],
    ["ฟรี", "for free"],
    ["ฟรี", "free of charge"],
  ])("%s and %s", (thaiForm, latin) => {
    both(thaiForm, `ผัก ${thaiForm} ของเรา`, latin, `greens ${latin} here`);
  });

  it("holds Bangkok's short name by its other names", () => {
    expect(claimsIn("ส่งทั่ว กรุงเทพ", { idea: "ส่งใน กทม." }, null)).toEqual([]);
  });

  it.each(["Sugar free snacks", "no free time"])(
    "does not let a bare free hold a free offer: %s",
    (idea) => {
      expect(claimsIn("ส่งฟรีถึงบ้าน", { idea }, null)).toEqual(["guarantee"]);
    },
  );

  it.each(NUMBER_PAIRS)("%s, %s and %s", (thaiWord, english, digits) => {
    if (english !== null) {
      expect(claimsIn(`for ${english} years`, { idea: `${digits} years` }, null)).toEqual([]);
      expect(claimsIn(`for ${digits} years`, { idea: `${english} years` }, null)).toEqual([]);
    }
    if (thaiWord !== null) {
      expect(claimsIn(`อบมา${thaiWord}ปี`, { idea: `ทำมา ${digits} ปี` }, null)).toEqual([]);
      expect(claimsIn(`อบมา ${digits} ปี`, { idea: `ทำมา${thaiWord}ปี` }, null)).toEqual([]);
    }
  });

  it("holds a Thai number only by the same counting word, and not by a longer number", () => {
    expect(claimsIn("อบมาสามปี", { idea: "มี 3 คน" }, null)).toEqual(["number"]);
    expect(claimsIn("อบมาสามปี", { idea: "ทำมา 13 ปี" }, null)).toEqual(["number"]);
    expect(claimsIn("อบมา 3 ปี", { idea: "มีสามคน" }, null)).toEqual(["number"]);
  });
});

describe("an answer holds only the claim it makes", () => {
  it.each([
    ["ทุกวันนี้คนไม่มีเวลา", "ต้มใหม่ทุกวัน", "often"],
    ["ในที่สุดก็ได้พัก", "หวานที่สุด", "rank"],
    ["เราเชื่อในความเสมอภาค", "หอมเสมอ", "often"],
    ["ทำมาสิบสามปี", "ทำมาสามปี", "number"],
    ["ฉันเป็นฟรีแลนซ์", "ส่งฟรีถึงบ้าน", "guarantee"],
    ["ขายผลไม้ฟรีซดราย", "ส่งฟรีถึงบ้าน", "guarantee"],
    ["ลูกค้าใช้ฟรีซเซอร์", "ส่งฟรีถึงบ้าน", "guarantee"],
  ])("%s does not hold %s", (problem, text, kind) => {
    expect(claimsIn(text, { ...PLAIN_TH, problem }, null)).toEqual([kind]);
  });

  it.each([
    ["ได้มาตรฐานสากล", "ครัว มาตรฐานสากล"],
    ["เราสัญญาว่าอบใหม่", "คำ สัญญาว่า จะอบใหม่"],
    ["เปิดทุกวัน นี้คือร้านเรา", "เปิดทุกวัน"],
    ["รับซ่อมฟรีซ่อม", "ฟรีซ่อม"],
    ["ซักฟรีซัก", "ฟรีซัก"],
  ])("%s holds %s", (problem, text) => {
    expect(claimsIn(text, { problem }, null)).toEqual([]);
  });

  // อันดับแรก before ของ or ใน is its own form, so it holds no other rank.
  it.each(["ความสะอาดเป็นอันดับแรกของเรา", "ความสะอาดมาเป็นอันดับแรก ในครัวมีกล้องให้ดู"])(
    "%s does not hold another rank",
    (problem) => {
      expect(claimsIn("ร้านขนมอันดับหนึ่งของประเทศ", { ...PLAIN_TH, problem }, null)).toEqual([
        "rank",
      ]);
    },
  );
});

describe("the brand's name is excused only where it stands", () => {
  it.each([
    ["test", "the fastest bakery", "rank"],
    ["a", "an award-winning bakery", "award"],
    ["แรก", "เจ้าแรกในซอย", "rank"],
    ["ไทย", "ส่งทั่วไทย", "place"],
    ["champion", "a line of champions", "award"],
    ["Mist", "bread from Misty", "place"],
  ])("a brand named %s does not excuse %s", (name, text, kind) => {
    const answers = text.startsWith("เ") || text.startsWith("ส") ? PLAIN_TH : PLAIN_EN;
    expect(claimsIn(text, answers, name)).toEqual([kind]);
  });

  it.each([
    ["Best Bread", "Best Bread is baked here"],
    ["Champion", "Champion\u2019s bread"],
    ["Morning Mist", "bread from Morning Mist"],
    ["Morning Mist", "bread from Morning Mist's oven"],
    ["เจ้าแรก", "ขนมจากเจ้าแรก"],
    ["เเชมป์", "ขนมจากแชมป์"],
  ])("a brand named %s is taken out of %s", (name, text) => {
    expect(claimsIn(text, PLAIN_EN, name)).toEqual([]);
  });

  it.each([
    ["Mist", "Mist Michelin bread"],
    ["Mist", "Fresh bread. Mist Bangkok is open"],
    ["หมอกเช้า", "หมอกเช้า Michelin"],
  ])("a brand named %s hides no capital word after it in %s", (name, text) => {
    expect(claimsIn(text, PLAIN_EN, name)).toEqual(["place"]);
  });

  // Review 2, name-clauses-untested: a sign in a name, a form that runs past it, a Thai name in an
  // English line, and every place of the name.
  it.each(["C++", "(", "[1]", "(a+)+$"])("reads the signs of the name %s as letters", (name) => {
    expect(() => claimsIn(`Hi from ${name}`, PLAIN_EN, name)).not.toThrow();
    expect(nameSpans(`Hi from ${name}`, name)).toHaveLength(1);
  });

  it("takes a sign in a name for no pattern", () => {
    expect(nameSpans("Hi from abc", "a.c")).toEqual([]);
  });

  it("excuses no form that starts in the name and ends after it", () => {
    expect(claimsIn("ส่งทั่วไทย", PLAIN_TH, "ทั่ว")).toEqual(["place"]);
    expect(claimsIn("an award-winning loaf", PLAIN_EN, "award")).toEqual(["award"]);
  });

  it("judges the language with the name blanked", () => {
    expect(claimsIn("Welcome to หมอกเช้า, come in", PLAIN_EN, "หมอกเช้า")).toEqual([]);
  });

  it("excuses every place of the name", () => {
    expect(claimsIn("Best Bread, Best Bread", PLAIN_EN, "Best Bread")).toEqual([]);
  });

  // Review 2, owners-form-in-an-answer: the owner's ending is taken off on both sides.
  it.each([
    ["A small bakery in Bangkok\u2019s old town", "We bake bread in Bangkok"],
    ["A small bakery in Bangkok's old town", "We bake bread in Bangkok"],
    ["A small bakery in Bangkok\u2019s old town", "ร้านขนมปังในกรุงเทพ"],
    ["We sell \u2018Sai Ua\u2019 by hand", "We make Sai Ua by hand"],
    ["ร้านขนมปังในกรุงเทพ", "Bread from Bangkok\u2019s old town"],
    ["James bakes our bread", "Bread from James\u2019 oven"],
    ["A farm near Chiang Mai", "ข้าวจาก Chiang Mai's"],
    ["a studio in Bangkok", "our Bangkok-based studio"],
  ])("an answer %s holds what %s names", (idea, text) => {
    expect(claimsIn(text, { idea }, null)).toEqual([]);
  });

  it.each([
    ["A small bakery in Bangkok\u2019s old town", "We bake bread in Chonburi"],
    ["James bakes our bread", "Bread from Jamie\u2019s oven"],
    ["a studio in Bangkok", "our Tokyo-based studio"],
    ["a studio in Bangkok", "from our Bangkok-Tokyo studio"],
  ])("an answer %s holds no other name in %s", (idea, text) => {
    expect(claimsIn(text, { idea }, null)).toEqual(["place"]);
  });

  it("reads the next capital word after a held long place as inside a sentence", () => {
    const answers = { idea: "tea from Chiang Mai" };
    expect(claimsIn("tea from Chiang Mai", answers, null)).toEqual([]);
    expect(claimsIn("Chiang Mai Valley tea", answers, null)).toEqual(["place"]);
  });
});

describe("everyday Thai is no claim", () => {
  it.each([
    "ผ้าทอล้านนาที่ย้อมเอง",
    "ปลูกข้าวสองนาที่บ้าน",
    "ผ้าทอล้านนาของเรา",
    "มากกว่าล้านนาที่เคยเห็น",
    "ข้าวหลายพันธุ์",
    "ข้าวพันธุ์ดีจากบ้าน",
    "ข้าวเหนียวพันใบตอง",
    "ด้ายพันรอบแกน",
    "ความสะอาดมาเป็นอันดับแรก",
    "วันหนึ่งคนทำงานก็ได้พัก",
    "อบให้สุกสม่ำเสมอ",
    "ร้านของผู้นำเข้าชา",
    "งานของฟรีแลนซ์",
  ])("%s", (text) => {
    expect(claimsIn(text, PLAIN_TH, null)).toEqual([]);
  });

  it.each([
    ["สองพันใบ", "number"],
    ["หนึ่งพันรอบ", "number"],
    ["สิบล้านคน", "number"],
    ["อันดับหนึ่งของซอย", "rank"],
    ["อันดับแรกของประเทศ", "rank"],
    ["อันดับแรกในไทย", "rank"],
  ])("still finds %s", (text, kind) => {
    expect(claimsIn(text, PLAIN_TH, null)).toContain(kind);
  });
});

// เ twice reads as แ, and ำ may arrive as two characters.
describe("two spellings that look the same", () => {
  it("holds a place typed with the other spelling, either way round", () => {
    expect(claimsIn("ขนม แม่ฮ่องสอน", { idea: "ร้านจาก เเม่ฮ่องสอน" }, null)).toEqual([]);
    expect(claimsIn("ขนม เเม่ฮ่องสอน", { idea: "ร้านจาก แม่ฮ่องสอน" }, null)).toEqual([]);
    expect(claimsIn("ขนม ลำปาง", { idea: "ร้านจาก ลําปาง" }, null)).toEqual([]);
  });

  it("finds a form typed with the other spelling in the text", () => {
    expect(claimsIn("ขนม เเม่ฮ่องสอน", PLAIN_TH, null)).toEqual(["place"]);
  });

  it.each([
    ["baked in Bangkok\u0027s old town", "a bakery in Bangkok"],
    ["baked in Bangkok\u2019s old town", "a bakery in Bangkok"],
    ["ขนมจาก Bangkok's", "ร้านใน Bangkok"],
    ["we bake for Ann\u2019s table", "for Ann's table"],
    ["we bake for Ann's table", "for Ann\u2019s table"],
  ])("holds an owner's form or either apostrophe: %s", (text, idea) => {
    expect(claimsIn(text, { idea }, null)).toEqual([]);
  });

  it("but a place no answer holds is found in its owner's form too", () => {
    expect(claimsIn("baked in Bangkok\u2019s old town", PLAIN_EN, null)).toEqual(["place"]);
  });
});
