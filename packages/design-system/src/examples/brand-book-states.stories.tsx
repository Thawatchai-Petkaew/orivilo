import { type BookSheetId, LOGO_PROMPT_VERSION } from "@orivilo/intent-engine";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { LocaleProvider } from "../i18n/LocaleProvider";
import type { Locale } from "../i18n/locale";
import { atWindow } from "../testing/window";
import { inVitest } from "../testing/visual-asserts";
import { expectPagesRead, findingsOf, type Form } from "./brand-book-audit";
import {
  type BookFixture,
  brandFixture,
  CLINIC,
  DRAFT,
  BARE,
  FIVE_MAKERS,
  SIX_MAKERS,
  LATIN_ALONE,
  LONG_IDEA_ENGLISH,
  LONG,
  LONG_NAME,
  MARKED_NAME,
  NAME_IN_IDEA,
  NIGHT,
  NO_BRIEF,
  NO_SPACES,
  ONE_WORD_NAME,
  ORANGE_ALONE,
  OLDER_PICK,
  OLDER_PICK_DRAFT,
  OLDER_PICK_LONG_NAME,
  OLDER_PICK_STALE,
  PALE_BLUE_ALONE,
  STALL,
  TEA,
  TWO_PAIRS,
  UNCUT,
} from "./brand-book-fixtures";
import { BrandBookPage } from "./brand-book-page";
import { BrandBookScreen } from "./brand-book-screen";
import { held } from "./brand-book-text";
import { en, FixtureNote, th } from "./business-story-helpers";

/** The states and lengths of the Brand Book's pages that the design's version 3 asks to be held. */
const meta = {
  title: "Examples/Application: Brand Book states",
  component: BrandBookPage,
  args: { book: TEA.book, says: TEA.says, sheet: held(TEA.book.pages[0]) },
  parameters: {
    layout: "fullscreen",
    a11y: { context: { exclude: ["[data-book-sample]"] } },
    docs: {
      description: {
        component:
          "Pages of the Brand Book in the states that are easy to miss: a logo still being read, a pick from an older round, two pairs of colours, a very long name. Every brand is a made-up fixture.",
      },
    },
  },
} satisfies Meta<typeof BrandBookPage>;

export default meta;
type Story = StoryObj<typeof meta>;

const words = th.business.book;
const plain = (text: string) => text.replaceAll("\u200B", "");
const textOf = (el: Element) => plain(el.textContent ?? "");
const sheetIn = (root: HTMLElement, id: BookSheetId) =>
  held(root.querySelector<HTMLElement>(`[data-book-page="${id}"]`));
/** A box of a page in units of the page. */
const unitsOf = (el: Element) => {
  const page = held(el.closest("[data-book-page]")).getBoundingClientRect();
  const box = el.getBoundingClientRect();
  const u = page.width / 1280;
  return {
    left: (box.left - page.left) / u,
    right: (box.right - page.left) / u,
    top: (box.top - page.top) / u,
    height: box.height / u,
  };
};

