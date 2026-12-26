/**
 * ORV-377, the seven changed pages of the customer's Brand Book, 1280 x 800, from one brand record.
 * Trial, not product code: plain functions that give HTML, so every measure of design.md can be read
 * and looked at with other brands, other lengths of text and missing data.
 */

const rgb = (h) => [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16));
const hex = (c) =>
  `#${c
    .map((v) => Math.round(v).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;
/** As CSS `color-mix(in srgb, a, b t)`. */
export const mix = (a, b, t) => hex(rgb(a).map((v, i) => v * (1 - t) + rgb(b)[i] * t));
const lum = (h) => {
  const [r, g, b] = rgb(h).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

/** The paints of the book, from the brand's small palette (`brand-palette-1`, ORV-363). */
export function paints(p) {
  const white = "#FFFFFF";
  const away = lum(p.onSig) > lum(p.sig) ? "#000000" : white;
  return {
    ...p,
    white,
    card: mix(p.ink, white, 0.05),
    bar: mix(p.paper, p.ink, 0.08),
    dot: mix(p.paper, p.ink, 0.28),
    hair: mix(p.paper, p.ink, 0.14),
    muted: mix(p.ink, p.paper, 0.32),
    mutedDark: mix(p.paper, p.ink, 0.28),
    edge: mix(p.sig, away, 0.3),
    // The logo in the brand's colour only where it reads as a shape (3:1), else in the text colour.
    logoOnPaper: ratio(p.sig, p.paper) >= 3 ? p.sig : p.ink,
    onSigDark: ratio(p.ink, p.sigDark) >= ratio(white, p.sigDark) ? p.ink : white,
  };
}

const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
/**
 * A stand-in for ORV-361's rule on where a Thai line may end, good enough for a drawing: a phrase
 * between two spaces moves to the next line as one piece, and a number stays with the word it counts.
 * Inside a long phrase the browser breaks between words, which is not good enough for the product.
 */
export const phrases = (s) =>
  /[\u0E00-\u0E7F]/.test(s)
    ? s
        .replace(/(\d) (?=[\u0E00-\u0E7F])/g, "$1\u00A0")
        .split(" ")
        .map((w) => `<span class="ph">${esc(w)}</span>`)
        .join(" ")
    : // A word with a hyphen in it stays whole ("one-off", "Hands-on").
      esc(s).replace(/[^\s]+-[^\s]+/g, (w) => `<span class="ph">${w}</span>`);
/**
 * The three words of the personality: a space between them in Thai, a comma elsewhere. Each word or
 * phrase moves to the next line whole, whatever its script, so the no-break space inside a phrase.
 */
const wordList = (b) => {
  const thai = /[\u0E00-\u0E7F]/.test(b.words.join(""));
  return b.words.map((w) => w.replace(/ /g, "\u00A0")).join(thai ? " " : ", ");
};
const box = (x, y, w, h) =>
  `left:${x}px;top:${y}px;${w === undefined ? "" : `width:${w}px;`}${h === undefined ? "" : `height:${h}px;`}`;
/**
 * How far apart the lines of a heading stand. Thai needs 1.44: in Anuphan a tone mark over a vowel
 * reaches 1.094 above the line and a vowel under a letter 0.297 below it, so at less than 1.39 they
 * touch. Latin letters need no more than `other`.
 */
const apart = (b, other) => `line-height:${b.lang === "th" ? 1.44 : other}`;
/** A text that takes the largest of its steps at which it fits its box; run.html measures. */
const fit = (text, steps, css, cls = "") =>
  `<div class="fit ${cls}" data-steps="${steps.join(",")}" style="${css}"><p>${phrases(text)}</p></div>`;
/** One piece of the logo as a shape that takes any colour. `piece`: whole, beside, symbol, name. */
const mark = (b, piece, css) => {
  const l = b.logo[piece];
  return l ? `<i class="mk" style="aspect-ratio:${l.w}/${l.h};--i:url(${l.src});${css}"></i>` : "";
};
/** Letters as a reader counts them: Thai vowels over and under a letter and tone marks add no width. */
const letters = (s) => s.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, "").length;
/**
 * `logo-room-1`: the whole logo stands only where its name can be read, which is at least 9 units a
 * letter (type of about 16). Else the symbol stands alone. A logo that is the name alone stays whole.
 */
const small = (b, w, alone, css) => {
  const { whole, name, symbol } = b.logo;
  const reads = !symbol || !name || (w * name.w) / whole.w >= letters(b.name) * 9;
  return reads
    ? mark(b, "whole", `width:${w}px;${css}`)
    : mark(b, "symbol", `width:${alone}px;${css}`);
};
/** Symbol and name side by side; the whole logo when nobody can tell the two apart. */
const beside = (b, h, css) =>
  b.logo.symbol
    ? `<span class="row" style="gap:${h * 0.32}px;${css}">${mark(b, "symbol", `height:${h}px`)}${mark(b, "name", `height:${h * 0.62}px`)}</span>`
    : `<span class="row" style="${css}">${mark(b, "whole", `height:${h * 0.8}px;max-width:220px`)}</span>`;
/** The square with the symbol: an app icon, a picture beside a message. Empty without a symbol. */
const tile = (b, size, radius, ground, paint) =>
  `<span class="ico" style="width:${size}px;height:${size}px;border-radius:${radius}px;background:${ground};color:${paint}">${mark(b, "symbol", `width:${Math.round(size * 0.66)}px`)}</span>`;

const T = {
  th: {
    book: "Brand Book",
    part: "04 ใช้งานจริง",
    draft: "ฉบับร่าง",
    madeBy: "AI ร่าง คุณเป็นคนเลือก",
    byRule: "ได้จากกฎ",
    logoLabel: "โลโก้เป็นภาพร่างจาก AI ยังไม่ใช่ไฟล์เวกเตอร์",
    photoLabel: "ภาพจาก AI ไม่ใช่ภาพถ่ายสถานที่ สินค้า หรือคนจริง",
    lookTitle: "แนวภาพ",
    lookLead: "ภาพทุกภาพของแบรนด์อยู่ในชุดเดียวกัน",
    sampleSite: "ตัวอย่าง ยังไม่มีเว็บไซต์นี้จริง",
    sampleTalk: "ตัวอย่างข้อความ ไม่ใช่บทสนทนาจริง",
    asks: {
      doubt: "ยังลังเลอยู่เลย",
      hello: "สวัสดี ขอสอบถามหน่อย",
      else: "สนใจ ขอรายละเอียดหน่อย",
    },
    nav: ["หน้าแรก", "เกี่ยวกับเรา", "ติดต่อ"],
    more: "ดูเพิ่มเติม",
    postsTitle: "โพสต์โซเชียล",
    postsLead: "ตัวอย่าง ยังไม่ได้โพสต์จริง",
    iconsTitle: "ไอคอนในสีของแบรนด์",
    iconsLead: "ชุดเดียว เส้นหนาเท่ากันทุกตัว ใช้กับเมนู ป้าย และเว็บไซต์",
    iconsNote: "ไอคอนฟรีชุด Lucide ชุดเดียวกันทุกแบรนด์",
    oneTitle: "แบรนด์ในหน้าเดียว",
    oneLead: "สรุปทั้งแบรนด์ ไว้คุยกับร้านป้ายและโรงพิมพ์",
    main: "สีหลัก",
    text: "ตัวอักษร",
    dark: "บนพื้นเข้ม",
    ground: "พื้นหลัง",
    heading: "หัวข้อ",
    body: "เนื้อความ",
    line: "ประโยคหลัก",
    idea: "ไอเดียหลัก",
    character: "บุคลิก",
    oneNote: "เป็นค่าสีของหน้าจอ สีบนงานพิมพ์จะต่างไป ให้ดูตัวอย่างพิมพ์ก่อน",
  },
  en: {
    book: "Brand Book",
    part: "04 In use",
    draft: "draft",
    madeBy: "Drafted by AI, chosen by you",
    byRule: "Worked out by rules",
    logoLabel: "The logo is an AI draft picture, not a vector file",
    photoLabel: "Made by AI. Not a photo of a real place, product or person.",
    lookTitle: "Picture style",
    lookLead: "Every picture of the brand belongs to one set",
    sampleSite: "Sample, this website does not exist yet",
    sampleTalk: "Sample messages, not a real conversation",
    asks: {
      doubt: "I am not sure yet",
      hello: "Hi, I have a question",
      else: "Hi, can you tell me more?",
    },
    nav: ["Home", "About us", "Contact"],
    more: "See more",
    postsTitle: "Social posts",
    postsLead: "Samples, not posted anywhere",
    iconsTitle: "Icons in the brand's colour",
    iconsLead: "One set, one line weight, for menus, signs and the website",
    iconsNote: "The free Lucide set, the same for every brand",
    oneTitle: "The brand on one page",
    oneLead: "The whole brand in short, to talk with a sign maker or a printer",
    main: "Main colour",
    text: "Text",
    dark: "On dark",
    ground: "Background",
    heading: "Headings",
    body: "Body text",
    line: "Key line",
    idea: "Core idea",
    character: "Personality",
    oneNote: "These are screen values. Print will differ, so look at a printed proof first.",
  },
};

/**
 * The four corners of ORV-361. `c` holds the paint of each: hs, he, fs, fe. `photo` puts the label of
 * the AI pictures in the row of the logo's label, before it, so that one keeps its place.
 */
function frame(b, n, c, { rule = false, logo = true, photo = false, name } = {}) {
  const t = T[b.lang];
  const labels = [photo && t.photoLabel, logo && t.logoLabel].filter(Boolean);
  return `<div class="hd"><span class="row" style="gap:10px;color:${c.hs}">${mark(b, "symbol", "height:26px")}${t.book}</span><span style="color:${c.he}">${t.part}</span></div>
