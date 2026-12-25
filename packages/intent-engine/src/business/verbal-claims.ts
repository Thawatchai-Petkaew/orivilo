import { BUSINESS_ANSWER_KEYS, type BusinessAnswers } from "./reading";
import { nameSpans } from "./verbal-name";
import { LONG_PLACE_NAMES, OTHER_NAMES } from "./verbal-pairs";
import { verbalSpelled } from "./verbal-spelling";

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
// พัน of พันธุ์ (a variety) is no thousand, and ล้านนา (Lanna) is no million.
const PHAN = "พัน(?!ธุ์)";
const LAN = "ล้าน(?!นา)";
// วันหนึ่ง is "one day", so หนึ่ง after วัน counts nothing.
const THAI_NUMBER = `(?:(?<!วัน)หนึ่ง|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ|ยี่|ร้อย|${PHAN}|หมื่น|แสน|${LAN}|ครึ่ง)`;
// นาที่ is นา with ที่ and no minute.
const THAI_COUNTING =
  "(?:ปี|เดือน|สัปดาห์|วัน|ชั่วโมง|นาที(?!่)|คน|ราย|ครั้ง|รอบ|เท่า|สาขา|แห่ง|ร้าน|บาท|เปอร์เซ็นต์|ชิ้น|ใบ|คู่|แก้ว|ขวด|กล่อง|จาน|ตัว|ดาว|ประเทศ|จังหวัด)";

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
    // A number is read from its first word, so a longer one never holds a shorter. พัน alone before
    // ใบ or รอบ is "wrap around" and no thousand.
    new RegExp(`(?<!${THAI_NUMBER})(?!พัน\\s?(?:ใบ|รอบ))${THAI_NUMBER}+\\s?${THAI_COUNTING}`, "g"),
    new RegExp(`(?:หลาย|นับ|กว่า)(?:สิบ|ร้อย|${PHAN}|หมื่น|แสน|${LAN})`, "g"),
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
    // ในที่สุด is "at last", อันดับแรก "comes first" and ผู้นำเข้า "importer": none claims a rank.
    // อันดับแรก straight before ของ or ใน is a place in a ranking again ("first in the country"), and
    // a form of its own, so that "comes first" in an answer holds no "number one" in a text.
    /(?<!ใน)ที่สุด|อันดับแรก(?=ของ|ใน)|อันดับ(?!แรก)|เบอร์หนึ่ง|ที่หนึ่ง|หนึ่งเดียว|ชั้นนำ|แถวหน้า|ผู้นำ(?!เข้า)|เหนือกว่า|ไม่มีใครเทียบ|กว่า(?:ใคร|ที่อื่น|เจ้าอื่น|ร้านอื่น)|(?:เจ้า|ราย|แห่ง)(?:แรก|เดียว)/g,
    /\b(?:best|finest|greatest|fastest|cheapest|freshest|largest|biggest|safest|number one|leading|leaders?|top-rated|world[- ]class|first[- ]class|unrivall?ed|unmatched|the only|better than)\b/gi,
  ],
  guarantee: [
    // ฟรีแลนซ์, ฟรีซดราย and ฟรีซเซอร์ are freelance, freeze-dry and freezer.
    /รับประกัน|การันตี|คืนเงิน|ส่วนลด|ลดราคา|ฟรี(?!แลนซ์|ซดราย|ซเซอร์)|สัญญาว่า|เราสัญญา/g,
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
    // ทุกวันนี้ is "these days", เสมอภาค "equal" and สม่ำเสมอ "evenly": none says how often.
    /ทุกวัน(?!นี้)|ทุกครั้ง|ทุกเช้า|ทุกคืน|(?<!สม่ำ)เสมอ(?!ภาค)|ตลอดเวลา|ตลอด\s?24\s?ชั่วโมง/g,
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
/** Latin words, one space apart; a digit glued to a letter is read apart from it (250ml). */
const latinWords = (text: string) =>
  text
    .toLowerCase()
    .replace(/(?<=\d)(?=[a-z])|(?<=[a-z])(?=\d)/g, " ")
    .replace(/[^a-z0-9'-]+/g, " ")
    .trim();
/** The same words with each hyphen a space, but for a word after "non-" or "no-". */
const unhyphened = (words: string) =>
  words
    .replace(/\bnon?-[a-z0-9'-]+/g, " ")
    .replace(/[- ]+/g, " ")
    .trim();
/** Without an owner's ending: 's, or the bare ' of a name that ends in s. */
const ownerless = (text: string) => text.replace(/(?<=[a-z])(?:'s\b|'(?![a-z]))/gi, "");
/** A name with a lower-case tail, "Bangkok-based": the word before the hyphen names the place. */
const HYPHEN_TAIL = /^([A-Z][A-Za-z']*)(?:-[a-z]+)+$/;
/** A Latin form, as a singular and without an owner's ending: each is held by the word alone. */
const singularsOf = (word: string) =>
  [
    word,
    word.replace(/'s$/, ""),
    word.replace(/s$/, ""),
    word.replace(/ies$/, "y"),
    word.replace(/(ch|sh|ss|x)es$/, "$1"),
  ].filter((form) => form !== "");

/** The small numbers, as words and as digits: the Thai word, the English word, the digits. */
const SMALL_NUMBERS: [string | null, string | null, string][] = [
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
const COUNTED = new RegExp(`^\\s?(${THAI_COUNTING})`);
const THAI_COUNTED = new RegExp(`^(\\D+?)\\s?(${THAI_COUNTING})$`);

/** A form that was found in a text, and what stands around it there. */
type Found = {
  form: string;
  /** The hyphenated run the form was cut from, else the form. */
  run: string;
  /** For digits: the Thai counting word that follows them. */
  unit: string | undefined;
};

function foundAt(text: string, form: string, at: number): Found {
  const before = /[A-Za-z0-9'-]*$/.exec(text.slice(0, at))?.[0] ?? "";
  const after = /^[A-Za-z0-9'-]*/.exec(text.slice(at + form.length))?.[0] ?? "";
  const run = `${before}${form}${after}`;
  return {
    form,
    run: run.includes("-") ? run : form,
    unit: COUNTED.exec(text.slice(at + form.length))?.[1],
  };
}

/** Whether an answer holds the form that was found (tech notes section 4, "How a form is held"). */
function holderOf(answers: BusinessAnswers): (found: Found, kind: ClaimKind) => boolean {
  const given = BUSINESS_ANSWER_KEYS.flatMap((key) => answers[key] ?? []).map(verbalSpelled);
  const numbers = new Set(given.flatMap(numbersIn));
  const latin = given.map((text) => ` ${ownerless(latinWords(text))} `);
  const apart = latin.map((text) => ` ${unhyphened(text)} `);
  /** As typed, so a space can end a word, and with the spaces taken out. */
  const thai = given.flatMap((text) => [arabic(text), unspaced(text)]);

  const cache = new Map<ClaimKind, Set<string>>();
  /**
   * Every Thai form of the kind that stands anywhere in an answer. Each pattern is tried at every
   * place, so one match never swallows the next, and its exceptions count as they do in a text.
   */
  function thaiForms(kind: ClaimKind): Set<string> {
    let forms = cache.get(kind);
    if (forms) return forms;
    forms = new Set();
    for (const pattern of FORMS[kind].filter((one) => THAI.test(one.source))) {
      const here = new RegExp(pattern.source, "y");
      for (const text of thai) {
        for (let at = 0; at < text.length; at += 1) {
          here.lastIndex = at;
          const match = here.exec(text);
          if (match) forms.add(unspaced(match[0]));
        }
      }
    }
    cache.set(kind, forms);
    return forms;
  }

  /** Whether an answer holds this name as it is written, in its own script. */
  function written(name: string, kind: ClaimKind): boolean {
    if (THAI.test(name)) return thaiForms(kind).has(unspaced(name));
    const word = latinWords(name);
    if (word === "") return false;
    // A rank is not read with the hyphens taken out: "Best-loved" is no "best".
    const texts = kind === "rank" ? latin : [...latin, ...apart];
    return singularsOf(word).some((one) => texts.some((text) => text.includes(` ${one} `)));
  }

  const named = (name: string, kind: ClaimKind) =>
    [name, ...(OTHER_NAMES.get(name.toLowerCase()) ?? [])].some((one) => written(one, kind));

  /** A small number in its other forms; in Thai only with the same counting word. */
  function numberHeld({ form, unit }: Found): boolean {
    const counted = THAI_COUNTED.exec(form);
    if (counted) {
      const digits = SMALL_NUMBERS.find(([word]) => word === counted[1])?.[2];
      if (digits === undefined) return false;
      const same = new RegExp(`(?<![0-9.,])${digits}\\s?${counted[2]}`);
      return given.some((text) => same.test(arabic(text)));
    }
    if (/^[0-9๐-๙]/.test(form)) {
      const digits = arabic(form);
      const [thaiWord, english] = SMALL_NUMBERS.find((pair) => pair[2] === digits) ?? [];
      if (english && written(english, "number")) return true;
      return !!thaiWord && unit !== undefined && thaiForms("number").has(`${thaiWord}${unit}`);
    }
    const english = form.toLowerCase();
    const digits = SMALL_NUMBERS.find((pair) => pair[1] === english)?.[2];
    return digits !== undefined && numbers.has(digits);
  }

  return (found, kind) => {
    const { form, run } = found;
    if (/^[0-9๐-๙]/.test(form) && numbers.has(arabic(form).replaceAll(",", ""))) return true;
    if (kind === "number" && numberHeld(found)) return true;
    if (/^[0-9๐-๙]/.test(form)) return false;
    const before = kind === "place" ? HYPHEN_TAIL.exec(form)?.[1] : undefined;
    return (
      named(form, kind) ||
      (run !== form && written(run, kind)) ||
      (before !== undefined && named(before, kind))
    );
  };
}

/** `text` without the long Latin place names that an answer holds in either script. */
function withoutHeldPlaces(text: string, held: (found: Found, kind: ClaimKind) => boolean) {
  return LONG_PLACE_NAMES.reduce((rest, name) => {
    const stands = new RegExp(`\\b${name}\\b`, "gi");
    if (!stands.test(rest) || !held({ form: name, run: name, unit: undefined }, "place")) {
      return rest;
    }
    // A small letter stays in its place, so the next capital word is still read as inside a sentence.
    return rest.replace(stands, "x");
  }, text);
}

/**
 * The kinds of claim in `text` that no answer holds, in the order of `CLAIM_KINDS`. A form is looked
 * for in the whole text and excused only where it lies inside the brand's name, where that stands.
 * Only the six answers can hold a claim.
 */
export function claimsIn(text: string, answers: BusinessAnswers, name: string | null): ClaimKind[] {
  const read = verbalSpelled(text);
  const spans = name ? nameSpans(read, name) : [];
  const inName = (at: number, form: string) =>
    spans.some(([start, end]) => at >= start && at + form.length <= end);
  // The capital words are read with the name blanked. A small letter stays where it began, so the
  // next capital word is still read as inside a sentence and no first word of its own.
  const own = spans.reduce(
    (rest, [start, end]) =>
      `${rest.slice(0, start)}x${" ".repeat(end - start - 1)}${rest.slice(end)}`,
    read,
  );
  const held = holderOf(answers);
  const names = ownerless(withoutHeldPlaces(own, held));
  const capitals = [...names.matchAll(THAI.test(own) ? LATIN_IN_THAI : NAMED_IN_ENGLISH)];
  return CLAIM_KINDS.filter((kind) => {
    const found = FORMS[kind].flatMap((form) =>
      [...read.matchAll(form)]
        .filter((match) => !inName(match.index, match[0]))
        .map((match) => foundAt(read, match[0], match.index)),
    );
    if (kind === "place") {
      found.push(
        ...capitals
          .filter((match) => !DAY_OR_MONTH.test(match[0]))
          .map((match) => foundAt(names, match[0], match.index)),
      );
    }
    return found.some((one) => !held(one, kind));
  });
}
