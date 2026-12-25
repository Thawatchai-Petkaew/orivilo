import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// ORV-368 SEC-5: the run's four doors pay for a model call without the claim that stops paying
// twice, so no client may reach one. A 'use server' file publishes what it exports, so it may not
// name a door's module at all, nor the table of doors. A client import of a door module itself fails
// the build, through `server-only`.
//
// Blocked in a 'use server' file, a specifier that ends in `positioning-door`, `brand-door`,
// `color-door` or `logo-door`: (a) a single-line import, (b) a multi-line import, (c) a side-effect import, (d) a
// dynamic `import()`, (e) an `export ... from`, the star form too; and (f) the name `RUN_DOORS`.
// Nothing outside this list is claimed.

const DOOR_MODULES = ["positioning-door.ts", "brand-door.ts", "color-door.ts", "logo-door.ts"];
const DOOR_SPECIFIER =
  /\b(?:from|import)\s*\(?\s*["'`][^"'`\n]*(?:positioning|brand|color|logo)-door(?:\.ts)?["'`]/;

/** Whether the text carries the directive, on a file or on one function. */
const isUseServer = (text: string) => /^\s*(["'])use server\1;?/m.test(text);

function breaksDoorRule(text: string): string[] {
  if (!isUseServer(text)) return [];
  const found: string[] = [];
  if (DOOR_SPECIFIER.test(text)) found.push("names a door module");
  if (/\bRUN_DOORS\b/.test(text)) found.push("names the table of doors");
  return found;
}

const here = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(here, "..");
const SKIPPED = new Set(["node_modules", ".next", "dist", "coverage", "test-results"]);
function sourcesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return SKIPPED.has(name) ? [] : sourcesUnder(full);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : [];
  });
}

const FROM = "../../server/brand-door";
const FORMS: Record<string, [text: string, reason: string]> = {
  "(a) a single-line import": [`import { draftBrand } from "${FROM}";`, "names a door module"],
  "(b) a multi-line import": [
    `import {\n  drawLogoDrafts,\n} from "../../server/logo-door";`,
    "names a door module",
  ],
  "(c) a side-effect import": [`import "${FROM}";`, "names a door module"],
  "(d) a dynamic import": [
    `const door = await import("../../server/positioning-door");`,
    "names a door module",
  ],
  "(e) an export from": [`export { draftBrand } from "${FROM}";`, "names a door module"],
  "(e) a star export": [`export * from "${FROM}";`, "names a door module"],
  "the colour door": [
    `import { draftColors } from "../../server/color-door";`,
    "names a door module",
  ],
  "(f) the table of doors": [
    `export const draft = async (i: unknown) => RUN_DOORS.brand(i);`,
    "names the table of doors",
  ],
};

describe("the run's doors are no server action", () => {
  it.each(Object.entries(FORMS))("turns red on %s", (_form, [text, reason]) => {
    expect(breaksDoorRule(`"use server";\n${text}`)).toEqual([reason]);
  });

  it("keeps every 'use server' file of apps/web off the doors", () => {
    const files = sourcesUnder(webRoot);
    const actions = files.filter((file) => isUseServer(readFileSync(file, "utf8")));
    expect(actions.map((file) => path.basename(file))).toContain("run-actions.ts");
    expect(
      actions
        .map((file) => [path.relative(webRoot, file), breaksDoorRule(readFileSync(file, "utf8"))])
        .filter(([, broken]) => broken?.length),
    ).toEqual([]);
  });

  it.each(DOOR_MODULES)("%s is server-only and no server action", (name) => {
    const text = readFileSync(path.join(here, name), "utf8");
    expect(text).toMatch(/^import "server-only";$/m);
    expect(isUseServer(text)).toBe(false);
  });
});
