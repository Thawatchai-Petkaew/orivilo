import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { LocaleProvider } from "../i18n/LocaleProvider";
import type { Locale } from "../i18n/locale";
import { exactContrast, parseCssColor } from "../testing/visual-asserts";
import { BookSheet } from "./brand-book";
import {
  BARE,
  type BookFixture,
  CLINIC,
  LONG,
  PALE,
  RED,
  SKIPPED,
  STALL,
  TEA,
  TEA_NAME,
} from "./brand-book-fixtures";
import { BrandBookScreen, picturesArrived } from "./brand-book-screen";
import { atWindow, en, expectAccessScreen, FixtureNote, th } from "./business-story-helpers";

const BOARD = "/business/fixture";

const meta = {
  title: "Examples/Application: Brand Book",
  component: BrandBookScreen,
  args: {
    access: "ready",
    book: TEA.book,
    picture: TEA.logo,
    boardHref: BOARD,
    signInHref: "/account",
  },
  decorators: [
    (Story) => (
      <>
        <div className="print:hidden">
          <FixtureNote />
        </div>
        <Story />
      </>
    ),
  ],
  parameters: {
    // The five samples of page 3.2 are drawn whether they read or not (design section 6): seeing it
    // is the point. They are hidden from a screen reader, and they alone are left out of the check.
    a11y: { context: { exclude: ["[data-book-sample]"] } },
    docs: {
      description: {
        component:
          "The Brand Book of one project (ORV-361): 12 sheets put together by fixed rules from what is on the board, with no AI, one under the other with print and download. Every brand here is a made-up fixture, and the logos are shapes drawn by hand in code.",
      },
    },
  },
} satisfies Meta<typeof BrandBookScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

// ----- the audit of a sheet (design section 15, task B2) -----

/** A sheet is drawn at 1188 px, one unit a pixel; the phone form in the column of a 360 px window. */
type Form = "sheet" | "phone";

function Sheets({ fixture, locale, form }: { fixture: BookFixture; locale: Locale; form: Form }) {
  return (
    <LocaleProvider locale={locale}>
      <div
        className={form === "sheet" ? "w-[1188px]" : "w-[328px]"}
        data-audit={form}
        data-locale={locale}
      >
        {fixture.book.pages.map((page) => (
          <BookSheet key={page.id} book={fixture.book} page={page} picture={fixture.logo} />
        ))}
      </div>
    </LocaleProvider>
  );
}

type Rect = { left: number; right: number; top: number; bottom: number };

/** The elements that hold text of their own, each with that text. */
function textElements(page: Element) {
  const found = new Map<HTMLElement, string>();
  const walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const parent = node.parentElement;
    const text = node.textContent?.trim() ?? "";
    if (parent === null || text === "" || parent.closest(".sr-only") !== null) continue;
    if (parent.getClientRects().length === 0) continue;
    found.set(parent, `${found.get(parent) ?? ""}${text}`);
  }
  return [...found];
}

/** The first ground under an element: its own, or the nearest ancestor's. */
function groundUnder(el: Element): string {
  for (let at: Element | null = el; at !== null; at = at.parentElement) {
    const ground = getComputedStyle(at).backgroundColor;
    if (ground !== "rgba(0, 0, 0, 0)" && ground !== "transparent") return ground;
  }
  throw new Error("no ground");
}

/** The box a text is laid in; inside a clamped one, the clamp, which hides what runs past it. */
const blockOf = (el: Element): HTMLElement => {
  const clamped = el.closest<HTMLElement>(".bk-clamp");
  if (clamped !== null) return clamped;
  let at = el as HTMLElement;
  while (getComputedStyle(at).display === "inline" && at.parentElement) at = at.parentElement;
  return at;
};

const overlaps = (a: Rect, b: Rect) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 &&
  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;

/** A block's box without its top padding: the room a clamped text keeps for Thai marks. */
const boxOf = (el: Element): Rect => {
  const { left, right, top, bottom } = el.getBoundingClientRect();
  return { left, right, top: top + parseFloat(getComputedStyle(el).paddingTop), bottom };
};