<div class="ft one"><span style="color:${c.fs}">${rule ? t.byRule : t.madeBy}</span>${labels.length ? `<span class="row t14" style="gap:28px;color:${c.fe}">${labels.map((l) => `<span>${l}</span>`).join("")}</span>` : ""}</div>
<div class="ft two"><span class="nm" style="color:${c.fs}${name ? `;max-width:${name}px` : ""}">${esc(b.name)} ${t.draft}</span><span style="color:${c.fe}">${n}</span></div>`;
}
const all = (paint) => ({ hs: paint, he: paint, fs: paint, fe: paint });
/** `book-line-1`: the first key message of at most 30 letters, else the shortest, else the core idea. */
const bookLine = (b) =>
  b.messages?.find((m) => letters(m) <= 30) ??
  (b.messages ? [...b.messages].sort((x, y) => letters(x) - letters(y))[0] : undefined) ??
  b.idea;

/**
 * The brand's colour as a ground, with depth: the colour itself at `at`, and towards the edges a tint
 * that moves away from the text's own light. So words on it never read worse than on the plain colour.
 */
const flood = (c, at = "72% 46%") =>
  `radial-gradient(88% 116% at ${at},${c.sig} 22%,${c.edge} 100%)`;
/** The symbol very large and cropped, one colour, low contrast. A logo of the name alone has none. */
const giant = (b, css, paint, share = 0.17) =>
  mark(b, "symbolBig", `position:absolute;color:${paint};opacity:${share};${css}`);
/** What a field shows where a picture would stand: the brand's colour, and the logo as its subject. */
const stand = (b, c, at, w, share) =>
  `<div class="a" style="inset:0;background:${flood(c, at)}"></div>${b.logo.symbol ? giant(b, w, c.onSig, share) : ""}`;
const picture = (src, css, at = "50% 50%") =>
  `<div class="a pic" style="${css};background-image:url(${src});background-position:${at}"></div>`;
const wide = (b) => b.logo.whole.w > b.logo.whole.h * 1.8;

export const PAGES = {
  /** 37, the brand's main picture. */
  37(b) {
    const c = paints(b.paint);
    // Beside the large symbol the line keeps to its own half, so that no letter stands on the symbol.
    const room = b.pictures || !b.logo.symbol ? 800 : 620;
    const line = fit(
      bookLine(b),
      [92, 76, 62, 52, 44, 36, 30],
      `${box(51.2, 118, room, 352)}${apart(b, 1.2)}`,
      "h a words",
    );
    const logo = (css) =>
      small(b, wide(b) ? 230 : 160, 110, `position:absolute;right:64px;bottom:96px;${css}`);
    if (!b.pictures) {
      const alone = b.logo.symbol ? "" : "width:380px";
      return `<div class="pg" style="background:${flood(c)};color:${c.onSig}">${giant(b, "width:800px;right:-210px;top:-225px", c.onSig)}${line}${logo(alone)}${frame(b, 37, all(c.onSig))}</div>`;
    }
    const corner = { hs: "var(--top)", he: "var(--top)", fs: "var(--foot)", fe: "var(--foot)" };
    return `<div class="pg onpic" data-src="${b.pictures[0]}" data-dark="${c.ink}" data-light="${c.white}" style="color:var(--top)">${picture(b.pictures[0], "inset:0")}<div class="a veil" style="inset:0"></div>${line}${logo("color:var(--foot)")}${frame(b, 37, corner, { photo: true })}</div>`;
  },

  /** 38, the picture style. It needs a mood board; without one the page asks for it. */
  38(b) {
    if (!b.pictures) return null;
    const c = paints(b.paint);
    const t = T[b.lang];
    // Last picture first: the first one filled the page before this one. A picture that was not
    // drawn leaves no hole, the ones that are there take its place.
    const shown = [...b.pictures].reverse();
    const at = {
      1: [[440, 102.4, 788.8, 601.6]],
      2: [
        [440, 102.4, 480, 601.6],
        [940, 102.4, 288.8, 601.6],
      ],
      3: [
        [440, 102.4, 480, 601.6],
        [940, 102.4, 288.8, 290.8],
        [940, 413.2, 288.8, 290.8],
      ],
    }[shown.length];
    return `<div class="pg" style="background:${c.paper};color:${c.ink}">${frame(b, 38, all(c.muted), { logo: false, photo: true })}
