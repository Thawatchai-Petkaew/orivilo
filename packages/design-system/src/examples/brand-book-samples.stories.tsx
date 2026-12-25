import type { BookSheetId } from "@orivilo/intent-engine";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { LocaleProvider } from "../i18n/LocaleProvider";
import type { Locale } from "../i18n/locale";
import { fill, messagesFor } from "../i18n/messages/index";
import { expectPagesRead, type Form } from "./brand-book-audit";
import {
  BARE,
  BLACK,
  type BookFixture,
  brandFixture,
  CHECK,
  CLINIC,
  DRAFT,
  LONG,
  NIGHT,
  RED,
  STALL,
  TEA,
  UNCUT,
  YELLOW,
} from "./brand-book-fixtures";
import { BrandBookPage } from "./brand-book-page";
import { held } from "./brand-book-text";
import { FixtureNote } from "./business-story-helpers";

const meta = {
  title: "Examples/Application: Brand Book samples",
  component: BrandBookPage,
  args: { book: TEA.book, says: TEA.says, sheet: held(TEA.book.pages[0]) },
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Chapter 04 of the Brand Book (ORV-377): the main picture, messages to customers, a sample website, social posts, icons and the brand on one page, put together by fixed rules from what is on the board, with no AI and no mood board. The site, the talk and the posts are samples and say so. Every brand here is a made-up fixture.",
      },
    },
  },
} satisfies Meta<typeof BrandBookPage>;

export default meta;
type Story = StoryObj<typeof meta>;

const ALL: BookSheetId[] = [
  "mainPicture",
  "customerMessages",
  "sampleSite",
  "socialPosts",
  "icons",
  "onePage",
];
/** The pages that show words of the brand. */
const WORDED = ALL.filter((id) => id !== "icons");
const SAMPLES: BookSheetId[] = ["customerMessages", "sampleSite", "socialPosts"];

const sheetIn = (root: HTMLElement, id: BookSheetId) =>
  held(root.querySelector<HTMLElement>(`[data-book-page="${id}"]`));
const plain = (text: string) => text.replaceAll("\u200B", "");

/** A logo stands whole in the field or the post that holds it. */
async function logosStandWhole(root: HTMLElement) {
  for (const logo of root.querySelectorAll(".use-logo > *")) {
    const outer = held(logo.closest(".use-field, .use-thing, .use-brand, [data-book-page]"));
    const [inner, room] = [logo.getBoundingClientRect(), outer.getBoundingClientRect()];
    const inside =
      inner.left >= room.left - 1 &&
      inner.right <= room.right + 1 &&
      inner.top >= room.top - 1 &&
      inner.bottom <= room.bottom + 1;
    await expect(inside, `${outer.className}: the logo runs out`).toBe(true);
  }
}

/** Nothing on a page can be pressed or reached with Tab, and a sample says so before it is shown. */
async function samplesSaySo(root: HTMLElement, ids: readonly BookSheetId[], locale: Locale) {
  const { samples } = messagesFor(locale).business.book;
  await expect(
    root.querySelectorAll("[data-book-page] :is(a, button, input, [tabindex], [role=button])"),
  ).toHaveLength(0);
  const said = {
    customerMessages: samples.talk,
    sampleSite: samples.site,
    socialPosts: samples.posts,
  };
  for (const id of SAMPLES.filter((sample) => ids.includes(sample))) {
    const page = sheetIn(root, id);
    const label = held(page.querySelector("[data-book-sample-says]"));
    await expect(plain(label.textContent ?? "")).toBe(plain(said[id as keyof typeof said]));
    await expect(label).toBeVisible();
    for (const words of page.querySelectorAll(".big, .use-button, .use-bubble")) {
      if (words.matches("h2, h3")) continue;
      const after = label.compareDocumentPosition(words) & Node.DOCUMENT_POSITION_FOLLOWING;
      await expect(after, `${id}: ${words.textContent}`).toBeTruthy();
    }
  }
}