function findings(canvasElement: HTMLElement, form: Form): string[] {
  const out: string[] = [];
  const sheets = [...canvasElement.querySelectorAll<HTMLElement>("[data-book-page]")];
  for (const sheet of sheets) {
    const id = sheet.dataset["bookPage"];
    const box = sheet.getBoundingClientRect();
    const unit = box.width / 1188;
    const say = (what: string) => out.push(`${id}: ${what}`);
    const blocks = new Set<HTMLElement>();
    for (const [el, text] of textElements(sheet)) {
      const shown = text.slice(0, 24);
      const style = getComputedStyle(el);
      const size = parseFloat(style.fontSize);
      const floor = form === "sheet" ? 18 * unit : 14;
      if (size < floor - 0.01) say(`"${shown}" is set at ${size}, under ${floor}`);
      if (el.closest("[data-book-sample]") === null) {
        const large = size >= (form === "sheet" ? 44 * unit : 24) - 0.01;
        const ratio = exactContrast(parseCssColor(style.color), parseCssColor(groundUnder(el)));
        if (ratio < (large ? 3 : 4.5)) say(`"${shown}" reads ${ratio.toFixed(2)} at ${size}`);
      }
      blocks.add(blockOf(el));
    }
    const margin = form === "sheet" ? 52 * unit : 0;
    for (const block of blocks) {
      const rect = block.getBoundingClientRect();
      const name = (block.textContent ?? "").slice(0, 24);
      if (rect.top < box.top - 0.5 || rect.bottom > box.bottom + 0.5) say(`"${name}" leaves it`);
      if (rect.left < box.left - 12 * unit) say(`"${name}" starts left of the sheet`);
      // Text ends at the page margin, or at the end of its own half or plate.
      if (rect.right > box.right - (block.closest(".bk-halves") ? 0 : margin) + 0.5) {
        say(`"${name}" ends past the margin, at ${rect.right - box.left}`);
      }
      if (
        block.scrollWidth > block.clientWidth + 1 &&
        getComputedStyle(block).overflow === "visible"
      ) {
        say(`"${name}" spills sideways`);
      }
    }
    const list = [...blocks];
    for (const [i, a] of list.entries()) {
      for (const b of list.slice(i + 1)) {
        if (a.contains(b) || b.contains(a)) continue;
        if (overlaps(boxOf(a), boxOf(b))) {
          say(`"${a.textContent?.slice(0, 16)}" touches "${b.textContent?.slice(0, 16)}"`);
        }
      }
    }
    // One start edge in the column of the book's own voice.
    const side = sheet.querySelector<HTMLElement>(".bk-side");
    if (side !== null) {
      const edge = box.left + (form === "sheet" ? 52 * unit : 20);
      const starts = side.querySelectorAll<HTMLElement>(
        ".bk-top > p:first-child, .bk-code:not(:empty), .bk-title, .bk-intro, .bk-aside > *, .bk-notes > p, .bk-folio > bdi",
      );
      for (const el of starts) {
        if (el.getClientRects().length === 0) continue;
        const left = el.getBoundingClientRect().left - parseFloat(getComputedStyle(el).marginLeft);
        if (Math.abs(left - edge) > 1)
          say(`"${el.textContent?.slice(0, 24)}" starts at ${left - box.left}`);
      }
    }
  }
  return out;
}

async function expectSheets(canvasElement: HTMLElement, form: Form, locale: Locale) {
  await document.fonts.ready;
  const sheets = [...canvasElement.querySelectorAll<HTMLElement>("[data-book-page]")];
  await expect(sheets).toHaveLength(12);
  const first = sheets[0] as HTMLElement;
  if (form === "sheet") {
    // Paper: every sheet is 1188 by 840 units.
    for (const sheet of sheets) {
      const { width, height } = sheet.getBoundingClientRect();
      await expect([Math.round(width), Math.round(height)]).toEqual([1188, 840]);
    }
  } else {
    await expect(first.getBoundingClientRect().width).toBeLessThanOrEqual(480);
    for (const note of canvasElement.querySelectorAll<HTMLElement>("[data-book-cut-note]")) {
      await expect(note.getClientRects()).toHaveLength(0);
    }
    for (const el of canvasElement.querySelectorAll<HTMLElement>(".bk-clamp")) {
      await expect(el.scrollHeight).toBeLessThanOrEqual(el.clientHeight + 1);
    }
  }
  for (const sheet of sheets) await expect(sheet.lang).toBe(locale);
  // Nothing on a page can be pressed or followed, and the person's words are never a link.
  await expect(
    canvasElement.querySelectorAll("[data-book-page] :is(a, button, input)"),
  ).toHaveLength(0);
  await expect(findings(canvasElement, form)).toEqual([]);
}

const audit = (fixture: BookFixture, locale: Locale, form: Form): Story => ({
  render: () => <Sheets fixture={fixture} locale={locale} form={form} />,
  play: ({ canvasElement }) => expectSheets(canvasElement, form, locale),
});

