import { BOOK_PAGES, type BookSheetId } from "@orivilo/intent-engine";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { LocaleProvider } from "../i18n/LocaleProvider";
import type { Locale } from "../i18n/locale";
import { expectPagesRead, type Form } from "./brand-book-audit";
import { type BookFixture, CLINIC, NIGHT, STALL, TEA, UNCUT } from "./brand-book-fixtures";
import { BrandBookPage } from "./brand-book-page";
import { FixtureNote } from "./business-story-helpers";
import { held } from "./brand-book-text";

const meta = {
  title: "Examples/Application: Brand Book pages",
  component: BrandBookPage,
  args: { book: TEA.book, says: TEA.says, sheet: held(TEA.book.pages[0]) },
  parameters: {
    layout: "fullscreen",
    // The letters of page 29 are the pair they measure, shown whether it reads or not, and hidden
    // from a screen reader; contrast is measured on the pixels by each play.
    a11y: { context: { exclude: ["[data-book-sample]"] } },
    docs: {
      description: {
        component:
          "The pages of the Brand Book (ORV-361): 31 pages painted in the brand's own colours, put together by fixed rules from what is on the board, with no AI. Every brand here is a made-up fixture, and the logos are shapes drawn by hand in code.",
      },
    },
  },
} satisfies Meta<typeof BrandBookPage>;

export default meta;
type Story = StoryObj<typeof meta>;

const GROUPS = {
  front: ["cover", "contents", "brandOpener", "idea", "name", "market"],
  brand: ["positioning", "audience", "personality", "logoOpener", "logoIdea", "primary"],
  logo: ["grounds", "doNot", "history", "colourOpener", "colours", "why"],
  colour: ["reads", "onDark", "colourRules", "typefaces", "typeSizes", "thaiLatin", "notTested"],
} satisfies Record<string, BookSheetId[]>;

function Pages({
  fixture,
  locale,
  form,
  ids,
}: {
  fixture: BookFixture;
  locale: Locale;
  form: Form;
  ids: readonly BookSheetId[];
}) {
  return (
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
  );
}

const audit = (
  fixture: BookFixture,
  locale: Locale,
  form: Form,
  group: keyof typeof GROUPS,
): Story => ({
  render: () => <Pages fixture={fixture} locale={locale} form={form} ids={GROUPS[group]} />,
  play: async ({ canvasElement }) => {
    for (const page of canvasElement.querySelectorAll<HTMLElement>("[data-book-page]")) {
      await expect(page.lang).toBe(locale);
      // Nothing on a page can be pressed or followed, and the person's words are never a link.
      await expect(page.querySelectorAll("a, button, input")).toHaveLength(0);
    }
    await expectPagesRead(canvasElement, form, GROUPS[group].length);
  },
});

export const TeaThaiFront = audit(TEA, "th", "sheet", "front");
export const TeaThaiBrand = audit(TEA, "th", "sheet", "brand");
export const TeaThaiLogo = audit(TEA, "th", "sheet", "logo");
export const TeaThaiColour = audit(TEA, "th", "sheet", "colour");
export const TeaEnglishFront = audit(TEA, "en", "sheet", "front");
export const TeaEnglishBrand = audit(TEA, "en", "sheet", "brand");
export const TeaEnglishLogo = audit(TEA, "en", "sheet", "logo");
export const TeaEnglishColour = audit(TEA, "en", "sheet", "colour");
export const TeaThaiPhoneFront = audit(TEA, "th", "phone", "front");
export const TeaThaiPhoneBrand = audit(TEA, "th", "phone", "brand");
export const TeaThaiPhoneLogo = audit(TEA, "th", "phone", "logo");
export const TeaThaiPhoneColour = audit(TEA, "th", "phone", "colour");
export const TeaEnglishPhoneFront = audit(TEA, "en", "phone", "front");
export const TeaEnglishPhoneBrand = audit(TEA, "en", "phone", "brand");
export const TeaEnglishPhoneLogo = audit(TEA, "en", "phone", "logo");
export const TeaEnglishPhoneColour = audit(TEA, "en", "phone", "colour");

export const UncutThaiFront = audit(UNCUT, "th", "sheet", "front");
export const UncutThaiBrand = audit(UNCUT, "th", "sheet", "brand");
export const UncutThaiLogo = audit(UNCUT, "th", "sheet", "logo");
export const UncutEnglishFront = audit(UNCUT, "en", "sheet", "front");
export const UncutEnglishLogo = audit(UNCUT, "en", "sheet", "logo");
export const UncutPhoneFront = audit(UNCUT, "en", "phone", "front");
export const UncutPhoneLogo = audit(UNCUT, "th", "phone", "logo");

export const StallThaiFront = audit(STALL, "th", "sheet", "front");
export const StallThaiBrand = audit(STALL, "th", "sheet", "brand");
export const StallThaiLogo = audit(STALL, "th", "sheet", "logo");
export const StallThaiColour = audit(STALL, "th", "sheet", "colour");
export const StallEnglishPhoneFront = audit(STALL, "en", "phone", "front");
export const StallEnglishPhoneColour = audit(STALL, "en", "phone", "colour");
export const ClinicThaiFront = audit(CLINIC, "th", "sheet", "front");
export const ClinicThaiBrand = audit(CLINIC, "th", "sheet", "brand");
export const ClinicThaiLogo = audit(CLINIC, "th", "sheet", "logo");
export const ClinicThaiColour = audit(CLINIC, "th", "sheet", "colour");
export const ClinicPhoneBrand = audit(CLINIC, "th", "phone", "brand");
export const NightEnglishFront = audit(NIGHT, "en", "sheet", "front");
export const NightEnglishBrand = audit(NIGHT, "en", "sheet", "brand");
export const NightEnglishLogo = audit(NIGHT, "en", "sheet", "logo");
export const NightEnglishColour = audit(NIGHT, "en", "sheet", "colour");
export const NightPhoneColour = audit(NIGHT, "en", "phone", "colour");

/** The pages of chapter 04 are checked in `brand-book-samples.stories.tsx`. */
const ALL = BOOK_PAGES.map((page) => page.id);

/** All 31 pages of a brand, one under the other, for looking at. */
const all = (fixture: BookFixture, locale: Locale, form: Form = "sheet"): Story => ({
  render: () => <Pages fixture={fixture} locale={locale} form={form} ids={ALL} />,
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll("[data-book-page]")).toHaveLength(31);
  },
});

export const AllTeaThai = all(TEA, "th");
export const AllNightEnglish = all(NIGHT, "en");
export const AllStallThai = all(STALL, "th");
export const AllClinicThai = all(CLINIC, "th");
export const AllTeaPhone = all(TEA, "th", "phone");
