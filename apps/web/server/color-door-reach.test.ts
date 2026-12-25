import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// ORV-368 SEC-5 for the colour door (ORV-363), the door of the brand words (ORV-376) and the door of
// the mood board (ORV-370): each pays
// for a model call without the claim that stops paying twice, so no client may reach it. A
// 'use server' file publishes what it exports, so it may not name a door's module at all. A client
// import of the module itself fails the build, through `server-only`. When ORV-374's
// `run-doors.test.ts` meets this branch, its list takes `color-door`, `verbal-door` and `mood-round`
// and this file goes.
//
// Blocked in a 'use server' file, a specifier that ends in `color-door`, `verbal-door` or
// `mood-round`: (a) a
// single-line import, (b) a multi-line import, (c) a side-effect import, (d) a dynamic `import()`,
// (e) an `export ... from`, the star form too. Nothing outside this list is claimed.

const DOORS = [
  ["color-door", "draftColors"],
  ["verbal-door", "draftVerbal"],
  ["mood-round", "drawMoodPictures"],
] as const;

const specifierOf = (door: string) =>
  new RegExp(`\\b(?:from|import)\\s*\\(?\\s*["'\`][^"'\`\\n]*${door}(?:\\.ts)?["'\`]`);

/** Whether the text carries the directive, on a file or on one function. */
const isUseServer = (text: string) => /^\s*(["'])use server\1;?/m.test(text);
const namesTheDoor = (text: string, door: string) =>
  isUseServer(text) && specifierOf(door).test(text);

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

const formsOf = (door: string, name: string): [string, string][] => {
  const from = `../../server/${door}`;
  return [
    ["(a) a single-line import", `import { ${name} } from "${from}";`],
    ["(b) a multi-line import", `import {\n  ${name},\n} from "${from}";`],
    ["(c) a side-effect import", `import "${from}";`],
    ["(d) a dynamic import", `const door = await import("${from}");`],
    ["(e) an export from", `export { ${name} } from "${from}";`],
    ["(e) a star export", `export * from "${from}";`],
  ];
};

describe.each(DOORS)("%s is no server action", (door, name) => {
  it.each(formsOf(door, name))("turns red on %s", (_form, text) => {
    expect(namesTheDoor(`"use server";\n${text}`, door)).toBe(true);
  });

  it("keeps every 'use server' file of apps/web off the door", () => {
    const actions = sourcesUnder(webRoot).filter((file) => isUseServer(readFileSync(file, "utf8")));
    expect(actions.map((file) => path.basename(file))).toContain("run-actions.ts");
    expect(actions.filter((file) => namesTheDoor(readFileSync(file, "utf8"), door))).toEqual([]);
  });

  it("is server-only and no server action itself", () => {
    const text = readFileSync(path.join(here, `${door}.ts`), "utf8");
    expect(text).toMatch(/^import "server-only";$/m);
    expect(isUseServer(text)).toBe(false);
  });
});
