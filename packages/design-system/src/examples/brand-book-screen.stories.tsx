import { BOOK_PAGES, BOOK_SPECIMENS } from "@orivilo/intent-engine";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { LocaleProvider } from "../i18n/LocaleProvider";
import { fill } from "../i18n/messages/index";
import { inVitest } from "../testing/visual-asserts";
import {
  BARE,
  brandFixture,
  type BookFixture,
  CHECK,
  CLINIC,
  DRAFT,
  SKIPPED,
  TEA,
  UNCUT,
} from "./brand-book-fixtures";
import { BrandBookScreen, picturesArrived } from "./brand-book-screen";
import { atWindow, en, expectAccessScreen, FixtureNote, th } from "./business-story-helpers";
import { held } from "./brand-book-text";

const BOARD = "/business/fixture";
const words = th.business.book;

const of = (fixture: BookFixture) => ({
  book: fixture.book,
  says: fixture.says,
  pictures: { sources: fixture.sources, picture: fixture.picture },
  kits: fixture.kits,
});

const meta = {
  title: "Examples/Application: Brand Book",
  component: BrandBookScreen,
  args: { access: "ready", boardHref: BOARD, signInHref: "/account", ...of(TEA) },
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
    layout: "fullscreen",
    a11y: { context: { exclude: ["[data-book-sample]"] } },
    docs: {
      description: {
        component:
          "The Brand Book of one project (ORV-361): 31 pages put together by fixed rules from what is on the board, with no AI, one under the other with print and download. Every brand here is a made-up fixture, and the logos are shapes drawn by hand in code.",
      },
    },
  },
} satisfies Meta<typeof BrandBookScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

const must = <T extends Element>(found: T | null, what: string): T => {
  if (found === null) throw new Error(`no ${what}`);
  return found;
};
const sheet = (root: HTMLElement, id: string) =>
  must(root.querySelector<HTMLElement>(`[data-book-page="${id}"]`), id);
const item = (root: HTMLElement, id: string) =>
  must(root.querySelector<HTMLElement>(`[data-book-item="${id}"]`), id);
const textOf = (el: Element) => (el.textContent ?? "").replaceAll("\u200B", "");
const plain = (text: string) => text.replaceAll("\u200B", "");