<div class="a" style="${box(51.2, 150, 352)}"><h2>${t.lookTitle}</h2><p class="b" style="margin-top:14px;color:${c.muted}">${phrases(t.lookLead)}</p>
<div class="chips" data-steps="27,24,21,18" style="width:352px">${b.look.map((w) => `<b class="chip" style="background:${c.sig};color:${c.onSig}"><span>${esc(w)}</span></b>`).join("")}</div></div>
${shown.map((src, i) => picture(src, `${box(...at[i])}border-radius:22px`)).join("")}</div>`;
  },

  /** 39, messages to customers. */
  39(b) {
    const c = paints(b.paint);
    const t = T[b.lang];
    // The brand's voice answers a customer who hesitates, else one who says hello (ORV-376). Without
    // either the positioning answers. The customer's line fits the answer and is ours, never the brand's.
    const said = ["doubt", "hello"].find((k) => b.say?.[k]);
    const reply = said ? b.say[said] : b.positioning;
    const sym = b.logo.symbol;
    const back = b.pictures
      ? `${picture(b.pictures[0], "inset:0", "50% 70%")}<div class="a" style="inset:0;background:#0003"></div>`
      : stand(b, c, "50% 46%", "width:520px;left:70px;top:-60px");
    return `<div class="pg" style="background:${c.ink};color:${c.paper}">${frame(b, 39, all(c.mutedDark), { photo: !!b.pictures })}
