import { BUSINESS_ANSWER_KEYS, type BusinessAnswers } from "./reading";

/**
 * `verbal-claims-1` (ORV-376 tech notes section 4): a closed list of the claims that only the
 * person's own answers can hold, in Thai and English, found by pattern. A form that is not on the
 * list passes, and a form joins it only when a recorded or a real draft shows it. It never reads
 * what the person writes. Every form runs on every text, whatever its language. The caller checks
 * the length first, so a pattern never reads more than a few hundred letters. Pure.
 */

export const CLAIM_KINDS = [
  "number",
  "award",
  "certificate",
  "rank",
  "guarantee",
  "testimonial",
  "place",
  "often",
] as const;
export type ClaimKind = (typeof CLAIM_KINDS)[number];

const DIGITS = "[0-9๐-๙]+(?:[.,][0-9๐-๙]+)*";
const THAI_NUMBER =
  "(?:หนึ่ง|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ|ยี่|ร้อย|พัน|หมื่น|แสน|ล้าน|ครึ่ง)";
const THAI_COUNTING =
  "(?:ปี|เดือน|สัปดาห์|วัน|ชั่วโมง|นาที|คน|ราย|ครั้ง|รอบ|เท่า|สาขา|แห่ง|ร้าน|บาท|เปอร์เซ็นต์|ชิ้น|ใบ|คู่|แก้ว|ขวด|กล่อง|จาน|ตัว|ดาว|ประเทศ|จังหวัด)";

/** The provinces but for เลย, ตาก, แพร่, น่าน and สตูล, which are everyday words; then Bangkok. */
const THAI_PLACES = [
  "กระบี่ กาญจนบุรี กาฬสินธุ์ กำแพงเพชร ขอนแก่น จันทบุรี ฉะเชิงเทรา ชลบุรี ชัยนาท ชัยภูมิ ชุมพร",
  "เชียงราย เชียงใหม่ ตรัง ตราด นครนายก นครปฐม นครพนม นครราชสีมา นครศรีธรรมราช นครสวรรค์ นนทบุรี",
  "นราธิวาส บึงกาฬ บุรีรัมย์ ปทุมธานี ประจวบคีรีขันธ์ ปราจีนบุรี ปัตตานี อยุธยา พะเยา พังงา พัทลุง",
  "พิจิตร พิษณุโลก เพชรบุรี เพชรบูรณ์ ภูเก็ต มหาสารคาม มุกดาหาร แม่ฮ่องสอน ยโสธร ยะลา ร้อยเอ็ด",
  "ระนอง ระยอง ราชบุรี ลพบุรี ลำปาง ลำพูน ศรีสะเกษ สกลนคร สงขลา สมุทรปราการ สมุทรสงคราม",
  "สมุทรสาคร สระแก้ว สระบุรี สิงห์บุรี สุโขทัย สุพรรณบุรี สุราษฎร์ธานี สุรินทร์ หนองคาย",
  "หนองบัวลำภู อ่างทอง อำนาจเจริญ อุดรธานี อุตรดิตถ์ อุทัยธานี อุบลราชธานี กรุงเทพ กทม",
  // Countries, then the words for an area and for how far a business reaches.
  "ญี่ปุ่น เกาหลี จีน ไต้หวัน อินเดีย เวียดนาม ฝรั่งเศส อิตาลี เยอรมัน สวิส อังกฤษ อเมริกา ออสเตรเลีย",
  "จังหวัด อำเภอ ตำบล สาขา ทั่วประเทศ ทั่วไทย ทั่วโลก ต่างประเทศ",
].flatMap((line) => line.split(" "));

