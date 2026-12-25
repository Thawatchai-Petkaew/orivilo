import type { ChatBasis, ChatReply, ChatRequest } from "./canvas-chat/CanvasChat";
import type { EvidenceItem } from "./evidence-span/span";
import type { SelectOption } from "./select/Select";
import type { TaskJob } from "./task-bar/TaskBar";

/**
 * Fixture content every component story uses (DESIGN.md §4, rules §Components): Thai, Latin, a
 * long Thai name without spaces, and a missing value. One source so a story cannot drift to
 * content that hides a wrapping or parity defect.
 */
export const fixtures = {
  thai: "บันทึกการเปลี่ยนแปลง",
  latin: "Save changes",
  mixed: "โปรเจกต์ Brand Canvas ของทีม",
  /** Thai with stacked marks above the line (a vowel and a tone mark on one letter): the sample for clip checks (L-0018). */
  thaiMarks: "ปิ่นโต้",
  thaiMarks2: "โลโก้",
  /** No spaces: must wrap by `overflow-wrap: anywhere` or truncate with an ellipsis, never overflow. */
  longThai: "บริษัทพัฒนาซอฟต์แวร์เพื่อการออกแบบอัตลักษณ์แบรนด์และผลิตภัณฑ์ดิจิทัลจำกัดมหาชน",
  /**
   * The long name in its phrases, for a story that lays it out by phrase: joined with no space they
   * are `longThai` (ORV-329 R1-F2).
   */
  longThaiParts: [
    "บริษัทพัฒนาซอฟต์แวร์",
    "เพื่อการออกแบบ",
    "อัตลักษณ์แบรนด์",
    "และผลิตภัณฑ์ดิจิทัล",
    "จำกัดมหาชน",
  ],
  longLatin: "Anuphan-and-Plex-mixed-identifier-that-never-breaks-on-its-own-2026",
  /** A value the data did not supply; a component shows the placeholder or "ไม่มีข้อมูล", never a blank. */
  missing: undefined,
  missingLabel: "ไม่มีข้อมูล",
} as const;

/**
 * Separator story copy (ORV-230): the words either side of a line, `above` and `below` for a
 * horizontal line, `start` and `end` for a vertical one. They are the caller's text, not catalog
 * keys, and they are mock.
 */
export const separatorFixtures = {
  th: { above: "โปรไฟล์", below: "การแจ้งเตือน", start: "แก้ไข", end: "ดูตัวอย่าง" },
  en: { above: "Profile", below: "Notifications", start: "Edit", end: "Preview" },
} as const;

/**
 * FeaturedIcon story copy (ORV-222): the words that stand beside each tile, one per feedback kind.
 * They are the caller's text, not catalog keys, and they are mock.
 */
export const featuredIconFixtures = {
  th: {
    success: "สร้างหน้าแรกเสร็จแล้ว",
    warning: "ผลนี้เก่ากว่าข้อมูลต้นทาง",
    danger: "สร้างหน้าแรกไม่สำเร็จ",
    info: "ผลนี้มาจากกฎ ไม่ได้มาจากโมเดล",
    neutral: "ยังไม่มีงานบนบอร์ดนี้",
  },
  en: {
    success: "Home page built",
    warning: "This result is older than its source",
    danger: "Couldn't build the home page",
    info: "This result comes from rules, not a model",
    neutral: "No jobs on this board yet",
  },
} as const;

/**
 * ConfirmDialog story copy (ORV-226): MOCK. Nothing here is real: no project is deleted, no model
 * or rule proposed the three changes, the version history the accept copy mentions does not exist,
 * and the failures are story content. The words are the caller's, not catalog keys.
 */
export const confirmFixtures = {
  th: {
    delete: {
      title: "ลบโปรเจกต์นี้ถาวร",
      impact: "สมาชิก 4 คนจะเข้าถึงไม่ได้อีก และลิงก์ที่แชร์ไปจะใช้ไม่ได้ การลบย้อนกลับไม่ได้",
      confirm: "ลบโปรเจกต์",
      cancel: "เก็บไว้",
      pending: "กำลังลบโปรเจกต์",
      failed: "ลบโปรเจกต์ไม่สำเร็จ เพราะการเชื่อมต่อขาดหาย ตรวจการเชื่อมต่อแล้วลองอีกครั้ง",
    },
    accept: {
      title: "ยอมรับการเปลี่ยนแปลงที่เสนอ 3 รายการ",
      impact: "สีหลัก ฟอนต์หัวข้อ และระยะห่างจะเปลี่ยนตามที่เสนอ ย้อนกลับได้จากประวัติเวอร์ชัน",
      confirm: "ยอมรับการเปลี่ยนแปลง",
      cancel: "คงแบบเดิมไว้",
      pending: "กำลังยอมรับการเปลี่ยนแปลง",
      failed:
        "ยอมรับการเปลี่ยนแปลงไม่สำเร็จ เพราะการเชื่อมต่อขาดหาย ตรวจการเชื่อมต่อแล้วลองอีกครั้ง",
    },
    rows: ["แบรนด์หลัก", "หน้าแลนดิ้ง", "คู่มือสี"],
    rowTrigger: "ลบ {name}",
    opener: "ลบจากเมนู",
  },
  en: {
    delete: {
      title: "Delete this project permanently",
      impact: "4 members lose access and shared links stop working. This cannot be undone",
      confirm: "Delete project",
      cancel: "Keep project",
      pending: "Deleting project",
      failed:
        "Could not delete the project because the connection dropped. Check your connection and try again",
    },
    accept: {
      title: "Accept 3 proposed changes",
      impact:
        "The primary colour, heading font and spacing change as proposed. You can undo this from version history",
      confirm: "Accept changes",
      cancel: "Keep as is",
      pending: "Accepting changes",
      failed:
        "Could not accept the changes because the connection dropped. Check your connection and try again",
    },
    rows: ["Main brand", "Landing page", "Colour guide"],
    rowTrigger: "Delete {name}",
    opener: "Delete from menu",
  },
} as const;

/**
 * EmptyState story copy (ORV-223): the caller's words for a first use and a no-results form, and
 * the actions' names. They are caller text, not catalog keys, and they are mock: no press runs
 * anything.
 */