/** Spec rows 1 to 7, 13, 15 and 17 on the settled brand, at the address of the old guidebook. */
export const LongPage: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("heading", { level: 1, name: words.title })).toBeVisible();
    await expect(canvasElement.querySelectorAll("[data-book-page]")).toHaveLength(
      BOOK_PAGES.length,
    );
    // Row 1: the signature, the text colour on it and the background, light and dark.
    const colours = textOf(sheet(canvasElement, "colours"));
    for (const hex of ["#5A7D61", "#FFFFFF", "#8CAC92", TEA.book.theme.canvas]) {
      await expect(colours).toContain(hex);
    }
    // Row 2: each name in its own typeface, with the sample line.
    const faces = [...sheet(canvasElement, "typefaces").querySelectorAll("[data-book-face]")];
    await expect(faces).toHaveLength(3);
    for (const face of faces) {
      const name = held(face.getAttribute("data-book-face"));
      const letters = must(face.querySelector<HTMLElement>(".show"), "specimen");
      await expect(getComputedStyle(letters).fontFamily.replaceAll('"', "")).toContain(name);
    }
    await expect(textOf(sheet(canvasElement, "typefaces"))).toContain(BOOK_SPECIMENS.sample.thai);
    // Each family's name stands in its own letters too, not the sample alone.
    for (const face of faces) {
      const name = held(face.getAttribute("data-book-face"));
      const title = must(face.querySelector<HTMLElement>(".lab .t33"), "name");
      await expect(getComputedStyle(title).fontFamily.replaceAll('"', "")).toContain(name);
    }
    // Row 1, the dark half: the text on the dark ground and on the colour made for it.
    const dark = textOf(sheet(canvasElement, "onDark"));
    for (const hex of ["#1C1915", "#16151D", "#8CAC92"]) await expect(dark).toContain(hex);
    await document.fonts.ready;
    await expect(
      document.fonts.check('600 20px "Anuphan"', BOOK_SPECIMENS.face.anuphan),
      "font",
    ).toBe(true);
    // Row 3: the download stands on the primary logo alone, with its file name and its sentence.
    const links = [...canvasElement.querySelectorAll<HTMLAnchorElement>("[data-book-download]")];
    await expect(links.map((a) => a.getAttribute("download"))).toEqual([
      "logo-ai-draft-fixture-drawn-by-hand-1.png",
    ]);
    await expect(links[0]?.closest("[data-book-item]")?.getAttribute("data-book-item")).toBe(
      "primary",
    );
    await expect(textOf(item(canvasElement, "primary"))).toContain(plain(words.downloadNote));
    // Row 5: the person's own words, and the line that asks to take a real name out.
    await expect(textOf(sheet(canvasElement, "audience"))).toContain("บ่ายแล้วง่วง");
    await expect(textOf(item(canvasElement, "audience"))).toContain(plain(words.realCustomer));
    // Rows 6 and 7: one line at the end, rule ids on the last page only, and the logo's label on
    // each page that shows the logo or a piece of it.
    await expect(textOf(sheet(canvasElement, "notTested"))).toContain(plain(words.checks.end));
    for (const page of TEA.book.pages) {
      const found = sheet(canvasElement, page.id);
      if (page.id !== "notTested") await expect(textOf(found)).not.toContain("book-look-2");
      const label = fill(plain(words.picture), { id: "fixture/drawn-by-hand-1" });
      const shows = page.logoArt !== null;
      await expect(textOf(found).includes(label), page.id).toBe(shows);
    }
    await expect(textOf(sheet(canvasElement, "notTested"))).toContain("book-look-2");
    // Row 15: each page takes its ground.
    for (const [id, ground] of [
      ["cover", "ground-cover"],
      ["idea", "ground-open"],
      ["market", "ground-ink"],
      ["why", "ground-board"],
      ["audience", "g-canvas"],
    ]) {
      await expect(sheet(canvasElement, held(id)).classList.contains(held(ground)), id).toBe(true);
    }
    // Row 17: the contents list every page by chapter with its number.
    const rows = [...sheet(canvasElement, "contents").querySelectorAll(".rows li .fig")];
    await expect(rows.map((row) => Number(row.textContent))).toEqual(
      TEA.book.contents.flatMap((column) => column.pages.map((page) => page.n)),
    );
    // A settled brand has no mark, no button to a node and nothing left out of print.
    await expect(canvasElement.querySelectorAll("[data-book-open]")).toHaveLength(0);
    await expect(canvasElement.querySelector("[data-book-left]")).toBeNull();
    await expect(canvasElement.querySelector("[data-book-check]")).toBeNull();
    await expect(canvas.getAllByRole("link", { name: words.back })).toHaveLength(2);
    await expect(
      canvas.getByRole("link", { name: `01 ${words.chapter.brand}` }).getAttribute("href"),
    ).toBe("#book-brandOpener");
    await expect(document.getElementById("book-brandOpener")).not.toBeNull();
    // Nothing on a page can be pressed, and every page's own heading is under the screen's.
    await expect(
      canvasElement.querySelectorAll("[data-book-page] :is(a, button, input)"),
    ).toHaveLength(0);
  },
};