<div class="a r" style="${box(51.2, 102.4, 660, 290.8)}">${back}<div class="a card" style="left:88px;top:50%;transform:translateY(-50%);width:484px;background:${c.white};color:${c.ink}">${sym ? tile(b, 66, 17, c.sig, c.onSig) : ""}<div style="min-width:0"><b class="t21 nm">${esc(b.name)}</b><p class="s clamp3">${phrases(b.messages?.[0] ?? b.idea)}</p></div></div></div>
<div class="a r" style="${box(731.2, 102.4, 497.6, 290.8)}background:${c.sig}"><div class="a" style="left:48px;right:-30px;top:84px;height:260px;background:${c.paper};border-radius:18px 0 0 0;color:${c.ink}"><div class="row" style="gap:12px;padding:16px 22px;font:500 18px var(--body)">${mark(b, "symbol", `width:26px;color:${c.logoOnPaper}`)}<span class="nm">${esc(b.name)}</span></div><div style="margin:0 20px;padding:12px 22px;border-radius:99px;background:${c.bar};font:400 18px var(--body);color:${c.muted}">${t.sampleSite}</div></div></div>
${sym ? `<div class="a r mid" style="${box(51.2, 413.2, 330, 290.8)}background:${c.sigDark}">${tile(b, 168, 40, c.ink, c.paper)}</div>` : ""}
<div class="a r" style="${sym ? box(401.2, 413.2, 827.6, 290.8) : box(51.2, 413.2, 1177.6, 290.8)}background:${c.card}"><p class="a s" style="left:40px;top:26px;color:${c.mutedDark}">${t.sampleTalk}</p><div class="a chat"><div class="say end" style="background:${c.sig};color:${c.onSig}">${phrases(t.asks[said ?? "else"])}</div><div class="row" style="gap:16px;align-items:flex-end;margin-top:20px">${sym ? tile(b, 52, 26, c.sig, c.onSig) : `<span class="ico" style="width:52px;height:52px;border-radius:26px;background:${c.sig}"></span>`}<div class="say start" style="background:${c.paper};color:${c.ink}">${fit(reply, [27, 24, 21], "max-width:620px;max-height:108px;line-height:1.62", "t")}</div></div></div></div></div>`;
  },

  /** 40, a sample website: the first screen of a home page. */
  40(b) {
    const c = paints(b.paint);
    const t = T[b.lang];
    const at = `${box(504, 122, 516, 480)}border-radius:20px 0 0 0`;
    const side = b.pictures
      ? picture(b.pictures[2] ?? b.pictures[0], at)
      : `<div class="a" style="${at};overflow:hidden">${stand(b, c, "60% 50%", "width:620px;left:60px;top:-20px", 0.22)}${b.logo.symbol ? "" : `<div class="a mid" style="inset:0">${mark(b, "whole", `width:300px;color:${c.onSig}`)}</div>`}</div>`;
    const line = bookLine(b);
    const text = b.messages?.find((m) => m !== line) ?? b.positioning;
    return `<div class="pg" style="background:${c.sig};color:${c.onSig}">${frame(b, 40, all(c.onSig), { photo: !!b.pictures })}
