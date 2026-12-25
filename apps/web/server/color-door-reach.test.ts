import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// ORV-368 SEC-5 for the colour door (ORV-363): it pays for a model call without the claim that stops
// paying twice, so no client may reach it. A 'use server' file publishes what it exports, so it may
// not name the door's module at all. A client import of the module itself fails the build, through
// `server-only`. When ORV-374's `run-doors.test.ts` meets this branch, its list takes `color-door`
// and this file goes.
//
// Blocked in a 'use server' file, a specifier that ends in `color-door`: (a) a single-line import,
// (b) a multi-line import, (c) a side-effect import, (d) a dynamic `import()`, (e) an
// `export ... from`, the star form too. Nothing outside this list is claimed.

const DOOR_SPECIFIER = /\b(?:from|import)\s*\(?\s*["'`][^"'`\n]*color-door(?:\.ts)?["'`]/;

/** Whether the text carries the directive, on a file or on one function. */
const isUseServer = (text: string) => /^\s*(["'])use server\1;?/m.test(text);
const namesTheDoor = (text: string) => isUseServer(text) && DOOR_SPECIFIER.test(text);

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

const FROM = "../../server/color-door";
const FORMS: Record<string, string> = {
  "(a) a single-line import": `import { draftColors } from "${FROM}";`,
  "(b) a multi-line import": `import {\n  draftColors,\n} from "${FROM}";`,
  "(c) a side-effect import": `import "${FROM}";`,
  "(d) a dynamic import": `const door = await import("${FROM}");`,
  "(e) an export from": `export { draftColors } from "${FROM}";`,
  "(e) a star export": `export * from "${FROM}";`,
};

describe("the colour door is no server action", () => {
  it.each(Object.entries(FORMS))("turns red on %s", (_form, text) => {
    expect(namesTheDoor(`"use server";\n${text}`)).toBe(true);
  });

  it("keeps every 'use server' file of apps/web off the door", () => {
    const actions = sourcesUnder(webRoot).filter((file) => isUseServer(readFileSync(file, "utf8")));
    expect(actions.map((file) => path.basename(file))).toContain("run-actions.ts");
    expect(actions.filter((file) => namesTheDoor(readFileSync(file, "utf8")))).toEqual([]);
  });

  it("is server-only and no server action itself", () => {
    const text = readFileSync(path.join(here, "color-door.ts"), "utf8");
    expect(text).toMatch(/^import "server-only";$/m);
    expect(isUseServer(text)).toBe(false);
  });
});