/** Row 4: Print waits for the pictures, takes the brand's name as the title, and puts it back. */
export const Print: Story = {
  play: async ({ canvasElement }) => {
    const buttons = within(canvasElement).getAllByRole("button", { name: words.print });
    await expect(buttons).toHaveLength(2);
    const real = window.print;
    const before = document.title;
    const seen: string[] = [];
    window.print = fn(() => void seen.push(document.title));
    try {
      await userEvent.click(buttons[0] as HTMLElement);
      await waitFor(() => expect(seen).toEqual([`Brand Book ${TEA.book.name}`]));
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

/** The rules of the print sheet, read from the stylesheet the browser holds. */
function printRules(): string {
  return [...document.styleSheets]
    .flatMap((styles) => [...styles.cssRules])
    .flatMap(function flat(rule): string[] {
      if (rule instanceof CSSMediaRule && rule.conditionText === "print") return [rule.cssText];
      if (rule instanceof CSSPageRule) return [rule.cssText];
      return "cssRules" in rule ? [...(rule.cssRules as CSSRuleList)].flatMap(flat) : [];
    })
    .join("\n");
}

/** Rows 4 and 16: what print leaves out, and the sheet it prints on. */
export const PrintLeavesOut: Story = {
  args: of(BARE),
  play: async ({ canvasElement }) => {
    const printed = [...canvasElement.querySelectorAll<HTMLElement>("[data-book-item]")].filter(
      (el) => !el.hasAttribute("data-book-unprinted"),
    );
    await expect(printed.map((el) => el.dataset["bookItem"])).toEqual(BARE.book.print);
    await expect(printed.at(-1)?.classList.contains("bk-last")).toBe(true);
    await expect(textOf(canvasElement)).toContain(
      fill(words.printEmpty, { n: BOOK_PAGES.length - BARE.book.print.length }),
    );
    // A page that asks stays on screen and says what fills it, with a press that opens that step.
    const idea = sheet(canvasElement, "idea");
    await expect(idea.querySelector("[data-book-ask]")).not.toBeNull();
    await expect(idea.querySelectorAll("img, [data-book-piece]")).toHaveLength(0);
    await expect(
      item(canvasElement, "idea").querySelector("[data-book-open]")?.getAttribute("href"),
    ).toBe(`${BOARD}?step=core-idea`);
    await expect(textOf(sheet(canvasElement, "grounds"))).toContain(
      plain(fill(words.afterPage, { n: 12 })),
    );
    await expect(canvasElement.querySelector("[data-book-download]")).toBeNull();
    // Its line in the contents and in the opener is left out of paper too.
    await expect(
      sheet(canvasElement, "contents").querySelectorAll("li[data-empty]").length,
    ).toBeGreaterThan(10);
    // On paper a chapter with nothing in it keeps its ground and drops its name and numeral.
    const bare = BARE.book.contents.filter((column) => column.bare && column.section !== null);
    await expect(bare.length).toBeGreaterThan(0);
    await expect(
      sheet(canvasElement, "contents").querySelectorAll(".col > .t33[data-empty]"),
    ).toHaveLength(bare.length);
    await expect(
      sheet(canvasElement, "contents").querySelectorAll(".col > .num[data-empty]"),
    ).toHaveLength(bare.length);
    const rules = printRules();
    await expect(rules).toContain("1280px 800px");
    await expect(rules).toContain("799.5");
    await expect(rules).toContain("[data-book-unprinted]");
    await expect(rules).toContain("[data-empty]");
  },
};

/** Rows 11 and 12: a draft says who made it and what it waits for, and its button goes there. */
export const Drafts: Story = {
  args: of(DRAFT),
  play: async ({ canvasElement }) => {
    const idea = sheet(canvasElement, "idea");
    await expect(idea.dataset["mark"]).toBe("draft");
    const row = must(idea.querySelector("[data-book-row]"), "row");
    await expect(textOf(row)).toContain(plain(words.waits.replace("{nodes}", "")));
    await expect(idea.querySelector("[data-book-edition]")?.textContent).toBe(words.edition);
    await expect(
      item(canvasElement, "idea").querySelector("[data-book-open]")?.getAttribute("href"),
    ).toContain(`${BOARD}?step=`);
    // A stand-in gives no order: the picture that was not picked says so.
    await expect(textOf(sheet(canvasElement, "primary"))).toContain(plain(words.primary.notPicked));
    await expect(sheet(canvasElement, "notTested").querySelector("[data-book-edition]")).toBeNull();
    await expect(sheet(canvasElement, "notTested").dataset["mark"]).toBe("");
  },
};

export const OutOfDate: Story = {
  args: of(CHECK),
  play: async ({ canvasElement }) => {
    const idea = sheet(canvasElement, "idea");
    await expect(idea.dataset["mark"]).toBe("check");
    await expect(textOf(idea)).toContain(words.mark.check);
    await expect(textOf(idea)).toContain(plain(words.stale));
    await expect(
      must(canvasElement.querySelector("[data-book-check]"), "line").textContent,
    ).toContain(words.chapter.brand);
    await expect(item(canvasElement, "idea").querySelector("[data-book-open]")).not.toBeNull();
  },
};

export const Skipped: Story = {
  args: of(SKIPPED),
  play: async ({ canvasElement }) => {
    const idea = sheet(canvasElement, "idea");
    await expect(idea.dataset["mark"]).toBe("skipped");
    await expect(textOf(idea)).toContain(words.skipped);
  },
};

/** A logo that is the name alone gets no made-up symbol: the name stands where it would. */
export const NameAlone: Story = {
  args: of(CLINIC),
  play: async ({ canvasElement }) => {
    const opener = sheet(canvasElement, "brandOpener");
    await expect(opener.querySelector('[data-book-shape="name"]')).not.toBeNull();
    await expect(textOf(must(opener.querySelector(".head bdi"), "name"))).toBe(CLINIC.book.name);
  },
};

/** When the cut found nothing the picture stands on a white square, and no shape is made up. */
export const CutFoundNothing: Story = {
  args: of(UNCUT),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll("[data-book-piece]")).toHaveLength(0);
    await expect(sheet(canvasElement, "grounds").querySelectorAll(".own-white")).toHaveLength(3);
    await expect(textOf(sheet(canvasElement, "grounds"))).toContain(plain(words.ground.asDrawn));
    await expect(textOf(sheet(canvasElement, "grounds"))).toContain(plain(words.whole));
    await expect(sheet(canvasElement, "doNot").querySelectorAll(".only-words")).toHaveLength(8);
    await expect(textOf(sheet(canvasElement, "cover"))).not.toContain(plain(words.piece));
  },
};

/** With no kit handed in, the browser reads each picture once and cuts it (ORV-375). */
export const CutInTheBrowser: Story = {
  args: { ...of(TEA), kits: {} },
  play: async ({ canvasElement }) => {
    await waitFor(
      () =>
        expect(
          sheet(canvasElement, "grounds").querySelectorAll(".mid [data-book-piece]"),
        ).toHaveLength(3),
      { timeout: 4000 },
    );
    await expect(sheet(canvasElement, "grounds").dataset["bookLogo"]).toBe("ready");
    // The head takes the symbol alone, and each draft of the round its own outline.
    await expect(
      sheet(canvasElement, "idea").querySelector(".head [data-book-piece]"),
    ).not.toBeNull();
    await waitFor(() =>
      expect(sheet(canvasElement, "history").querySelectorAll(".pic svg")).toHaveLength(4),
    );
    await expect(canvasElement.querySelector("[data-book-download]")).not.toBeNull();
  },
};

/**
 * The cut is told what the board knows: asked for the name alone, the same picture gives no symbol,
 * so the head of a page takes the name.
 */
export const CutKnowsTheBoard: Story = {
  args: {
    ...of(TEA),
    kits: {},
    book: {
      ...TEA.book,
      cuts: Object.fromEntries(
        Object.keys(TEA.book.cuts).map((id) => [id, { nameAlone: true, name: TEA.book.name }]),
      ),
    },
  },
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(sheet(canvasElement, "grounds").dataset["bookLogo"]).toBe("ready"), {
      timeout: 4000,
    });
    await expect(sheet(canvasElement, "idea").querySelector(".head [data-book-piece]")).toBeNull();
    await expect(
      textOf(must(sheet(canvasElement, "idea").querySelector(".head bdi"), "name")),
    ).toBe(TEA.book.name);
  },
};

