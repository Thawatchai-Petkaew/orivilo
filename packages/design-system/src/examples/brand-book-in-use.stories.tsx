import { type BookSheetId, SCENE_VIOLET } from "@orivilo/intent-engine";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { LocaleProvider } from "../i18n/LocaleProvider";
import type { Locale } from "../i18n/locale";
import { th } from "../i18n/messages/th";
import { expectPagesRead, type Form } from "./brand-book-audit";
import { BARE, type BookFixture } from "./brand-book-fixtures";
import { BrandBookPage } from "./brand-book-page";
import { BrandBookScreen } from "./brand-book-screen";
import { held } from "./brand-book-text";
import { FixtureNote } from "./business-story-helpers";
import {
  IN_USE_BLACK,
  IN_USE_BLUE,
  IN_USE_CHECK,
  IN_USE_CLINIC,
  IN_USE_DRAFT,
  IN_USE_LONG_IDEA,
  IN_USE_NIGHT,
  IN_USE_RED,
  IN_USE_STALL,
  IN_USE_TEA,
  IN_USE_UNCUT,
  IN_USE_WHITE,
  IN_USE_YELLOW,
  inUseFixture,
  SCENES_AT,
} from "./in-use-fixtures";
import { scenesPainted } from "./in-use-scenes";

const meta = {
  title: "Examples/Application: Brand Book in use",
  component: BrandBookPage,
  args: { book: IN_USE_TEA.book, says: IN_USE_TEA.says, sheet: held(IN_USE_TEA.book.pages[0]) },
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "The nine pages of the Brand Book that show the brand in use (ORV-371): the person's logo and colour on real things. The scenes are our own AI-made blank pictures, painted by code in the brand's colour, and every page says that it is a mockup. Every brand here is a made-up fixture.",
      },
    },
  },
} satisfies Meta<typeof BrandBookPage>;

export default meta;
type Story = StoryObj<typeof meta>;

const SCENES: BookSheetId[] = ["phones", "poster", "panel", "cardSign", "badge"];
const DRAWN: BookSheetId[] = ["contents", "inUseOpener", "glance", "picture", "papers"];
const ALL: BookSheetId[] = [...DRAWN, ...SCENES];

function Pages({
  fixture,
  ids,
  locale,
  form,
  scenes,
}: {
  fixture: BookFixture;
  ids: readonly BookSheetId[];
  locale: Locale;
  form: Form;
  scenes: string | undefined;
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
              scenes={scenes}
            />
          ))}
      </div>
    </LocaleProvider>
  );
}

const PAINT_MS = 45_000;

/** Every photograph on the pages is there. */
async function painted(root: HTMLElement): Promise<void> {
  await scenesPainted(PAINT_MS);
  await waitFor(() =>
    expect([...root.querySelectorAll('[data-book-picture]:not([data-scene="painted"])')]).toEqual(
      [],
    ),
  );
}