export const emptyStateFixtures = {
  th: {
    firstUse: {
      title: "ยังไม่มีบรีฟ",
      description: "เพิ่มบรีฟเพื่อเริ่มอ่านข้อมูลแบรนด์ด้วยกฎ",
      action: "เพิ่มบรีฟ",
    },
    noResults: {
      title: 'ไม่พบงานที่ตรงกับ "โลโก้"',
      description: "ลองคำอื่น หรือล้างคำค้นหา",
      action: "ล้างคำค้นหา",
      trigger: "ค้นหา",
    },
    barAction: "เริ่มงานแรก",
    boardAction: "เพิ่ม node แรก",
  },
  en: {
    firstUse: {
      title: "No brief yet",
      description: "Add a brief so the rules can read your brand",
      action: "Add a brief",
    },
    noResults: {
      title: 'No job matches "logo"',
      description: "Try another word, or clear the search",
      action: "Clear the search",
      trigger: "Search",
    },
    barAction: "Start the first job",
    boardAction: "Add your first node",
  },
} as const;

/**
 * LoadingState story copy (ORV-223): the caller's words for a wait, the stop action's name, the
 * name of the trigger that ends the wait, and the content that arrives. They are caller text, not
 * catalog keys, and they are mock: no press stops a job or loads a brief.
 */
export const loadingStateFixtures = {
  th: {
    label: "กำลังอ่านบรีฟ",
    action: "หยุดโหลด",
    done: "โหลดเสร็จ",
    loaded: "บรีฟพร้อมแล้ว",
  },
  en: {
    label: "Reading the brief",
    action: "Stop loading",
    done: "Finish loading",
    loaded: "The brief is ready",
  },
} as const;

/**
 * PageHeader story copy (ORV-225): the caller's text, not catalog keys, and it is mock. The two
 * long titles are the sample for the wrapping and clip checks: a long name without spaces, and a
 * title that opens on stacked marks (a vowel and a tone mark on one letter).
 */
export const pageHeaderFixtures = {
  th: {
    title: "ทีมออกแบบ Brand Canvas",
    description: "6 โปรเจกต์, สมาชิก 4 คน",
    meta: "ข้อมูลตัวอย่าง",
    metaNote: "สิ่งที่สร้างในหน้านี้ยังไม่ได้บันทึกจริง",
    action: "สร้างโปรเจกต์",
    moreActions: ["นำเข้าแบรนด์", "เชิญสมาชิกทีม", "ส่งออกรายงาน"],
    longAction: "บันทึกการตัดสินใจใหม่",
    longTitle: fixtures.longThai,
    marksTitle: "ฟื้ปั้ปี๊ฟื้ ปิ่นโต้ โลโก้",
  },
  en: {
    title: "Brand Canvas design team",
    description: "6 projects, 4 members",
    meta: "Sample data",
    metaNote: "Nothing made on this page is saved yet",
    action: "Create project",
    moreActions: ["Import brand", "Invite team members", "Export report"],
    longAction: "Add a new decision",
    longTitle: `${fixtures.longLatin} and a very long name for a design team that keeps growing`,
    marksTitle: "Brand Canvas design team of the year",
  },
} as const;

/**
 * Top navigation story data (ORV-252): MOCK. None of these routes exists, so a link goes nowhere
 * and the story's own `linkComponent` records the press. Three section links (the second with a
 * badge from the caller's data), a second row of two, the skip link's label and an action, in both
 * languages. The long label is a name without spaces and truncates, the marks label stacks Thai marks above
 * the line and fits its row, for the clip checks. They are the caller's text, not catalog keys.
 */
export const navFixtures = {
  th: {
    name: "เมนูหลัก",
    subName: "เมนูย่อย",
    items: [
      { label: "ภาพรวม", href: "/overview" },
      { label: "โปรเจกต์", href: "/projects", badge: "4" },
      { label: "สมาชิก", href: "/members" },
    ],
    subItems: [
      { label: "ทั่วไป", href: "/settings/general" },
      { label: "ความปลอดภัย", href: "/settings/security" },
    ],
    skip: "ข้ามไปเนื้อหาหลัก",
    action: "สร้างโปรเจกต์",
    longLabel: fixtures.longThai,
    marksLabel: "ฟื้ปั้ปี๊ฟื้ ปิ่นโต้ โลโก้",
  },
  en: {
    name: "Main",
    subName: "Section",
    items: [
      { label: "Overview", href: "/overview" },
      { label: "Projects", href: "/projects", badge: "4" },
      { label: "Members", href: "/members" },
    ],
    subItems: [
      { label: "General", href: "/settings/general" },
      { label: "Security", href: "/settings/security" },
    ],
    skip: "Skip to main content",
    action: "Create project",
    longLabel: fixtures.longLatin,
    marksLabel: "Brand Canvas team",
  },
} as const;

/**
 * Breadcrumb story trail (ORV-229): six crumbs, each with a `#` link, in both languages. They are the
 * caller's text, not catalog keys, and they are mock. Crumb 6 is the title of the first decision of
 * the decision-log example.
 */
export const breadcrumbFixtures = {
  trail: [
    { href: "#", th: "หน้าแรก", en: "Home" },
    { href: "#", th: "โปรเจกต์ทั้งหมด", en: "All projects" },
    { href: "#", th: fixtures.mixed, en: "The team's Brand Canvas project" },
    { href: "#", th: "บอร์ด", en: "Board" },
    { href: "#", th: "บันทึกการตัดสินใจ", en: "Decision log" },
    {
      href: "#",
      th: "ใช้ Orbit violet เป็นสีของการกระทำหลัก",
      en: "Use Orbit violet as the main action colour",
    },
  ],
} as const;

/**
 * FileUpload story content (ORV-227): MOCK. No upload path exists, so no file named here was sent
 * anywhere and every progress, done and failed state in a story comes from a story driver. The
 * label, the caller's error and the failure reason are the caller's text, not catalog keys. File
 * names are Thai, Thai with stacked marks, Latin, and the long Thai and long Latin names of
 * `fixtures` with an extension; a size of `undefined` is the missing value.
 */
export const fileUploadFixtures = {
  th: {
    label: "ภาพอ้างอิงแบรนด์",
    error: "เพิ่มภาพอย่างน้อยหนึ่งภาพ",
    reason: "การเชื่อมต่อหลุดระหว่างอัปโหลด ลองอีกครั้ง",
  },
  en: {
    label: "Brand reference images",
    error: "Add at least one image",
    reason: "The connection dropped during the upload. Try again",
  },
  names: {
    thai: "ภาพหน้าร้านบ้านกาแฟ.png",
    thaiMarks: "โลโก้ปิ่นโต้.png",
    latin: "shop-front.png",
    longThai: `${fixtures.longThai}.png`,
    longLatin: `${fixtures.longLatin}.png`,
  },
  /** Five distinct names per language: a Thai set (stacked marks in the second) and a Latin set. */
  nameSets: {
    th: [
      "ภาพหน้าร้านบ้านกาแฟ.png",
      "โลโก้ปิ่นโต้.png",
      "ป้ายร้าน.png",
      "เมนูกาแฟ.png",
      "โต๊ะริมหน้าต่าง.png",
    ],
    en: ["shop-front.png", "logo-mark.png", "signboard.png", "coffee-menu.png", "window-table.png"],
  },
  /** 1,843,200 bytes reads "1.9 MB" (worked example W1). */
  bytes: 1_843_200,
  missingSize: fixtures.missing,
} as const;