/** A picture that cannot be read: the pages say so, and give no download. */
export const PictureFailed: Story = {
  args: {
    ...of(TEA),
    kits: {},
    pictures: {
      sources: Object.fromEntries(
        Object.keys(TEA.sources).map((id) => [id, `data:image/png;base64,${id}`]),
      ),
      picture: TEA.picture,
    },
  },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(
        sheet(canvasElement, "primary").querySelector("[data-book-image-failed]"),
      ).not.toBeNull(),
    );
    // Said once, in the middle field, and nothing speaks of the picture that is not there.
    const grounds = sheet(canvasElement, "grounds");
    await expect(textOf(grounds)).toContain(plain(th.business.logoMark.imageFailed));
    await expect(grounds.querySelectorAll("[data-book-image-failed]")).toHaveLength(1);
    await expect(textOf(grounds)).not.toContain(plain(words.ground.asDrawn));
    await expect(textOf(grounds)).not.toContain("#");
    await expect(textOf(sheet(canvasElement, "primary"))).not.toContain("fixture/drawn-by-hand-1");
    await expect(canvasElement.querySelector("[data-book-download]")).toBeNull();
    await expect(canvasElement.querySelectorAll("[data-book-piece]")).toHaveLength(0);
    // The sentence asks the owner to reload: paper leaves it out (design section 5).
    if (!inVitest) return;
    const { cdp } = await import("vitest/browser");
    const media = (name: string) => cdp().send("Emulation.setEmulatedMedia", { media: name });
    const said = [...canvasElement.querySelectorAll("[data-book-image-failed]")];
    await expect(said.length).toBeGreaterThan(1);
    await expect(said[0]).toBeVisible();
    await media("print");
    try {
      for (const sentence of said) await expect(sentence).not.toBeVisible();
    } finally {
      await media("");
    }
  },
};

