import {
  bookPagesOf,
  brandPaletteOf,
  classifyHex,
  type BookPages,
  type BusinessView,
  type LogoKit,
  logoFrameOf,
  LOGO_PROMPT_VERSION,
  type SavedBusiness,
  type StoredEntry,
  storedEntrySchema,
  storedIntakeSchema,
  type StoredLogoRound,
  toBusinessView,
} from "@orivilo/intent-engine";
import { type Mark, MARKS } from "./brand-book-marks.data";
import { type BookSays, bookSaysOf } from "./brand-book-says";
import { held } from "./brand-book-text";

/**
 * Fixture data for the Brand Book stories: the four made-up brands of the design's mock (ORV-361
 * design section 13) and their stress forms. Not real businesses: nobody gave these answers, no model
 * drafted anything and nothing was saved. The logos are shapes drawn by hand in code and cut into
 * outlines, and their label reads `fixture/drawn-by-hand-1` where a model id will stand. Each book
 * goes through the engine's `toBusinessView` and `bookPagesOf`; a picked colour and a state are set
 * on the view by hand, as no story calls a draft service.
 */

export const FIXTURE_MODEL = "fixture/drawn-by-hand-1";
const AT = "2026-12-24T01:00:00.000Z";
const INTAKE_ID = "intake-book";

export type BookFixture = {
  book: BookPages;
  says: BookSays;
  sources: Record<string, string>;
  kits: Record<string, LogoKit>;
  picture: { src: string; fileName: string } | null;
};

export type BrandSpec = {
  id: "tea" | "stall" | "clinic" | "night";
  name: string;
  offer: string;
  industry: string;
  customers: string | null;
  problem: string | null;
  alternatives: string | null;
  value: string;
  statement: string;
  idea: string;
  remember: string;
  words: string;
  never: string;
  /** Playful, expressive, structured, warm, premium, 1 to 5. */
  points: [number, number, number, number, number];
  scripts: "thai-latin" | "thai" | "latin";
  neutral: "warm" | "cool" | "near";
  canvas: "soft" | "bright";
  hex: string;
  /** A colour picked from an offer, with its name, reason and the words it starts from. */
  offered?: { name: string; reason: string; quote: string } | undefined;
  rivals: Array<[string, string]>;
  wordmark?: true;
  drawn: [string, string?];
  drafts: string[];
  picked: number;
};