export const TeaSheetThai = audit(TEA, "th", "sheet");
export const TeaSheetEnglish = audit(TEA, "en", "sheet");
export const TeaPhoneThai = audit(TEA, "th", "phone");
export const TeaPhoneEnglish = audit(TEA, "en", "phone");
export const StallSheetThai = audit(STALL, "th", "sheet");
export const StallSheetEnglish = audit(STALL, "en", "sheet");
export const StallPhoneThai = audit(STALL, "th", "phone");
export const StallPhoneEnglish = audit(STALL, "en", "phone");
export const ClinicSheetThai = audit(CLINIC, "th", "sheet");
export const ClinicSheetEnglish = audit(CLINIC, "en", "sheet");
export const ClinicPhoneThai = audit(CLINIC, "th", "phone");
export const ClinicPhoneEnglish = audit(CLINIC, "en", "phone");
export const MidRedSheet = audit(RED, "en", "sheet");
export const MidRedPhone = audit(RED, "th", "phone");
export const PaleYellowSheet = audit(PALE, "th", "sheet");
export const PaleYellowPhone = audit(PALE, "en", "phone");
export const LongestSheetThai = audit(LONG, "th", "sheet");
export const LongestSheetEnglish = audit(LONG, "en", "sheet");
export const LongestPhone = audit(LONG, "th", "phone");
export const OneAnswerSheetThai = audit(BARE, "th", "sheet");
export const OneAnswerSheetEnglish = audit(BARE, "en", "sheet");
export const OneAnswerPhone = audit(BARE, "en", "phone");
export const SkippedSheet = audit(SKIPPED, "th", "sheet");

// ----- what the pages say -----

const sheet = (root: HTMLElement, id: string) => {
  const found = root.querySelector<HTMLElement>(`[data-book-page="${id}"]`);
  if (found === null) throw new Error(`no page ${id}`);
  return found;
};
const item = (root: HTMLElement, id: string) => {
  const found = root.querySelector<HTMLElement>(`[data-book-item="${id}"]`);
  if (found === null) throw new Error(`no item ${id}`);
  return found;
};
const textOf = (el: Element) => el.textContent ?? "";
const plain = (text: string) => text.replaceAll("\u200B", "");

/** Spec rows 1 to 7 and 13 on the settled brand, at the address of today's guidebook. */
export const LongPage: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const words = th.business.book;
    await expect(canvas.getByRole("heading", { level: 1, name: words.title })).toBeVisible();
    await expect(canvasElement.querySelectorAll("[data-book-page]")).toHaveLength(12);
    // Row 1: the signature, the text colour on it and the background, light and dark.
    const palette = sheet(canvasElement, "palette");
    const swatches = [...palette.querySelectorAll<HTMLElement>("[data-book-swatch]")];
    await expect(swatches).toHaveLength(6);
    await expect(swatches[0]?.dataset["bookSwatch"]).toBe("#5A7D61");
    await expect(textOf(palette)).toContain("#FFFFFF");
    // Row 2: each name in its own typeface, with the sample line.
    const faces = [
      ...sheet(canvasElement, "faces").querySelectorAll<HTMLElement>("[data-book-face]"),
    ];
    await expect(faces.map((f) => f.dataset["bookFace"])).toEqual(["Anuphan", "Sarabun", "Inter"]);
    for (const face of faces) {
      const name = face.querySelector<HTMLElement>("[data-book-face-name]") as HTMLElement;
      await expect(
        getComputedStyle(name).fontFamily.startsWith(`${face.dataset["bookFace"]}`) ||
          getComputedStyle(name).fontFamily.startsWith(`"${face.dataset["bookFace"]}"`),
      ).toBe(true);
    }
    await expect(textOf(faces[0] as Element)).toContain("กขค อักษรของแบรนด์ Aa 123");
    await expect(document.fonts.check('600 20px "Anuphan"', "อนุพันธ์")).toBe(true);
    // Row 3: the download stands on 2.1 alone, with its file name and its sentence.
    const links = [...canvasElement.querySelectorAll<HTMLAnchorElement>("[data-book-download]")];
    await expect(links.map((a) => a.getAttribute("download"))).toEqual([
      "logo-ai-draft-fixture-drawn-by-hand-1.png",
    ]);
    await expect(links[0]?.closest("[data-book-item]")?.getAttribute("data-book-item")).toBe(
      "logo",
    );
    await expect(textOf(item(canvasElement, "logo"))).toContain(words.downloadNote);
    // The label of `logo-export-1` under each picture.
    await expect(
      sheet(canvasElement, "grounds").querySelectorAll("[data-book-picture-label]"),
    ).toHaveLength(3);
    await expect(
      sheet(canvasElement, "logo").querySelectorAll("[data-book-picture-label]"),
    ).toHaveLength(1);
    // Row 5: the person's own words.
    await expect(textOf(sheet(canvasElement, "business"))).toContain("บ่ายแล้วง่วง");
    // Rows 6 and 7: one line at the end, and ids on the last page only.
    await expect(plain(textOf(sheet(canvasElement, "sources")))).toContain(plain(words.end));
    for (const page of TEA.book.pages.slice(0, -1)) {
      await expect(textOf(sheet(canvasElement, page.id))).not.toContain("typography-node-1");
    }
    await expect(textOf(sheet(canvasElement, "sources"))).toContain("typography-node-1");
    await expect(canvasElement.querySelector("[data-book-cut-note]")).toBeNull();
    // A settled brand has no mark and no button to a node.
    await expect(canvasElement.querySelectorAll("[data-book-mark]")).toHaveLength(0);
    await expect(canvasElement.querySelectorAll("[data-book-open]")).toHaveLength(0);
    await expect(
      canvas.getAllByRole("link", { name: th.business.guidebook.backToBoard }),
    ).toHaveLength(2);
  },
};

