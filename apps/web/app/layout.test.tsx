import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { webMessages } from "../i18n/messages";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({
    get: () => (state.theme === undefined ? undefined : { value: state.theme }),
  }),
}));
vi.mock("./globals.css", () => ({}));
vi.mock("../i18n/LocaleSwitch", () => ({ LocaleSwitch: () => null }));
const state = vi.hoisted(() => ({
  locale: "en" as "en" | "th",
  segment: null as string | null,
  theme: undefined as string | undefined,
}));
// The gate and the theme read the route segments below the root layout; a test sets them here.
vi.mock("next/navigation", () => ({
  useSelectedLayoutSegments: () => (state.segment === null ? [] : state.segment.split("/")),
}));
vi.mock("../i18n/locale", async () => {
  const { webMessages: all } = await import("../i18n/messages");
  return { getWebMessages: async () => ({ locale: state.locale, m: all[state.locale] }) };
});

const { default: RootLayout } = await import("./layout");
const { useCanvasTheme } = await import("./ShellTheme");

async function headerMarkup(locale: "th" | "en", segment: string | null = null): Promise<string> {
  state.locale = locale;
  state.segment = segment;
  const html = renderToStaticMarkup(await RootLayout({ children: null }));
  return /<header[^>]*>.*<\/header>/s.exec(html)?.[0] ?? "";
}

// ORV-195 rows 12 and 13 (markup): the header's home link holds the horizontal lockup, decorative,
// and is named by the locale catalog. The look and the dark mode come from the browser scan.
describe.each([
  { locale: "th" as const, row: 12 },
  { locale: "en" as const, row: 13 },
])("the header lockup, row $row, $locale", ({ locale }) => {
  const m = webMessages[locale].app;

  it("puts the decorative horizontal Logo at height 24 inside the home link, named by the catalog", async () => {
    const header = await headerMarkup(locale);
    const link = /<a [^>]*href="\/"[^>]*>.*?<\/a>/s.exec(header)?.[0] ?? "";
    expect(link).toContain(`aria-label="${m.home}"`);
    const svg = /<svg[^>]*>/.exec(link)?.[0] ?? "";
    expect(svg).toContain('data-kind="horizontal"');
    expect(svg).toContain('aria-hidden="true"');
    expect(svg).not.toContain("role=");
    expect(svg).not.toContain("aria-label");
    expect(svg).toContain('height="24"');
  });

  it("drops the 8 px dot and the text ORIVILO from the home link", async () => {
    const header = await headerMarkup(locale);
    const link = /<a [^>]*href="\/"[^>]*>.*?<\/a>/s.exec(header)?.[0] ?? "";
    expect(link).not.toContain("bg-brand-signature");
    expect(link.replace(/<svg.*<\/svg>/s, "").replace(/<[^>]+>/g, "")).toBe("");
    expect(link).not.toMatch(/class="[^"]*(gap-2|text-text-primary|hover:text-text-link-hover)/);
  });

  it("places the lockup before the brands and account links", async () => {
    const header = await headerMarkup(locale);
    const at = (s: string) => header.indexOf(s);
    expect(at("<svg")).toBeGreaterThan(-1);
    expect(at("<svg")).toBeLessThan(at(m.brands));
    expect(at(m.brands)).toBeLessThan(at(m.account));
  });
});

// ORV-325 R3-I.3: the page shell is marked `data-page`, so a Backdrop it holds reaches the window's
// foot (the recipe lays a `[data-page]` out as a column when a Backdrop is its direct child).
describe("the page shell", () => {
  it("carries data-page on the div that holds the header and the page", async () => {
    state.locale = "en";
    state.segment = null;
    const html = renderToStaticMarkup(await RootLayout({ children: <main /> }));
    const shell = /<div[^>]*data-page=""[^>]*>(.*)<\/div>/s.exec(html)?.[1] ?? "";
    expect(shell).toContain("<header");
    expect(shell).toContain("<main");
  });
});