const story = (
  fixture: BookFixture,
  {
    ids = ALL,
    locale = "th",
    form = "sheet",
    also,
  }: {
    ids?: readonly BookSheetId[];
    locale?: Locale;
    form?: Form;
    also?: (root: HTMLElement) => Promise<void>;
  } = {},
): Story => ({
  render: () => (
    <LocaleProvider locale={locale}>
      <FixtureNote />
      <div className={form === "sheet" ? "w-[1280px]" : "w-[328px]"}>
        {fixture.book.pages
          .filter((sheet) => ids.includes(sheet.id))
          .map((sheet) => (
            <BrandBookPage
              key={sheet.id}
              book={fixture.book}
              says={fixture.says}
              sheet={sheet}
              sources={fixture.sources}
              kits={fixture.kits}
            />
          ))}
      </div>
    </LocaleProvider>
  ),
  play: async ({ canvasElement }) => {
    await samplesSaySo(canvasElement, ids, locale);
    await logosStandWhole(canvasElement);
    await also?.(canvasElement);
    await expectPagesRead(canvasElement, form, ids.length);
  },
});

/** The view with no logo drawn: the name stands in its place (row 10). */
const withoutLogo = (id: Parameters<typeof brandFixture>[0]) =>
  brandFixture(id, {
    change: (view) => {
      const logo = view.foundation.find((node) => node.id === "logo-mark");
      Object.assign(held(logo), { round: null, pick: null, drafted: null });
    },
  });
const NO_LOGO = withoutLogo("tea");
const NO_LOGO_LONG_NAME = withoutLogo("stall");

/** Core ideas and personalities AI really gave, recorded in `brand-eval/recorded.json`. */
const RECORDED_THAI = brandFixture("stall", {
  hex: "#F4B6C2",
  with: {
    name: "น้ำเต้าหู้ป้าศรี",
    idea: "เราดูแลตั้งแต่เมล็ดถั่วจนถึงขวดแก้ว และไม่ทำให้หวานเกินไป",
    words: "ตรงเวลา, เป็นกันเอง, พิถีพิถัน",
  },
});
const HANDS_ON = brandFixture("night", {
  hex: "#777777",
  with: { words: "Hands-on, Good with people, One-off", idea: "One-off repairs, hands-on advice" },
});

/** Row 2: sixteen icons in the brand's colour, and the line that says whose they are. */
const sixteen =
  (locale: Locale) =>
  async (root: HTMLElement): Promise<void> => {
    const page = sheetIn(root, "icons");
    await expect(page.querySelectorAll("[data-book-icon][aria-hidden=true]")).toHaveLength(16);
    const words = messagesFor(locale).business.book;
    await expect(plain(page.textContent ?? "")).toContain(plain(words.samples.iconsNote));
    await expect(plain(held(page.querySelector("[data-book-row]")).textContent ?? "")).toContain(
      plain(words.by.rules),
    );
  };

export const Pages = story(TEA, { also: sixteen("th") });
export const PagesEnglish = story(TEA, { locale: "en", also: sixteen("en") });
export const PagesPhone = story(TEA, { form: "phone", also: sixteen("th") });
export const LatinBrand = story(NIGHT, { locale: "en" });
export const LatinBrandPhone = story(NIGHT, { locale: "en", form: "phone" });

/** Row 10: no symbol is made up, and what needs one is left out. */
const noSymbol = async (root: HTMLElement) => {
  await expect(root.querySelectorAll("[data-book-field-symbol], .use-tile .logo")).toHaveLength(0);
  await expect(root.querySelectorAll(".use-app")).toHaveLength(0);
};
export const NameAlone = story(CLINIC, { ids: WORDED, also: noSymbol });
export const NameAlonePhone = story(CLINIC, { ids: WORDED, form: "phone", also: noSymbol });
const theName = (fixture: BookFixture) => async (root: HTMLElement) => {
  await noSymbol(root);
  for (const id of ["mainPicture", "socialPosts", "onePage"] as const) {
    await expect(sheetIn(root, id).querySelector(".use-logo.named")).toHaveTextContent(
      fixture.book.name,
    );
    await expect(sheetIn(root, id).querySelector("[data-book-made-by]")).toBeNull();
  }
};
export const NoLogo = story(NO_LOGO, { ids: WORDED, also: theName(NO_LOGO) });
export const NoLogoPhone = story(NO_LOGO, { ids: WORDED, form: "phone", also: theName(NO_LOGO) });
export const NoLogoLongName = story(NO_LOGO_LONG_NAME, { ids: WORDED });
export const NoLogoLongNamePhone = story(NO_LOGO_LONG_NAME, { ids: WORDED, form: "phone" });
/** The cut found nothing: the picture stands as it was drawn, and no tile is drawn for a symbol. */
export const Uncut = story(UNCUT, { ids: WORDED, also: noSymbol });

