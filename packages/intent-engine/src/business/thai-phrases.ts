/**
 * `phrase-first-2` (ORV-361 design section 6): where a line of large Thai may end, and where it
 * does. A port of `docs/specs/ORV-361/mock/phrase-first-2.mjs`, whose lists are the closed lists.
 * A text is cut into phrases (between two typed spaces), a phrase into stretches (each opened by a
 * linking word), a stretch into pieces no line may end in.
 *
 * `Intl.Segmenter` gives the words, and two engines may split a word differently. So a text of the
 * person is cut once, where the record is made (the server), and travels as pieces and marked lines:
 * what draws the record never cuts it again.
 */

const list = (words: string): ReadonlySet<string> => new Set(words.split(" "));

/** A stretch opens at one of these. */
export const BOOK_LINK_WORDS = list(
  "และ หรือ แต่ ที่ ซึ่ง เพื่อ เพราะ จาก ใน ของ ก่อน เมื่อ ว่า ก็ กับ ให้ สำหรับ ไม่ โดย ด้วย ตั้งแต่ ตาม บน พร้อม คือ จน แค่ อยาก ต้อง",
);
/** These lean: with a short word after them they stay with what stands before them. */
const LEANS = list("ที่ จาก ใน ของ กับ ให้ ด้วย ตาม บน");
/** And these close it: no line ends before them. */
const TIES = list("ไม่ แค่");
/** ที่ with a short word that names no place goes on through these. */
const GOES_ON: ReadonlySet<string> = new Set([...LEANS, ...TIES, "ว่า", "ก่อน"]);
const PLACES = list("บ้าน ร้าน ห้อง สวน ไร่ ครัว");
/** A line never ends on one of these, nor on a linking word: each holds the word after it. */
export const BOOK_SMALL_WORDS = list(
  "เป็น กว่า ทุก การ ความ นัก ใบ ยัง จะ ควร มี ไม่มี ไม่ใช่ ใช้ ทำให้ ถึง จนถึง ภายใน เหมือน สิ่ง แบบ ตอน ช่วง ราย เฉพาะ หลาย บาง แต่ละ อีก ทั้ง ออก เพิ่ง กำลัง เคย ทัน สัก ถ้า รู้สึก",
);
/** The first word of a compound holds the word after it when that is neither small nor linking. */
export const BOOK_FIRST_WORDS = list(
  "คน คุณ ผู้ เจ้า แม่ พ่อ พี่ ลูก เด็ก ชาว ช่าง วัย ร้าน บ้าน ห้อง สวน เครื่อง อาหาร ข้าว ขนม น้ำ ชา ถั่ว เมล็ด ดิน งาน วัน หน้า หลัง ข้าง ด้าน ริม ปาก ท้าย ต้น ปลาย สุด สิ้น ระหว่าง ใกล้ ตรง ต่าง ทำ จัด รับ ตัด ถ่าย เดิน นอน พัก",
);
/** These stay with the one word before them. */
const RUNS: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  ["ส่ง", list("จัด รับ")],
  ["ตรง", list("ส่ง")],
  ["ถึง", list("ส่ง ตรง ไป มา")],
]);
/** One word each, where the dictionary makes two of them: compounds, places, loan words. */
export const BOOK_WHOLE_WORDS: readonly string[] = [
  "ที่ระลึก ผู้สูงอายุ สัตว์เลี้ยง นักท่องเที่ยว มือสอง มืออาชีพ รถเข็น เครื่องใช้ เตาถ่าน แผนไทย ผิวหน้า ปลอดสาร",
  "ผ่อนคลาย ทำความสะอาด หยอดเหรียญ หาเลี้ยงชีพ ความรู้สึก กลิ่นหอม เต็มที่ พอเพียง ไว้วางใจ ตรงไปตรงมา ไม้สัก โรงพยาบาล โรงอาหาร ห้างสรรพสินค้า ซูเปอร์มาร์เก็ต มินิมาร์ต",
  "ออเดอร์ โฮมเมด โฮมสเตย์ โฮสเทล รีสอร์ต ดีไซน์ ดีไซเนอร์ มินิมอล วินเทจ สเต๊ก เบอร์เกอร์ โยเกิร์ต วีแกน คอลลาเจน",
  "คอนเทนต์ เวิร์กช็อป แพ็กเกจ แฟรนไชส์ สกูตเตอร์ พรีออเดอร์ แมสเสจ กลูเตน ปลายทาง ต้นตำรับ ผ้าไหม",
].flatMap((words) => words.split(" "));
/** After one of these ของ is the word for things, and opens nothing. */
const TAKES_THINGS = list("ส่ง ซื้อ ขาย ใช้ มี กิน เก็บ ทำ สร้าง เห็น");
/** These close the word before them, as every word of one or two letters does. */
export const BOOK_LAST_WORDS = list(
  "เอง แล้ว ใหม่ เก่า เล็ก ใหญ่ ง่าย ยาก เร็ว มาก น้อย เดิม เดียว แรก จริง เสมอ เที่ยง",
);
/** Before a loan word the dictionary cuts these in two. */
const SLIPS = "จาก ของ ตาม โดย ก่อน ต้อง เพราะ".split(" ");
const NUMBER_WORD =
  /^(?:หนึ่ง|เอ็ด|สอง|ยี่|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ|ร้อย|พัน|หมื่น|แสน|ล้าน)+$/;