export const SPECS: Record<BrandSpec["id"], BrandSpec> = {
  tea: {
    id: "tea",
    name: "หมอกเช้า",
    offer: "ชาใบเต็มจากไร่เดียวที่รู้ว่าใครปลูก ชงเย็นได้ใน 5 นาที โดยไม่ขม",
    industry: "ไร่ชาและร้านชาออนไลน์",
    customers: "คนทำงานออฟฟิศที่อยากพักจากกาแฟ แต่มีเวลาชงแค่ช่วงพักเที่ยง",
    problem: "บ่ายแล้วง่วง แต่กาแฟอีกแก้วทำให้นอนไม่หลับ",
    alternatives: "กาแฟแก้วที่สอง ชานมหวาน หรือชาซองในตู้ของออฟฟิศ",
    value: "ชาจากไร่เดียวที่รู้ชื่อคนปลูก และเขียนวันเก็บไว้บนทุกซอง",
    statement:
      "สำหรับคนทำงานที่อยากพักโดยไม่ต้องลุกไปไหน หมอกเช้าคือชาใบเต็มจากไร่เดียว ที่ชงเย็นได้ใน 5 นาที และรู้ว่าใครปลูก",
    idea: "เช้าบนดอย บนโต๊ะทำงาน",
    remember: "รู้ว่าใครปลูก ทุกใบที่คุณชง",
    words: "สงบ จริงใจ สดชื่น",
    never: "เร่งรีบ หรือขายของเก่ง",
    points: [2, 2, 3, 5, 3],
    scripts: "thai-latin",
    neutral: "warm",
    canvas: "soft",
    hex: "#5A7D61",
    offered: {
      name: "เขียวไร่หมอก",
      reason: "เขียวหม่นของใบชาตอนเช้ามืด ก่อนแดดจะจัด",
      quote: "ชาใบเต็มจากไร่เดียว",
    },
    rivals: [
      ["ชาดอยนอก", "#3F7D4E"],
      ["ใบอ่อน", "#6FA84B"],
      ["ชานมลุงเอก", "#C98A4B"],
      ["คาเฟ่มุมตึก", "#3B2A20"],
    ],
    drawn: ["#5A7D61", "#5A7D61"],
    drafts: ["tea-draft-leaf", "tea-whole", "tea-draft-cup", "tea-draft-hills"],
    picked: 1,
  },
  stall: {
    id: "stall",
    name: "ร้านก๋วยเตี๋ยวเรือโบราณสูตรคุณยายริมคลองบางกอกน้อยสาขาสอง",
    offer: "ก๋วยเตี๋ยวเรือหมูและเนื้อ น้ำซุปเตาถ่าน กากหมูเจียวเองทุกเช้า",
    industry: "ร้านก๋วยเตี๋ยวเรือ",
    customers: "ครอบครัวที่มากินกันวันอาทิตย์ และคนทำงานที่แวะก่อนกลับบ้าน",
    problem: "อยากกินรสเดิม แต่ไม่อยากขับรถไปถึงอยุธยา",
    alternatives: "ร้านในห้าง รถเข็นหน้าปากซอย หรือสั่งแอปส่งอาหาร",
    value: "สูตรเดิมจากเรือ เตาถ่านเดิม และที่นั่งริมคลองเดิม",
    statement:
      "สำหรับคนฝั่งธนที่คิดถึงรสเดิม ร้านนี้คือก๋วยเตี๋ยวเรือที่ยังใช้เตาถ่านและสูตรของคุณยาย ขายชามเล็กให้กินได้หลายชาม",
    idea: "รสเดิมของคุณยาย ในชามเล็กริมคลอง",
    remember: "น้ำซุปเตาถ่านริมคลอง",
    words: "เสียงดัง ใจดี ตรงไปตรงมา",
    never: "หรูจนคนไม่กล้าเดินเข้ามา",
    points: [4, 5, 2, 4, 1],
    scripts: "thai-latin",
    neutral: "near",
    canvas: "bright",
    hex: "#FF6A00",
    rivals: [],
    drawn: ["#FF6A00", "#16151D"],
    drafts: ["stall-draft-pot", "stall-whole", "stall-draft-boat"],
    picked: 1,
  },
  clinic: {
    id: "clinic",
    name: "ก้าวพอดี",
    offer: "กายภาพบำบัดหลังผ่าตัดเข่าและสะโพก นัดเป็นรายคน ครั้งละหนึ่งชั่วโมง",
    industry: "คลินิกกายภาพบำบัด",
    customers: "คนที่เพิ่งผ่าตัดเข่า และลูกหลานที่พามา",
    problem: null,
    alternatives: null,
    value: "นักกายภาพคนเดิมดูแลตั้งแต่ครั้งแรกจนจบ",
    statement:
      "สำหรับคนที่กำลังหัดเดินใหม่หลังผ่าตัด ก้าวพอดีคือคลินิกที่นักกายภาพคนเดิมดูแลคุณตั้งแต่ครั้งแรกจนจบ",
    idea: "กลับไปเดินในแบบของคุณ ไม่ใช่แบบในตำรา",
    remember: "ที่นี่ไม่เร่งคนไข้",
    words: "ใจเย็น ชัดเจน ใส่ใจ",
    never: "เย็นชาเหมือนโรงพยาบาล",
    points: [1, 2, 4, 2, 2],
    scripts: "thai-latin",
    neutral: "cool",
    canvas: "soft",
    hex: "#BFDDF0",
    rivals: [],
    wordmark: true,
    drawn: ["#16151D"],
    drafts: ["clinic-whole"],
    picked: 0,
  },
  night: {
    id: "night",
    name: "Night Desk",
    offer: "Bookkeeping for small restaurants, done overnight while the kitchen sleeps",
    industry: "Bookkeeping",
    customers:
      "Owners of one or two restaurants who close at eleven with receipts still in a drawer",
    problem: "The books wait until month end, and by then nobody remembers what the numbers were",
    alternatives:
      "A cousin who is good with numbers, a spreadsheet, or a firm that answers in office hours",
    value: "Receipts in by midnight, yesterday's numbers by breakfast",
    statement:
      "For restaurant owners who finish after dark, Night Desk is the bookkeeper that works while you sleep and has yesterday's numbers ready by breakfast.",
    idea: "Your books, closed by morning",
    remember: "The numbers are there at breakfast",
    words: "Calm, Exact, Dry",
    never: "Chatty or alarming",
    points: [2, 2, 5, 2, 3],
    scripts: "latin",
    neutral: "cool",
    canvas: "soft",
    hex: "#1B2A4A",
    offered: {
      name: "After-hours navy",
      reason:
        "The blue of a street after the last table has left, dark enough to carry white numbers.",
      quote: "while the kitchen sleeps",
    },
    rivals: [
      ["Ledger Lane", "#2B6CB0"],
      ["Countwell", "#0F9D76"],
    ],
    drawn: ["#1B2A4A", "#1B2A4A"],
    drafts: ["night-draft-lamp", "night-draft-windows", "night-whole"],
    picked: 2,
  },
};