/** Row 9: the longest texts end after a whole word with "…", and the phone shows them whole. */
export const Longest = story(LONG, {
  ids: WORDED,
  also: async (root) => {
    for (const id of ["customerMessages", "socialPosts", "onePage"] as const) {
      await expect(sheetIn(root, id).querySelector(".on-sheet")?.textContent, id).toMatch(/\S…$/);
    }
  },
});
export const LongestEnglish = story(LONG, { ids: WORDED, locale: "en" });
export const LongestPhone = story(LONG, { ids: WORDED, form: "phone" });
export const LongName = story(STALL, { ids: WORDED });
export const RecordedThai = story(RECORDED_THAI, { ids: WORDED });
export const RecordedThaiPhone = story(RECORDED_THAI, { ids: WORDED, form: "phone" });
export const Hyphens = story(HANDS_ON, { ids: WORDED, locale: "en" });
export const HyphensPhone = story(HANDS_ON, { ids: WORDED, locale: "en", form: "phone" });

/** Spec 1.5: a positioning AI really gave that does not fit whole is on neither page. */
const LONG_POSITIONING = brandFixture("night", {
  with: {
    statement:
      "Greenline Laundry gives busy families eco friendly pickup and delivery laundry, with every load folded by the same person each week and returned in reusable bags, which neighbourhood laundromats, dry cleaners and doing it at home do not offer.",
  },
});
const LONG_POSITIONING_THAI = brandFixture("tea", {
  with: {
    statement:
      "Brew Lab คาเฟ่คั่วกาแฟที่สอนคนรักกาแฟซึ่งอยากชง pour over เองที่บ้านให้อร่อยเท่าร้าน โดยมีครูบาริสต้านั่งชงด้วยกันทีละขั้นและจดสูตรให้เอากลับบ้าน ต่างจากยูทูบ คอร์สออนไลน์ และร้านกาแฟทั่วไป",
  },
});
const noEllipsis = async (root: HTMLElement) => {
  await expect(root.textContent).not.toContain("…");
  await expect(root.querySelectorAll("[data-cut-said]")).toHaveLength(0);
  await expect(sheetIn(root, "sampleSite").querySelectorAll(".use-site-words > *")).toHaveLength(2);
};
const CUSTOMER: BookSheetId[] = ["customerMessages", "sampleSite"];
export const LongPositioning = story(LONG_POSITIONING, {
  ids: CUSTOMER,
  locale: "en",
  also: noEllipsis,
});
export const LongPositioningThai = story(LONG_POSITIONING_THAI, {
  ids: CUSTOMER,
  also: noEllipsis,
});
export const LongPositioningPhone = story(LONG_POSITIONING_THAI, {
  ids: CUSTOMER,
  form: "phone",
  also: noEllipsis,
});

export const PaleYellow = story(YELLOW);
export const PaleYellowPhone = story(YELLOW, { form: "phone" });
export const MidRed = story(RED);
export const Black = story(BLACK, { locale: "en" });

/** Row 6: a page that waits, one that is out of date and one with nothing to show. */
export const Waiting = story(DRAFT, { locale: "en" });
export const OutOfDate = story(CHECK, {
  also: async (root) => {
    for (const id of ALL) await expect(sheetIn(root, id).dataset["mark"], id).toBe("check");
  },
});
export const Asking: Story = {
  ...story(BARE),
  play: async ({ canvasElement }) => {
    for (const id of ALL) {
      await expect(sheetIn(canvasElement, id).querySelector("[data-book-ask]")).not.toBeNull();
    }
    await expect(BARE.book.print.some((id) => ALL.includes(id))).toBe(false);
    await expectPagesRead(canvasElement, "sheet", ALL.length);
  },
};

/** Chapter 04 is the last column of the contents, with the page that closes the book under it. */
export const Contents = story(TEA, {
  ids: ["contents"],
  also: async (root) => {
    const words = messagesFor("th").business.book;
    const column = held([...root.querySelectorAll<HTMLElement>(".col")].at(-1));
    await expect(column).toHaveTextContent("04");
    await expect(column).toHaveTextContent(words.chapter.inUse);
    await expect(column).toHaveTextContent(fill(words.pageNo, { n: 25 }));
    await expect(column.querySelectorAll("li")).toHaveLength(7);
  },
});
export const ContentsPhone = story(TEA, { ids: ["contents"], locale: "en", form: "phone" });
