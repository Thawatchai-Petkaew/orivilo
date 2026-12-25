import {
  type BusinessView,
  LOCKUP_RULE,
  LOGO_UNITS,
  type LogoKit,
  type LogoLockup,
} from "@orivilo/intent-engine";
import {
  type BookFixture,
  brandFixture,
  type BrandSpec,
  type FixtureOptions,
} from "./brand-book-fixtures";

/**
 * Fixture data for the pages of the brand in use (ORV-371): the made-up brands of the Brand Book
 * with a made-up website and with the other arrangement of their hand-drawn logos.
 */

/** The six blank scenes as Storybook serves them. */
export const SCENES_AT = "/orv-274";

type SplitKit = Extract<LogoKit, { status: "split" }>;

/** The other arrangement of a hand-drawn logo, by the rule of ORV-375. */
function lockupOf({ symbol, name, letters }: SplitKit): LogoLockup {
  const gap = LOCKUP_RULE.gapLetters * letters.height;
  const beside = symbol.box.width + symbol.box.x > name.box.x;
  const high =
    LOCKUP_RULE[beside ? "besideSymbolLetters" : "stackedSymbolLetters"] * letters.height;
  // Beside a name of more than one line the symbol is as high as the name.
  const lines = beside && name.box.height > 1.5 * high;
  const scale = (lines ? name.box.height : high) / symbol.box.height;
  const [w, h] = [symbol.box.width * scale, symbol.box.height * scale];
  const [width, height] = beside
    ? [w + gap + name.box.width, Math.max(h, name.box.height)]
    : [Math.max(w, name.box.width), h + gap + name.box.height];
  const fit = LOGO_UNITS / Math.max(width, height);
  const at = (x: number, y: number, size: number) => ({
    x: x * fit,
    y: y * fit,
    scale: size * fit,
  });
  return {
    layout: beside ? "beside" : "stacked",
    width: width * fit,
    height: height * fit,
    symbol: beside ? at(0, (height - h) / 2, scale) : at((width - w) / 2, 0, scale),
    name: beside
      ? at(w + gap, (height - name.box.height) / 2, 1)
      : at((width - name.box.width) / 2, h + gap, 1),
  };
}

const withLockup = (kit: LogoKit): LogoKit =>
  kit.status === "split" ? { ...kit, lockup: lockupOf(kit) } : kit;

/** The answer to the form's question about the website, as the person typed it. */
function answerWebsite(view: BusinessView, website: string): void {
  const field = view.nodes
    .find((node) => node.id === "situation")
    ?.fields.find((found) => found.field === "situation.website");
  if (field === undefined) throw new Error("no website in the view");
  field.answer = { text: website } as NonNullable<typeof field.answer>;
}

export function inUseFixture(
  id: BrandSpec["id"],
  { website, ...options }: FixtureOptions & { website?: string } = {},
): BookFixture {
  const fixture = brandFixture(id, {
    ...options,
    change: (view) => {
      if (website !== undefined) answerWebsite(view, website);
      options.change?.(view);
    },
  });
  const kits = Object.entries(fixture.kits).map(([draft, kit]) => [draft, withLockup(kit)]);
  return { ...fixture, kits: Object.fromEntries(kits) as BookFixture["kits"] };
}

const TEA_SITE = "https://mokchao.example";
const NIGHT_SITE = "https://www.nightdesk.example/books";

export const IN_USE_TEA = inUseFixture("tea", { website: TEA_SITE });
export const IN_USE_STALL = inUseFixture("stall", {
  website: "https://ruaboran.example/bangkoknoi",
});
export const IN_USE_CLINIC = inUseFixture("clinic", { website: "https://kaophodi.example" });
export const IN_USE_NIGHT = inUseFixture("night", { website: NIGHT_SITE });
/** Nothing picked and nothing agreed; then everything out of date. */
export const IN_USE_DRAFT = inUseFixture("tea", { website: TEA_SITE, state: "draft" });
export const IN_USE_CHECK = inUseFixture("tea", { website: TEA_SITE, state: "check" });
/** The cut found nothing in the picture. */
export const IN_USE_UNCUT = inUseFixture("tea", { website: TEA_SITE, state: "none" });
/** No website and an idea too long for every thing. */
export const IN_USE_LONG_IDEA = inUseFixture("tea", {
  with: { idea: "เช้าบนดอยที่คุณพกไปได้ทุกที่ ".repeat(10).trim() },
});
/** Colours that are hard to stand on. */
export const IN_USE_YELLOW = inUseFixture("tea", { website: TEA_SITE, hex: "#FFF6CC" });
export const IN_USE_RED = inUseFixture("tea", { website: TEA_SITE, hex: "#E53935" });
export const IN_USE_BLACK = inUseFixture("tea", { website: TEA_SITE, hex: "#000000" });
export const IN_USE_BLUE = inUseFixture("night", { website: NIGHT_SITE, hex: "#0057FF" });
export const IN_USE_WHITE = inUseFixture("night", { website: NIGHT_SITE, hex: "#FFFFFF" });