/** The outlines of a mark as `cutLogo` gives them; the parts the book does not read are filled in. */
export function kitOf(mark: Mark, nameAlone = false): LogoKit {
  const parts = [mark.symbol, mark.name].filter((part) => part !== undefined);
  const whole = {
    path: parts.map((part) => part.path).join(""),
    box: { x: 0, y: 0, width: mark.width, height: mark.height },
  };
  const letters = { height: mark.letter, top: 0, baseline: mark.letter, share: 0.2 };
  const measured = {
    whole,
    source: { x: 0, y: 0, unitsPerPixel: 1 },
    widthToHeight: mark.width / mark.height,
    colourGap: false,
    letters,
    clearSpace: mark.letter,
    smallest: { logo: null, symbol: null },
  };
  if (mark.symbol === undefined || nameAlone) {
    return { ...measured, status: "whole", reason: "name-alone" };
  }
  const place = { x: 0, y: 0, scale: 1 };
  return {
    ...measured,
    status: "split",
    layout: "stacked",
    symbol: mark.symbol,
    name: mark.name,
    lockup: { layout: "beside", width: 1000, height: 1000, symbol: place, name: place },
    proportions: {
      symbolShare: { value: 0.6, top: 0, bottom: 0.6 },
      gap: { value: 0, share: 0, axis: "y", from: 0, to: 0 },
      nameToSymbolWidth: 1,
      centred: true,
      symbolCentreX: 500,
      nameCentreX: 500,
    },
  };
}

