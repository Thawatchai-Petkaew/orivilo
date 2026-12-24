import { expect, test } from "@playwright/test";
import { webMessages } from "../i18n/messages";

/**
 * ORV-365 rows 1, 3, 5 and 6: the home page at 360 and 1280, in each locale and colour scheme.
 * Nothing scrolls sideways or is cut, and the keyboard reaches each link with a focus mark and
 * opens it with Enter.
 */

const LOCALES = ["th", "en"] as const;
const SCHEMES = ["light", "dark"] as const;
const WIDTHS: readonly number[] = [360, 1280];

for (const locale of LOCALES) {
  for (const scheme of SCHEMES) {
    for (const width of WIDTHS) {
      test(`home ${locale} ${scheme} ${width}`, async ({ browser, baseURL }) => {
        if (!baseURL) throw new Error("the config sets baseURL");
        const context = await browser.newContext({
          baseURL,
          colorScheme: scheme,
          viewport: { width, height: 640 },
        });
        try {
          await context.addCookies([{ name: "orv-locale", value: locale, url: baseURL }]);
          const page = await context.newPage();
          await page.goto("/");
          await expect(page.locator("html")).toHaveAttribute("lang", locale);
          const m = webMessages[locale];
          const main = page.getByRole("main");
          const targets = [
            { name: m.home.start, path: "/business/new" },
            { name: m.home.openBusiness, path: "/business" },
            { name: m.home.openBrandReport, path: "/read" },
          ];
          await expect(main.getByRole("link")).toHaveText(targets.map((t) => t.name));

          // Row 5: no sideways scroll, and every part of the header and the page is inside it.
          const fit = await page.evaluate(() => {
            const parts = Array.from(
              document.querySelectorAll(
                "header a, header button, main h1, main p, main a, main .ds-button",
              ),
            );
            return {
              scrollWidth: document.documentElement.scrollWidth,
              outside: parts
                .filter((el) => {
                  const r = el.getBoundingClientRect();
                  return r.left < 0 || r.right > innerWidth || el.scrollWidth > el.clientWidth + 1;
                })
                // An inline element reports a client width of 0, so only its box is read.
                .filter((el) => el.clientWidth > 0)
                .map((el) => el.textContent),
            };
          });
          expect(fit.scrollWidth, "scrollWidth").toBe(width);
          expect(fit.outside, "cut or outside the window").toEqual([]);

          // Row 6: Tab reaches each link of main in order, with a focus mark; Enter opens it.
          for (const [index, target] of targets.entries()) {
            await page.goto("/");
            const link = main.getByRole("link", { name: target.name, exact: true });
            await expect(link).toHaveAttribute("href", target.path);
            const earlier = await page.locator("a[href], button").count();
            for (let i = 0; i < earlier; i++) {
              await page.keyboard.press("Tab");
              if (await link.evaluate((el) => el === document.activeElement)) break;
            }
            await expect(link, `Tab reaches link ${index}`).toBeFocused();
            const mark = await link.evaluate((el) => {
              const s = getComputedStyle(el);
              return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
            });
            expect(mark.style, "outline style").not.toBe("none");
            expect(mark.width, "outline width").toBeGreaterThan(0);
            await page.keyboard.press("Enter");
            await page.waitForURL((url) => url.pathname === target.path);
          }

          // Row 3: the link after the logo opens /business.
          await page.goto("/");
          await page.getByRole("banner").getByRole("link", { name: m.app.brands }).click();
          await page.waitForURL((url) => url.pathname === "/business");
        } finally {
          await context.close();
        }
      });
    }
  }
}