const BEFORE_DIGITS = new RegExp(
  `(?:(?:${[...BOOK_LINK_WORDS, ...BOOK_SMALL_WORDS].join("|")})\\s)?\\d[\\d.,:%-]*(\\s)?`,
  "g",
);
const FOLLOWS = /[\u0E30-\u0E3A\u0E45-\u0E4E]/;
const THAI = /[\u0E00-\u0E7F]/;
/** Stands for a space no line may break at. It is one unit long, so places do not move. */
const HELD = "\u0000";

const dictionary = new Intl.Segmenter("th", { granularity: "word" });
/** Letters with a place of their own on the line: marks above and below do not count. */
const lettersIn = (text: string) =>
  // eslint-disable-next-line no-control-regex -- the held space of this file
  text.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E\s\u0000]/g, "").length;
const each = (text: string, part: string): number[] => {
  const found: number[] = [];
  for (let at = text.indexOf(part); at >= 0; at = text.indexOf(part, at + 1)) found.push(at);
  return found;
};
/** A word without the spaces it holds. */
const bareOf = (word: string) => word.replaceAll(HELD, "").trim();

/** The dictionary's words, put right: ๆ belongs to the word before it, a linking word stays whole. */
function wordsOf(phrase: string): string[] {
  const read = phrase.replaceAll("ๆ", " ");
  const ends = new Set([...dictionary.segment(read)].map((s) => s.index + s.segment.length));
  for (const link of SLIPS) {
    for (const at of each(read, link)) {
      const to = at + link.length;
      const inside = [...ends].filter((end) => end > at && end < to);
      if (inside.length === 0 || ends.has(to) || FOLLOWS.test(read[to] ?? "")) continue;
      if (read.startsWith("ตามอง", at)) continue;
      for (const end of inside) ends.delete(end);
      ends.add(at).add(to);
    }
  }
  // "ที่มา" is the word for origin to the dictionary and "that comes" to a reader.
  for (const at of each(read, "ที่มา")) ends.add(at + "ที่".length);
  for (const word of BOOK_WHOLE_WORDS) {
    for (const at of each(read, word)) {
      for (const end of ends) if (end > at && end < at + word.length) ends.delete(end);
      ends.add(at).add(at + word.length);
    }
  }
  const words: string[] = [];
  let from = 0;
  for (const to of [...ends].sort((a, b) => a - b)) {
    const word = phrase.slice(from, to);
    // eslint-disable-next-line no-control-regex -- the held space of this file
    if (words.length > 0 && /^[\sๆ\u0000]+$/.test(word)) words[words.length - 1] += word;
    else if (word !== "") words.push(word);
    from = to;
  }
  return words;
}

type Span = readonly [number, number];

/** A number with its unit, in digits or in words, and the small word before it. */
function numbersOf(text: string): Span[] {
  const spans: Span[] = [];
  for (const found of text.matchAll(BEFORE_DIGITS)) {
    const end = found.index + found[0].length;
    const unit =
      found[1] && /^[\u0E00-\u0E7F]/.test(text.slice(end))
        ? (wordsOf(text.slice(end).split(/\s/)[0] ?? "")[0] ?? "")
        : "";
    spans.push([found.index, unit ? end + unit.length : end - (found[1]?.length ?? 0)]);
  }
  const words = [...dictionary.segment(text.replaceAll("ๆ", " "))];
  for (let i = 0; i < words.length; i += 1) {
    let end = i;
    while (NUMBER_WORD.test(words[end]?.segment ?? "")) end += 1;
    const unit = words[end];
    if (end === i || unit === undefined || !THAI.test(unit.segment)) continue;
    spans.push([words[i]?.index ?? 0, unit.index + unit.segment.length]);
    i = end;
  }
  return spans;
}

/** How much it costs to end a line before a piece: nothing where a stretch opens. */
export const BOOK_CUT = { stretch: 0, lean: 1, piece: 2 } as const;
export type BookPiece = { text: string; before: number };

type Word = { text: string; first: string; last: string; span: Span | undefined; named: boolean };
type Held = { text: string; link: boolean; first: string; letters: number };