<div class="a win" style="${box(130, 102.4, 1020, 601.6)}background:${c.paper};color:${c.ink}"><div class="row bar" style="background:${c.bar}">${`<i style="background:${c.dot}"></i>`.repeat(3)}<span style="background:${c.white};color:${c.muted}">${t.sampleSite}</span></div>
<div class="row" style="justify-content:space-between;height:76px;padding:0 40px;font:500 18px var(--body)">${beside(b, 36, `color:${c.logoOnPaper}`)}<span class="row" style="gap:32px">${t.nav.map((w) => `<span>${w}</span>`).join("")}</span></div>
${side}<div class="a col" style="${box(40, 122, 440, 480)}">${fit(line, [58, 48, 40, 34, 28, 24], `width:440px;max-height:232px;${apart(b, 1.25)}`, "h")}<p class="b clamp4" style="color:${c.muted};margin:16px 0 26px">${phrases(text)}</p><b class="btn" style="background:${c.sig};color:${c.onSig}">${t.more}</b></div></div></div>`;
  },

  /** 42, three social posts, four by five. */
  42(b) {
    const c = paints(b.paint);
    const t = T[b.lang];
    const said = bookLine(b);
    const rest = (b.messages ?? []).filter((m) => m !== said).sort((x, y) => x.length - y.length);
    const second = rest[0] ?? wordList(b);
    const third = rest[1];
    const [y, h] = [228, 472];
    const top = b.pictures
      ? picture(b.pictures[1] ?? b.pictures[0], "left:0;right:0;top:0;height:328px")
      : `<div class="a" style="left:0;right:0;top:0;height:328px;overflow:hidden">${stand(b, c, "50% 50%", "width:470px;left:-46px;top:-50px", 0.24)}${b.logo.symbol ? "" : `<div class="a mid" style="inset:0">${mark(b, "whole", `width:250px;color:${c.onSig}`)}</div>`}</div>`;
    return `<div class="pg" style="background:${c.paper};color:${c.ink}">${frame(b, 42, all(c.muted), { photo: !!b.pictures })}<div class="a" style="${box(51.2, 104)}"><h2>${t.postsTitle}</h2><p class="b" style="margin-top:6px;color:${c.muted}">${t.postsLead}</p></div>
