import type { StoredBrandDraft } from "./brand-draft";
import type { StoredColorDraft } from "./color-draft";
import { draftedPersonality, type StoredEntry } from "./foundation";
import { entry, logoRound, at, NEWEST, AXES } from "./guidebook-fixtures";
import { storedIntakeSchema } from "./intake";
import { logoFrameOf, type LogoFrameReady } from "./logo-image";
import type { StoredChoice, StoredDraft } from "./positioning";
import { toBusinessView, type SavedBusiness, type StoredLogoPick } from "./view";

// The three made-up brands of ORV-361 design section 16, as saved projects. Test data, not real
// businesses; the lineup, the model ids and the logo rounds are stand-ins.

export const TEA_NAME = "ชาหมอกเช้า";
export const STALL_NAME = "CLANG";
export const CLINIC_NAME = "คลินิกกายภาพบำบัดก้าวพอดี";

export const TEA_INTAKE = {
  idea: "ชาใบเต็มจากไร่เดียวบนดอย ส่งถึงออฟฟิศในกรุงเทพฯ",
  industry: "ชา",
  customers: "พนักงานออฟฟิศที่อยากเลิกกาแฟแก้วที่สอง",
  problem: "บ่ายแล้วง่วง แต่กาแฟอีกแก้วทำให้นอนไม่หลับ",
  competitors: "กาแฟแก้วที่สอง ชานมหวาน หรือชาซองในตู้ของออฟฟิศ",
  value: "ชาจากไร่เดียวที่เขียนวันเก็บไว้บนซอง",
};
export const STALL_INTAKE = {
  idea: "Wok-fried rice and noodles from one very loud stall",
  industry: "Street food",
  customers: "Office crews and students with half an hour for lunch",
  problem: "They queue for longer than they eat",
  competitors: "The food court, a box from the convenience store, or a delivery app",
  value: "You watch your own plate being cooked, and you hear it before you smell it",
};
export const CLINIC_INTAKE = {
  idea: "กายภาพบำบัดหลังผ่าตัดเข่าและสะโพก นัดเป็นรายคน ครั้งละหนึ่งชั่วโมง",
  industry: "คลินิกกายภาพบำบัด",
  customers: "คนที่เพิ่งผ่าตัดเข่า และลูกหลานที่พามา",
  value: "นักกายภาพคนเดิมดูแลตั้งแต่ครั้งแรกจนจบ",
};

export const TEA_STATEMENT =
  "สำหรับคนทำงานที่อยากตื่นโดยไม่ใจสั่น ชาหมอกเช้าคือชาใบเต็มจากไร่เดียว ที่เขียนวันเก็บไว้บนทุกซอง";

const personality = (person: string, never: string): StoredEntry =>
  entry({
    id: "bk-person",
    node: "identity-frame",
    kind: "given",
    payload: { axes: AXES, person, never },
    createdAt: "2026-12-24T01:00:00.000Z",
  });
export const own = (hex: string): StoredEntry =>
  entry({
    id: "bk-own",
    node: "color",
    kind: "own",
    payload: { hex },
    createdAt: "2026-12-24T01:00:00.000Z",
  });
const answered = (node: string, payload: Record<string, unknown>): StoredEntry =>
  entry({
    id: `bk-${node}`,
    node,
    kind: "answered",
    payload,
    createdAt: "2026-12-24T01:00:00.000Z",
  });
const nameEntry = (name: string): StoredEntry =>
  entry({
    id: "bk-name",
    node: "name",
    kind: "given",
    payload: { name },
    createdAt: "2026-12-24T01:00:00.000Z",
  });
const idea = (statement: string, remember: string): StoredEntry =>
  entry({
    id: "bk-idea",
    node: "core-idea",
    kind: "written",
    payload: { statement, remember },
    createdAt: "2026-12-24T01:00:00.000Z",
  });

const chosen = (statement: string): StoredChoice => ({
  id: "bk-choice",
  intakeId: NEWEST,
  createdAt: at,
  kind: "written",
  statement,
  draftId: null,
  option: null,
});

type Parts = {
  name: string;
  intake: Record<string, string>;
  statement?: string | null;
  positioningDraft?: StoredDraft | null;
  brandDraft?: StoredBrandDraft | null;
  colorDraft?: StoredColorDraft | null;
  entries?: StoredEntry[];
};
export const savedOf = (parts: Parts): SavedBusiness => ({
  project: { id: "p-book", name: parts.name, createdAt: at },
  intake: storedIntakeSchema.parse({ version: "intake-1", ...parts.intake }),
  positioning: {
    intakeId: NEWEST,
    choice: parts.statement ? chosen(parts.statement) : null,
    draft: parts.positioningDraft ?? null,
  },
  brandDraft: parts.brandDraft ?? null,
  colorDraft: parts.colorDraft ?? null,
  foundation: parts.entries ?? [],
});

