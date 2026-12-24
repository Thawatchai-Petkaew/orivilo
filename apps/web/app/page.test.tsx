import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { webMessages } from "../i18n/messages";

vi.mock("server-only", () => ({}));
const state = vi.hoisted(() => ({ locale: "en" as "en" | "th" }));
vi.mock("../i18n/locale", async () => {
  const { webMessages: all } = await import("../i18n/messages");
  return { getWebMessages: async () => ({ locale: state.locale, m: all[state.locale] }) };
});

const { default: Home } = await import("./page");

const render = async (locale: "th" | "en") => {
  state.locale = locale;
  return renderToStaticMarkup(await Home());
};

/** Every anchor of the page: its attributes, its address and its text. */
const linksOf = (html: string) =>
  [...html.matchAll(/<a ([^>]*)>(.*?)<\/a>/gs)].map((a) => ({
    attributes: a[1] ?? "",
    href: /href="([^"]*)"/.exec(a[1] ?? "")?.[1],
    text: a[2],
  }));

const WORDS = {
  th: { start: "เริ่มสร้างแบรนด์", businesses: "ธุรกิจของคุณ" },
  en: { start: "Start your brand", businesses: "Your businesses" },
} as const;

// ORV-365 row 1; keeps ORV-267 row 13 (/read) and ORV-281 row 18 (/business).
describe.each(["th", "en"] as const)("the home page starts a brand, %s", (locale) => {
  const m = webMessages[locale].home;

  it("shows the headline, the tagline and three links, in this order", async () => {
    const html = await render(locale);
    expect(html).toMatch(/^<main[^>]*>.*<\/main>$/s);
    expect(/<h1[^>]*>(.*?)<\/h1>/.exec(html)?.[1]).toBe(m.headline);
    expect(html).toContain(`>${m.tagline}</p>`);
    expect(linksOf(html).map(({ href, text }) => [href, text])).toEqual([
      ["/business/new", WORDS[locale].start],
      ["/business", WORDS[locale].businesses],
      ["/read", m.openBrandReport],
    ]);
  });

  it("draws the start link, and only it, as the one primary button", async () => {
    const [start, ...others] = linksOf(await render(locale));
    expect(start?.attributes).toContain('class="ds-button"');
    expect(start?.attributes).toContain('data-variant="primary"');
    for (const link of others) expect(link.attributes).not.toContain("ds-button");
  });

  // Row 2: no story number, no status list, no schema version, no Jira link.
  it("holds no status content", async () => {
    const html = await render(locale);
    expect(html).not.toMatch(/\bE\d+-\d+\b/);
    expect(html).not.toMatch(/<(h[2-6]|ul|ol|li|section)[\s>]/);
    expect(html).not.toMatch(/schema|atlassian|Jira/i);
  });
});
