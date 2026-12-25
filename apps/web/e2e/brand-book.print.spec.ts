import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";

/**
 * ORV-361 design section 11, row 4: the Brand Book prints 12 sheets, one page on each, from the
 * long page, from a 390 px window and in dark mode. Only Chromium prints to a file, so only it is
 * proven.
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

async function openBook(page: Page, mode: "light" | "dark") {
  await page.goto(
    `${origin}/iframe.html?id=examples-application-brand-book--long-page&viewMode=story&globals=mode:${mode};locale:th`,
  );
  await expect(page.locator("[data-book-page]")).toHaveCount(12);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((image) => image.decode()));
  });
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

/** A4 landscape in points, as Chromium rounds it. */
const A4 = [842, 595];

for (const [name, width, mode] of [
  ["the long page", 1280, "light"],
  ["a 390 px window", 390, "light"],
  ["dark mode", 1280, "dark"],
] as const) {
  test(`${name} prints 12 sheets of A4 landscape`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ colorScheme: mode });
    await openBook(page, mode);
    const pdf = await page.pdf({ preferCSSPageSize: true });
    const sheets = sheetsOf(pdf);
    expect(sheets.count).toBe(12);
    for (const box of sheets.boxes) {
      expect(Math.abs((box[0] ?? 0) - (A4[0] ?? 0))).toBeLessThanOrEqual(1);
      expect(Math.abs((box[1] ?? 0) - (A4[1] ?? 0))).toBeLessThanOrEqual(1);
    }

    // What prints: the pages alone, in colour, with no band behind them.
    await page.emulateMedia({ media: "print", colorScheme: mode });
    await expect(page.locator("[data-book] :is(a, button)").filter({ visible: true })).toHaveCount(
      0,
    );
    await expect(page.locator(".ds-page-header")).toBeHidden();
    await expect(page.locator("[data-fixture-note]")).toBeHidden();
    await expect(page.locator("[data-page]")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  });
}

test("a printer with other paper and no page rule still takes one page on each sheet", async ({
  page,
}) => {
  await openBook(page, "light");
  const pdf = await page.pdf({ format: "Letter", landscape: true });
  expect(sheetsOf(pdf).count).toBe(12);
});

test("the app's header does not print", async ({ page }) => {
  await page.goto("/business/11111111-1111-4111-8111-111111111111/guidebook");
  const header = page.locator("[data-page] > header");
  await expect(header).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(header).toBeHidden();
});