/** Collapsible story copy (ORV-203): the caller's label and content, not catalog keys. */
export const collapsibleFixtures = {
  trigger: "รายละเอียดโปรเจกต์",
  content: fixtures.mixed,
  triggerEn: "Project details",
  contentEn: "The team's Brand Canvas project",
} as const;

/**
 * RadioGroup story content (ORV-221): the Thai column plays, the `En` keys feed the `InEnglish`
 * story. Copy is the caller's, not a catalog key.
 */
export const radioFixtures = {
  label: "ใครเข้าเวิร์กสเปซนี้ได้",
  help: "มีผลกับทุกโปรเจกต์ในเวิร์กสเปซนี้",
  members: "เฉพาะสมาชิก",
  membersHelp: "คนที่ทีมเชิญเท่านั้น",
  organization: "ทุกคนในองค์กร",
  organizationHelp: "ทุกคนที่ใช้อีเมลขององค์กร",
  link: "ทุกคนที่มีลิงก์",
  linkHelp: "ใครก็ตามที่ได้รับลิงก์นี้",
  error: "เลือกว่าใครเข้าเวิร์กสเปซนี้ได้ก่อนบันทึก",
  labelEn: "Who can open this workspace",
  helpEn: "Applies to every project in this workspace",
  membersEn: "Members only",
  membersHelpEn: "Only people the team invited",
  organizationEn: "Everyone in the organization",
  organizationHelpEn: "Anyone with an organization email",
  linkEn: "Anyone with the link",
  linkHelpEn: "Anyone who receives this link",
  errorEn: "Choose who can open this workspace before you save",
} as const;

/**
 * Switch story content (ORV-249): the Thai column plays, the `En` keys feed the `InEnglish` story.
 * Copy is the caller's, not a catalog key (the saving word is the catalog's `switch.saving`).
 */
export const switchFixtures = {
  setLabel: "อีเมลแจ้งเตือน",
  setHelp: "การเปลี่ยนแปลงในหน้านี้มีผลทันที ไม่ต้องกดบันทึก",
  comments: "แจ้งเตือนเมื่อมีความเห็นใหม่",
  commentsHelp: "ส่งอีเมลเมื่อมีคนแสดงความเห็นในโปรเจกต์ของคุณ",
  jobs: "แจ้งเตือนเมื่องานเสร็จ",
  jobsHelp: "ส่งอีเมลเมื่องานที่คุณเริ่มเสร็จหรือล้มเหลว",
  saveError: "บันทึกการตั้งค่าไม่สำเร็จ ตรวจการเชื่อมต่อแล้วลองอีกครั้ง",
  setLabelEn: "Email notifications",
  setHelpEn: "Changes here apply right away, with no need to save",
  commentsEn: "Notify me about new comments",
  commentsHelpEn: "Sends an email when someone comments on your project",
  jobsEn: "Notify me when a job finishes",
  jobsHelpEn: "Sends an email when a job you started finishes or fails",
  saveErrorEn: "We could not save this setting. Check your connection, then try again",
} as const;

/**
 * Avatar story content (ORV-224): MOCK people. The names are invented and no real person's photo
 * is used. `picture` is a drawn stand-in (a head and shoulders of two flat shapes) as an inline
 * SVG `data:` URI; its colours are picture content, not style values. `brokenPicture` is a PNG
 * `data:` URI that cannot decode, so a failed load needs no network. Both pass the CSP `img-src`.
 */
const PICTURE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#2F6F73"/><circle cx="48" cy="38" r="18" fill="#DCE9E4"/><path d="M12 96a36 34 0 0 1 72 0z" fill="#DCE9E4"/></svg>';

