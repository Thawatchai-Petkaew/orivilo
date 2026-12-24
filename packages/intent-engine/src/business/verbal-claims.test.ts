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