/** Row 4: Print waits for the pictures, takes the brand's name as the title, and puts it back. */
export const Print: Story = {
  play: async ({ canvasElement }) => {
    const buttons = within(canvasElement).getAllByRole("button", { name: th.business.book.print });
    await expect(buttons).toHaveLength(2);
    const real = window.print;
    const before = document.title;
    const seen: string[] = [];
    window.print = fn(() => void seen.push(document.title));
    try {
      await userEvent.click(buttons[0] as HTMLElement);
      await waitFor(() => expect(seen).toEqual([`Brand Book ${TEA_NAME}`]));
      window.dispatchEvent(new Event("afterprint"));
      await expect(document.title).toBe(before);
    } finally {
      window.print = real;
    }
  },
};

/** A picture that never arrives holds Print for the bound and no longer. */
export const PictureWait: Story = {
  play: async () => {
    let done = false;
    const never = { complete: false, decode: () => new Promise<void>(() => undefined) };
    void picturesArrived([never], 200).then(() => (done = true));
    await new Promise((wait) => setTimeout(wait, 60));
    await expect(done).toBe(false);
    await waitFor(() => expect(done).toBe(true));
  },
};

/** Rows 8, 11, 12: what a page says while it waits, is a draft or is out of date, and where its button goes. */
export const DraftsAndOutOfDate: Story = {
  args: { book: STALL.book, picture: STALL.logo },
  play: async ({ canvasElement }) => {
    const words = th.business.book;
    const logo = sheet(canvasElement, "logo");
    await expect(textOf(logo.querySelector("[data-book-mark]") as Element)).toBe(words.mark.check);
    await expect(plain(textOf(logo))).toContain(plain(words.stale));
    await expect(
      item(canvasElement, "logo").querySelector("[data-book-open]")?.getAttribute("href"),
    ).toBe(`${BOARD}?step=logo-mark`);
    const idea = sheet(canvasElement, "idea");
    await expect(textOf(idea.querySelector("[data-book-mark]") as Element)).toBe(words.mark.draft);
    await expect(textOf(idea.querySelector("[data-book-waits]") as Element)).toContain(
      th.business.node.positioning,
    );
    await expect(
      item(canvasElement, "idea").querySelector("[data-book-open]")?.getAttribute("href"),
    ).toBe(`${BOARD}?step=positioning`);
    // Page 12 never has a mark or a button.
    await expect(sheet(canvasElement, "sources").querySelector("[data-book-mark]")).toBeNull();
    await expect(item(canvasElement, "sources").querySelector("a")).toBeNull();
  },
};

export const NotYet: Story = {
  args: { book: BARE.book, picture: BARE.logo },
  play: async ({ canvasElement }) => {
    for (const id of ["idea", "personality", "logo", "grounds", "palette", "pairs"]) {
      const page = sheet(canvasElement, id);
      await expect(page.querySelector("[data-book-ask]"), id).not.toBeNull();
      await expect(page.querySelectorAll("[data-book-swatch], img"), id).toHaveLength(0);
    }
    await expect(canvasElement.querySelector("[data-book-download]")).toBeNull();
    await expect(plain(textOf(sheet(canvasElement, "grounds")))).toContain(
      plain(th.business.book.waitsForPage.replace("{code}", "2.1")),
    );
    await expect(
      item(canvasElement, "palette").querySelector("[data-book-open]")?.getAttribute("href"),
    ).toBe(`${BOARD}?step=color`);
  },
};

