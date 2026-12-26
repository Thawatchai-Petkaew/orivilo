/**
 * `phrase-first-2` (ORV-361 design, section 6): where a line of large Thai may end, and where it does. A
 * reference to port into `book-fit.ts`, tried on the built pages. `node phrase-first-2.mjs` prints the rows
 * of the design. A text is cut into phrases (between two typed spaces), a phrase into stretches (each opened
 * by a linking word), a stretch into pieces no line may end in.
 */

const list = (words) => new Set(words.split(" "));
/** A stretch opens at one of these. */
export const LINKS = list(
  "และ หรือ แต่ ที่ ซึ่ง เพื่อ เพราะ จาก ใน ของ ก่อน เมื่อ ว่า ก็ กับ ให้ สำหรับ ไม่ โดย ด้วย ตั้งแต่ ตาม บน พร้อม คือ จน แค่ อยาก ต้อง",
);
/** These lean: with a short word after them they stay with what stands before them ("ออกจากบ้าน"). */
const LEANS = list("ที่ จาก ใน ของ กับ ให้ ด้วย ตาม บน");
/** And these close it: no line ends before them ("นอนไม่หลับ", "รีบแค่ไหน"). */
const TIES = list("ไม่ แค่");
/** ที่ with a short word that names no place goes on through these: "ที่รู้ว่าใครปลูก", "ที่สีไม่เข้ากับของเดิม". */
const GOES_ON = new Set([...LEANS, ...TIES, "ว่า", "ก่อน"]);
const PLACES = list("บ้าน ร้าน ห้อง สวน ไร่ ครัว");
/** A line never ends on one of these, nor on a linking word: each holds the word after it. */
export const SMALL = list(
  "เป็น กว่า ทุก การ ความ นัก ใบ ยัง จะ ควร มี ไม่มี ไม่ใช่ ใช้ ทำให้ ถึง จนถึง ภายใน เหมือน สิ่ง แบบ ตอน ช่วง ราย เฉพาะ หลาย บาง แต่ละ อีก ทั้ง ออก เพิ่ง กำลัง เคย ทัน สัก ถ้า รู้สึก",
);
/** The first word of a compound holds the word after it when that is neither small nor linking: "คนเดิม", but "คน / ที่". */
const HEADS = list(
  "คน คุณ ผู้ เจ้า แม่ พ่อ พี่ ลูก เด็ก ชาว ช่าง วัย ร้าน บ้าน ห้อง สวน เครื่อง อาหาร ข้าว ขนม น้ำ ชา ถั่ว เมล็ด ดิน งาน วัน หน้า หลัง ข้าง ด้าน ริม ปาก ท้าย ต้น ปลาย สุด สิ้น ระหว่าง ใกล้ ตรง ต่าง ทำ จัด รับ ตัด ถ่าย เดิน นอน พัก",
);
/** These stay with the one word before them: "จัดส่งถึงบ้าน", "มาถึงภายในสองชั่วโมง". */
const RUNS = new Map([
  ["ส่ง", list("จัด รับ")],
  ["ตรง", list("ส่ง")],
  ["ถึง", list("ส่ง ตรง ไป มา")],
]);
/** One word each, where the dictionary makes two of them: compounds, places, loan words. */
const WHOLE = [
  "ที่ระลึก ผู้สูงอายุ สัตว์เลี้ยง นักท่องเที่ยว มือสอง มืออาชีพ รถเข็น เครื่องใช้ เตาถ่าน แผนไทย ผิวหน้า ปลอดสาร",
  "ผ่อนคลาย ทำความสะอาด หยอดเหรียญ หาเลี้ยงชีพ ความรู้สึก กลิ่นหอม เต็มที่ พอเพียง ไว้วางใจ ตรงไปตรงมา ไม้สัก โรงพยาบาล โรงอาหาร ห้างสรรพสินค้า ซูเปอร์มาร์เก็ต มินิมาร์ต",
  "ออเดอร์ โฮมเมด โฮมสเตย์ โฮสเทล รีสอร์ต ดีไซน์ ดีไซเนอร์ มินิมอล วินเทจ สเต๊ก เบอร์เกอร์ โยเกิร์ต วีแกน คอลลาเจน",
  "คอนเทนต์ เวิร์กช็อป แพ็กเกจ แฟรนไชส์ สกูตเตอร์ พรีออเดอร์ แมสเสจ กลูเตน ปลายทาง ต้นตำรับ ผ้าไหม",
].flatMap((words) => words.split(" "));
/** After one of these ของ is the word for things: "ส่งของ / ที่ใช้รถ", "ซื้อของฝาก". */
const TAKES_THINGS = list("ส่ง ซื้อ ขาย ใช้ มี กิน เก็บ ทำ สร้าง เห็น");
/** These close the word before them, as every word of one or two letters does ("ตัวเอง", "กลุ่มเล็ก", "ชื่นใจ"). */
const CLOSES = list(
  "เอง แล้ว ใหม่ เก่า เล็ก ใหญ่ ง่าย ยาก เร็ว มาก น้อย เดิม เดียว แรก จริง เสมอ เที่ยง",
);
/** Before a loan word the dictionary cuts these in two ("ตา / มออเดอร์"). */
const SLIPS = "จาก ของ ตาม โดย ก่อน ต้อง เพราะ".split(" ");
const NUMBER = /^(?:หนึ่ง|เอ็ด|สอง|ยี่|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ|ร้อย|พัน|หมื่น|แสน|ล้าน)+$/;
const BEFORE_DIGITS = new RegExp(
  `(?:(?:${[...LINKS, ...SMALL].join("|")})\\s)?\\d[\\d.,:%-]*(\\s)?`,
  "g",
);
const FOLLOWS = /[\u0E30-\u0E3A\u0E45-\u0E4E]/;
const HELD = "\u0000";