const FORMS: Record<ClaimKind, RegExp[]> = {
  number: [
    new RegExp(DIGITS, "g"),
    new RegExp(`${THAI_NUMBER}+\\s?${THAI_COUNTING}`, "g"),
    /(?:หลาย|นับ|กว่า)(?:สิบ|ร้อย|พัน|หมื่น|แสน|ล้าน)/g,
    /\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundreds?|thousands?|millions?|dozens?|twice)\b/gi,
  ],
  award: [
    /รางวัล|ชนะเลิศ|แชมป์|เหรียญทอง/g,
    /\b(?:award-winning|awards?|prizes?|medals?|winners?|champions?)\b/gi,
  ],
  certificate: [
    /ใบรับรอง|ได้รับการรับรอง|ผ่านการรับรอง|ได้มาตรฐาน|มาตรฐานสากล|ใบอนุญาต|สิทธิบัตร|จดทะเบียน|ออร์แกนิก|ฮาลาล|อย\./g,
    /\b(?:certified|certificates?|certification|accredited|licen[cs]ed|patented|organic|halal)\b/gi,
  ],
  rank: [
    // ในที่สุด is "at last" and claims nothing.
    /(?<!ใน)ที่สุด|อันดับ|เบอร์หนึ่ง|ที่หนึ่ง|หนึ่งเดียว|ชั้นนำ|แถวหน้า|ผู้นำ|เหนือกว่า|ไม่มีใครเทียบ|กว่า(?:ใคร|ที่อื่น|เจ้าอื่น|ร้านอื่น)|(?:เจ้า|ราย|แห่ง)(?:แรก|เดียว)/g,
    /\b(?:best|finest|greatest|fastest|cheapest|freshest|largest|biggest|safest|number one|leading|leaders?|top-rated|world[- ]class|first[- ]class|unrivall?ed|unmatched|the only|better than)\b/gi,
  ],
  guarantee: [
    /รับประกัน|การันตี|คืนเงิน|ส่วนลด|ลดราคา|ฟรี|สัญญาว่า|เราสัญญา/g,
    /\b(?:guarante\w*|warrant(?:y|ies)|money[- ]back|refund\w*|discount\w*|free of charge|for free|risk[- ]free|promise[sd]?)\b/gi,
  ],
  testimonial: [
    // Double quotation marks. No answer can hold one: it is neither a Thai form nor a word.
    /["“”„‟«»＂〝〞〟]/g,
    /ลูกค้า(?:ของเรา)?(?:บอก|พูด|ชม|เล่า)|รีวิว|คำชม/g,
    /\b(?:customers?|clients?|people) (?:say|said|tell us|told us|love|rate)\b|\b(?:reviews?|testimonials?|(?<!top-)rated|ratings?)\b/gi,
  ],
  place: [new RegExp(THAI_PLACES.join("|"), "g"), /\b(?:branch(?:es)?|nationwide|worldwide)\b/gi],
  often: [
    // ทุกวันนี้ is "these days" and เสมอภาค is "equal": neither says how often.
    /ทุกวัน(?!นี้)|ทุกครั้ง|ทุกเช้า|ทุกคืน|เสมอ(?!ภาค)|ตลอดเวลา|ตลอด\s?24\s?ชั่วโมง/g,
    /\b(?:every (?:day|time|morning|night)|always|never|around the clock)\b/gi,
  ],
};

const THAI = /[฀-๿]/;
/** In a Thai text every word in Latin letters; else a word with a capital inside a sentence. */
const LATIN_IN_THAI = /[A-Za-z][A-Za-z'-]+/g;
const NAMED_IN_ENGLISH = /(?<=[a-z,]\s+)(?!I')[A-Z][A-Za-z'-]+/g;
/** A day or a month with its capital, alone, as a plural or an owner's: it is no place. */
const DAY_OR_MONTH =
  /^(?:(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day|January|February|March|April|May|June|July|August|September|October|November|December)(?:s|'s)?$/;

const arabic = (text: string) =>
  text.replace(/[๐-๙]/g, (digit) => String(digit.charCodeAt(0) - "๐".charCodeAt(0)));
const numbersIn = (text: string) =>
  (arabic(text).match(new RegExp(DIGITS, "g")) ?? []).map((n) => n.replaceAll(",", ""));
const unspaced = (text: string) => arabic(text).toLowerCase().replace(/\s/g, "");
const latinWords = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9'-]+/g, " ")
    .trim();
/** A Latin form and what it is as a singular: a plural is held by its singular. */
const singularsOf = (word: string) =>
  [
    word,
    word.replace(/s$/, ""),
    word.replace(/ies$/, "y"),
    word.replace(/(ch|sh|ss|x)es$/, "$1"),
  ].filter((form) => form !== "");

/** Whether an answer holds the form that was found (tech notes section 4, "How a form is held"). */
function holderOf(answers: BusinessAnswers): (form: string) => boolean {
  const given = BUSINESS_ANSWER_KEYS.flatMap((key) => answers[key] ?? []);
  const numbers = new Set(given.flatMap(numbersIn));
  const thai = given.map(unspaced);
  const latin = given.map((text) => ` ${latinWords(text)} `);
  return (form) => {
    if (/^[0-9๐-๙]/.test(form)) return numbers.has(arabic(form).replaceAll(",", ""));
    if (THAI.test(form)) return thai.some((text) => text.includes(unspaced(form)));
    const word = latinWords(form);
    if (word === "") return false;
    return singularsOf(word).some((one) => latin.some((text) => text.includes(` ${one} `)));
  };
}

/**
 * The kinds of claim in `text` that no answer holds, in the order of `CLAIM_KINDS`. The brand's name
 * is taken out of the text first. Only the six answers can hold a claim.
 */
export function claimsIn(text: string, answers: BusinessAnswers, name: string | null): ClaimKind[] {
  const own = name ? text.split(name).join(" ") : text;
  const held = holderOf(answers);
  const named = own.match(THAI.test(own) ? LATIN_IN_THAI : NAMED_IN_ENGLISH) ?? [];
  return CLAIM_KINDS.filter((kind) => {
    const found = FORMS[kind].flatMap((form) => own.match(form) ?? []);
    if (kind === "place") found.push(...named.filter((word) => !DAY_OR_MONTH.test(word)));
    return found.some((form) => !held(form));
  });
}