export const Skipped: Story = {
  args: { book: SKIPPED.book, picture: SKIPPED.logo },
  play: async ({ canvasElement }) => {
    const mark = sheet(canvasElement, "idea").querySelector("[data-book-mark]") as Element;
    await expect(textOf(mark)).toBe(th.business.state.skipped);
  },
};

/** Too long for the sheet: an ellipsis, a line that says where the rest is, and the whole name. */
export const LongestTexts: Story = {
  args: { book: LONG.book, picture: LONG.logo },
  play: async ({ canvasElement }) => {
    const idea = sheet(canvasElement, "idea");
    await expect(idea.querySelector("[data-book-cut]")).not.toBeNull();
    await expect(idea.querySelector("[data-book-cut-note]")).not.toBeNull();
    await expect(sheet(canvasElement, "cover").querySelector("[data-book-cut]")).toBeNull();
    await expect(canvasElement.querySelectorAll("[data-book-page] a")).toHaveLength(0);
  },
};

/**
 * Section 11's places: sheets up to 1120 px and 32 apart, a page's buttons 12 under it on its start
 * edge and never on it, at the story's width and in the column a 360 px window leaves.
 */
async function expectPlaces(canvasElement: HTMLElement, sheetWidth: number) {
  const items = [...canvasElement.querySelectorAll<HTMLElement>("[data-book-item]")];
  let previous: number | null = null;
  for (const at of items) {
    const box = (at.querySelector("[data-book-page]") as Element).getBoundingClientRect();
    await expect(Math.round(box.width)).toBe(sheetWidth);
    if (previous !== null) await expect(Math.abs(box.top - previous - 32)).toBeLessThanOrEqual(0.5);
    const row = at.querySelector<HTMLElement>(":scope > div + div");
    if (row !== null) {
      const under = row.getBoundingClientRect();
      await expect(Math.abs(under.top - box.bottom - 12)).toBeLessThanOrEqual(0.5);
      await expect(Math.abs(under.left - at.getBoundingClientRect().left)).toBeLessThanOrEqual(0.5);
      for (const control of row.querySelectorAll("a, p")) {
        const rect = control.getBoundingClientRect();
        await expect(rect.top).toBeGreaterThanOrEqual(box.bottom);
        await expect(rect.right).toBeLessThanOrEqual(at.getBoundingClientRect().right + 0.5);
      }
    }
    previous = at.getBoundingClientRect().bottom;
  }
}

export const Places: Story = {
  args: { book: STALL.book, picture: STALL.logo },
  play: ({ canvasElement }) => atWindow(1280, 800, () => expectPlaces(canvasElement, 1120)),
};

export const PlacesNarrow: Story = {
  args: { book: STALL.book, picture: STALL.logo },
  play: ({ canvasElement }) =>
    atWindow(360, 800, async () => {
      await expectPlaces(canvasElement, 328);
      await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360);
    }),
};

export const PictureFailed: Story = {
  args: {
    picture: { ...(TEA.logo as NonNullable<BookFixture["logo"]>), src: "data:image/png;base64,AA" },
  },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(canvasElement.querySelectorAll('[data-book-picture="failed"]')).toHaveLength(4),
    );
    await expect(canvasElement.querySelector("[data-book-download]")).toBeNull();
  },
};

export const InEnglishWithDrafts: Story = {
  args: { book: STALL.book, picture: STALL.logo },
  decorators: [(Story) => <LocaleProvider locale="en">{Story()}</LocaleProvider>],
  play: async ({ canvasElement }) => {
    await expect(textOf(sheet(canvasElement, "idea"))).toContain(en.business.book.by.ai);
    await expect(textOf(sheet(canvasElement, "cover"))).toContain(en.business.book.by.form);
  },
};

export const SignedOut: Story = {
  args: { access: "signed-out", book: undefined },
  play: ({ canvasElement }) =>
    expectAccessScreen(canvasElement, th, th.business.book.title, "signed-out"),
};
export const NotAllowed: Story = {
  args: { access: "not-allowed", book: undefined },
  play: ({ canvasElement }) =>
    expectAccessScreen(canvasElement, th, th.business.book.title, "not-allowed"),
};
export const NotConfigured: Story = {
  args: { access: "not-configured", book: undefined },
  play: ({ canvasElement }) =>
    expectAccessScreen(canvasElement, th, th.business.book.title, "not-configured"),
};