const dictionary = new Intl.Segmenter("th", { granularity: "word" });
/** Letters with a place of their own on the line: marks above and below do not count. */
const lettersIn = (text) => text.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E\s\u0000]/g, "").length;
const each = (text, part) => {
  const found = [];
  for (let at = text.indexOf(part); at >= 0; at = text.indexOf(part, at + 1)) found.push(at);
  return found;
};

/** A word without the spaces it holds. */
const bareOf = (word) => word.replaceAll(HELD, "").trim();

/** The dictionary's words, put right: ๆ belongs to the word before it, a linking word stays whole. */
function wordsOf(phrase) {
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
  for (const word of WHOLE) {
    for (const at of each(read, word)) {
      for (const end of ends) if (end > at && end < at + word.length) ends.delete(end);
      ends.add(at).add(at + word.length);
    }
  }
  const words = [];
  let from = 0;
  for (const to of [...ends].sort((a, b) => a - b)) {
    const word = phrase.slice(from, to);
    if (words.length > 0 && /^[\sๆ\u0000]+$/.test(word)) words[words.length - 1] += word;
    else if (word !== "") words.push(word);
    from = to;
  }
  return words;
}

/** What is one word whatever the dictionary says: the kept name, and a number with its unit ("ใน 5 นาที"). */
function heldOf(text, name) {
  const spans = name ? each(text, name).map((at) => [at, at + name.length]) : [];
  for (const found of text.matchAll(BEFORE_DIGITS)) {
    const end = found.index + found[0].length;
    const unit =
      found[1] && /^[\u0E00-\u0E7F]/.test(text.slice(end))
        ? wordsOf(text.slice(end).split(/\s/)[0])[0]
        : "";
    spans.push([found.index, unit ? end + unit.length : end - (found[1]?.length ?? 0)]);
  }
  const words = [...dictionary.segment(text.replaceAll("ๆ", " "))];
  for (let i = 0; i < words.length; i += 1) {
    let end = i;
    while (NUMBER.test(words[end]?.segment ?? "")) end += 1;
    const unit = words[end];
    if (end === i || unit === undefined || !/[\u0E00-\u0E7F]/.test(unit.segment)) continue;
    spans.push([words[i].index, unit.index + unit.segment.length]);
    i = end;
  }
  return spans;
}