const frameOf = (saved: SavedBusiness): LogoFrameReady => {
  const frame = logoFrameOf(toBusinessView(saved));
  if (frame.status !== "ready") throw new Error("the fixture frame is waiting");
  return frame;
};

/** A newest round drawn from the project as it is now; with `pick`, its second draft is picked. */
export function withRound(saved: SavedBusiness, pick: boolean): SavedBusiness {
  const round = logoRound(frameOf(saved));
  const draft = round.drafts[1];
  if (draft === undefined) throw new Error("the fixture round has no second draft");
  const picked: StoredLogoPick = {
    draftId: draft.id,
    roundId: round.id,
    createdAt: at,
    variation: draft.variation,
    mediaType: draft.mediaType,
    modelId: round.modelId,
    promptVersion: round.promptVersion,
    frame: round.frame,
  };
  return { ...saved, logo: { newest: round, picked: pick ? picked : null } };
}

/** The tea shop: everything agreed, so no page has a mark. */
export const TEA = withRound(
  savedOf({
    name: TEA_NAME,
    intake: TEA_INTAKE,
    statement: TEA_STATEMENT,
    entries: [
      personality("สงบ จริงใจ สดชื่น", "เร่งรีบ หรือขายของเก่ง"),
      answered("architecture", { subBrands: false }),
      nameEntry(TEA_NAME),
      idea("เช้าที่ไม่ต้องรีบ", "ชาที่บอกวันเก็บ"),
      own("#5A7D61"),
      answered("typography", { scripts: "thai-latin" }),
      answered("logo-type", { appIcon: true }),
    ],
  }),
  true,
);

const made = {
  intakeId: NEWEST,
  modelId: "stand-in/drafter",
  adapter: { id: "a", version: "1" },
  promptVersion: "p",
};
export const STALL_STATEMENT =
  "For people with half an hour for lunch, Clang is the wok stall that cooks in front of you.";
export const stallPositioningDraft: StoredDraft = {
  ...made,
  id: "bk-pd",
  job: "positioning-draft",
  options: [
    { statement: STALL_STATEMENT, quotes: [] },
    { statement: "B", quotes: [] },
  ],
};
export const stallBrandDraft: StoredBrandDraft = {
  ...made,
  id: "bk-bd",
  job: "brand-draft",
  options: ["Lunch you can hear", "two", "three"].map((statement) => ({ statement, quotes: [] })),
  brand: {
    personality: {
      words: ["Loud", "quick", "generous"],
      never: "Fussy or precious",
      axes: AXES as StoredBrandDraft["brand"]["personality"]["axes"],
    },
    on: { positioning: STALL_STATEMENT, personality: null },
  },
};

/** The offers of the run's colour step for the stall, on the values its drafts hold now. */
const stallColorDraft: StoredColorDraft = {
  ...made,
  id: "bk-cd",
  job: "color-draft",
  options: [
    { hex: "#B3421B", name: "Wok flame", reason: "The flame under the wok." },
    { hex: "#1F6F5C", name: "Spring green", reason: "The greens of the day." },
  ].map((offer) => ({
    ...offer,
    quote: { answer: "idea", start: 0, end: 3, text: STALL_INTAKE.idea.slice(0, 3) },
  })),
  brand: {
    on: {
      positioning: STALL_STATEMENT,
      personality: draftedPersonality(stallBrandDraft),
      coreIdea: "Lunch you can hear",
    },
  },
};

/** The food stall just after the run: every value is a draft, the name comes from the form. */
export const STALL_DRAFTS = withRound(
  savedOf({
    name: STALL_NAME,
    intake: STALL_INTAKE,
    positioningDraft: stallPositioningDraft,
    brandDraft: stallBrandDraft,
    colorDraft: stallColorDraft,
  }),
  false,
);

/** The clinic: a long name, two answers left out, no logo yet. */
export const CLINIC = savedOf({
  name: CLINIC_NAME,
  intake: CLINIC_INTAKE,
  statement:
    "สำหรับคนที่กำลังหัดเดินใหม่หลังผ่าตัด ก้าวพอดีคือคลินิกที่นักกายภาพคนเดิมดูแลคุณตั้งแต่ครั้งแรกจนจบ",
  entries: [
    personality("ใจเย็น ชัดเจน ใส่ใจ", "เย็นชาเหมือนโรงพยาบาล"),
    answered("architecture", { subBrands: false }),
    nameEntry(CLINIC_NAME),
    idea("กลับไปเดินในแบบของคุณ ไม่ใช่แบบในตำรา", "ที่นี่ไม่เร่งคนไข้"),
    own("#BFDDF0"),
    answered("typography", { scripts: "thai-latin" }),
  ],
});