/** OKLab a and b of an sRGB colour. */
function tintOf(rgb: readonly number[]): [number, number] {
  const [r = 0, g = 0, b = 0] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** No pixel holds the violet of our blank scenes: over .04 of chroma within 35 degrees of it. */
async function noVioletOfOurs(root: HTMLElement): Promise<void> {
  const { page: browser } = await import("vitest/browser");
  const [va, vb] = tintOf([1, 3, 5].map((at) => parseInt(SCENE_VIOLET.slice(at, at + 2), 16)));
  const near = Math.cos((35 * Math.PI) / 180) * Math.hypot(va, vb);
  for (const page of root.querySelectorAll<HTMLElement>("[data-book-page]")) {
    page.scrollIntoView({ block: "start" });
    const png = await browser.screenshot({ element: page, save: false });
    const bitmap = await createImageBitmap(
      await (await fetch(`data:image/png;base64,${png}`)).blob(),
    );
    const context = held(new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d"));
    context.drawImage(bitmap, 0, 0);
    const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    let violet = 0;
    for (let at = 0; at < data.length; at += 4) {
      const [r = 0, g = 0, b = 0] = [data[at], data[at + 1], data[at + 2]];
      // Violet has more blue and red than green; most pixels end here.
      if (b <= g || r <= g * 0.8) continue;
      const [a, y] = tintOf([r, g, b]);
      const chroma = Math.hypot(a, y);
      if (chroma > 0.04 && a * va + y * vb > near * chroma) violet += 1;
    }
    await expect(`${page.dataset["bookPage"]}: ${violet}`).toBe(`${page.dataset["bookPage"]}: 0`);
  }
}

const story = (
  fixture: BookFixture,
  ids: readonly BookSheetId[],
  locale: Locale = "th",
  form: Form = "sheet",
  { flat = false, also }: { flat?: boolean; also?: (root: HTMLElement) => Promise<void> } = {},
): Story => ({
  render: () => (
    <Pages
      fixture={fixture}
      ids={ids}
      locale={locale}
      form={form}
      scenes={flat ? undefined : SCENES_AT}
    />
  ),
  play: async ({ canvasElement }) => {
    if (!flat) await painted(canvasElement);
    for (const page of canvasElement.querySelectorAll("[data-book-page]")) {
      await expect(page.querySelectorAll("a, button, input")).toHaveLength(0);
    }
    await expectPagesRead(canvasElement, form, ids.length);
    await also?.(canvasElement);
  },
});

export const TeaThaiScenes = story(IN_USE_TEA, SCENES, "th", "sheet", {
  also: async (root) => {
    await noVioletOfOurs(root);
    // The backdrop of the phones keeps the brand's colour: design section 3 gives it .03.
    const shade = root.querySelector('[data-book-shade="phonesBackdrop"]');
    await expect(Number(/([\d.]+)%/.exec(shade?.getAttribute("style") ?? "")?.[1])).toBeLessThan(6);
  },
});
export const TeaThaiDrawn = story(IN_USE_TEA, DRAWN);
export const TeaEnglishScenes = story(IN_USE_TEA, SCENES, "en");
export const TeaEnglishDrawn = story(IN_USE_TEA, DRAWN, "en");
export const TeaThaiPhone = story(IN_USE_TEA, ALL, "th", "phone");
export const TeaEnglishPhone = story(IN_USE_TEA, ALL, "en", "phone");
export const NightEnglishScenes = story(IN_USE_NIGHT, SCENES, "en", "sheet", {
  also: async (root) => {
    // Heard: the thing, whose logo it carries, and only the words that stand on it.
    const seen = [...root.querySelectorAll('[role="img"][data-book-picture]')].filter(
      (el) => getComputedStyle(el).display !== "none",
    );
    await expect(seen.map((el) => el.getAttribute("aria-label"))).toEqual([
      "Two phones with the Night Desk logo and the words Your books, closed by morning",
      "A framed poster on a wall, with the Night Desk logo and the words Your books, closed by morning",
      "A large sign on a station wall, with the Night Desk logo and the words Your books, closed by morning",
      "A white business card on a desk, with the Night Desk logo",
      "A sign on a dark wall, with the Night Desk logo",
      "A staff badge on a strap, with the Night Desk logo",
    ]);
  },
});
export const NightEnglishDrawn = story(IN_USE_NIGHT, DRAWN, "en", "sheet", {
  also: async (root) => {
    // The large 04 of the contents stands clear of the foot, here of three lines. Under the digits
    // the box of the number holds 26 units of nothing.
    const page = held(root.querySelector('[data-book-page="contents"]') ?? undefined);
    const number = held([...page.querySelectorAll(".num")].at(-1)).getBoundingClientRect();
    const foot = held(page.querySelector(".foot .fe") ?? undefined).getBoundingClientRect();
    const unit = page.getBoundingClientRect().width / 1280;
    await expect(foot.top - (number.bottom - 26 * unit)).toBeGreaterThan(8 * unit);
    // The longest caption of page 45 runs over the start of the foot's end part.
    const share = held(root.querySelector('[data-book-page="picture"]') ?? undefined);
    const note = held([...share.querySelectorAll(".iu-cap")].at(-1)).getBoundingClientRect();
    const source = held(share.querySelector(".foot .fe") ?? undefined).getBoundingClientRect();
    await expect(source.top - note.bottom).toBeGreaterThan(0);
  },
});
export const NightEnglishPhone = story(IN_USE_NIGHT, ALL, "en", "phone");
export const StallThaiScenes = story(IN_USE_STALL, SCENES, "th", "sheet", { also: noVioletOfOurs });
export const StallThaiDrawn = story(IN_USE_STALL, DRAWN);
export const StallThaiPhone = story(IN_USE_STALL, ALL, "th", "phone");
export const ClinicThaiScenes = story(IN_USE_CLINIC, SCENES, "th", "sheet", {
  also: noVioletOfOurs,
});
export const ClinicThaiDrawn = story(IN_USE_CLINIC, DRAWN);
export const ClinicThaiPhone = story(IN_USE_CLINIC, ALL, "th", "phone");
/** A logo that could not be cut stands as its picture on a white thing. */
export const UncutThaiScenes = story(IN_USE_UNCUT, SCENES);
export const UncutThaiDrawn = story(IN_USE_UNCUT, DRAWN);
export const UncutEnglishPhone = story(IN_USE_UNCUT, ALL, "en", "phone");
/** What stands before the photographs come, and for good when they do not. */
/** With no kit handed in, the browser cuts the picture itself (ORV-375); then the things follow. */
export const CutInTheBrowser = story({ ...IN_USE_TEA, kits: {} }, SCENES, "th", "sheet", {
  also: async (root) => {
    const sheets = [...root.querySelectorAll("[data-book-page]")];
    await expect(sheets.filter((page) => page.querySelector("path") === null)).toEqual([]);
    await expect(root.querySelectorAll(".as-drawn")).toHaveLength(0);
  },
});

export const FlatThai = story(IN_USE_TEA, ALL, "th", "sheet", {
  flat: true,
  also: noVioletOfOurs,
});
export const FlatStallThai = story(IN_USE_STALL, ALL, "th", "sheet", { flat: true });
export const FlatEnglishPhone = story(IN_USE_TEA, ALL, "en", "phone", { flat: true });
/** No website: no share card. No idea that fits: the logo takes its place. */
export const LongIdeaNoWebsite = story(IN_USE_LONG_IDEA, ALL);
export const LongIdeaNoWebsitePhone = story(IN_USE_LONG_IDEA, ALL, "th", "phone");
export const DraftThai = story(IN_USE_DRAFT, ALL);
export const CheckEnglish = story(IN_USE_CHECK, ALL, "en");
export const PaleYellow = story(IN_USE_YELLOW, ALL);
export const MidRed = story(IN_USE_RED, ALL);
export const Black = story(IN_USE_BLACK, ALL);
export const BrightBlue = story(IN_USE_BLUE, ALL, "en");
export const White = story(IN_USE_WHITE, ALL, "en");
/** No logo and no colour: each page says which page it waits for. */
export const Asking = story(BARE, ALL, "th", "sheet", { flat: true });

/** A colour no other story paints, so nothing is there before Print asks for it. */
const PRINTED = inUseFixture("tea", { hex: "#2F6B4F" });

/** Print waits for the photographs of every page, also of those far from the screen. */
export const PrintWaitsForTheScenes: Story = {
  render: () => (
    <LocaleProvider locale="th">
      <BrandBookScreen
        access="ready"
        boardHref="/business/fixture"
        signInHref="/account"
        book={PRINTED.book}
        says={PRINTED.says}
        pictures={{ sources: PRINTED.sources, picture: PRINTED.picture }}
        kits={PRINTED.kits}
        scenes={SCENES_AT}
      />
    </LocaleProvider>
  ),
  play: async ({ canvasElement }) => {
    const flat = () =>
      canvasElement.querySelectorAll('[data-book-picture]:not([data-scene="painted"])').length;
    await expect(flat()).toBeGreaterThan(0);
    const real = window.print;
    const left: number[] = [];
    window.print = fn(() => void left.push(flat()));
    try {
      const [press] = within(canvasElement).getAllByRole("button", {
        name: th.business.book.print,
      });
      await userEvent.click(press as HTMLElement);
      await waitFor(() => expect(left).toEqual([0]), { timeout: PAINT_MS });
      window.dispatchEvent(new Event("afterprint"));
    } finally {
      window.print = real;
    }
  },
};