/** Sheets up to 1120 px and 32 apart, a page's buttons 12 under it at its start edge. */
async function expectPlaces(canvasElement: HTMLElement, width: number) {
  const items = [...canvasElement.querySelectorAll<HTMLElement>("[data-book-item]")];
  let previous: number | null = null;
  for (const at of items) {
    const drawn = must(at.querySelector<HTMLElement>("[data-book-page]"), "page");
    // The hairline of the board's cards stands around each page on screen.
    await expect(getComputedStyle(drawn).outlineStyle).toBe("solid");
    const box = drawn.getBoundingClientRect();
    await expect(Math.round(box.width)).toBe(width);
    if (previous !== null) await expect(Math.abs(box.top - previous - 32)).toBeLessThanOrEqual(0.5);
    const row = at.querySelector<HTMLElement>("[data-book-under]");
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
  await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
}

export const Places: Story = {
  args: of(DRAFT),
  play: ({ canvasElement }) => atWindow(1280, 800, () => expectPlaces(canvasElement, 1120)),
};

export const PlacesNarrow: Story = {
  args: of(DRAFT),
  play: ({ canvasElement }) => atWindow(360, 800, () => expectPlaces(canvasElement, 328)),
};

export const InEnglishWithDrafts: Story = {
  args: of(DRAFT),
  decorators: [(Story) => <LocaleProvider locale="en">{Story()}</LocaleProvider>],
  play: async ({ canvasElement }) => {
    await expect(textOf(sheet(canvasElement, "idea"))).toContain(
      plain(en.business.book.waits.replace("{nodes}", "")),
    );
  },
};

export const SignedOut: Story = {
  args: { access: "signed-out", book: undefined, says: undefined },
  play: ({ canvasElement }) => expectAccessScreen(canvasElement, th, words.title, "signed-out"),
};
export const NotAllowed: Story = {
  args: { access: "not-allowed", book: undefined },
  play: ({ canvasElement }) => expectAccessScreen(canvasElement, th, words.title, "not-allowed"),
};
export const NotConfigured: Story = {
  args: { access: "not-configured", book: undefined },
  play: ({ canvasElement }) => expectAccessScreen(canvasElement, th, words.title, "not-configured"),
};

/** Markup and an address in every text a person or a model writes (ORV-361-SEC-2). */
const IMG = "<img src=x onerror=alert(1)>";
const SCRIPT = "<script>alert(1)</script>";
const ANCHOR = "<a href=https://evil.example>click</a>";
const HOSTILE = brandFixture("tea", {
  with: {
    name: IMG,
    offer: `${SCRIPT} https://evil.example`,
    industry: ANCHOR,
    customers: `${IMG} ${SCRIPT}`,
    problem: ANCHOR,
    alternatives: `${ANCHOR} ${IMG}`,
    value: SCRIPT,
    statement: `${ANCHOR} ${SCRIPT}`,
    idea: `${IMG} ${ANCHOR}`,
    remember: SCRIPT,
    words: `${IMG}, ${SCRIPT}`,
    never: ANCHOR,
    rivals: [
      [SCRIPT, "#7C3AED"],
      [ANCHOR, "#0057FF"],
    ],
  },
});

export const UntrustedText: Story = {
  args: of(HOSTILE),
  play: async ({ canvasElement }) => {
    const shown = textOf(canvasElement);
    for (const hostile of [IMG, SCRIPT, ANCHOR, "https://evil.example"]) {
      await expect(shown).toContain(hostile);
    }
    // The competitors' names, in the ring and in its list.
    await expect(textOf(sheet(canvasElement, "market"))).toContain(SCRIPT);
    const made = "script, iframe, object, embed, img[src='x'], [onerror], [onclick], foreignObject";
    await expect(canvasElement.querySelectorAll(made)).toHaveLength(0);
    const links = [...canvasElement.querySelectorAll("a, area")].map(
      (link) => link.getAttribute("href") ?? "",
    );
    await expect(links.length).toBeGreaterThan(0);
    for (const href of links) await expect(href).toMatch(/^(\/(?!\/)|#|data:image\/)/);
  },
};