function Pages({
  fixture,
  ids,
  locale = "th",
  form = "sheet",
}: {
  fixture: BookFixture;
  ids: readonly BookSheetId[];
  locale?: Locale;
  form?: Form;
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
  ids: readonly BookSheetId[],
  locale: Locale = "th",
  form: Form = "sheet",
  also?: (root: HTMLElement) => Promise<void>,
): Story => ({
  render: () => <Pages fixture={fixture} ids={ids} locale={locale} form={form} />,
  play: async ({ canvasElement }) => {
    await expectPagesRead(canvasElement, form, ids.length);
    await also?.(canvasElement);
  },
});

/** The older pick has its title and no brief; every column keeps to itself, the last ends at .960. */
const olderPick = async (root: HTMLElement) => {
  const drafts = [...sheetIn(root, "history").querySelectorAll("[data-book-draft]")];
  await expect(drafts).toHaveLength(5);
  await expect(drafts[0]?.querySelector(".told .gap8")).toBeNull();
  await expect(drafts[1]?.querySelector(".told .gap8")).not.toBeNull();
  const last = unitsOf(held(drafts.at(-1)?.querySelector(".told")));
  await expect(Math.round(last.right)).toBeLessThanOrEqual(1229);
};

export const OlderPick = audit(OLDER_PICK, ["history"], "th", "sheet", olderPick);
export const OlderPickEnglish = audit(OLDER_PICK, ["history"], "en", "sheet", olderPick);
/** The row of the state stays in the first column. */
const rowInColumn = async (root: HTMLElement) => {
  const history = sheetIn(root, "history");
  const row = unitsOf(held(history.querySelector("[data-book-row]")));
  await expect(row.right).toBeLessThanOrEqual(
    unitsOf(held(history.querySelector("[data-book-draft]"))).right,
  );
};
export const OlderPickDraft = audit(OLDER_PICK_DRAFT, ["history"], "th", "sheet", rowInColumn);
export const OlderPickDraftEnglish = audit(
  OLDER_PICK_DRAFT,
  ["history"],
  "en",
  "sheet",
  rowInColumn,
);

/** A long English name is cut in the foot with an ellipsis; "draft" and the row stay whole (F2). */
export const OlderPickLongName = audit(
  OLDER_PICK_LONG_NAME,
  ["history"],
  "en",
  "sheet",
  rowInColumn,
);
export const OlderPickLongNameThai = audit(OLDER_PICK_LONG_NAME, ["history"], "th");

export const OlderPickStale = audit(OLDER_PICK_STALE, ["history"], "th", "sheet", rowInColumn);
export const OlderPickStaleEnglish = audit(OLDER_PICK_STALE, ["history"], "en");

/** Seven ways: the last cell takes two places, and the corner over it reads. */
const seven = async (root: HTMLElement) => {
  const page = sheetIn(root, "doNot");
  await expect(page.querySelectorAll("[data-book-case]")).toHaveLength(7);
  const cell = unitsOf(held(page.querySelector('[data-book-case="near"]')));
  await expect(Math.round(cell.left)).toBeLessThanOrEqual(428);
  await expect(Math.round(cell.right)).toBe(1280);
};
export const LatinNameAlone = audit(LATIN_ALONE, ["cover", "doNot"], "en", "sheet", seven);
export const LatinNameAloneThai = audit(LATIN_ALONE, ["cover", "doNot"], "th", "sheet", seven);

/** Two pairs stand side by side over the whole height, and each corner reads. */
export const TwoPairs = audit(
  TWO_PAIRS,
  ["colours", "reads", "why"],
  "th",
  "sheet",
  async (root) => {
    const pairs = [...sheetIn(root, "reads").querySelectorAll("[data-book-pair]")];
    await expect(pairs).toHaveLength(2);
    for (const pair of pairs) await expect(Math.round(unitsOf(pair).height)).toBe(800);
    await expect(Math.round(unitsOf(held(pairs[1])).right)).toBe(1280);
    await expect(sheetIn(root, "colours").querySelectorAll(".fld .n")).toHaveLength(0);
  },
);
export const TwoPairsEnglish = audit(TWO_PAIRS, ["reads"], "en");

/** A name of 120 letters: the cover and page 5 ask for the name, pages 30 and 31 hold it. */
export const ProjectNameOf120Letters = audit(
  LONG_NAME,
  ["cover", "name", "onDark", "colourRules"],
  "th",
  "sheet",
  async (root) => {
    await expect(LONG_NAME.book.name.length).toBeGreaterThan(110);
    for (const id of ["cover", "name"] as const) {
      await expect(sheetIn(root, id).querySelector("[data-book-ask]"), id).not.toBeNull();
    }
    const rules = sheetIn(root, "colourRules");
    await expect(rules.querySelector(".on-sheet")).not.toBeNull();
  },
);
export const ProjectNameOf120LettersEnglish = audit(
  LONG_NAME,
  ["cover", "name", "onDark", "colourRules"],
  "en",
);
export const ProjectNameOf120LettersPhone = audit(
  LONG_NAME,
  ["cover", "name", "onDark", "colourRules"],
  "th",
  "phone",
);

/** The phone form where it did not hold (ORV-361 F3), and a Latin word of 24 letters (F5). */
export const TwoPairsEnglishPhone = audit(TWO_PAIRS, ["reads"], "en", "phone");
export const TwoPairsPhone = audit(TWO_PAIRS, ["reads"], "th", "phone");
const OPENERS = ["brandOpener", "logoOpener", "colourOpener"] as const;
export const PaleBlueAskingPhone = audit(PALE_BLUE_ALONE, OPENERS, "th", "phone");
export const PaleBlueAskingEnglishPhone = audit(PALE_BLUE_ALONE, OPENERS, "en", "phone");
export const OrangeAskingPhone = audit(ORANGE_ALONE, OPENERS, "th", "phone");
export const OrangeAskingEnglishPhone = audit(ORANGE_ALONE, OPENERS, "en", "phone");
const ONE_WORD = ["cover", "name", "logoIdea", "colourRules"] as const;
export const OneWordName = audit(ONE_WORD_NAME, ONE_WORD, "en");
export const OneWordNamePhone = audit(ONE_WORD_NAME, ONE_WORD, "en", "phone");

export const AnswersWithoutSpaces = audit(NO_SPACES, ["idea", "market", "positioning", "audience"]);
export const AnswersWithoutSpacesPhone = audit(
  NO_SPACES,
  ["idea", "market", "positioning", "audience"],
  "th",
  "phone",
);

/** A picture from before briefs were kept: the label is the page's name, the sum starts higher. */
export const NoBrief = audit(NO_BRIEF, ["logoIdea"], "th", "sheet", async (root) => {
  await expect(LOGO_PROMPT_VERSION).not.toBe("logo-image-1");
  const page = sheetIn(root, "logoIdea");
  await expect(within(page).getByRole("heading", { name: words.page.logoIdea })).toBeVisible();
  await expect(textOf(page)).not.toContain(words.logoIdea.brief);
  await expect(Math.round(unitsOf(held(page.querySelector(".sum"))).top)).toBe(200);
});

/** A skipped core idea: what the business sells is never captioned as one. */
export const SkippedCoreIdea = audit(
  brandFixture("tea", {
    change: (view) => {
      const idea = held(view.foundation.find((n) => n.id === "core-idea")) as {
        statement: unknown;
        options: unknown;
        result: unknown;
      };
      idea.statement = null;
      idea.options = null;
      idea.result = { status: "open", skipped: true };
      const frame = held(view.foundation.find((n) => n.id === "logo-mark")) as {
        pick: { frame: { coreIdea: unknown; offer?: string } } | null;
      };
      const drawn = held(frame.pick).frame;
      drawn.coreIdea = { skipped: true, statement: null };
      drawn.offer = TEA.book.name;
    },
  }),
  ["logoIdea"],
  "th",
  "sheet",
  async (root) => {
    const captions = [...root.querySelectorAll("figcaption")].map(textOf);
    await expect(captions[1]).toBe(words.field.offer);
  },
);

/** Rows 5 and 8: a part with no answer says so and asks its own question. */
export const PartWithNoAnswer = audit(CLINIC, ["audience"], "th", "sheet", async (root) => {
  const page = sheetIn(root, "audience");
  await expect(textOf(page)).toContain(words.nothing);
  await expect(textOf(page)).toContain(plain(words.ask.problem));
});

/** The twenty personalities the model drafted in the recorded run (brand-eval/recorded.json). */
const DRAFTED: ReadonlyArray<readonly [string, string, string]> = [
  ["ตรงเวลา", "เป็นกันเอง", "พิถีพิถัน"],
  ["ตรงไปตรงมา", "อธิบายให้เห็น", "เป็นกันเอง"],
  ["ไปหาถึงบ้าน", "วัดตามตัวจริง", "เป็นกันเอง"],
  ["ลงมือทำจริง", "ใส่ใจเป็นรายคน", "ชวนเล่นชวนลอง"],
  ["จริงใจ", "ใจดีสอนด้วยมือ", "เป็นกันเอง"],
  ["ใส่ใจรายละเอียด", "โปร่งใส", "อบอุ่นแบบเป็นกันเอง"],
  ["ใจเย็น", "ละเอียด", "พูดตรง"],
  ["Straightforward", "Reliable", "Considerate"],
  ["Patient", "Careful", "Clear"],
  ["Punctual", "Unobtrusive", "Practical"],
  ["Careful", "Straightforward", "Personal"],
  ["Easygoing", "Hands-on", "Straightforward"],
  ["Plain-spoken", "Patient", "Practical"],
  ["ทำด้วยมือ", "ดูห้องก่อนจัด", "เข้ากับสีห้อง"],
  ["ลงมือทำเอง", "ดูแลทีละคู่", "เป็นกันเอง"],
  ["ตรงเวลา", "เรียบง่าย", "พึ่งพาได้"],
  ["Consistent", "Familiar", "Personal"],
  ["Open", "Hands-on", "Straightforward"],
  ["Hands-on", "Playful", "Friendly"],
  ["neighbourly", "patient", "plain"],
];
const PERSONALITIES = DRAFTED.map((three) =>
  brandFixture("tea", { with: { words: three.join(", ") } }),
);

/** Page 11 is one row of words and never two, for every recorded draft. */
export const RecordedPersonalities: Story = {
  // Twenty copies of one page share its name, which no book does; the other stories are checked.
  parameters: { a11y: { test: "off" } },
  render: () => (
    <LocaleProvider locale="th">
      <FixtureNote />
      <div className="w-[1280px]">
        {PERSONALITIES.map((fixture, i) => (
          <BrandBookPage
            key={i}
            book={fixture.book}
            says={fixture.says}
            sheet={held(fixture.book.pages.find((p) => p.id === "personality"))}
            sources={fixture.sources}
            kits={fixture.kits}
          />
        ))}
      </div>
    </LocaleProvider>
  ),
  play: async ({ canvasElement }) => {
    await document.fonts.ready;
    const rows = [...canvasElement.querySelectorAll(".traits")];
    await expect(rows).toHaveLength(20);
    for (const row of rows) {
      const found = [...row.querySelectorAll(":scope > .big")].map(unitsOf);
      await expect(found).toHaveLength(3);
      for (const word of found)
        await expect(Math.abs(word.top - held(found[0]).top)).toBeLessThan(8);
      await expect(held(found.at(-1)).right).toBeLessThanOrEqual(1229.5);
    }
  },
};

/** The name stays beside the longest name a board holds, on the pages of the prototype's numbers. */
export const EditionBesideLongName = audit(
  brandFixture("stall", { state: "draft" }),
  ["contents", "name", "grounds", "doNot", "reads"],
  "th",
  "sheet",
  async (root) => {
    const found = [...root.querySelectorAll("[data-book-edition]")];
    await expect(found).toHaveLength(5);
    for (const word of found) {
      const row = held(word.parentElement).getBoundingClientRect();
      await expect(word.getBoundingClientRect().right).toBeLessThanOrEqual(row.right + 0.5);
      await expect(word.textContent).toBe(words.edition);
    }
  },
);

export const UncutEnglishBrand = audit(
  UNCUT,
  ["positioning", "personality", "logoIdea", "primary"],
  "en",
);
export const UncutEnglishBrandPhone = audit(
  UNCUT,
  ["positioning", "personality", "logoIdea", "primary"],
  "en",
  "phone",
);
export const NightPhoneLogo = audit(NIGHT, ["grounds", "history", "logoIdea"], "en", "phone");
export const StallPhoneBrand = audit(STALL, ["personality", "logoIdea"], "th", "phone");

/** A page is paper: in dark mode it looks the same. */
export const DarkMode: Story = {
  ...audit(TEA, ["idea", "colours", "typeSizes", "notTested"]),
  globals: { mode: "dark" },
};

/**
 * The cover while the logo is read, and after: the name and "Brand Book" stand on the same pixels,
 * and nothing says what the cut has not said yet. The picture is held back until the play lets go.
 */
function heldBack(id: string, form: Form, locale: Locale = "th"): Story {
  const fixture = brandFixture("tea");
  const sources = Object.fromEntries(
    Object.entries(fixture.sources).map(([draft, src]) => [draft, `${src}#${id}`]),
  );
  let arrive: () => void = () => undefined;
  return {
    beforeEach: () => {
      const real = HTMLImageElement.prototype.decode;
      const gate = new Promise<void>((done) => (arrive = done));
      HTMLImageElement.prototype.decode = async function (this: HTMLImageElement) {
        if (this.src.endsWith(`#${id}`)) await gate;
        return real.call(this);
      };
      return () => {
        HTMLImageElement.prototype.decode = real;
      };
    },
    render: () => (
      <LocaleProvider locale={locale}>
        <div className={form === "sheet" ? "w-[1280px]" : "w-[328px]"}>
          {fixture.book.pages
            .filter((sheet) => ["cover", "logoIdea", "grounds"].includes(sheet.id))
            .map((sheet) => (
              <BrandBookPage
                key={sheet.id}
                book={fixture.book}
                says={fixture.says}
                sheet={sheet}
                sources={sources}
              />
            ))}
        </div>
      </LocaleProvider>
    ),
    play: ({ canvasElement }) =>
      atWindow(form === "sheet" ? 1320 : 360, 900, async () => {
        await document.fonts.ready;
        const cover = sheetIn(canvasElement, "cover");
        const places = () =>
          [".name .big", ".t56"].map((selector) => {
            const found = held(cover.querySelector(selector));
            const page = cover.getBoundingClientRect();
            const box = found.getBoundingClientRect();
            return [
              Math.round(box.left - page.left),
              Math.round(box.top - page.top),
              Math.round(box.width),
              getComputedStyle(found).fontSize,
            ];
          });
        await expect(cover.dataset["bookLogo"]).toBe("loading");
        const before = places();
        await expect(cover.querySelector(".small")).not.toBeNull();
        await expect(cover.querySelectorAll("[data-book-piece]")).toHaveLength(0);
        for (const page of ["logoIdea", "grounds"] as const) {
          await expect(textOf(sheetIn(canvasElement, page))).not.toContain(
            plain((locale === "th" ? th : en).business.book.whole),
          );
          await expect(sheetIn(canvasElement, page).querySelectorAll(".own-white")).toHaveLength(0);
        }
        arrive();
        await waitFor(() => expect(cover.dataset["bookLogo"]).toBe("ready"), { timeout: 4000 });
        await expect(cover.querySelectorAll(".small [data-book-piece]")).toHaveLength(1);
        await expect(places()).toEqual(before);
      }),
  };
}

export const LogoBeingRead: Story = heldBack("read-sheet", "sheet");
export const LogoBeingReadPhone: Story = heldBack("read-phone", "phone");
export const LogoBeingReadEnglish: Story = heldBack("read-sheet-en", "sheet", "en");
export const LogoBeingReadPhoneEnglish: Story = heldBack("read-phone-en", "phone", "en");

/** Print waits until the logo is cut: what the print window sees has every piece. */
export const PrintWaitsForTheLogo: Story = (() => {
  const fixture = brandFixture("tea");
  const sources = Object.fromEntries(
    Object.entries(fixture.sources).map(([draft, src]) => [draft, `${src}#print`]),
  );
  let arrive: () => void = () => undefined;
  return {
    beforeEach: () => {
      const real = HTMLImageElement.prototype.decode;
      const gate = new Promise<void>((done) => (arrive = done));
      HTMLImageElement.prototype.decode = async function (this: HTMLImageElement) {
        if (this.src.endsWith("#print")) await gate;
        return real.call(this);
      };
      return () => {
        HTMLImageElement.prototype.decode = real;
      };
    },
    render: () => (
      <BrandBookScreen
        access="ready"
        book={fixture.book}
        says={fixture.says}
        pictures={{ sources, picture: null }}
        boardHref="/business/fixture"
        signInHref="/account"
      />
    ),
    play: async ({ canvasElement }) => {
      const real = window.print;
      const seen: number[] = [];
      window.print = fn(
        () =>
          void seen.push(
            sheetIn(canvasElement, "grounds").querySelectorAll(".mid [data-book-piece]").length,
          ),
      );
      try {
        const [button] = within(canvasElement).getAllByRole("button", { name: words.print });
        await userEvent.click(held(button));
        // A second press while the first is on its way does nothing (DESIGN.md section 7).
        await userEvent.click(held(button));
        await expect(seen).toEqual([]);
        arrive();
        await waitFor(() => expect(seen).toEqual([3]), { timeout: 4000 });
        await new Promise((done) => setTimeout(done, 200));
        await expect(seen).toEqual([3]);
        window.dispatchEvent(new Event("afterprint"));
        // Once it has printed, the button prints again.
        await userEvent.click(held(button));
        await waitFor(() => expect(seen).toEqual([3, 3]));
        window.dispatchEvent(new Event("afterprint"));
      } finally {
        window.print = real;
      }
    },
  };
})();

/** Rows 4, 12 and 16 on paper, under the print media: no header, button or line, grounds in colour. */
export const UnderPrint: Story = {
  render: () => {
    const fixture = brandFixture("tea", { state: "check" });
    return (
      <BrandBookScreen
        access="ready"
        book={fixture.book}
        says={fixture.says}
        pictures={{ sources: fixture.sources, picture: fixture.picture }}
        kits={fixture.kits}
        boardHref="/business/fixture"
        signInHref="/account"
      />
    );
  },
  play: async ({ canvasElement }) => {
    if (!inVitest) return;
    const { cdp } = await import("vitest/browser");
    const media = (name: string) => cdp().send("Emulation.setEmulatedMedia", { media: name });
    const line = held(canvasElement.querySelector("[data-book-check]"));
    await expect(line).toBeVisible();
    await media("print");
    try {
      await expect(line).not.toBeVisible();
      for (const control of canvasElement.querySelectorAll("a, button")) {
        await expect(control).not.toBeVisible();
      }
      for (const said of canvasElement.querySelectorAll("[data-cut-said], .on-screen-only")) {
        await expect(said).not.toBeVisible();
      }
      for (const page of canvasElement.querySelectorAll("[data-book-page]")) {
        const style = getComputedStyle(page);
        await expect(style.getPropertyValue("print-color-adjust")).toBe("exact");
        await expect(style.outlineStyle).toBe("none");
      }
    } finally {
      await media("");
    }
  },
};

/** Where the version 3 of the design puts single parts, in units of the page. */
export const SingleMeasures = audit(
  TEA,
  ["personality", "primary", "doNot", "colourRules", "cover"],
  "th",
  "sheet",
  async (root) => {
    // Page 11: the words, the line under them and the bars.
    const words11 = sheetIn(root, "personality");
    const at = (selector: string) => unitsOf(held(words11.querySelector(selector)));
    await expect(Math.round(at(".traits").top)).toBe(144);
    await expect(Math.round(at("p.one").top)).toBe(271);
    await expect(Math.round(at(".bars").top)).toBe(319);
    await expect(at(".traits").top + at(".traits").height).toBeLessThanOrEqual(at("p.one").top);
    await expect(at("p.one").top + at("p.one").height).toBeLessThanOrEqual(at(".bars").top);
    const last = at(".bar:last-child");
    await expect(last.top + last.height).toBeLessThanOrEqual(
      unitsOf(held(words11.querySelector(".foot"))).top,
    );
    // Page 16: the rim of the picture is left out.
    const picture = held(sheetIn(root, "primary").querySelector("img"));
    await expect(getComputedStyle(picture).clipPath).toBe("inset(2%)");
    // Page 22: tilted to the right, clear of the words in the corner.
    const tilt = held(sheetIn(root, "doNot").querySelector('[data-book-case="tilt"] .mid svg'));
    await expect(new DOMMatrix(getComputedStyle(tilt).transform).b).toBeGreaterThan(0);
    const corner = held(sheetIn(root, "doNot").querySelector(".he")).getBoundingClientRect();
    const ink = tilt.querySelector("path")?.getBoundingClientRect();
    const drawn = held(ink);
    await expect(drawn.top > corner.bottom || drawn.right < corner.left).toBe(true);
    // Page 31: with one caution the bar of rule 1 keeps its height, 8 units over the caution.
    const rules = sheetIn(root, "colourRules");
    const bar = unitsOf(held(rules.querySelector(".quarter .spec")));
    await expect(Math.round(bar.height)).toBe(80);
    const caution = unitsOf(held(rules.querySelector("[data-book-caution]")));
    await expect(Math.round(caution.top - bar.top - bar.height)).toBe(8);
  },
);

/** A name full of Thai marks, on every page that shows it, under a pale main colour. */
export const MarkedNameFront = audit(
  MARKED_NAME,
  ["cover", "contents", "brandOpener", "idea", "name", "market"],
  "th",
  "sheet",
);
export const MarkedNameBrand = audit(
  MARKED_NAME,
  ["positioning", "audience", "personality", "logoOpener", "logoIdea", "primary"],
  "th",
  "sheet",
);
export const MarkedNameLogo = audit(
  MARKED_NAME,
  ["grounds", "doNot", "history", "colourOpener", "colours", "why"],
  "th",
  "sheet",
);
export const MarkedNameColour = audit(
  MARKED_NAME,
  ["reads", "onDark", "colourRules", "typefaces", "typeSizes", "thaiLatin", "notTested"],
  "th",
  "sheet",
);
export const MarkedNamePhone = audit(MARKED_NAME, ["cover", "colours", "onDark"], "th", "phone");

/** English large text keeps to its box: no last letter is cut at the edge of the page. */
export const LongIdeaEnglish = audit(LONG_IDEA_ENGLISH, ["idea", "thaiLatin"], "en", "sheet");
export const NameInIdeaEnglish = audit(NAME_IN_IDEA, ["idea", "thaiLatin"], "en", "sheet");
/** On a phone the name breaks between its two words and is not cut. */
export const NameInIdeaPhone = audit(NAME_IN_IDEA, ["typeSizes"], "en", "phone");

/** The audit of one page as it stands after `change`, in a window that holds it. */
const findingsAfter = async (page: HTMLElement, change: () => void) => {
  let found: string[] = [];
  await atWindow(1320, 900, async () => {
    change();
    found = await findingsOf(page, "sheet");
  });
  return found.join("; ");
};

/** Two labels of the competitor ring that meet by 2 px are a finding. */
export const RingLabelsMeeting: Story = {
  ...audit(TEA, ["market"], "th", "sheet"),
  play: async ({ canvasElement }) => {
    await document.fonts.ready;
    if (!inVitest) return;
    const page = sheetIn(canvasElement, "market");
    const found = await findingsAfter(page, () => {
      const lines = [...page.querySelectorAll<SVGTSpanElement>("[data-book-label] tspan")];
      const [a, b] = [held(lines[0]), held(lines[1])];
      const label = held(a.parentElement) as unknown as SVGTextElement;
      const scale = held(label.getScreenCTM()).a;
      // The capitals of Inter are .727 of the size; the second line starts 2 px inside them.
      const capitals = 0.727 * parseFloat(getComputedStyle(label).fontSize);
      const top = 40;
      for (const [line, y, text] of [
        [a, top, "HHHHHH"],
        [b, top + capitals - 2 / scale, "EEEEEE"],
      ] as const) {
        line.textContent = text;
        line.setAttribute("x", "-40");
        line.setAttribute("dy", "0");
        line.setAttribute("y", String(y));
        held(line.parentElement).setAttribute("text-anchor", "start");
      }
    });
    await expect(found).toMatch(/"(HHHHHH|EEEEEE)" stands on "(HHHHHH|EEEEEE)"/);
  },
};

/** A cut counts as said only where the clamp is at work: another box draws no ellipsis. */
export const CutWithNoClamp: Story = {
  ...audit(TEA, ["cover"], "th", "sheet"),
  play: async ({ canvasElement }) => {
    await document.fonts.ready;
    if (!inVitest) return;
    const page = sheetIn(canvasElement, "cover");
    const found = await findingsAfter(page, () => {
      const cut = document.createElement("p");
      cut.className = "at t18 cut";
      cut.setAttribute("data-book-cut", "");
      cut.style.cssText = "--bk-x:51;--bk-y:300;--bk-w:300;--bk-n:1;display:block;height:31px";
      cut.textContent = "one line of words that runs on to a second line and is then lost";
      page.append(cut);
    });
    await expect(found).toMatch(/"one line of words that runs " is cut with no sign/);
  },
};

/** Page 24 in English while the typefaces wait: its last note stays off the row at the foot (F01). */
export const DraftScriptsEnglish = audit(DRAFT, ["thaiLatin"], "en", "sheet", async (root) => {
  const page = sheetIn(root, "thaiLatin");
  const note = unitsOf(held([...page.querySelectorAll(".rules2 .t16")].at(-1)));
  const row = unitsOf(held(page.querySelector("[data-book-row]")));
  await expect(note.top + note.height).toBeLessThanOrEqual(row.top);
});

/** Page 25 with five and six kinds of maker: the closing line keeps to its column (F02). */
const closing =
  (kinds: number) =>
  async (root: HTMLElement): Promise<void> => {
    const page = sheetIn(root, "notTested");
    await expect(page.querySelectorAll("[data-book-maker]")).toHaveLength(kinds);
    const end = unitsOf(held(page.querySelector("p.at.up")));
    const measured = unitsOf(held(page.querySelector(".made > .t16 > :last-child")));
    const sources = unitsOf(held(page.querySelector(".made > .from")));
    await expect(end.right).toBeLessThanOrEqual(sources.left);
    await expect(end.top).toBeGreaterThanOrEqual(measured.top + measured.height + 30);
  };
export const FiveMakers = audit(FIVE_MAKERS, ["notTested"], "th", "sheet", closing(5));
export const FiveMakersEnglish = audit(FIVE_MAKERS, ["notTested"], "en", "sheet", closing(5));
export const SixMakers = audit(SIX_MAKERS, ["notTested"], "th", "sheet", closing(6));
export const SixMakersEnglish = audit(SIX_MAKERS, ["notTested"], "en", "sheet", closing(6));

/** Page 15 with no pick yet: the note under the columns stands apart from every brief (F03). */
export const DraftHistoryEnglish = audit(DRAFT, ["history"], "en");

/** Page 18 in English: the last "who" line stands off the row at the foot as its own text (S01). */
export const DraftWhyEnglish = audit(DRAFT, ["why"], "en", "sheet", async (root) => {
  const page = sheetIn(root, "why");
  const middleOf = (el: Element) => unitsOf(el).top + unitsOf(el).height / 2;
  const who = held(page.querySelector('[data-book-reason="3"] p:last-child'));
  const row = held(page.querySelector("[data-book-row]"));
  // Lines of the reason stand 31 apart.
  await expect(middleOf(row) - middleOf(who)).toBeGreaterThanOrEqual(34);
});

/** Page 14: the label of the picture stands well under the logo of the last cell (S02). */
const labelClear = async (root: HTMLElement) => {
  const page = sheetIn(root, "doNot");
  const last = held([...page.querySelectorAll("[data-book-case] .mid")].at(-1));
  const inks = [...last.querySelectorAll("path")].map((path) => unitsOf(path));
  const label = unitsOf(held(page.querySelector(".foot .made-by")));
  const lowest = Math.max(...inks.map((ink) => ink.top + ink.height));
  await expect(label.top - lowest).toBeGreaterThanOrEqual(19.5);
};
export const DoNotLabelClear = audit(TEA, ["doNot"], "th", "sheet", labelClear);

/** Page 15 on a phone with no logo yet is as pale at its head as all over (S03). */
export const NoLogoHistoryPhone = audit(BARE, ["history", "doNot"], "th", "phone", async (root) => {
  const headOf = (id: BookSheetId) =>
    getComputedStyle(held(sheetIn(root, id).querySelector(".head"))).backgroundColor;
  await expect(headOf("history")).toBe(headOf("doNot"));
});

/**
 * A page with every letter .03 em wider, about 5 percent, as another system may draw it: nothing
 * leaves its field or stands on another word (ORV-361 R3-1).
 */
const widened = (
  fixture: BookFixture,
  id: BookSheetId,
  locale: Locale,
  form: Form = "sheet",
): Story => ({
  render: () => (
    <>
      <style>{".bk-page, .bk-page * { letter-spacing: 0.03em !important }"}</style>
      <Pages fixture={fixture} ids={[id]} locale={locale} form={form} />
    </>
  ),
  play: async ({ canvasElement }) => {
    await expectPagesRead(canvasElement, form, 1);
  },
});
export const WideLettersScripts = widened(LONG, "thaiLatin", "en");
export const WideLettersDoNotPhone = widened(ONE_WORD_NAME, "doNot", "th", "phone");

/** On a phone a Latin name with a low letter keeps off the Thai label under it (ORV-361 R3-3). */
export const NameOverLabelPhone = audit(NIGHT, ["logoIdea"], "th", "phone", async (root) => {
  const figure = held(sheetIn(root, "logoIdea").querySelector(".sum figure"));
  const name = held(figure.querySelector(".big")).getBoundingClientRect();
  const label = held(figure.querySelector("figcaption")).getBoundingClientRect();
  await expect(label.top - name.bottom).toBeGreaterThanOrEqual(2);
});