// ORV-347 row 24 (tech notes 11.3): the header's markup, byte for byte, in both locales. Each string
// was captured from the layout as it stood before the header moved into `ShellHeader` (the language
// switch is mocked to nothing, as above); ORV-365 row 3 changed the link after the logo.
const CAPTURED = {
  th: '<header class="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-3 px-4 pt-4"><nav aria-label="เมนูหลัก" class="flex items-center gap-4 text-label-md"><a aria-label="ORIVILO หน้าแรก" class="-m-1 flex items-center p-1" href="/"><svg xmlns="http://www.w3.org/2000/svg" class="ds-logo" data-kind="horizontal" data-form="24" data-tone="full" viewBox="0 0 663 150" width="106.08" height="24" aria-hidden="true"><path class="ds-logo__ring" d="M 57.04 28.17 A 52.5 52.5 0 1 0 127.5 77.5" fill="none" stroke-width="32" stroke-linecap="round"></path><circle class="ds-logo__dot" cx="105.11" cy="34.49" r="19"></circle><g transform="translate(190 45)"><g class="ds-logo__strokes" fill="none" stroke-width="24" stroke-linecap="butt" stroke-linejoin="round"><circle cx="52" cy="50" r="40"></circle><path d="M 125 100 L 125 42 A 30 30 0 0 1 155 12 L 164 12"></path><path d="M 182 100 L 182 0"></path><path d="M 310 100 L 310 0"></path><path d="M 344 100 L 344 -37"></path><circle cx="420.5" cy="50" r="40"></circle></g><g class="ds-logo__fills"><polygon points="198,0 224,0 246,58 268,0 294,0 256,100 236,100"></polygon><circle cx="182" cy="-25" r="15"></circle><circle cx="310" cy="-25" r="15"></circle></g></g></svg></a><a class="text-text-link underline-offset-4 hover:text-text-link-hover hover:underline" href="/business">แบรนด์ของคุณ</a><a class="text-text-link underline-offset-4 hover:text-text-link-hover hover:underline" href="/account">บัญชี</a></nav></header>',
  en: '<header class="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-3 px-4 pt-4"><nav aria-label="Main" class="flex items-center gap-4 text-label-md"><a aria-label="ORIVILO home" class="-m-1 flex items-center p-1" href="/"><svg xmlns="http://www.w3.org/2000/svg" class="ds-logo" data-kind="horizontal" data-form="24" data-tone="full" viewBox="0 0 663 150" width="106.08" height="24" aria-hidden="true"><path class="ds-logo__ring" d="M 57.04 28.17 A 52.5 52.5 0 1 0 127.5 77.5" fill="none" stroke-width="32" stroke-linecap="round"></path><circle class="ds-logo__dot" cx="105.11" cy="34.49" r="19"></circle><g transform="translate(190 45)"><g class="ds-logo__strokes" fill="none" stroke-width="24" stroke-linecap="butt" stroke-linejoin="round"><circle cx="52" cy="50" r="40"></circle><path d="M 125 100 L 125 42 A 30 30 0 0 1 155 12 L 164 12"></path><path d="M 182 100 L 182 0"></path><path d="M 310 100 L 310 0"></path><path d="M 344 100 L 344 -37"></path><circle cx="420.5" cy="50" r="40"></circle></g><g class="ds-logo__fills"><polygon points="198,0 224,0 246,58 268,0 294,0 256,100 236,100"></polygon><circle cx="182" cy="-25" r="15"></circle><circle cx="310" cy="-25" r="15"></circle></g></g></svg></a><a class="text-text-link underline-offset-4 hover:text-text-link-hover hover:underline" href="/business">Your brands</a><a class="text-text-link underline-offset-4 hover:text-text-link-hover hover:underline" href="/account">Account</a></nav></header>',
};

