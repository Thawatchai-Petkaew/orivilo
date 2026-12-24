import {
  type BrandBook,
  brandBookOf,
  type BusinessView,
  logoFrameOf,
  type SavedBusiness,
  type StoredBrandDraft,
  type StoredDraft,
  type StoredEntry,
  storedEntrySchema,
  storedIntakeSchema,
  type StoredLogoRound,
  toBusinessView,
} from "@orivilo/intent-engine";

/**
 * Fixture data for the Brand Book stories (ORV-361 design section 16). Three made-up brands and a
 * few stress projects, written by hand: not real businesses, nobody gave these answers, no model
 * drafted anything and nothing was saved. The logos are shapes drawn by hand in code, and their
 * label reads `fixture/drawn-by-hand-1` where a model id will stand. Each book goes through the
 * engine's `toBusinessView` and `brandBookOf`, so a story shows what the screen gets.
 */

export const FIXTURE_MODEL = "fixture/drawn-by-hand-1";
const AT = "2026-12-24T01:00:00.000Z";
const INTAKE_ID = "intake-book";
const NEAR_BLACK = "#16151D";

type Parts = {
  name: string;
  intake: Record<string, string>;
  statement?: string | undefined;
  positioningDraft?: StoredDraft | undefined;
  brandDraft?: StoredBrandDraft | undefined;
  entries?: StoredEntry[] | undefined;
};

const savedOf = (parts: Parts): SavedBusiness => ({
  project: { id: "fixture", name: parts.name, createdAt: AT },
  intake: storedIntakeSchema.parse({ version: "intake-1", ...parts.intake }),
  positioning: {
    intakeId: INTAKE_ID,
    choice:
      parts.statement === undefined
        ? null
        : {
            id: "choice",
            intakeId: INTAKE_ID,
            createdAt: AT,
            kind: "written",
            statement: parts.statement,
            draftId: null,
            option: null,
          },
    draft: parts.positioningDraft ?? null,
  },
  brandDraft: parts.brandDraft ?? null,
  foundation: parts.entries ?? [],
});

const entry = (node: string, kind: string, payload: Record<string, unknown>): StoredEntry =>
  storedEntrySchema.parse({ id: `${node}-${kind}`, node, kind, payload, createdAt: AT });

/** The points of the five scales, 1 to 5, as the stored values 0 to 100. */
const axesOf = (
  playful: number,
  expressive: number,
  structured: number,
  warm: number,
  premium: number,
) => ({
  playful: (playful - 1) * 25,
  expressive: (expressive - 1) * 25,
  structured: (structured - 1) * 25,
  warm: (warm - 1) * 25,
  premium: (premium - 1) * 25,
});

const personality = (person: string, never: string, axes: ReturnType<typeof axesOf>) =>
  entry("identity-frame", "given", { axes, person, never });
const given = (name: string) => entry("name", "given", { name });
const idea = (statement: string, remember: string) =>
  entry("core-idea", "written", { statement, remember });
const own = (hex: string) => entry("color", "own", { hex });
const answered = (node: string, payload: Record<string, unknown>) =>
  entry(node, "answered", payload);

/** A newest round drawn from the project as it is now; with `pick`, its first draft is picked. */
function withLogo(saved: SavedBusiness, pick: boolean, modelId = FIXTURE_MODEL): SavedBusiness {
  const frame = logoFrameOf(toBusinessView(saved));
  if (frame.status !== "ready") throw new Error("the fixture frame is waiting");
  const round: StoredLogoRound = {
    id: "round-1",
    createdAt: AT,
    modelId,
    promptVersion: "logo-image-1",
    frame,
    requested: 4,
    returned: 1,
    estimateMicroUsd: 1,
    drafts: [{ id: "round-1-draft-0", variation: 0, mediaType: "image/png" }],
  };
  return {
    ...saved,
    logo: {
      newest: round,
      picked: pick
        ? {
            draftId: "round-1-draft-0",
            roundId: round.id,
            createdAt: AT,
            variation: 0,
            mediaType: "image/png",
            modelId: round.modelId,
            promptVersion: round.promptVersion,
            frame,
          }
        : null,
    },
  };
}

