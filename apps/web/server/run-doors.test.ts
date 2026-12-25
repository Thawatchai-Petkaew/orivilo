import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { RUN_STEP_IDS, type RunStepId } from "@orivilo/intent-engine";
import { describe, expect, it } from "vitest";

// ORV-368 SEC-5: each door of the run pays for a model call without the claim that stops paying
// twice, so no client may reach one. A 'use server' file publishes what it exports, so it may not
// name a door's module at all, nor the table of doors. A client import of a door module itself fails
// the build, through `server-only`. The list below is closed, one door for each step of the run.
//
// Blocked in a 'use server' file, a specifier that ends in the name of one of the modules of `DOORS`:
// (a) a single-line import, (b) a multi-line import, (c) a side-effect import, (d) a dynamic
// `import()`, (e) an `export ... from`, the star form too; and (f) the name `RUN_DOORS`. Nothing
// outside this list is claimed.

const DOORS = {
  positioning: ["positioning-door", "draftPositioning"],
  brand: ["brand-door", "draftBrand"],
  verbal: ["verbal-door", "draftVerbal"],
  color: ["color-door", "draftColors"],
  logo: ["logo-door", "drawLogoDrafts"],
} satisfies Record<RunStepId, readonly [module: string, door: string]>;
const MODULES = Object.values(DOORS).map(([module]) => module);
const DOOR_SPECIFIER = new RegExp(
  `\\b(?:from|import)\\s*\\(?\\s*["'\`][^"'\`\\n]*(?:${MODULES.join("|")})(?:\\.ts)?["'\`]`,
);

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

const formsOf = ([module, door]: readonly [string, string]): [string, string][] => {
  const from = `../../server/${module}`;
  return [
    ["(a) a single-line import", `import { ${door} } from "${from}";`],
    ["(b) a multi-line import", `import {\n  ${door},\n} from "${from}";`],
    ["(c) a side-effect import", `import "${from}";`],
    ["(d) a dynamic import", `const m = await import("${from}");`],
    ["(e) an export from", `export { ${door} } from "${from}";`],
    ["(e) a star export", `export * from "${from}";`],
  ];
};

describe("the run's doors are no server action", () => {
  it("lists a door for each step, and the list is the run's own table", () => {
    expect(Object.keys(DOORS)).toEqual([...RUN_STEP_IDS]);
    const table = readFileSync(path.join(here, "run-step.ts"), "utf8");
    for (const [step, [module, door]] of Object.entries(DOORS)) {
      expect(table).toContain(`${step}: ${door},`);
      expect(table).toContain(`from "./${module}";`);
    }
  });

  it.each(Object.values(DOORS).flatMap(formsOf))("turns red on %s: %s", (_form, text) => {
    expect(breaksDoorRule(`"use server";\n${text}`)).toEqual(["names a door module"]);
  });

  it("turns red on (f) the table of doors", () => {
    const text = `export const draft = async (i: unknown) => RUN_DOORS.brand(i);`;
    expect(breaksDoorRule(`"use server";\n${text}`)).toEqual(["names the table of doors"]);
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

  it.each(MODULES)("%s is server-only and no server action", (name) => {
    const text = readFileSync(path.join(here, `${name}.ts`), "utf8");
    expect(text).toMatch(/^import "server-only";$/m);
    expect(isUseServer(text)).toBe(false);
  });
});