/** The pieces of a phrase, each with whether it opens a stretch. */
function piecesOf(phrase, name) {
  const spans = heldOf(phrase.replaceAll(HELD, " "), name);
  const words = [];
  let at = 0;
  for (const word of wordsOf(phrase)) {
    const from = at;
    at += word.length;
    const span = spans.find(([start, end]) => from < end && at > start);
    const last = words.at(-1);
    if (span !== undefined && last?.span === span)
      Object.assign(last, { text: last.text + word, last: word });
    else words.push({ text: word, first: word, last: word, span });
  }
  const pieces = [];
  let holds = "nothing";
  let before = "";
  // Letters after the linking words a piece opens with.
  let opening = false;
  for (const word of words) {
    const named = name !== undefined && word.text.replaceAll(HELD, " ").trim() === name;
    const things = bareOf(word.text) === "ของ" && TAKES_THINGS.has(before);
    const link = !named && !things && LINKS.has(bareOf(word.first));
    const runs = !named && RUNS.get(bareOf(word.first))?.has(before);
    const light = link || (!named && SMALL.has(bareOf(word.first)));
    if (pieces.length > 0 && (things || runs || holds === "any" || (holds === "full" && !light))) {
      const last = pieces[pieces.length - 1];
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
    holds = named
      ? "nothing"
      : things || HEADS.has(before)
        ? "full"
        : LINKS.has(before) || SMALL.has(before)
          ? "any"
          : "nothing";
  }
  return pieces;
}

/** How much it costs to end a line before a piece: nothing where a stretch opens. */
export const STRETCH = 0;
export const LEAN = 1;
export const PIECE = 2;

/** The pieces of a phrase as `{ text, before }`: what ending a line before each of them would cost. */
function cutOf(phrase, name) {
  const found = [];
  for (const piece of piecesOf(phrase, name)) {
    const open = found.at(-1);
    const goesOn =
      open?.first === "ที่" &&
      open.letters < 4 &&
      GOES_ON.has(piece.first) &&
      !PLACES.has(bareOf(open.texts.join("")).slice("ที่".length));
    if (open === undefined || (piece.link && !goesOn))
      found.push({ ...piece, texts: [piece.text] });
    else {
      found.at(-1).texts.push(piece.text);
      found.at(-1).letters += piece.letters;
    }
  }
  const out = [];
  for (const { texts, first, letters } of found) {
    // Under four letters a stretch does not open: it leans on the one before it, or closes it.
    const short = (LEANS.has(first) || TIES.has(first) ? letters : lettersIn(texts.join(""))) < 4;
    const before = out.length === 0 || !short ? STRETCH : LEANS.has(first) ? LEAN : PIECE;
    texts.forEach((text, i) => {
      // Under three letters a piece joins the one before it; so do เอง, แล้ว and a short stretch that closes.
      const joins =
        i > 0
          ? lettersIn(text) < 3 || CLOSES.has(text.replace(/[\sๆ\u0000]+$/, ""))
          : before === PIECE;
      if (out.length > 0 && joins) out[out.length - 1].text += text;
      else out.push({ text, before: i === 0 ? before : PIECE });
    });
  }
  // A first piece of under four letters joins the one after it.
  if (out.length > 1 && lettersIn(out[0].text) < 4) out[1].text = out.shift().text + out[0].text;
  if (out.length > 0) out[0].before = STRETCH;
  return out;
}

/** A Thai text as phrases of pieces. `name` is the brand's name where it is kept whole. */
export function phrasesOf(text, name) {
  const spans = heldOf(text, name);
  return text
    .replace(/\s+(?=ๆ)/g, (space) => HELD.repeat(space.length))
    .replace(/\s/g, (space, at) =>
      spans.some(([from, to]) => at >= from && at < to - 1) ? HELD : space,
    )
    .split(/\s+/)
    .filter(Boolean)
    .map((phrase) =>
      cutOf(phrase, name).map(({ text, before }) => ({ text: text.replaceAll(HELD, " "), before })),
    );
}

const textOf = (pieces) => pieces.map((piece) => piece.text).join("");
/** The parts of a list of pieces that open at a cost of `before` or less. */
const partsAt = (pieces, before) => {
  const parts = [];
  for (const piece of pieces) {
    if (parts.length === 0 || piece.before <= before) parts.push([piece]);
    else parts.at(-1).push(piece);
  }
  return parts;
};
export const stretchesOf = (phrase) => partsAt(phrase, STRETCH);

/** What stays whole on a line of `room`: what fits it, else its parts, one step finer each time. */
function unitsOf(pieces, room, widthOf, before = STRETCH) {
  const text = textOf(pieces);
  if (pieces.length === 1 || widthOf(text) <= room) return [{ text, before: pieces[0].before }];
  return partsAt(pieces, before).flatMap((part) =>
    before === PIECE
      ? [{ text: textOf(part), before: part[0].before }]
      : unitsOf(part, room, widthOf, before + 1),
  );
}

/**
 * The lines of a run of units: the fewest that hold them; among those the ones that cost least, then the
 * ones whose longest line is shortest, then the most even.
 */
function breakUp(units, gap, room, widthOf) {
  const widths = units.map((unit) => widthOf(unit.text));
  const space = gap === "" ? 0 : widthOf(gap);
  const none = { lines: Infinity };
  const better = (a, b) =>
    a.lines - b.lines ||
    a.cost - b.cost ||
    Math.round((a.longest - b.longest) * 100) ||
    a.squares - b.squares;
  const best = [{ lines: 0, cost: 0, longest: 0, squares: 0, from: 0 }];
  for (let to = 1; to <= units.length; to += 1) {
    best[to] = none;
    let width = -space;
    for (let from = to - 1; from >= 0; from -= 1) {
      width += space + widths[from];
      if (width > room && from < to - 1) break;
      const held = best[from];
      const now = {
        lines: held.lines + 1,
        cost: held.cost + (from === 0 ? 0 : units[from].before),
        longest: Math.max(held.longest, width),
        squares: held.squares + width * width,
        from,
      };
      if (best[to].lines === Infinity || better(now, best[to]) < 0) best[to] = now;
    }
  }
  const lines = [];
  for (let to = units.length; to > 0; to = best[to].from) {
    lines.unshift(
      units
        .slice(best[to].from, to)
        .map((unit) => unit.text)
        .join(gap),
    );
  }
  return lines;
}

/** The lines of a text where a line holds `room`: what `fit` counts and what the page draws. */
export function linesOf(phrases, room, widthOf) {
  const lines = [];
  let whole = [];
  const flush = () => {
    lines.push(...breakUp(whole, " ", room, widthOf));
    whole = [];
  };
  for (const phrase of phrases) {
    const text = textOf(phrase);
    if (widthOf(text) <= room) whole.push({ text, before: STRETCH });
    else {
      // A phrase longer than the line has its lines to itself.
      flush();
      lines.push(...breakUp(unitsOf(phrase, room, widthOf), "", room, widthOf));
    }
  }
  flush();
  return lines;
}

/** The rows of the design: "/" a stretch opens, "~" one that leans, "|" a piece, "+" a typed space. */
export const ROWS = [
  "นมกล่องจากร้านสะดวกซื้อและรถเข็นหน้าตลาด",
  "ผู้ปกครองที่อยากให้ลูกใช้เวลาหน้าจอให้เกิดประโยชน์",
  "พ่อแม่ที่ต้องรีบออกจากบ้านตั้งแต่เจ็ดโมง",
  "ไรเดอร์ส่งของที่ใช้รถวันละหลายชั่วโมง",
  "น้ำเต้าหู้คั้นสดส่งถึงบ้านตอนเช้า",
  "ฝากเพื่อนก็เกรงใจ ฝากโรงพยาบาลสัตว์แมวก็เครียด",
  "เวลาพักเที่ยงของพนักงานสำคัญกว่าความสะดวกของเรา",
  "ก่อนตัดสินใจเปลี่ยนอะไหล่ทุกครั้ง",
  "ชาใบเต็มจากไร่เดียวที่รู้ว่าใครปลูก",
  "ร้านซ่อมทั่วไปเปลี่ยนสายหรือซิปที่สีไม่เข้ากับของเดิม",
  "ครอบครัวก็ควรได้กินของอุ่นๆ ที่คั้นมาใหม่",
  "สำหรับงานเลี้ยงที่อยากได้ขนมไทยทำสด",
  "บ่ายแล้วง่วง แต่กาแฟอีกแก้วทำให้นอนไม่หลับ",
  "ครัวใหม่มีกลิ่นสี และยังไม่เป็นของตัวเอง",
  "ห้านาทีเงียบ ๆ ที่หนึ่งในใจของคนทำงาน",
  "เก็บเห็ดตามออเดอร์ ไม่ใช่ขนมจากร้านเบเกอรี่",
  "อิ่มทั้งวันในหนึ่งร้อยห้าสิบบาท",
];
const MARKS = { [STRETCH]: " / ", [LEAN]: " ~ ", [PIECE]: "|" };
export const show = (text, name) =>
  phrasesOf(text, name)
    .map((phrase) =>
      phrase.map((piece, i) => (i === 0 ? "" : MARKS[piece.before]) + piece.text).join(""),
    )
    .join(" + ");

if (process.argv[1]?.endsWith("phrase-first-2.mjs")) for (const row of ROWS) console.log(show(row));