/** The words of a phrase with what each holds; `named` are the places of the brand's name. */
function heldPiecesOf(phrase: string, named: readonly Span[]): Held[] {
  const spans = [...named, ...numbersOf(phrase.replaceAll(HELD, " "))];
  const words: Word[] = [];
  let at = 0;
  for (const word of wordsOf(phrase)) {
    const from = at;
    at += word.length;
    const span = spans.find(([start, end]) => from < end && at > start);
    const last = words.at(-1);
    if (span !== undefined && last?.span === span) {
      last.text += word;
      last.last = word;
    } else {
      const isName = span !== undefined && named.includes(span);
      words.push({ text: word, first: word, last: word, span, named: isName });
    }
  }
  const pieces: Held[] = [];
  let holds: "nothing" | "any" | "full" = "nothing";
  let before = "";
  // Letters after the linking words a piece opens with.
  let opening = false;
  for (const word of words) {
    const { named: isName } = word;
    const things = bareOf(word.text) === "ของ" && TAKES_THINGS.has(before);
    const link = !isName && !things && BOOK_LINK_WORDS.has(bareOf(word.first));
    const runs = !isName && (RUNS.get(bareOf(word.first))?.has(before) ?? false);
    const light = link || (!isName && BOOK_SMALL_WORDS.has(bareOf(word.first)));
    const last = pieces.at(-1);
    if (last !== undefined && (things || runs || holds === "any" || (holds === "full" && !light))) {
      opening &&= link;
      last.text += word.text;
      if (!opening) last.letters += lettersIn(word.text);
    } else {
      opening = link;
      pieces.push({
        text: word.text,
        link,
        first: bareOf(word.first),
        letters: link ? 0 : lettersIn(word.text),
      });
    }
    before = bareOf(word.last);
    holds = isName
      ? "nothing"
      : things || BOOK_FIRST_WORDS.has(before)
        ? "full"
        : BOOK_LINK_WORDS.has(before) || BOOK_SMALL_WORDS.has(before)
          ? "any"
          : "nothing";
  }
  return pieces;
}

/** The pieces of a phrase, with what ending a line before each of them would cost. */
function cutOf(phrase: string, named: readonly Span[]): BookPiece[] {
  const found: Array<Held & { texts: string[] }> = [];
  for (const piece of heldPiecesOf(phrase, named)) {
    const open = found.at(-1);
    const goesOn =
      open?.first === "ที่" &&
      open.letters < 4 &&
      GOES_ON.has(piece.first) &&
      !PLACES.has(bareOf(open.texts.join("")).slice("ที่".length));
    if (open === undefined || (piece.link && !goesOn)) {
      found.push({ ...piece, texts: [piece.text] });
    } else {
      open.texts.push(piece.text);
      open.letters += piece.letters;
    }
  }
  const out: BookPiece[] = [];
  for (const { texts, first, letters } of found) {
    // Under four letters a stretch does not open: it leans on the one before it, or closes it.
    const short = (LEANS.has(first) || TIES.has(first) ? letters : lettersIn(texts.join(""))) < 4;
    const before =
      out.length === 0 || !short
        ? BOOK_CUT.stretch
        : LEANS.has(first)
          ? BOOK_CUT.lean
          : BOOK_CUT.piece;
    texts.forEach((text, i) => {
      // Under three letters a piece joins the one before it; so do เอง, แล้ว and a short stretch that closes.
      const joins =
        i > 0
          ? // eslint-disable-next-line no-control-regex -- the held space of this file
            lettersIn(text) < 3 || BOOK_LAST_WORDS.has(text.replace(/[\sๆ\u0000]+$/, ""))
          : before === BOOK_CUT.piece;
      const last = out.at(-1);
      if (last !== undefined && joins) last.text += text;
      else out.push({ text, before: i === 0 ? before : BOOK_CUT.piece });
    });
  }
  // A first piece of under four letters joins the one after it.
  const [first, second] = out;
  if (first !== undefined && second !== undefined && lettersIn(first.text) < 4) {
    second.text = first.text + second.text;
    out.shift();
  }
  if (out[0] !== undefined) out[0].before = BOOK_CUT.stretch;
  return out;
}

/** A phrase: the typed space before it, and its pieces. Joined, they are the text as typed. */
export type BookPhrase = { space: string; pieces: BookPiece[] };

/**
 * A Thai text as phrases of pieces. `named` are the places of the text where the brand's name, or a
 * group of it, stands: each is one word, and the spaces in it are held.
 */
