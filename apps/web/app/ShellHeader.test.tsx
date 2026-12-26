import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { webMessages } from "../i18n/messages";

vi.mock("../i18n/LocaleSwitch", () => ({ LocaleSwitch: () => <span data-testid="switch" /> }));

const { ShellHeader } = await import("./ShellHeader");

// ORV-365 row 3: the link after the logo goes to the person's brands; the rest stays.
describe.each([
  { locale: "th" as const, brands: "แบรนด์ของคุณ" },
  { locale: "en" as const, brands: "Your brands" },
])("the shell header, $locale", ({ locale, brands }) => {
  const m = webMessages[locale];

  it("links home, then to /business, then the account, then the switch", () => {
    const html = renderToStaticMarkup(<ShellHeader locale={locale} m={m} />);
    const links = [...html.matchAll(/<a [^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/gs)].map((a) => [
      a[1],
      a[2]?.startsWith("<svg") ? "logo" : a[2],
    ]);
    expect(links).toEqual([
      ["/", "logo"],
      ["/business", brands],
      ["/account", m.app.account],
    ]);
    expect(html.indexOf('data-testid="switch"')).toBeGreaterThan(html.indexOf("/account"));
  });
});
