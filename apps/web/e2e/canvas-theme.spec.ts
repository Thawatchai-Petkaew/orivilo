import { expect, test, type Browser } from "@playwright/test";

/**
 * ORV-379 rows 8 and 10 (design section 10): on a light device with no JavaScript, the form and the
 * board's address are served dark from the first byte, every other page stays light, and the
 * browser's own ground (`color-scheme` of the root) follows.
 */

const BOARD = "/business/11111111-1111-4111-8111-111111111111";

async function served(browser: Browser, baseURL: string, path: string, cookie?: string) {
  const context = await browser.newContext({
    baseURL,
    colorScheme: "light",
    javaScriptEnabled: false,
  });
  try {
    if (cookie !== undefined) {
      await context.addCookies([{ name: "orv-canvas-theme", value: cookie, url: baseURL }]);
    }
    const page = await context.newPage();
    await page.goto(path);
    return await page.evaluate(() => {
      const shell = document.querySelector("[data-page]");
      const themeColor = document.querySelector('meta[name="theme-color"]');
      return {
        root: getComputedStyle(document.documentElement).colorScheme,
        mode: shell?.closest("[data-mode]")?.getAttribute("data-mode"),
        ground: shell ? getComputedStyle(shell).backgroundColor : null,
        themeColor: themeColor?.getAttribute("content") ?? null,
        headers: document.querySelectorAll("header nav").length,
      };
    });
  } finally {
    await context.close();
  }
}

const DARK = "rgb(22, 22, 22)";
const LIGHT = "rgb(244, 244, 244)";

for (const [path, boardGround] of [
  ["/business/new", false],
  [BOARD, true],
] as const) {
  test(`${path} on a light device`, async ({ browser, baseURL }) => {
    if (!baseURL) throw new Error("the config sets baseURL");
    for (const cookie of [undefined, "dark", "blue"]) {
      expect(await served(browser, baseURL, path, cookie), String(cookie)).toEqual({
        root: "dark",
        mode: "dark",
        ground: DARK,
        themeColor: boardGround ? "#060606" : "#161616",
        headers: 1,
      });
    }
    expect(await served(browser, baseURL, path, "light")).toEqual({
      root: "light",
      mode: "light",
      ground: LIGHT,
      themeColor: boardGround ? "#F1F1F1" : "#F4F4F4",
      headers: 1,
    });
  });
}

test("/business on a light device stays light, whatever the cookie", async ({
  browser,
  baseURL,
}) => {
  if (!baseURL) throw new Error("the config sets baseURL");
  for (const cookie of [undefined, "dark"]) {
    expect(await served(browser, baseURL, "/business", cookie), String(cookie)).toEqual({
      root: "light",
      mode: "system",
      ground: LIGHT,
      themeColor: null,
      headers: 1,
    });
  }
});
