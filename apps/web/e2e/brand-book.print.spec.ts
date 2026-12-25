import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";

/**
 * ORV-361 design section 10, rows 4, 12 and 16: the Brand Book prints one sheet of 1280 by 800 px
 * for each page that holds a value, from the long page, from a 390 px window and in dark mode, and
 * paper of another size or narrower than 720 px takes the sheet form too. The test makes the PDF in
 * the browser and counts its sheets. Only Chromium prints to a file, so only it is proven.
 *
 * The long page needs a saved project, and the e2e server reaches no database, so the sheets are
 * printed from the built Storybook's long page (the same component, a made-up brand). Build it first:
 * `pnpm --filter @orivilo/design-system build`, and `pnpm build` for the app's own server. The app's
 * header is checked on the app's server, on the same address. CI runs no `test:e2e`, so this file
 * runs by hand: `pnpm --filter @orivilo/web test:e2e brand-book`.
 */

const STORYBOOK = path.join(
  import.meta.dirname,
  "../../../packages/design-system/storybook-static",
);
const TYPES: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

let server: Server;
let origin = "";

test.beforeAll(async () => {
  if (!existsSync(path.join(STORYBOOK, "iframe.html"))) {
    throw new Error("no built Storybook: pnpm --filter @orivilo/design-system build");
  }
  server = createServer((request, response) => {
    const name = decodeURIComponent(new URL(request.url ?? "/", "http://x").pathname);
    const file = path.join(STORYBOOK, path.normalize(name));
    if (!file.startsWith(STORYBOOK) || !existsSync(file) || !statSync(file).isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "text/plain" });
    createReadStream(file).pipe(response);
  });
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

test.afterAll(async () => {
  await new Promise((closed) => server.close(closed));
});

/** Opens a story of the long page; returns how many of its pages hold a value. */
async function openBook(page: Page, mode: "light" | "dark", story = "long-page") {
  await page.goto(
    `${origin}/iframe.html?id=examples-application-brand-book--${story}&viewMode=story&globals=mode:${mode};locale:th`,
  );
  await expect(page.locator("[data-book-page]")).toHaveCount(31);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((image) => image.decode()));
  });
  // Counted on the page, so a longer book does not go stale here.
  return page.locator("[data-book-item]:not([data-book-unprinted])").count();
}

/** The sheets of a PDF Chromium wrote: its page objects, and the box of each in points. */
function sheetsOf(pdf: Buffer) {
  const text = pdf.toString("latin1");
  return {
    count: (text.match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length,
    boxes: [...text.matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)].map((box) => [
      Math.round(Number(box[1])),
      Math.round(Number(box[2])),
    ]),
  };
}

/** 1280 by 800 px in points. */
const SHEET = [960, 600];

async function expectSheets(page: Page, count: number) {
  const sheets = sheetsOf(await page.pdf({ preferCSSPageSize: true }));
  expect(sheets.count).toBe(count);
  expect(sheets.boxes.length).toBeGreaterThan(0);
  for (const box of sheets.boxes) expect(box).toEqual(SHEET);
}

for (const [name, width, mode] of [
  ["the long page", 1280, "light"],
  ["a 390 px window", 390, "light"],
  ["dark mode", 1280, "dark"],
] as const) {
  test(`${name} prints one sheet of 16 to 10 for each page`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ colorScheme: mode });
    const count = await openBook(page, mode);
    expect(count).toBe(31);
    await expectSheets(page, count);

    // What prints: the pages alone, in colour, with no band behind them.
    await page.emulateMedia({ media: "print", colorScheme: mode });
    await expect(page.locator("[data-book] :is(a, button)").filter({ visible: true })).toHaveCount(
      0,
    );
    await expect(page.locator(".ds-page-header")).toBeHidden();
    await expect(page.locator("[data-fixture-note]")).toBeHidden();
    await expect(page.locator("[data-page]")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(page.locator("[data-book-page]").first()).toHaveCSS("print-color-adjust", "exact");
  });
}

test("a page that asks is left out of the PDF", async ({ page }) => {
  const count = await openBook(page, "light", "print-leaves-out");
  expect(count).toBeGreaterThan(1);
  expect(count).toBeLessThan(31);
  await expectSheets(page, count);
});

test("the line about a chapter to check does not print", async ({ page }) => {
  const count = await openBook(page, "light", "out-of-date");
  await expect(page.locator("[data-book-check]")).toBeVisible();
  await expectSheets(page, count);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("[data-book-check]")).toBeHidden();
});

for (const [name, paper] of [
  ["Letter paper", { format: "Letter", landscape: true }],
  // Narrower than 720 px inside its margins.
  ["A4 paper with margins of 1 cm", { format: "A4", margin: { left: "1cm", right: "1cm" } }],
] as const) {
  test(`${name} and no page rule takes one page on each sheet`, async ({ page }) => {
    const count = await openBook(page, "light");
    expect(sheetsOf(await page.pdf(paper)).count).toBe(count);
  });
}

test("narrow paper takes the sheet form of each page, whole", async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 844 });
  await openBook(page, "light");
  await page.emulateMedia({ media: "print" });
  const heights = await page.locator("[data-book-page]").evaluateAll((pages) =>
    pages.flatMap((el) => {
      const box = el.getBoundingClientRect();
      return box.width === 0 ? [] : [Math.round((box.height / box.width) * 1280 * 10) / 10];
    }),
  );
  // Every page is 799.5 of its own units high: none is a column that the sheet would cut.
  expect([...new Set(heights)]).toEqual([799.5]);
});

test("the app's header does not print", async ({ page }) => {
  await page.goto("/business/11111111-1111-4111-8111-111111111111/guidebook");
  const header = page.locator("[data-page] > header");
  await expect(header).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(header).toBeHidden();
});