export function bookPhrasesOf(text: string, named: readonly Span[] = []): BookPhrase[] {
  const spans = [...named, ...numbersOf(text)];
  const held = text
    .replace(/\s+(?=ๆ)/g, (space) => HELD.repeat(space.length))
    .replace(/\s/g, (space, at: number) =>
      spans.some(([from, to]) => at >= from && at < to - 1) ? HELD : space,
    );
  let end = 0;
  return [...held.matchAll(/\S+/g)].map((found) => {
    const from = found.index;
    const to = from + found[0].length;
    const space = text.slice(end, from);
    end = to;
    const inside = named
      .filter(([start, stop]) => start < to && stop > from)
      .map(([start, stop]): Span => [start - from, stop - from]);
    let at = from;
    const pieces = cutOf(found[0], inside).map(({ text: piece, before }) => {
      const start = at;
      at += piece.length;
      return { text: text.slice(start, at), before };
    });
    return { space, pieces };
  });
}

const textOf = (pieces: readonly BookPiece[]) => pieces.map((piece) => piece.text).join("");

/** The parts of a list of pieces that open at a cost of `before` or less. */
function partsAt<P extends BookPiece>(pieces: readonly P[], before: number): P[][] {
  const parts: P[][] = [];
  for (const piece of pieces) {
    const open = parts.at(-1);
    if (open === undefined || piece.before <= before) parts.push([piece]);
    else open.push(piece);
  }
  return parts;
}
export const bookStretchesOf = (pieces: readonly BookPiece[]): BookPiece[][] =>
  partsAt(pieces, BOOK_CUT.stretch);

/** A run of pieces on one line: `at` is the number of its first piece in the whole text. */
type Unit = BookPiece & { at: number };

/** What stays whole on a line of `room`: what fits it, else its parts, one step finer each time. */
function unitsOf(
  pieces: readonly Unit[],
  room: number,
  widthOf: (text: string) => number,
  before: number = BOOK_CUT.stretch,
): Unit[] {
  const [first] = pieces;
  if (first === undefined) return [];
  const text = textOf(pieces);
  if (pieces.length === 1 || widthOf(text) <= room) return [{ ...first, text }];
  return partsAt(pieces, before).flatMap((part) =>
    before === BOOK_CUT.piece
      ? [{ ...(part[0] as Unit), text: textOf(part) }]
      : unitsOf(part, room, widthOf, before + 1),
  );
}

type Best = { lines: number; cost: number; longest: number; squares: number; from: number };

/**
 * Where the lines of a run of units start: the fewest lines that hold them; among those the ones that
 * cost least, then the ones whose longest line is shortest, then the most even.
 */
function breakUp(
  units: readonly Unit[],
  gap: string,
  room: number,
  widthOf: (text: string) => number,
): number[] {
  const widths = units.map((unit) => widthOf(unit.text));
  const space = gap === "" ? 0 : widthOf(gap);
  const better = (a: Best, b: Best) =>
    a.lines - b.lines ||
    a.cost - b.cost ||
    Math.round((a.longest - b.longest) * 100) ||
    a.squares - b.squares;
  const best: Best[] = [{ lines: 0, cost: 0, longest: 0, squares: 0, from: 0 }];
  for (let to = 1; to <= units.length; to += 1) {
    let width = -space;
    for (let from = to - 1; from >= 0; from -= 1) {
      width += space + (widths[from] as number);
      if (width > room && from < to - 1) break;
      const held = best[from] as Best;
      const now: Best = {
        lines: held.lines + 1,
        cost: held.cost + (from === 0 ? 0 : (units[from] as Unit).before),
        longest: Math.max(held.longest, width),
        squares: held.squares + width * width,
        from,
      };
      const found = best[to];
      if (found === undefined || better(now, found) < 0) best[to] = now;
    }
  }
  const starts: number[] = [];
  for (let to = units.length; to > 0; to = (best[to] as Best).from) {
    starts.unshift((units[(best[to] as Best).from] as Unit).at);
  }
  return starts;
}

/**
 * The pieces a line starts at, counted through the whole text, where a line holds `room`: what the
 * size counts and what the page draws. A phrase longer than the line has its lines to itself.
 */
export function bookLineStartsOf(
  phrases: readonly BookPhrase[],
  room: number,
  widthOf: (text: string) => number,
): number[] {
  const starts: number[] = [];
  let whole: Unit[] = [];
  let at = 0;
  const flush = () => {
    starts.push(...breakUp(whole, " ", room, widthOf));
    whole = [];
  };
  for (const { pieces } of phrases) {
    const units = pieces.map((piece, i) => ({ ...piece, at: at + i }));
    at += pieces.length;
    const text = textOf(pieces);
    if (widthOf(text) <= room)
      whole.push({ text, before: BOOK_CUT.stretch, at: at - pieces.length });
    else {
      flush();
      starts.push(...breakUp(unitsOf(units, room, widthOf), "", room, widthOf));
    }
  }
  flush();
  return starts;
}