<div class="a r" style="${box(51.2, y, 379.2, h)}background:${c.sig};color:${c.onSig}">${fit(said, [50, 42, 36, 30, 26, 22], `${box(36, 36, 307, 250)}${apart(b, 1.28)}`, "h a")}${small(b, wide(b) ? 180 : 112, 64, "position:absolute;left:36px;bottom:34px")}</div>
<div class="a r" style="${box(450.4, y, 379.2, h)}background:${c.sigDark};color:${c.onSigDark}">${top}<div class="a row" style="left:32px;right:30px;top:328px;height:144px;gap:18px;justify-content:space-between">${fit(second, [33, 28, 24, 21], `width:${b.logo.symbol ? 246 : 317}px;max-height:110px;${apart(b, 1.34)}`, "h")}${mark(b, "symbol", "width:54px")}</div></div>
<div class="a r" style="${box(849.6, y, 379.2, h)}background:${c.ink};color:${c.sigDark}">${third ? `${fit(third, [36, 32, 28, 24], `${box(36, 36, 307, 300)}${apart(b, 1.34)}`, "h a")}${mark(b, b.logo.name ? "name" : "whole", `position:absolute;left:36px;bottom:42px;width:160px;color:${c.paper}`)}` : `<div class="a mid" style="inset:0">${small(b, 236, 150, "")}</div>`}</div></div>`;
  },

  /** 49, icons in the brand's colour. */
  49(b, icons) {
    const c = paints(b.paint);
    const t = T[b.lang];
    return `<div class="pg" style="background:${c.ink};color:${c.paper}">${frame(b, 49, all(c.mutedDark), { rule: true, logo: false })}<div class="a" style="${box(51.2, 115)}display:grid;grid-template-columns:repeat(4,132px);gap:16px">${Object.values(
      icons,
    )
      .map(
        (s) =>
          `<span class="ico" style="width:132px;height:132px;border-radius:20px;background:${c.card};color:${c.sigDark}"><svg viewBox="0 0 24 24">${s}</svg></span>`,
      )
      .join(
        "",
      )}</div><div class="a" style="${box(720, 250, 470)}"><h2>${t.iconsTitle}</h2><p class="b" style="margin-top:16px;color:${c.mutedDark}">${phrases(t.iconsLead)}</p><p class="s" style="margin-top:26px;color:${c.mutedDark}">${t.iconsNote}</p></div></div>`;
  },

  /** 50, the brand on one page. */
  50(b) {
    const c = paints(b.paint);
    const t = T[b.lang];
    const roles = [
      [c.sig, t.main, c.onSig],
      [c.ink, t.text, c.paper],
      [c.sigDark, t.dark, c.onSigDark],
      [c.paper, t.ground, c.ink],
    ];
    // A value that two roles share stands once and names both, and the others take its room.
    const sw = roles
      .filter(([g], i) => roles.findIndex(([h]) => h === g) === i)
      .map(([g, , k]) => [
        g,
        roles
          .filter(([h]) => h === g)
          .map(([, n]) => n)
          .join(", "),
        k,
      ]);
    const face = (label, name, font, weight) =>
      `<div class="face" style="border-color:${c.hair}"><span class="s" style="color:${c.muted}">${label} ${name}</span><div style="font:${weight} 38px/1.42 ${font}">${b.sample}</div></div>`;
    const lead = [b.messages ? t.line : t.idea, bookLine(b)];
    return `<div class="pg" style="background:${c.paper};color:${c.ink}"><div class="a mid" style="${box(0, 0, 470, 800)}background:${c.sig};color:${c.onSig}">${mark(b, "whole", wide(b) ? "width:350px" : "width:290px")}</div>${frame(b, 50, { hs: c.onSig, he: c.muted, fs: c.onSig, fe: c.muted }, { name: 380 })}
<div class="a" style="${box(526, 102.4, 702.8, 601.6)}"><h2>${t.oneTitle}</h2><p class="b" style="margin-top:4px;color:${c.muted}">${phrases(t.oneLead)}</p>
<div class="g4" style="margin-top:28px;grid-template-columns:repeat(${sw.length},1fr)">${sw.map(([g, n, k]) => `<div class="sw" style="background:${g};color:${k};border-color:${g === c.paper ? c.hair : g}"><span class="s">${n}</span><b>${g}</b></div>`).join("")}</div>
<p class="s" style="margin-top:12px;color:${c.muted}">${phrases(t.oneNote)}</p>
<div class="g2" style="margin-top:20px">${face(t.heading, b.fonts.heading, "var(--head)", 600)}${face(t.body, b.fonts.body, "var(--body)", 400)}</div>
<div class="g2" style="margin-top:24px"><div><span class="s" style="color:${c.muted}">${lead[0]}</span>${fit(lead[1], [27, 24, 21], "width:344px;max-height:122px;line-height:1.44", "h")}</div><div><span class="s" style="color:${c.muted}">${t.character}</span>${fit(wordList(b), [27, 24, 21], "width:344px;max-height:122px;line-height:1.44", "h")}</div></div></div></div>`;
  },
};