const svg = (body: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024"><rect width="1024" height="1024" fill="#fff"/>${body}</svg>`,
  )}`;

const TEA_MARK = svg(
  `<clipPath id="c"><circle cx="512" cy="460" r="260"/></clipPath><g clip-path="url(#c)"><rect x="252" y="200" width="520" height="520" fill="#5A7D61"/><circle cx="512" cy="420" r="96" fill="#fff"/><path d="M252 540C350 462 420 462 512 540S680 620 772 540V760H252Z" fill="#5A7D61"/><path d="M252 540C350 462 420 462 512 540S680 620 772 540M252 610C350 532 420 532 512 610S680 690 772 610" fill="none" stroke="#fff" stroke-width="18"/></g>`,
);
const STALL_MARK = svg(
  `<g fill="${NEAR_BLACK}" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="250"><text x="90" y="600" transform="rotate(-8 180 512)">C</text><text x="282" y="520">L</text><text x="410" y="640">A</text><text x="590" y="540">N</text><text x="760" y="600">G</text></g>`,
);

export type BookFixture = {
  book: BrandBook;
  logo: { src: string; draftNumber: number; fileName: string } | undefined;
};

const fixtureOf = (view: BusinessView, src?: string): BookFixture => {
  const book = brandBookOf(view);
  const shown = book.pages.find((page) => page.id === "logo")?.value;
  return {
    book,
    logo:
      shown?.page === "logo" && src !== undefined
        ? {
            src,
            draftNumber: 1,
            fileName: `logo-ai-draft-${shown.modelId.replace(/[^a-z0-9.]+/g, "-")}.png`,
          }
        : undefined,
  };
};
const bookOf = (saved: SavedBusiness, src?: string) => fixtureOf(toBusinessView(saved), src);

/** The greys and the background of a made-up brand, decided as the colour node holds them. */
function withGreys(
  view: BusinessView,
  neutral: "warm" | "cool" | "near",
  canvas: "soft" | "bright",
): BusinessView {
  const color = view.foundation.find((node) => node.id === "color");
  if (color?.id === "color") {
    const held = color.drafted ?? color.decisions;
    const decided = {
      ...held,
      neutral: { value: neutral, rule: "color-neutral-fixture", because: "neutral" },
      canvas: { value: canvas, rule: "color-canvas-fixture", because: "canvas" },
    } as NonNullable<typeof color.drafted>;
    color.decisions = null;
    color.drafted = decided;
  }
  return view;
}

export const TEA_NAME = "ชาหมอกเช้า";
const TEA_INTAKE = {
  idea: "ชาใบเต็มจากไร่เดียวบนดอย ส่งถึงออฟฟิศในกรุงเทพฯ",
  industry: "ชา",
  customers: "พนักงานออฟฟิศที่อยากเลิกกาแฟแก้วที่สอง",
  problem: "บ่ายแล้วง่วง แต่กาแฟอีกแก้วทำให้นอนไม่หลับ",
  competitors: "กาแฟแก้วที่สอง ชานมหวาน หรือชาซองในตู้ของออฟฟิศ",
  value: "ชาจากไร่เดียวที่เขียนวันเก็บไว้บนซอง",
};
const TEA_PARTS: Parts = {
  name: TEA_NAME,
  intake: TEA_INTAKE,
  statement:
    "สำหรับคนทำงานที่อยากตื่นโดยไม่ใจสั่น ชาหมอกเช้าคือชาใบเต็มจากไร่เดียว ที่เขียนวันเก็บไว้บนทุกซอง",
  entries: [
    personality("สงบ จริงใจ สดชื่น", "เร่งรีบ หรือขายของเก่ง", axesOf(2, 2, 3, 5, 3)),
    answered("architecture", { subBrands: false }),
    given(TEA_NAME),
    idea("เช้าที่ไม่ต้องรีบ", "ชาที่บอกวันเก็บ"),
    own("#5A7D61"),
    answered("typography", { scripts: "thai-latin" }),
    answered("logo-type", { appIcon: true }),
  ],
};
const tea = (hex = "#5A7D61", modelId?: string) =>
  withLogo(
    savedOf({
      ...TEA_PARTS,
      entries: (TEA_PARTS.entries ?? []).map((e) => (e.node === "color" ? own(hex) : e)),
    }),
    true,
    modelId,
  );

/** The tea shop, Thai: everything agreed. */
export const TEA = fixtureOf(withGreys(toBusinessView(tea()), "warm", "soft"), TEA_MARK);
/** Test colour: a near-white yellow, on the tea brand. */
export const PALE = bookOf(tea("#FFF6CC", "google/gemini-nano-banana-2.1"), TEA_MARK);

const made = {
  intakeId: INTAKE_ID,
  modelId: "stand-in/drafter",
  adapter: { id: "fixture", version: "1" },
  promptVersion: "fixture",
};
const STALL_STATEMENT =
  "For people with half an hour for lunch, Clang is the wok stall that cooks in front of you and hands it over while it still sizzles.";
const STALL_PARTS: Parts = {
  name: "CLANG",
  intake: {
    idea: "Wok-fried rice and noodles from one very loud stall",
    industry: "Street food",
    customers: "Office crews and students with half an hour for lunch",
    problem: "They queue for longer than they eat",
    competitors: "The food court, a box from the convenience store, or a delivery app",
    value: "You watch your own plate being cooked, and you hear it before you smell it",
  },
  positioningDraft: {
    ...made,
    id: "stall-positioning",
    job: "positioning-draft",
    options: [
      { statement: STALL_STATEMENT, quotes: [] },
      { statement: "Another", quotes: [] },
    ],
  },
  brandDraft: {
    ...made,
    id: "stall-brand",
    job: "brand-draft",
    options: ["Lunch you can hear", "Two", "Three"].map((statement) => ({ statement, quotes: [] })),
    brand: {
      personality: {
        words: ["Loud", "quick", "generous"],
        never: "Fussy or precious",
        axes: axesOf(4, 5, 2, 4, 1) as StoredBrandDraft["brand"]["personality"]["axes"],
      },
      on: { positioning: STALL_STATEMENT, personality: null },
    },
  },
  entries: [own("#FF6A00")],
};

/** The food stall just after the run: drafts, and a logo marked to check again. */
export const STALL = (() => {
  const view = toBusinessView(withLogo(savedOf(STALL_PARTS), false));
  const logo = view.foundation.find((node) => node.id === "logo-mark");
  if (logo !== undefined) logo.standing = { ...logo.standing, is: "changed" };
  return fixtureOf(withGreys(view, "near", "bright"), STALL_MARK);
})();

/** Test colour: a mid red, where white and near-black both read about 4 to 1. */
export const RED = bookOf(
  withLogo(
    savedOf({
      ...STALL_PARTS,
      entries: [
        own("#E53935"),
        given("OK"),
        idea("Fresh paint for tired rooms, in one day, done by two people who clean up", "Clean"),
      ],
    }),
    true,
  ),
  STALL_MARK,
);

export const CLINIC_NAME = "คลินิกกายภาพบำบัดก้าวพอดี";
/** The clinic: a long name, two answers left out, no logo yet, a pale colour. */
export const CLINIC = fixtureOf(
  withGreys(
    toBusinessView(
      savedOf({
        name: CLINIC_NAME,
        intake: {
          idea: "กายภาพบำบัดหลังผ่าตัดเข่าและสะโพก นัดเป็นรายคน ครั้งละหนึ่งชั่วโมง",
          industry: "คลินิกกายภาพบำบัด",
          customers: "คนที่เพิ่งผ่าตัดเข่า และลูกหลานที่พามา",
          value: "นักกายภาพคนเดิมดูแลตั้งแต่ครั้งแรกจนจบ",
        },
        statement:
          "สำหรับคนที่กำลังหัดเดินใหม่หลังผ่าตัด ก้าวพอดีคือคลินิกที่นักกายภาพคนเดิมดูแลคุณตั้งแต่ครั้งแรกจนจบ",
        entries: [
          personality("ใจเย็น ชัดเจน ใส่ใจ", "เย็นชาเหมือนโรงพยาบาล", axesOf(1, 1, 4, 4, 2)),
          answered("architecture", { subBrands: false }),
          given(CLINIC_NAME),
          idea("กลับไปเดินในแบบของคุณ ไม่ใช่แบบในตำรา", "ที่นี่ไม่เร่งคนไข้"),
          own("#BFDDF0"),
          answered("typography", { scripts: "thai-latin" }),
        ],
      }),
    ),
    "cool",
    "soft",
  ),
);

/** A project with one answer: every page that can ask, asks. */
export const BARE = bookOf(savedOf({ name: "ร้านใหม่ของฉัน", intake: { idea: "ขนมปังอบเอง" } }));

/** The skipped mark: the clinic with its core idea skipped. */
export const SKIPPED = bookOf(
  savedOf({
    name: CLINIC_NAME,
    intake: { idea: "กายภาพบำบัด", value: "นักกายภาพคนเดิม" },
    statement: "คลินิกที่นักกายภาพคนเดิมดูแลคุณจนจบ",
    entries: [
      personality("ใจเย็น ชัดเจน ใส่ใจ", "เย็นชาเหมือนโรงพยาบาล", axesOf(1, 1, 4, 4, 2)),
      answered("architecture", { subBrands: false }),
      given(CLINIC_NAME),
      entry("core-idea", "skipped", {}),
    ],
  }),
);

/** A text repeated up to `n` characters. */
const upTo = (text: string, n: number) =>
  text
    .repeat(Math.ceil(n / text.length))
    .slice(0, n)
    .trim();

/** Stress data, not a brand: the longest texts the board can hold, on navy. */
export const LONG = bookOf(
  withLogo(
    savedOf({
      name: "ร้านก๋วยเตี๋ยวเรือโบราณสูตรคุณยายริมคลองบางกอกน้อยสาขาสอง",
      intake: {
        idea: upTo(
          "ก๋วยเตี๋ยวเรือหมูและเนื้อ น้ำซุปเตาถ่าน กากหมูเจียวเอง ขายหน้าร้านและส่งถึงบ้าน ",
          2000,
        ),
        industry: upTo("ร้านอาหารไทยเก่าแก่ริมคลองฝั่งธนบุรี ", 200),
        customers: upTo("ครอบครัวที่มากินกันวันอาทิตย์ และคนทำงานที่แวะก่อนกลับบ้าน ", 2000),
        problem: upTo("หาก๋วยเตี๋ยวเรือรสเดิมที่ไม่ต้องขับรถไปถึงอยุธยาได้ยาก ", 2000),
        competitors: upTo("ร้านในห้าง ร้านรถเข็นหน้าปากซอย หรือสั่งแอปส่งอาหาร ", 2000),
        value: upTo("สูตรเดิมจากเรือ เตาถ่านเดิม และที่นั่งริมคลองเดิม ", 2000),
        website: "https://www.example-of-a-very-long-address-for-a-noodle-shop.example.co.th/menu",
      },
      statement: upTo(
        "สำหรับคนฝั่งธนที่คิดถึงรสเดิม ร้านนี้คือก๋วยเตี๋ยวเรือที่ยังใช้เตาถ่านและสูตรของคุณยาย ",
        300,
      ),
      entries: [
        personality(
          upTo("เหมือนคุณยายที่ทักทุกคนเหมือนหลานและตักเพิ่มให้โดยไม่ต้องขอ ", 900),
          upTo("หรูจนคนไม่กล้าเดินเข้ามา ", 600),
          axesOf(3, 3, 1, 5, 1),
        ),
        answered("architecture", { subBrands: false }),
        given("ร้านก๋วยเตี๋ยวเรือโบราณสูตรคุณยายริมคลองบางกอกน้อยสาขาสอง"),
        idea(
          upTo(
            "ก๋วยเตี๋ยวเรือที่ยังต้มน้ำซุปด้วยเตาถ่านทุกเช้า เสิร์ฟชามเล็กให้กินได้หลายชาม ",
            300,
          ),
          upTo("ชามเล็กน้ำซุปเตาถ่านริมคลอง ", 600),
        ),
        own("#1B2A4A"),
        answered("typography", { scripts: "thai-latin" }),
        answered("logo-type", { appIcon: false }),
      ],
    }),
    true,
    "google/gemini-nano-banana-2.1",
  ),
  TEA_MARK,
);