export const avatarFixtures = {
  name: "สมชาย ใจดี",
  nameEn: "Anong Srisuk",
  /** Opens with a leading vowel before its consonant, a name whose first letter is not its first character. */
  namePreBase: "ไพลิน ศรีสุข",
  menuLabel: "เปิดเมนูบัญชีของสมชาย ใจดี",
  menuLabelEn: "Open the account menu for Anong Srisuk",
  newPicture: "โหลดรูปใหม่",
  newPictureEn: "Load a new picture",
  picture: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(PICTURE_SVG)}`,
  brokenPicture: "data:image/png;base64,AAAA",
} as const;

/**
 * EvidenceSpan and EvidenceList story content (ORV-211): MOCK evidence items. No brief analyser
 * exists yet, so nothing here was read from a brief by a rule or a model; the `fromModel` flag is a
 * fixture value. A text locator points at the quote's place in `brief` (0 when the quote is not in it).
 */
function mockItem(
  id: string,
  brief: string,
  kind: EvidenceItem["observation"]["kind"],
  subject: string,
  quote: string | undefined,
  fromModel: boolean,
): EvidenceItem {
  const found = quote === undefined ? -1 : brief.indexOf(quote);
  const start = Math.max(found, 0);
  return {
    id,
    inputKind: "brief-text",
    fromModel,
    source: {
      ref: "fixture:brief",
      locator:
        quote === undefined
          ? { kind: "element", path: "brief" }
          : { kind: "text", path: "brief", start, end: start + quote.length },
      contentHash: "0".repeat(64),
      retrievedAt: "2026-11-01T00:00:00.000Z",
      renderer: null,
    },
    observation: { kind, subject, ...(quote === undefined ? {} : { quote }) },
  };
}

const briefTh = "ร้านบ้านกาแฟ อยากให้ลูกค้ารู้สึกอบอุ่นเหมือนมาบ้านเพื่อน ใช้โทนไม้และแสงธรรมชาติ";
const briefEn =
  "Baan Coffee wants guests to feel as warm as at a friend's home, with wood tones and daylight";

export const evidenceFixtures = {
  brief: briefTh,
  briefEn,
  name: mockItem("00000001", briefTh, "brand-name", "name", "ร้านบ้านกาแฟ", false),
  warm: mockItem(
    "00000002",
    briefTh,
    "personality-signal",
    "warm",
    "อยากให้ลูกค้ารู้สึกอบอุ่นเหมือนมาบ้านเพื่อน",
    true,
  ),
  mood: mockItem("00000003", briefTh, "mood-word", "wood", "ใช้โทนไม้และแสงธรรมชาติ", false),
  noQuote: mockItem("00000004", briefTh, "industry-candidate", "coffee-shop", undefined, false),
  markup: mockItem("00000005", briefTh, "text-span", "test", "<b>ตัวหนา</b> ในบรีฟ", false),
  long: mockItem("00000006", briefTh, "brand-name", "company", fixtures.longThai, false),
  nameEn: mockItem("00000011", briefEn, "brand-name", "name", "Baan Coffee", false),
  warmEn: mockItem(
    "00000012",
    briefEn,
    "personality-signal",
    "warm",
    "feel as warm as at a friend's home",
    true,
  ),
  moodEn: mockItem("00000013", briefEn, "mood-word", "wood", "wood tones and daylight", false),
  noQuoteEn: mockItem("00000014", briefEn, "industry-candidate", "coffee-shop", undefined, false),
  /** The facts the caller prints beside an item: the caller's text, not a catalog key. */
  fact: {
    name: "ชื่อแบรนด์: บ้านกาแฟ",
    warm: "บุคลิก: อบอุ่น",
    mood: "อารมณ์: ไม้และแสงธรรมชาติ",
    noQuote: "อุตสาหกรรม: ร้านกาแฟ",
    markup: "ข้อความทดสอบ",
    long: "ชื่อบริษัท",
    nameEn: "Brand name: Baan Coffee",
    warmEn: "Personality: warm",
    moodEn: "Mood: wood and daylight",
    noQuoteEn: "Industry: coffee shop",
  },
} as const;

export interface FixtureOption {
  value: string;
  label: string;
  disabled?: boolean;
}

/** Six options, the count at which a Select beats a RadioGroup (DESIGN.md §6). */
export const fixtureOptions: readonly FixtureOption[] = [
  { value: "canvas", label: "Brand Canvas" },
  { value: "design-system", label: "Design System" },
  { value: "product", label: "ผลิตภัณฑ์" },
  { value: "review", label: "ตรวจสอบ" },
  { value: "long", label: fixtures.longThai },
  { value: "archived", label: "เก็บถาวรแล้ว", disabled: true },
];

/**
 * Combobox story content (ORV-228): the caller's labels and options, not catalog keys. Mock: the
 * options are fixtures, and no server or search source stands behind them. `options` and
 * `optionsEn` list the same seven values in the same order (stacked Thai marks on `pinto` and
 * `logo`, a disabled `closed`, and `long` with no spaces); `long` is 40 options to scroll.
 */
export const comboboxFixtures = {
  label: "หัวข้อ",
  labelEn: "Topic",
  multiLabel: "หัวข้อที่สนใจ",
  multiLabelEn: "Topics",
  error: "เลือกหัวข้อที่งานนี้สังกัด",
  errorEn: "Choose the topic this work belongs to",
  options: [
    { value: "save", label: fixtures.thai },
    { value: "latin", label: fixtures.latin },
    { value: "closed", label: "ปิดรับแล้ว", disabled: true },
    { value: "canvas", label: fixtures.mixed },
    { value: "pinto", label: fixtures.thaiMarks },
    { value: "logo", label: fixtures.thaiMarks2 },
    { value: "long", label: fixtures.longThai },
  ] satisfies readonly SelectOption[],
  optionsEn: [
    { value: "save", label: "Save changes" },
    { value: "latin", label: "Brand guide" },
    { value: "closed", label: "Closed", disabled: true },
    { value: "canvas", label: "The team's Brand Canvas project" },
    { value: "pinto", label: "Pinto" },
    { value: "logo", label: "Logo" },
    { value: "long", label: fixtures.longLatin },
  ] satisfies readonly SelectOption[],
  long: Array.from({ length: 40 }, (_, i): SelectOption => ({
    value: `item-${i + 1}`,
    label: `ตัวเลือกที่ ${i + 1}`,
  })),
} as const;

/**
 * Task bar jobs (ORV-100): mock data for stories, one per state. A failed job's reason says what
 * went wrong and how to fix it. `nodeId` points at a node the story boards may not have.
 */
export const fixtureJobs = {
  queued: {
    id: "job-queued",
    name: "สร้างชุดสีหลัก",
    basis: "rules",
    state: "queued",
  },
  running: {
    id: "job-running",
    name: "ร่างโลโก้ทางเลือก",
    basis: "mock",
    state: "running",
    value: 40,
  },
  runningUnknown: {
    id: "job-running-unknown",
    name: "รวบรวมแนวทางแบรนด์",
    basis: "rules",
    state: "running",
  },
  done: {
    id: "job-done",
    name: "สรุปบรีฟลูกค้า",
    basis: "rules",
    state: "done",
    nodeId: "node-brief",
  },
  failed: {
    id: "job-failed",
    name: "สร้างหน้าแรก",
    basis: "mock",
    state: "failed",
    reason: "ไม่พบโลโก้ในบอร์ด เพิ่มโลโก้ในโหนดแบรนด์แล้วลองอีกครั้ง",
  },
  longName: {
    id: "job-long",
    name: fixtures.longThai,
    basis: "mock",
    state: "done",
  },
  longReason: {
    id: "job-failed-long",
    name: "สร้างคู่มือการใช้งานแบรนด์",
    basis: "rules",
    state: "failed",
    reason: `ข้อมูลที่ใช้สร้างไม่ครบ: ${fixtures.longThai} ยังไม่มีสีหลักและฟอนต์ ตั้งค่าทั้งสองอย่างในโหนดแบรนด์แล้วลองอีกครั้ง`,
  },
} as const satisfies Record<string, TaskJob>;

/** One job per state, newest first, the order a host would pass. */
export const fixtureTaskJobs: readonly TaskJob[] = [
  fixtureJobs.failed,
  fixtureJobs.running,
  fixtureJobs.queued,
  fixtureJobs.done,
];

/** The same four states with English names, for the English story. */
export const fixtureTaskJobsEn: readonly TaskJob[] = [
  {
    id: "job-failed",
    name: "Build the home page",
    basis: "mock",
    state: "failed",
    reason: "No logo found on the board. Add a logo to the brand node, then retry",
  },
  { id: "job-running", name: "Draft logo options", basis: "mock", state: "running", value: 40 },
  { id: "job-queued", name: "Build the main palette", basis: "rules", state: "queued" },
  { id: "job-done", name: "Summarise the client brief", basis: "rules", state: "done" },
];

/** The failed job of the English task-bar fixtures: its reason is the `danger` Alert description. */
const failedJobEn = fixtureTaskJobsEn[0];

/**
 * Alert story copy (ORV-222): the caller's title, description and action per feedback kind, in Thai
 * and English, and the two controls the interaction stories use. They are not catalog keys, and the
 * jobs they describe are mock: nothing here ran. The `danger` description is the failed task-bar
 * job's reason, so the two components say the same thing.
 */
export const alertFixtures = {
  th: {
    success: {
      title: featuredIconFixtures.th.success,
      description: "ดูผลลัพธ์ได้ที่โหนดหน้าแรก",
      action: "ดูผลลัพธ์",
    },
    warning: {
      title: featuredIconFixtures.th.warning,
      description: "โหนดแบรนด์เปลี่ยนแล้ว รันโหนดนี้อีกครั้งเพื่ออัปเดตผล",
      action: "รันอีกครั้ง",
    },
    danger: {
      title: featuredIconFixtures.th.danger,
      description: fixtureJobs.failed.reason,
      action: "ลองอีกครั้ง",
    },
    info: {
      title: featuredIconFixtures.th.info,
      description: "แก้ข้อมูลในโหนดแบรนด์ แล้วรันอีกครั้งเพื่อเปลี่ยนผล",
      action: "เปิดโหนดแบรนด์",
    },
    trigger: "แสดงข้อความ",
    next: "งานถัดไป",
  },
  en: {
    success: {
      title: featuredIconFixtures.en.success,
      description: "See the result in the home page node",
      action: "View the result",
    },
    warning: {
      title: featuredIconFixtures.en.warning,
      description: "The brand node changed. Run this node again to update the result",
      action: "Run again",
    },
    danger: {
      title: featuredIconFixtures.en.danger,
      description: failedJobEn?.state === "failed" ? failedJobEn.reason : "",
      action: "Retry",
    },
    info: {
      title: featuredIconFixtures.en.info,
      description: "Edit the brand node, then run it again to change the result",
      action: "Open the brand node",
    },
    trigger: "Show the message",
    next: "Next job",
  },
} as const;

/** Twelve jobs so the list has to scroll inside the bar. */
export const fixtureManyJobs: readonly TaskJob[] = Array.from({ length: 12 }, (_, i): TaskJob => ({
  id: `job-many-${i}`,
  name: `งานที่ ${i + 1}`,
  basis: "mock",
  state: "done",
}));

/** Cumulative snapshots of `text`, split at grapheme boundaries so Thai never breaks mid-cluster. */
function snapshotsOf(text: string, steps: number): string[] {
  const parts = Array.from(
    new Intl.Segmenter("th", { granularity: "grapheme" }).segment(text),
    (p) => p.segment,
  );
  const size = Math.max(1, Math.ceil(parts.length / steps));
  const out: string[] = [];
  for (let i = size; i < parts.length + size; i += size) out.push(parts.slice(0, i).join(""));
  return out;
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve();
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => (clearTimeout(timer), resolve()), { once: true });
  });
}

/**
 * CanvasChat (ORV-105): mock questions and replies, and fixture hosts for `onAsk`. A host streams
 * canned text in cumulative snapshots with a delay; nothing here interprets language or calls a
 * model, and no reply says that AI wrote it. Hosts stop quietly when the signal aborts.
 */
export type ChatHost = (request: ChatRequest, signal: AbortSignal) => AsyncGenerator<ChatReply>;

export const chatFixtures = {
  question: "สรุปโหนดแบรนด์ให้หน่อย",
  questionEn: "Summarise the brand node",
  /** No spaces: the transcript wraps it by word break or overflow-wrap, never clips it. */
  longQuestion: `${fixtures.longThai}${fixtures.longThai}`,
  /** Latin node names inside a Thai sentence. */
  reply: "โหนดแบรนด์มีสีหลักสองสี ฟอนต์หัวข้อคือ Anuphan และยังไม่มีเสียงของแบรนด์",
  replyEn:
    "The brand node has two main colours and Anuphan as the heading font. It has no brand voice yet",
  /** Line breaks from the person or the host are kept. */
  replyLines: "สรุปโหนดแบรนด์\nสีหลักสองสี\nฟอนต์หัวข้อ Anuphan\nยังไม่มีเสียงของแบรนด์",
  longReply: `${fixtures.longThai}${fixtures.longThai}${fixtures.longThai}`,

  /** Streams `text` in `steps` snapshots, `ms` apart, then ends. */
  host: (text: string, basis: ChatBasis = "rules", { steps = 4, ms = 60 } = {}): ChatHost =>
    async function* (_request: ChatRequest, signal: AbortSignal): AsyncGenerator<ChatReply> {
      for (const snapshot of snapshotsOf(text, steps)) {
        await wait(ms, signal);
        if (signal.aborted) return;
        yield { text: snapshot, basis };
      }
    },
  /** Yields the first snapshot of `text`, then holds until the signal aborts. */
  hostHold: (text: string, basis: ChatBasis = "rules"): ChatHost =>
    async function* (_request: ChatRequest, signal: AbortSignal): AsyncGenerator<ChatReply> {
      const [first] = snapshotsOf(text, 4);
      yield { text: first ?? "", basis };
      await wait(60_000, signal);
    },
  /** Throws before any snapshot. */
  hostFail: (message = "upstream timeout 504"): ChatHost =>
    // eslint-disable-next-line require-yield -- a host that fails at once has nothing to yield
    async function* (): AsyncGenerator<ChatReply> {
      throw new Error(message);
    },
  /** Yields one snapshot, then throws. */
  hostFailMidStream: (text: string, message = "stream reset"): ChatHost =>
    async function* (): AsyncGenerator<ChatReply> {
      yield { text: snapshotsOf(text, 4)[0] ?? "", basis: "rules" };
      throw new Error(message);
    },
  /**
   * Yields one snapshot, then waits until `release()` is called, then ends or, with `fail`, throws.
   * For tests that need the reply to end at a moment of their choosing.
   */
  hostLatch: (text: string, { fail = false } = {}): { host: ChatHost; release: () => void } => {
    let release = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    return {
      release: () => release(),
      host: async function* (_request, signal): AsyncGenerator<ChatReply> {
        yield { text: snapshotsOf(text, 4)[0] ?? "", basis: "rules" };
        await Promise.race([gate, wait(60_000, signal)]);
        if (fail) throw new Error("upstream timeout 504");
      },
    };
  },
  /**
   * Yields the first snapshot of `text` at once, then one more snapshot per `next()` call, and ends
   * after the last. For tests that need new text to arrive at a moment of their choosing.
   */
  hostPaced: (
    text: string,
    basis: ChatBasis = "rules",
    steps = 4,
  ): { host: ChatHost; next: () => void } => {
    const waiting: (() => void)[] = [];
    let credit = 0;
    return {
      next: () => {
        const resume = waiting.shift();
        if (resume) resume();
        else credit += 1;
      },
      host: async function* (_request, signal): AsyncGenerator<ChatReply> {
        for (const [i, snapshot] of snapshotsOf(text, steps).entries()) {
          if (i > 0 && credit > 0) credit -= 1;
          else if (i > 0) {
            await new Promise<void>((resolve) => {
              waiting.push(resolve);
              signal.addEventListener("abort", () => resolve(), { once: true });
            });
          }
          if (signal.aborted) return;
          yield { text: snapshot, basis };
        }
      },
    };
  },
  /** Ends after one snapshot whose text is empty: a finished reply with nothing in it. */
  hostBlank: async function* (): AsyncGenerator<ChatReply> {
    yield { text: "", basis: "rules" };
  } as ChatHost,
  /** Ends without a snapshot. */
  hostEmpty: async function* (): AsyncGenerator<ChatReply> {} as ChatHost,
} as const;

/**
 * CanvasChat `panel` (ORV-369): the host's own words and typed sample answers about a made-up cafe,
 * in Thai and English. No AI wrote them and nothing here reads a board. The failure lines are the
 * words of design section 4; the app words them from its own catalog.
 */
export const chatPanelFixtures = {
  th: {
    titles: {
      positioning: "จุดยืน",
      frame: "ตลาดและคู่แข่ง",
      audience: "กลุ่มลูกค้า",
      core: "แก่นธุรกิจ",
      name: "ชื่อแบรนด์",
    },
    question: "จุดยืนนี้ต่างจากร้านแฟรนไชส์ตรงไหน",
    second: "แล้วลูกค้าหลักของเราคือใคร",
    third: "สรุปแบรนด์ตอนนี้ให้หน่อย",
    longQuestion:
      "ที่นั่งเงียบริมคลองพอให้คนเลือกเราแทนร้านแฟรนไชส์ที่อยู่หน้าปากซอย และกาแฟกระป๋องจากร้านสะดวกซื้อใกล้บ้านไหม",
    answer:
      "ต่างตรงที่คุณคั่วเมล็ดกาแฟสดทุกเช้าในร้าน และมีที่นั่งเงียบริมคลองให้คนทำงานย่านเมืองเก่า ในตลาดและคู่แข่งคุณเขียนถึงร้านแฟรนไชส์กับกาแฟกระป๋อง แต่ยังไม่ได้บอกว่าคู่แข่งขาดอะไร",
    starters: {
      node: ["อธิบายเรื่องนี้ให้หน่อย", "เรื่องนี้ยังขาดอะไร", "เรื่องนี้มีผลกับอะไรต่อ"],
      brand: ["สรุปแบรนด์ตอนนี้ให้หน่อย", "แบรนด์นี้ยังขาดอะไร", "มีอะไรขัดกันไหม"],
    },
    failures: [
      "คำตอบใช้เวลานานเกินไป ลองส่งอีกครั้ง",
      "AI ตอบไม่สำเร็จในครั้งนี้ ลองส่งอีกครั้ง",
      "เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วส่งอีกครั้ง",
      "คุณถามครบจำนวนที่กำหนดแล้ว ส่งอีกครั้งได้หลังเวลา 14:30 น.",
      "เวิร์กสเปซนี้ใช้งบ AI ของเดือนนี้ครบแล้ว ถามได้อีกครั้งเดือนหน้า",
      "ตอนนี้ยังถาม AI ไม่ได้ รอสักครู่แล้วส่งอีกครั้ง",
      "ที่นี่ยังไม่ได้ตั้งค่า AI จึงยังถามไม่ได้ แจ้งผู้ดูแลระบบ",
      "คุณออกจากระบบแล้ว เข้าสู่ระบบในแท็บใหม่ แล้วส่งอีกครั้ง",
      "เปิดโปรเจกต์นี้ไม่ได้แล้ว กลับไปที่ธุรกิจของคุณ",
    ],
  },
  en: {
    titles: {
      positioning: "Positioning",
      frame: "Competitive frame",
      audience: "Audience",
      core: "Business core",
      name: "Brand name",
    },
    question: "How is this positioning different from a chain cafe?",
    second: "And who is our main customer?",
    third: "Sum up my brand so far",
    longQuestion:
      "Is the quiet seat by the canal enough to make people choose us over the chain cafe at the end of the lane and the canned coffee from the corner shop?",
    answer:
      "You roast your beans fresh each morning, and you have a quiet seat by the canal for people who work in the old town. Your Competitive frame names the chain cafe and canned coffee, but it does not say yet what they lack.",
    starters: {
      node: ["Explain this to me", "What is missing here?", "What does this affect?"],
      brand: ["Sum up my brand so far", "What is my brand missing?", "Does anything clash?"],
    },
    failures: [
      "The answer took too long. Send it again.",
      "AI could not answer this time. Send it again.",
      "Could not connect. Check your internet, then send it again.",
      "You have reached the limit for questions. Send it again after 14:30.",
      "This workspace has used its AI budget for this month. You can ask again next month.",
      "AI cannot be asked right now. Wait a moment, then send it again.",
      "AI is not set up here, so you cannot ask yet. Tell the person who runs this site.",
      "You are signed out. Sign in in a new tab, then send it again.",
      "This project can no longer be opened. Go back to Your businesses.",
    ],
  },
} as const;

/**
 * A fixture host for the panel: `text` in `steps` snapshots, `ms` apart, with the basis `ai` and the
 * extra reply fields on every snapshot. `hold` keeps the request open after the first snapshot, or
 * before it with `silent`.
 */
export const chatPanelHost = (
  text: string,
  {
    nodeIds,
    cut,
    steps = 2,
    ms = 10,
    hold = false,
    silent = false,
  }: {
    nodeIds?: readonly string[];
    cut?: boolean;
    steps?: number;
    ms?: number;
    hold?: boolean;
    silent?: boolean;
  } = {},
): ChatHost =>
  async function* (_request: ChatRequest, signal: AbortSignal): AsyncGenerator<ChatReply> {
    if (silent) await wait(60_000, signal);
    for (const snapshot of snapshotsOf(text, steps)) {
      await wait(ms, signal);
      if (signal.aborted) return;
      yield {
        text: snapshot,
        basis: "ai",
        ...(nodeIds ? { nodeIds } : {}),
        ...(cut ? { cut } : {}),
      };
      if (hold) await wait(60_000, signal);
    }
  };

/**
 * Calendar story dates (ORV-231): mock `IsoDate`s around one fixed "today", so no play reads the
 * clock. November 2026 has 30 days over five rows with a Sunday start.
 */
export const calendarFixtures = {
  today: "2026-11-06",
  selected: "2026-11-12",
  /** The first and last day that can be pressed in the bounds stories. */
  min: "2026-11-03",
  max: "2026-11-24",
  /** A day inside the bounds that the caller blocks. */
  blocked: "2026-11-18",
  /** The caller's own button in the controlled-clear story: caller text, not a catalog key. */
  clear: { th: "ล้างวันที่", en: "Clear date" },
} as const;

/**
 * SectionHeader story copy (ORV-251): the caller's text, not catalog keys, and it is mock. The two
 * titles are the ones the workspace screen uses. Frames that count actions take `moreActions` and
 * `longAction` from `pageHeaderFixtures`, the labels `docs/specs/ORV-225/design.md` measured.
 */
export const sectionHeaderFixtures = {
  th: {
    title: "โปรเจกต์ในเวิร์กสเปซ",
    description: "ทุกโปรเจกต์ของทีมนี้ เรียงจากที่แก้ไขล่าสุด",
    action: "สร้างโปรเจกต์",
    tabsLabel: "มุมมองโปรเจกต์",
    tabs: ["ทั้งหมด", "ของฉัน", "เก็บถาวร"],
    region: "ส่วนของโปรเจกต์",
    longTitle: fixtures.longThai,
    marksTitle: "ฟื้ปั้ปี๊ฟื้ ปิ่นโต้ โลโก้",
  },
  en: {
    title: "Projects in this workspace",
    description: "Every project of this team, newest edit first",
    action: "Create project",
    tabsLabel: "Project views",
    tabs: ["All", "Mine", "Archived"],
    region: "Projects section",
    longTitle: `${fixtures.longLatin} and a very long name for a block that keeps growing`,
    marksTitle: "Projects in this workspace of the year",
  },
} as const;

/**
 * Title story copy for the two-tone title (ORV-325, design R3-C.1): the caller passes the lead and
 * the rest as two strings, so the split falls where the copy puts it. Mock. `longLead` is a long
 * Thai name without spaces: it wraps anywhere and the rest follows on the same run.
 */
export const titleRestFixtures = {
  th: {
    lead: "ทีมออกแบบ",
    rest: "Brand Canvas",
    restThai: "ของทีมเรา",
    longLead: fixtures.longThai,
  },
  en: {
    lead: "Design team",
    rest: "Brand Canvas",
    restThai: "of our team",
    longLead: fixtures.longLatin,
  },
} as const;

/**
 * Stat tile story copy (ORV-325): MOCK. The figures are sample data and measure nothing; none is a
 * trend, a change or a rating. The fourth label is five lines of Thai at a 150 px tile, to prove the
 * numerals of a row keep one line. Every tile of a row carries a foot (`feet`) or none does.
 */
export const statTileFixtures = {
  th: {
    tiles: [
      { label: "โปรเจกต์ที่กำลังทำ", value: 12, unit: "โปรเจกต์", foot: "ข้อมูลตัวอย่าง" },
      { label: "การตัดสินใจที่มีเหตุผลกำกับ", value: 412, unit: "รายการ", foot: "ข้อมูลตัวอย่าง" },
      { label: "รอรีวิว", value: 4, unit: "งาน", foot: "ข้อมูลตัวอย่าง" },
      {
        label: "ข้อความที่ยกมาจากบรีฟของลูกค้าและอ่านด้วยกฎที่กำหนดไว้ของโปรเจกต์นี้ทั้งหมด",
        // The label cut at its phrases. A story draws each as one inline block with no space
        // between them, so a line breaks only at a phrase and never inside a Thai word.
        parts: [
          "ข้อความที่ยกมา",
          "จากบรีฟของลูกค้า",
          "และอ่านด้วยกฎ",
          "ที่กำหนดไว้",
          "ของโปรเจกต์นี้",
          "ทั้งหมด",
        ],
        value: 1043,
        unit: "ข้อความ",
        foot: "ข้อมูลตัวอย่าง",
      },
    ],
    sample: "ตัวเลขในตัวอย่างนี้เป็นข้อมูลจำลอง ไม่ได้นับจากงานจริง",
    level: "ระดับ 4 จาก 5",
  },
  en: {
    tiles: [
      { label: "Projects in progress", value: 12, unit: "projects", foot: "Sample data" },
      { label: "Decisions with a recorded reason", value: 412, unit: "items", foot: "Sample data" },
      { label: "Waiting for review", value: 4, unit: "jobs", foot: "Sample data" },
      {
        label:
          "Quotes taken from the client brief and read by the rules set for this whole project",
        value: 1043,
        unit: "quotes",
        foot: "Sample data",
      },
    ],
    sample: "The figures in this example are mock data, not counted from real work",
    level: "Level 4 of 5",
  },
} as const;

/**
 * RowList and Panel story copy (ORV-325): MOCK, the caller's text. Each row has a title and a
 * source line; `current` says in words that it is the one running; `long` is a name without spaces.
 */
export const rowFixtures = {
  th: {
    rows: [
      { title: "ชื่อแบรนด์", meta: "คุณเขียนเอง", end: "ตกลงแล้ว" },
      { title: "แนวคิดหลัก", meta: "อ่านด้วยกฎ", end: "รอยืนยัน" },
      { title: "กลุ่มสีประจำแบรนด์", meta: "จากบรีฟของคุณ", end: "ตกลงแล้ว" },
    ],
    current: { title: "กำลังอ่านบรีฟ", meta: "กำลังทำงานอยู่" },
    selected: "เลือกอยู่",
    long: fixtures.longThai,
    panelTitle: "สิ่งที่ตกลงแล้ว",
    panelMeta: "3 รายการ",
    empty: "ยังไม่มีโหนดที่ตกลง เปิดกระดานเพื่อเริ่ม",
    field: "ชื่อร้าน",
  },
  en: {
    rows: [
      { title: "Brand name", meta: "You wrote it", end: "Agreed" },
      { title: "Core idea", meta: "Read by rules", end: "To confirm" },
      { title: "Brand colour family", meta: "From your brief", end: "Agreed" },
    ],
    current: { title: "Reading the brief", meta: "Running now" },
    selected: "Selected",
    long: fixtures.longLatin,
    panelTitle: "What is agreed",
    panelMeta: "3 items",
    empty: "No agreed nodes yet. Open the board to start",
    field: "Shop name",
  },
} as const;

/**
 * Story copy of the three node bodies (ORV-380): a person's answers and a draft's words, all mock.
 * `midOwn` and the like list the runs of a sentence that stand in the person's answers, as a
 * caller's rule would find them. `ends` are the short words of the five scales.
 */
export const nodeBodyFixtures = {
  th: {
    offer: "สิ่งที่คุณขายหรือให้บริการ",
    offerAnswer: "ร้านกาแฟคั่วเองและขนมอบ สำหรับคนทำงานในย่านเมืองเก่า",
    why: "เหตุผลที่เริ่มทำ",
    wordsLabel: "สามคำที่เป็นตัวตน",
    missing: "ยังไม่มีข้อมูล",
    lines: "พนักงานออฟฟิศ\nนักศึกษา\nนักท่องเที่ยว",
    longAnswer:
      "เราคั่วเมล็ดเองทุกเช้าตั้งแต่ตีห้า เพราะอยากให้ลูกค้าได้ดื่มกาแฟที่ยังหอมอยู่จริง ๆ และอยากให้ร้านเป็นที่ที่คนทำงานแถวนี้แวะมานั่งพักก่อนเริ่มวันได้โดยไม่ต้องรีบ ทั้งยังรับขนมอบจากบ้านของเพื่อนบ้านมาวางขายด้วย",
    mid: "ร้านกาแฟริมคลองที่คั่วเมล็ดสดทุกเช้า สำหรับคนทำงานในย่านเมืองเก่าที่อยากได้ที่นั่งเงียบ",
    midOwn: [
      "ร้านกาแฟริมคลองที่",
      "คั่วเมล็ด",
      "สดทุกเช้า",
      "สำหรับคนทำงานใน",
      "ย่านเมืองเก่า",
      "อยากได้ที่นั่งเงียบ",
    ],
    short: "คาเฟ่ริมคลอง",
    idea: "เช้าที่ได้นั่งพักจริง ๆ ริมคลอง",
    ideaOwn: ["ริมคลอง"],
    long: "ร้านกาแฟริมคลองที่คั่วเมล็ดสดทุกเช้า สำหรับคนทำงานในย่านเมืองเก่าที่อยากได้ที่นั่งเงียบ ก่อนเริ่มงาน โดยไม่ต้องต่อคิวยาวหรือจ่ายแพงเกินไป",
    longOwn: ["ร้านกาแฟริมคลองที่", "ย่านเมืองเก่า"],
    fromAnswers: "จากคำตอบของคุณ",
    traits: ["อบอุ่น", "เรียบง่าย", "ใส่ใจ"],
    longTraits: ["ใส่ใจรายละเอียด", "โปร่งใส", "อบอุ่นแบบเป็นกันเอง"],
    said: "อยากให้รู้สึกเหมือนแวะบ้านเพื่อนที่ชงกาแฟเก่ง คุยกันได้สบาย ๆ ไม่ต้องแต่งตัว ไม่ต้องรีบ และไม่มีใครมาเร่งให้ลุกจากที่นั่ง จะนั่งอ่านหนังสือหรือทำงานต่อก็ได้ตามสบาย",
    avoidLabel: "ความรู้สึกที่แบรนด์ไม่ควรให้",
    avoid: "เร่งรีบและวุ่นวาย",
    longAvoid:
      "เร่งรีบ วุ่นวาย หรูหราจนเกร็ง และเย็นชาเหมือนร้านในห้างที่ไม่มีใครจำหน้าลูกค้าได้เลยสักคน",
    ends: {
      playful: ["จริงจัง", "ขี้เล่น"],
      expressive: ["เรียบนิ่ง", "โดดเด่น"],
      structured: ["อิสระ", "เป็นระเบียบ"],
      warm: ["สุขุม", "อบอุ่น"],
      premium: ["เข้าถึงง่าย", "หรูหรา"],
    },
    rowLabel: "จาก {low} ถึง {high}: {point} จาก 5",
  },
  en: {
    offer: "What you sell or provide",
    offerAnswer: "A cafe that roasts its own beans, with bakes, for people working in the old town",
    why: "Why you started",
    wordsLabel: "Three words for it",
    missing: "Nothing given yet",
    lines: "Office workers\nStudents\nTourists",
    longAnswer:
      "We roast our own beans from five every morning, because we want people to drink coffee that still smells of the roast, and we want the shop to be a place where people who work nearby can sit before the day starts without being hurried, with bakes from our neighbours on the counter too.",
    mid: "The canal-side cafe that roasts every morning, for the old town's quiet hour",
    midOwn: ["canal-side cafe", "roasts every morning", "old town"],
    short: "Canalside",
    idea: "A real pause by the canal",
    ideaOwn: ["by the canal"],
    long: "The canal-side cafe that roasts every morning, for people working in the old town who want a quiet seat before the day starts, without a long queue or a high price",
    longOwn: ["canal-side cafe", "old town"],
    fromAnswers: "From your answers",
    traits: ["Warm", "Simple", "Attentive"],
    longTraits: ["Straightforward", "Reliable", "Considerate"],
    said: "It should feel like dropping in on a friend who makes good coffee, where you can talk as long as you like, nobody dresses up and nobody waits for your chair.",
    avoidLabel: "The feeling the brand should never give",
    avoid: "Rushed and noisy",
    longAvoid:
      "Rushed, noisy, so polished that people stiffen, or cold like a shop in a mall where nobody remembers a single face",
    ends: {
      playful: ["Serious", "Playful"],
      expressive: ["Quiet", "Bold"],
      structured: ["Loose", "Orderly"],
      warm: ["Reserved", "Warm"],
      premium: ["Everyday", "Premium"],
    },
    rowLabel: "From {low} to {high}: {point} of 5",
  },
} as const;

/** The runs of a sentence as offsets, from the words a fixture lists. */
export function runsOf(text: string, words: readonly string[]) {
  return words.map((word) => {
    const start = text.indexOf(word);
    return { start, end: start + word.length };
  });
}

/** The five scale rows of a node, at the points given in axis order. */
export function nodeScaleRows(
  language: keyof typeof nodeBodyFixtures,
  points: readonly (1 | 2 | 3 | 4 | 5)[] = [4, 2, 3, 5, 1],
) {
  const { ends, rowLabel } = nodeBodyFixtures[language];
  return Object.entries(ends).map(([id, [low, high]], index) => {
    const point = points[index] ?? 3;
    const label = rowLabel
      .replace("{low}", low)
      .replace("{high}", high)
      .replace("{point}", String(point));
    return { id, low, high, point, label };
  });
}
