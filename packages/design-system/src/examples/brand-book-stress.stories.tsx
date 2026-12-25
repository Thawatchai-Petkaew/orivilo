import type { BookSheetId } from "@orivilo/intent-engine";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { LocaleProvider } from "../i18n/LocaleProvider";
import type { Locale } from "../i18n/locale";
import { expectPagesRead, type Form } from "./brand-book-audit";
import {
  BARE,
  BLACK,
  BLUE,
  type BookFixture,
  CHECK,
  CROWD,
  DRAFT,
  LONG,
  NAME_ALONE,
  RED,
  SKIPPED,
  VIOLET,
  YELLOW,
} from "./brand-book-fixtures";
import { BrandBookPage } from "./brand-book-page";
import { FixtureNote } from "./business-story-helpers";
import { held } from "./brand-book-text";

const meta = {
  title: "Examples/Application: Brand Book stress",
  component: BrandBookPage,
  args: { book: DRAFT.book, says: DRAFT.says, sheet: held(DRAFT.book.pages[0]) },
  parameters: {
    layout: "fullscreen",
    a11y: { context: { exclude: ["[data-book-sample]"] } },
    docs: {
      description: {
        component:
          "The pages of the Brand Book under strain: hard colours, the longest texts, and each state of a page. Every brand is a made-up fixture.",
      },
    },
  },
} satisfies Meta<typeof BrandBookPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The pages that stand on the customer's colour. */
const COLOURED: BookSheetId[] = ["cover", "contents", "idea", "name", "positioning", "audience"];
const COLOURED_LOGO: BookSheetId[] = ["grounds", "doNot", "history", "colours", "why"];
const COLOURED_TYPE: BookSheetId[] = ["reads", "onDark", "colourRules", "typefaces", "thaiLatin"];
/** Design section 12: one state of each kind on pages 4, 5, 16, 18 and 28 of the prototype. */
const STATE_PAGES: BookSheetId[] = ["idea", "name", "primary", "grounds", "why"];
const FIRST: BookSheetId[] = ["cover", "contents", "brandOpener", "idea", "name", "market"];
const SECOND: BookSheetId[] = [
  "positioning",
  "audience",
  "personality",
  "logoOpener",
  "logoIdea",
  "primary",
];
const THIRD: BookSheetId[] = ["grounds", "doNot", "history", "colourOpener", "colours", "why"];
const FOURTH: BookSheetId[] = [
  "reads",
  "onDark",
  "colourRules",
  "typefaces",
  "typeSizes",
  "thaiLatin",
  "notTested",
];

const audit = (
  fixture: BookFixture,
  ids: readonly BookSheetId[],
  locale: Locale = "th",
  form: Form = "sheet",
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
    await expect(canvasElement.querySelectorAll("[data-book-page]")).toHaveLength(ids.length);
    await expectPagesRead(canvasElement, form, ids.length);
  },
});

export const PaleYellow = audit(YELLOW, COLOURED);
export const PaleYellowLogo = audit(YELLOW, COLOURED_LOGO);
export const PaleYellowType = audit(YELLOW, COLOURED_TYPE);
export const MidRed = audit(RED, COLOURED);
export const MidRedLogo = audit(RED, COLOURED_LOGO, "en");
export const MidRedType = audit(RED, COLOURED_TYPE, "en");
export const Black = audit(BLACK, COLOURED);
export const BlackLogo = audit(BLACK, COLOURED_LOGO);
export const BlackType = audit(BLACK, COLOURED_TYPE);
export const BrightBlue = audit(BLUE, COLOURED, "en");
export const BrightBlueLogo = audit(BLUE, COLOURED_LOGO, "en");
export const BrightBlueType = audit(BLUE, COLOURED_TYPE, "en");
export const Violet = audit(VIOLET, COLOURED);
export const VioletLogo = audit(VIOLET, COLOURED_LOGO);
export const VioletType = audit(VIOLET, COLOURED_TYPE);
export const MidRedPhone = audit(RED, COLOURED, "th", "phone");
export const BlackPhone = audit(BLACK, COLOURED_TYPE, "en", "phone");

export const StatesDraft = audit(DRAFT, STATE_PAGES);
export const StatesDraftEnglishPhone = audit(DRAFT, STATE_PAGES, "en", "phone");
export const StatesCheck = audit(CHECK, STATE_PAGES, "en");
export const StatesSkipped = audit(SKIPPED, STATE_PAGES);
export const StatesAsking = audit(BARE, STATE_PAGES);
export const StatesAskingEnglishPhone = audit(BARE, STATE_PAGES, "en", "phone");

export const OneAnswerFirst = audit(BARE, FIRST);
export const OneAnswerSecond = audit(BARE, SECOND, "en");
export const OneAnswerThird = audit(BARE, THIRD);
export const OneAnswerFourth = audit(BARE, FOURTH, "en");
export const OneAnswerPhone = audit(BARE, FIRST, "en", "phone");

export const LongestThaiFirst = audit(LONG, FIRST);
export const LongestThaiSecond = audit(LONG, SECOND);
export const LongestThaiThird = audit(LONG, THIRD);
export const LongestThaiFourth = audit(LONG, FOURTH);
export const LongestEnglishFirst = audit(LONG, FIRST, "en");
export const LongestEnglishSecond = audit(LONG, SECOND, "en");
export const LongestPhoneFirst = audit(LONG, FIRST, "th", "phone");
export const LongestPhoneSecond = audit(LONG, SECOND, "th", "phone");
export const LongestPhoneFourth = audit(LONG, FOURTH, "th", "phone");

/** Twenty other brands: no name on the ring leaves the page or stands on another word. */
export const CrowdedRing = audit(CROWD, ["market"]);
export const CrowdedRingEnglish = audit(CROWD, ["market"], "en");

/** Two cautions, the most there are, end inside the top half of the page of colour rules. */
const cautions = (locale: Locale): Story => ({
  ...audit(YELLOW, ["colourRules"], locale),
  play: async ({ canvasElement }) => {
    await document.fonts.ready;
    const page = held(canvasElement.querySelector("[data-book-page]")).getBoundingClientRect();
    const lines = [...canvasElement.querySelectorAll("[data-book-caution]")];
    await expect(lines).toHaveLength(2);
    for (const line of lines) {
      const units = ((line.getBoundingClientRect().bottom - page.top) / page.width) * 1280;
      await expect(units).toBeLessThanOrEqual(392);
    }
    await expectPagesRead(canvasElement, "sheet", 1);
  },
});

export const TwoCautions = cautions("th");
export const TwoCautionsEnglish = cautions("en");

/** A name for a logo under a two-line idea: the two never stand on each other. */
export const IdeaOverName: Story = {
  ...audit(NAME_ALONE, ["idea"]),
  play: async ({ canvasElement }) => {
    await document.fonts.ready;
    const idea = held(canvasElement.querySelector(".p-idea .body .big")).getBoundingClientRect();
    const name = held(canvasElement.querySelector("[data-book-shape]")).getBoundingClientRect();
    await expect(idea.bottom).toBeLessThanOrEqual(name.top);
    await expectPagesRead(canvasElement, "sheet", 1);
  },
};