/** The picture as a model would give it: the outlines in their colours, on white. */
export function pictureOf(mark: Mark, [first, second = first]: BrandSpec["drawn"]): string {
  const w = mark.width + 40;
  const h = mark.height + 40;
  const paint = (part: Mark["name"] | undefined, fill: string) =>
    part === undefined ? "" : `<path fill="${fill}" fill-rule="evenodd" d="${part.path}"/>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -20 ${w} ${h}" width="${w}" height="${h}"><rect x="-20" y="-20" width="${w}" height="${h}" fill="#fff"/>${paint(mark.symbol, first)}${paint(mark.name, second)}</svg>`,
  )}`;
}

const entry = (node: string, kind: string, payload: Record<string, unknown>): StoredEntry =>
  storedEntrySchema.parse({ id: `${node}-${kind}`, node, kind, payload, createdAt: AT });

const axesOf = ([playful, expressive, structured, warm, premium]: BrandSpec["points"]) => ({
  playful: (playful - 1) * 25,
  expressive: (expressive - 1) * 25,
  structured: (structured - 1) * 25,
  warm: (warm - 1) * 25,
  premium: (premium - 1) * 25,
});

function savedOf(spec: BrandSpec): SavedBusiness {
  const answers = Object.fromEntries(
    Object.entries({
      idea: spec.offer,
      industry: spec.industry,
      customers: spec.customers,
      problem: spec.problem,
      competitors: spec.alternatives,
      value: spec.value,
    }).filter(([, text]) => text !== null),
  );
  return {
    project: { id: "fixture", name: spec.name, createdAt: AT },
    intake: storedIntakeSchema.parse({ version: "intake-1", ...answers }),
    positioning: {
      intakeId: INTAKE_ID,
      choice: {
        id: "choice",
        intakeId: INTAKE_ID,
        createdAt: AT,
        kind: "written",
        statement: spec.statement,
        draftId: null,
        option: null,
      },
      draft: null,
    },
    brandDraft: null,
    foundation: [
      entry("identity-frame", "given", {
        axes: axesOf(spec.points),
        person: spec.words,
        never: spec.never,
      }),
      entry("architecture", "answered", { subBrands: false }),
      entry("name", "given", { name: spec.name }),
      entry("core-idea", "written", { statement: spec.idea, remember: spec.remember }),
      entry("color", "own", { hex: spec.hex }),
      entry("typography", "answered", { scripts: spec.scripts }),
      entry("logo-type", "answered", { appIcon: !spec.wordmark }),
      ...(spec.rivals.length === 0
        ? []
        : [
            entry("competitive-frame", "lineup", {
              lineup: spec.rivals.map(([name, hex]) => ({ name, hex })),
            }),
          ]),
    ],
  };
}

const node = <I extends BusinessView["foundation"][number]["id"]>(view: BusinessView, id: I) =>
  view.foundation.find((n) => n.id === id) as Extract<
    BusinessView["foundation"][number],
    { id: I }
  >;

/** The greys and the background as the colour node holds them, and a colour picked from an offer. */
function dress(view: BusinessView, spec: BrandSpec): void {
  const color = node(view, "color");
  const decided = {
    ...(color.drafted ?? color.decisions),
    neutral: { value: spec.neutral, rule: "color-neutral-fixture", because: "neutral" },
    canvas: { value: spec.canvas, rule: "color-canvas-fixture", because: "canvas" },
  } as NonNullable<typeof color.drafted>;
  color.decisions = null;
  color.drafted = decided;
  const { offered } = spec;
  color.carried = {
    ...color.carried,
    from: offered ? "picked" : "own",
    family: classifyHex(spec.hex),
    hex: spec.hex,
    palette: brandPaletteOf(spec.hex, spec.neutral, spec.canvas),
    name: offered?.name ?? null,
    reason: offered?.reason ?? null,
    modelId: offered ? "stand-in/drafter" : null,
    quote: offered ? { labelKey: "business.field.offer", text: offered.quote } : null,
  } as NonNullable<typeof color.carried>;
}

export type FixtureOptions = {
  /** Another colour on the same brand. */
  hex?: string;
  /** Other answers on the same brand. */
  with?: Partial<BrandSpec>;
  /** A pick from an older round: four more were drawn after it. */
  older?: true;
  /** The prompt the round was drawn with; an older one kept no brief. */
  promptVersion?: string;
  /** No name saved: the cover and page 5 have the project's, from the form. */
  projectName?: string;
  /** `draft`: nothing picked, nothing agreed. `check`: out of date. `none`: the cut found nothing. */
  state?: "draft" | "check" | "none";
  /** Change the view before the book is put together. */
  change?: (view: BusinessView) => void;
};

export function brandFixture(id: BrandSpec["id"], options: FixtureOptions = {}): BookFixture {
  const base = SPECS[id];
  const spec = { ...base, ...options.with, ...(options.hex ? { hex: options.hex } : {}) };
  let saved = savedOf(spec);
  const sources: Record<string, string> = {};
  const kits: Record<string, LogoKit> = {};
  const frame = logoFrameOf(toBusinessView(saved));
  if (frame.status !== "ready") throw new Error("the fixture frame is waiting");
  const asked = spec.wordmark ? { ...frame, logoType: "wordmark" as const } : frame;
  const drafts = spec.drafts.map((mark, i) => {
    const draftId = `${id}-${i}`;
    const drawn = MARKS[mark] as Mark;
    sources[draftId] = pictureOf(drawn, spec.drawn);
    kits[draftId] =
      options.state === "none" ? { status: "none", reason: "photo" } : kitOf(drawn, spec.wordmark);
    return { id: draftId, variation: i as 0 | 1 | 2 | 3, mediaType: "image/png" as const };
  });
  const round: StoredLogoRound = {
    id: "round-1",
    createdAt: AT,
    modelId: FIXTURE_MODEL,
    promptVersion: options.promptVersion ?? LOGO_PROMPT_VERSION,
    frame: asked,
    requested: 4,
    returned: drafts.length,
    estimateMicroUsd: 1,
    drafts,
  };
  const chosen = held(drafts[spec.picked]);
  // Four more drafts after the pick: the pick is of the round before.
  const later = drafts.map(({ id: draftId, ...draft }) => {
    const next = `${draftId}-later`;
    sources[next] = held(sources[draftId]);
    kits[next] = held(kits[draftId]);
    return { ...draft, id: next };
  });
  saved = {
    ...saved,
    logo: {
      newest: options.older ? { ...round, id: "round-2", drafts: later } : round,
      picked:
        options.state === "draft"
          ? null
          : {
              draftId: chosen.id,
              roundId: round.id,
              createdAt: AT,
              variation: chosen.variation,
              mediaType: chosen.mediaType,
              modelId: round.modelId,
              promptVersion: round.promptVersion,
              frame: asked,
            },
    },
  };
  const { projectName } = options;
  if (projectName !== undefined) {
    saved = {
      ...saved,
      project: { ...saved.project, name: projectName },
      foundation: saved.foundation?.filter((e) => e.node !== "name") ?? [],
    };
  }
  const view = toBusinessView(saved);
  dress(view, spec);
  if (options.state === "draft") {
    for (const n of view.foundation) n.standing = { ...n.standing, is: "draft" };
  }
  if (options.state === "check") {
    for (const n of view.foundation) n.standing = { ...n.standing, is: "changed" };
    view.positioning.standing = { ...view.positioning.standing, is: "changed" };
  }
  options.change?.(view);
  return fixtureOf(view, sources, kits);
}

function fixtureOf(
  view: BusinessView,
  sources: Record<string, string> = {},
  kits: Record<string, LogoKit> = {},
): BookFixture {
  const book = bookPagesOf(view);
  const src = book.logo === null ? undefined : sources[book.logo.draftId];
  return {
    book,
    says: bookSaysOf(book),
    sources,
    kits,
    picture:
      src === undefined ? null : { src, fileName: "logo-ai-draft-fixture-drawn-by-hand-1.png" },
  };
}

export const TEA = brandFixture("tea");
export const STALL = brandFixture("stall");
export const CLINIC = brandFixture("clinic");
export const NIGHT = brandFixture("night");
export const DRAFT = brandFixture("tea", { state: "draft" });
export const CHECK = brandFixture("tea", { state: "check" });
export const UNCUT = brandFixture("tea", { state: "none" });
/** Test colours, on the tea brand. */
export const YELLOW = brandFixture("tea", { hex: "#FFF6CC" });
export const RED = brandFixture("tea", { hex: "#E53935" });
export const BLACK = brandFixture("tea", { hex: "#000000" });
export const BLUE = brandFixture("night", { hex: "#0057FF" });
export const VIOLET = brandFixture("tea", { hex: "#7C3AED" });
/** A project with one answer: every page that can ask, asks. */
export const BARE = fixtureOf(
  toBusinessView({
    project: { id: "fixture", name: "ร้านใหม่ของฉัน", createdAt: AT },
    intake: storedIntakeSchema.parse({ version: "intake-1", idea: "ขนมปังอบเอง" }),
    positioning: { intakeId: INTAKE_ID, choice: null, draft: null },
    brandDraft: null,
    foundation: [],
  }),
);
/** A skipped step: the tea shop with its core idea skipped. */
export const SKIPPED = brandFixture("tea", {
  change: (view) => {
    const idea = node(view, "core-idea");
    idea.statement = null;
    idea.options = null;
    idea.result = { status: "open", skipped: true } as typeof idea.result;
  },
});

const upTo = (text: string, n: number) =>
  text
    .repeat(Math.ceil(n / text.length))
    .slice(0, n)
    .trim();

/** Stress data, not a brand: the longest texts the board can hold, on navy. */
export const LONG = (() => {
  const long: BrandSpec = {
    ...SPECS.stall,
    hex: "#1B2A4A",
    offer: upTo(`${SPECS.stall.offer} `, 2000),
    industry: upTo("ร้านอาหารไทยเก่าแก่ริมคลองฝั่งธนบุรี ", 200),
    customers: upTo(`${SPECS.stall.customers} `, 2000),
    problem: upTo(`${SPECS.stall.problem} `, 2000),
    alternatives: upTo(`${SPECS.stall.alternatives} `, 2000),
    value: upTo(`${SPECS.stall.value} `, 2000),
    statement: upTo(`${SPECS.stall.statement} `, 300),
    idea: upTo(`${SPECS.stall.idea} `, 300),
    remember: upTo(`${SPECS.stall.remember} `, 600),
    words: upTo("เหมือนคุณยายที่ทักทุกคนเหมือนหลานและตักเพิ่มให้โดยไม่ต้องขอ ", 900),
    never: upTo("หรูจนคนไม่กล้าเดินเข้ามา ", 600),
    // One name for each of six hues. Many brands of one hue share one label on the ring.
    rivals: ["#3F7D4E", "#C98A4B", "#2B6CB0", "#7C3AED", "#111111", "#F5F5F5"].map(
      (hex, i): [string, string] => [`ร้านก๋วยเตี๋ยวเรือเจ้าที่ ${i + 1}`, hex],
    ),
  };
  const before = SPECS.stall;
  SPECS.stall = long;
  const made = brandFixture("stall");
  SPECS.stall = before;
  return made;
})();

/** Stress data: twenty other brands in five hues and near-black, as many as a label can crowd. */
export const CROWD = (() => {
  const before = SPECS.tea;
  const hexes = ["#C98A4B", "#3F7D4E", "#2B6CB0", "#7C3AED", "#111111"];
  SPECS.tea = {
    ...before,
    rivals: Array.from({ length: 20 }, (_, i): [string, string] => [
      i % 2 === 0 ? `ร้านชานมหน้าตลาดเก่า ${i + 1}` : `Morning Warehouse Tea ${i + 1}`,
      held(hexes[i % hexes.length]),
    ]),
  };
  const made = brandFixture("tea");
  SPECS.tea = before;
  return made;
})();

/** A pick from an older round: the drafts after it stand in four more columns. */
export const OLDER_PICK = brandFixture("tea", { older: true });
/** The same before the positioning is agreed: the row of page 23 stands in its column. */
export const OLDER_PICK_DRAFT = brandFixture("tea", {
  older: true,
  change: (view) => {
    view.positioning.standing = { ...view.positioning.standing, is: "draft" };
  },
});
/** An older pick under an English name of 47 letters and a step that waits (ORV-361 F2). */
export const OLDER_PICK_LONG_NAME = brandFixture("tea", {
  older: true,
  with: { name: "Thonglor International Kindergarten and Nursery" },
  change: (view) => {
    view.positioning.standing = { ...view.positioning.standing, is: "draft" };
  },
});
/** A picture drawn before its brief was kept. */
export const NO_BRIEF = brandFixture("tea", { promptVersion: "logo-image-1" });
/** A project name of 120 letters and no saved name. */
export const LONG_NAME = brandFixture("tea", {
  projectName: upTo("ร้านชาใบเต็มจากไร่เดียวบนดอยสูงของคุณยาย ", 120),
});
/** A Latin name that is the whole logo: seven ways, and the last cell takes two places. */
export const LATIN_ALONE = brandFixture("night", { with: { wordmark: true, drawn: ["#16151D"] } });
/** A colour with no personality: no greys and no background, so two pairs of colours. */
export const TWO_PAIRS = brandFixture("tea", {
  change: (view) => {
    const color = node(view, "color");
    color.drafted = null;
    color.carried = {
      ...color.carried,
      palette: brandPaletteOf("#5A7D61", null, null),
    } as NonNullable<typeof color.carried>;
  },
});
/** Answers typed as most people type Thai, with no space between the phrases. */
export const NO_SPACES = brandFixture("tea", {
  with: {
    offer: "นมกล่องจากร้านสะดวกซื้อและรถเข็นหน้าตลาด",
    customers: "ผู้ปกครองที่อยากให้ลูกใช้เวลาหน้าจอให้เกิดประโยชน์",
    problem: "ร้านซ่อมทั่วไปเปลี่ยนสายหรือซิปที่สีไม่เข้ากับของเดิม",
    alternatives: "นมกล่องจากร้านสะดวกซื้อและรถเข็นหน้าตลาด",
    statement:
      "น้ำเต้าหู้คั้นสดส่งถึงบ้านตอนเช้าสำหรับครอบครัวที่ต้องรีบออกจากบ้านในขวดแก้วที่เก็บคืน",
    idea: "ส่งคลิปสั้นวันละสองครั้งและรับแมวไม่เกินแปดตัว",
  },
});

/** A logo that is the name alone, under a core idea of two lines. */
export const NAME_ALONE = (() => {
  const before = SPECS.clinic;
  SPECS.clinic = { ...before, idea: "ความอบอุ่นที่ส่งต่อกันได้ทุกเช้า" };
  const made = brandFixture("clinic");
  SPECS.clinic = before;
  return made;
})();
/** An older pick whose pages are out of date, five columns wide. */
export const OLDER_PICK_STALE = brandFixture("tea", { older: true, state: "check" });

/** A colour and no personality: the pages that need one ask (ORV-361 F3). */
const colourAlone = (hex: string) =>
  brandFixture("tea", {
    change: (view) => {
      const color = node(view, "color");
      color.drafted = null;
      color.carried = {
        ...color.carried,
        palette: brandPaletteOf(hex, null, null),
      } as NonNullable<typeof color.carried>;
      const identity = node(view, "identity-frame");
      Object.assign(identity, { axes: null, person: null, never: null, draft: null, by: null });
      Object.assign(node(view, "typography"), { faces: null, drafted: null });
    },
  });
export const PALE_BLUE_ALONE = colourAlone("#BFDDF0");
export const ORANGE_ALONE = colourAlone("#FF6A00");

/** A project name that is one Latin word of 24 letters. */
export const ONE_WORD_NAME = brandFixture("tea", {
  with: { name: "Wanderlustcoffeeroasters" },
});

/** A Thai name with a mark over or under most letters, on a pale main colour. */
export const MARKED_NAME = brandFixture("tea", {
  with: { name: "น้ำเต้าหู้ป้าศรี", hex: "#F4B6C2" },
});
/** An English core idea that one more word on a line would carry off the page. */
export const LONG_IDEA_ENGLISH = brandFixture("tea", {
  with: {
    idea: "Good breakfast delivered warm to every classroom before the first bell rings, with menus",
  },
});
/** The core idea opens with the brand's own name of two words. */
export const NAME_IN_IDEA = brandFixture("tea", {
  with: {
    name: "Riverside Bookkeeping",
    idea: "Riverside Bookkeeping keeps it clear",
    statement: "Riverside Bookkeeping helps small families in Bangkok start each day calm",
  },
});

/** The model ids of the product's jobs, so page 25 is as long as a real book makes it. */
const WRITER = "anthropic/claude-sonnet-5.5";
const DRAWER = "google/gemini-nano-banana-2.1";

/**
 * Every kind of maker the sources of page 25 can name at once (ORV-361 F02): own words, an own
 * colour, a picked logo, a core idea and a personality still drafted by AI, and the rules. A sixth
 * kind where the name is still the one from the form.
 */
const makers = (projectName?: string) =>
  brandFixture("tea", {
    with: { offered: undefined },
    ...(projectName === undefined ? {} : { projectName }),
    change: (view) => {
      for (const id of ["core-idea", "identity-frame"] as const) {
        const found = node(view, id);
        found.standing = { ...found.standing, by: "ai", is: "draft" };
      }
      const idea = node(view, "core-idea").statement;
      if (idea !== null) idea.modelId = WRITER;
      const identity = node(view, "identity-frame");
      identity.by = { ...held(identity.by ?? undefined), modelId: WRITER };
      const logo = node(view, "logo-mark");
      const mark = logo.pick ?? logo.drafted;
      if (mark !== null) mark.modelId = DRAWER;
    },
  });
export const FIVE_MAKERS = makers();
export const SIX_MAKERS = makers("หมอกเช้า");