describe("the shell header, row 24", () => {
  it.each(["th", "en"] as const)(
    "renders the markup captured before the split in %s",
    async (locale) => {
      expect(await headerMarkup(locale)).toBe(CAPTURED[locale]);
    },
  );

  // The routes whose first segment is not "account": the header stays, the shell stays `system`.
  it.each([null, "directions", "business", "read", "workspace"])(
    "keeps the nav named app.nav with its three links and the system mode on segment %j",
    async (segment) => {
      for (const locale of ["th", "en"] as const) {
        const m = webMessages[locale].app;
        const header = await headerMarkup(locale, segment);
        expect(header).toBe(CAPTURED[locale]);
        expect(header).toContain(`<nav aria-label="${m.nav}"`);
        const hrefs = [...header.matchAll(/<a [^>]*href="([^"]*)"/g)].map((a) => a[1]);
        expect(hrefs).toEqual(["/", "/business", "/account"]);
        const html = renderToStaticMarkup(await RootLayout({ children: null }));
        expect(html).toMatch(/data-mode="system"/);
      }
    },
  );
});

// ORV-347 row 2: the signed-out screen leaves the shell. The gate hides the header on /account
// only; it decides markup, never who may see a route.
describe("no shell header on /account, row 2", () => {
  it.each(["th", "en"] as const)(
    "renders no header, nav or link on segment account in %s",
    async (locale) => {
      state.locale = locale;
      state.segment = "account";
      const html = renderToStaticMarkup(await RootLayout({ children: <main /> }));
      expect(html).not.toContain("<header");
      expect(html).not.toContain("<nav");
      for (const href of ["/", "/business", "/account"]) {
        expect(html).not.toContain(`href="${href}"`);
      }
      expect(html).toContain("<main");
      expect(html).toContain('data-page=""');
    },
  );

  it("draws the gate's child with no element of its own: the header is the page shell's first child", async () => {
    for (const locale of ["th", "en"] as const) {
      state.locale = locale;
      state.segment = null;
      const html = renderToStaticMarkup(await RootLayout({ children: <main /> }));
      expect(html).toMatch(
        /<div data-page="" [^>]*><header [^>]*>.*<\/header><main><\/main><\/div>/s,
      );
    }
  });

  it("hides the header only for the one segment of the closed list", async () => {
    for (const segment of ["accounts", "account-x", "", "Account"]) {
      expect(await headerMarkup("en", segment), segment).toBe(CAPTURED.en);
    }
  });
});

// ORV-379 design section 10, rows 8 and 10: the form and the board take the device's theme from the
// first byte; the app header stays on the form and leaves the board's address.
describe("the canvas's theme by route", () => {
  const ID = "11111111-1111-4111-8111-111111111111";
  const shell = async (segment: string | null, theme?: string) => {
    state.locale = "en";
    state.segment = segment;
    state.theme = theme;
    const html = renderToStaticMarkup(await RootLayout({ children: <main /> }));
    state.theme = undefined;
    return {
      mode: /data-mode="([^"]*)"/.exec(html)?.[1],
      shell: /data-shell-theme="([^"]*)"/.exec(html)?.[1],
      header: html.includes("<header"),
    };
  };

  it.each(["business/new", `business/${ID}`])("draws %s dark with no cookie", async (segment) => {
    expect(await shell(segment)).toMatchObject({ mode: "dark", shell: "dark" });
    expect(await shell(segment, "blue")).toMatchObject({ mode: "dark", shell: "dark" });
    expect(await shell(segment, "light")).toMatchObject({ mode: "light", shell: "light" });
  });

  it.each([null, "business", `business/${ID}/guidebook`, "read"])(
    "keeps %j on the OS scheme, whatever the cookie",
    async (segment) => {
      expect(await shell(segment, "dark")).toEqual({
        mode: "system",
        shell: undefined,
        header: true,
      });
    },
  );

  it("keeps the header on the form and leaves it out on the board's address", async () => {
    expect((await shell("business/new")).header).toBe(true);
    expect((await shell(`business/${ID}`)).header).toBe(false);
  });
});

describe("the value the shell hands down", () => {
  function Read() {
    return <i data-read={useCanvasTheme()?.theme ?? "none"} />;
  }

  it("is the device's theme under the layout and nothing outside it", async () => {
    state.segment = null;
    state.theme = "light";
    const html = renderToStaticMarkup(await RootLayout({ children: <Read /> }));
    state.theme = undefined;
    expect(html).toContain('data-read="light"');
    expect(renderToStaticMarkup(<Read />)).toContain('data-read="none"');
  });
});
