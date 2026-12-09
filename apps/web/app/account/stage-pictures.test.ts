import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { stageLayout, stagePictures } from "@orivilo/design-system/examples";
import { describe, expect, it } from "vitest";

/**
 * The stage's pictures as the app serves them (ORV-347 `signin-stage-1` clause 4, row 10's served
 * half; ORV-350). The design system's static folder holds the ten WebP once; `apps/web/public/orv-347/`
 * is a byte copy made by `apps/web/scripts/copy-stage-pictures.mjs`. The guard fails on:
 *
 * 1. a picture missing from the app's folder;
 * 2. a file in the app's folder that is not one of the ten (a picture of another name, a maker record
 *    or any other file, a folder);
 * 3. a picture whose bytes differ from its source;
 * 4. a picture over 16384 bytes (W3);
 * 5. a window width whose pictures sum to more than 65536 bytes (W4);
 * 6. a `src` the stage would load that is not a root-relative path under `/orv-347/`: one that starts
 *    with `//`, with a scheme such as `http:` or `data:`, or without a leading slash;
 * 7. any entry of `apps/web/public` other than the folder `orv-347` (a source map, a maker record, a
 *    stray export, a second folder): Next serves every file there from the app's origin with no
 *    authorization check (ORV-350 security S1).
 *
 * The failure message of 1 to 3 names the script; the one of 7 does not, as the script deletes only inside `orv-347`. The widths are the design's four windows (at 1024 by 768 the whole stage, the ten files of the five pieces, spec v1.1), read through the
 * example's own `stageLayout` and `stagePictures`; the red samples below run the check on one state
 * of each form.
 */
const here = import.meta.dirname;
const SOURCE = path.resolve(here, "../../../../packages/design-system/.storybook/static/orv-347");
const PUBLIC = path.resolve(here, "../../public");
const SERVED = path.join(PUBLIC, "orv-347");
const FIX = "run `node apps/web/scripts/copy-stage-pictures.mjs`";
const PER_FILE = 16384;
const PER_WIDTH = 65536;
const WINDOWS = [
  { w: 1440, h: 900 },
  { w: 1280, h: 800 },
  { w: 1024, h: 768 },
  { w: 360, h: 800 },
] as const;

/** The files of a folder by name, with their bytes; a subfolder reads as `null`. */
function bytesOf(dir: string): Map<string, Buffer | null> {
  const files = new Map<string, Buffer | null>();
  for (const entry of readdirSync(dir, { withFileTypes: true }))
    files.set(entry.name, entry.isFile() ? readFileSync(path.join(dir, entry.name)) : null);
  return files;
}

interface State {
  /** The entries of `apps/web/public`, by name. */
  root: readonly string[];
  /** The source folder's pictures. */
  source: ReadonlyMap<string, Buffer | null>;
  /** The app's folder, every entry. */
  served: ReadonlyMap<string, Buffer | null>;
  /** The `src` of each picture the stage loads, per window. */
  loads: readonly (readonly string[])[];
}

const ROOT_RELATIVE = /^\/orv-347\/[a-z0-9-]+\.webp$/;

/** Every way the served copy can be wrong, as one line each. */
function findings({ root, source, served, loads }: State): string[] {
  const found: string[] = [];
  for (const entry of root)
    if (entry !== "orv-347")
      found.push(`${entry} is in apps/web/public, which the app serves whole; only orv-347 may be`);
  const names = [...source.keys()].filter((name) => name.endsWith(".webp"));
  for (const name of names)
    if (!served.has(name)) found.push(`${name} is missing from public/orv-347; ${FIX}`);
  for (const name of served.keys())
    if (!names.includes(name)) found.push(`${name} is not one of the pictures; ${FIX}`);
  for (const name of names) {
    const copy = served.get(name);
    if (copy && !copy.equals(source.get(name) ?? Buffer.alloc(0)))
      found.push(`${name} differs from its source; ${FIX}`);
    if (copy && copy.length > PER_FILE)
      found.push(`${name} is ${copy.length} bytes, over the bound of ${PER_FILE}`);
  }
  loads.forEach((srcs, at) => {
    let sum = 0;
    for (const src of srcs) {
      if (!ROOT_RELATIVE.test(src)) found.push(`window ${at}: ${src} is not a root-relative path`);
      sum += served.get(src.replace(/^\/orv-347\//, ""))?.length ?? 0;
    }
    if (sum > PER_WIDTH) found.push(`window ${at}: ${sum} bytes, over the bound of ${PER_WIDTH}`);
  });
  return found;
}

describe("the app's copy of the stage's pictures", () => {
  const root = readdirSync(PUBLIC);
  const source = bytesOf(SOURCE);
  const served = bytesOf(SERVED);
  const loads = WINDOWS.map((size) => stagePictures(stageLayout(size)).map((p) => p.file));

  it("holds exactly the ten pictures of the source folder, byte for byte, within the bounds", () => {
    expect([...source.keys()].filter((name) => name.endsWith(".webp"))).toHaveLength(10);
    expect(findings({ root, source, served, loads })).toEqual([]);
  });

  it("reads the widths of the design: ten, ten, ten and four pictures", () => {
    expect(loads.map((srcs) => srcs.length)).toEqual([10, 10, 10, 4]);
  });

  // One red sample for each form the guard blocks, built from the real state.
  const names = [...source.keys()].filter((name) => name.endsWith(".webp"));
  const first = names[0] ?? "";
  const copy = (change: (map: Map<string, Buffer | null>) => void) => {
    const map = new Map(served);
    change(map);
    return { root, source, served: map, loads };
  };
  it.each([
    ["a missing picture", copy((m) => m.delete(first)), "is missing"],
    [
      "a maker record",
      copy((m) => m.set("use-billboard.maker.md", Buffer.from("x"))),
      "is not one of the pictures",
    ],
    [
      "a picture of another name",
      copy((m) => m.set("extra.webp", Buffer.from("x"))),
      "is not one of the pictures",
    ],
    ["a folder", copy((m) => m.set("old", null)), "is not one of the pictures"],
    [
      "a source map beside the folder in public",
      { ...copy(() => undefined), root: [...root, "stage.js.map"] },
      "stage.js.map is in apps/web/public",
    ],
    [
      "a second folder in public",
      { ...copy(() => undefined), root: [...root, "orv-274"] },
      "orv-274 is in apps/web/public",
    ],
    [
      "a picture that differs by one byte",
      copy((m) =>
        m.set(first, Buffer.concat([served.get(first) ?? Buffer.alloc(0), Buffer.from("x")])),
      ),
      "differs from its source",
    ],
    [
      "a picture over the per-file bound",
      (() => {
        const big = Buffer.alloc(PER_FILE + 1);
        return {
          root,
          source: new Map(source).set(first, big),
          served: new Map(served).set(first, big),
          loads,
        };
      })(),
      `over the bound of ${PER_FILE}`,
    ],
    [
      "a width over the per-width bound",
      (() => {
        const big = Buffer.alloc(PER_FILE);
        const both = (map: ReadonlyMap<string, Buffer | null>) => {
          const next = new Map(map);
          for (const name of names) next.set(name, big);
          return next;
        };
        return { root, source: both(source), served: both(served), loads };
      })(),
      `over the bound of ${PER_WIDTH}`,
    ],
  ] as const)("is red for %s", (_form, state, message) => {
    expect(findings(state).join("\n")).toContain(message);
  });

  // The edge of each bound: 16384 bytes a file and 65536 a width pass, one byte more fails.
  it("holds a file of 16384 bytes and a width of 65536, and fails one byte over each", () => {
    const four = names.slice(0, 4);
    // The source and the copy are the same bytes, so only the bounds speak.
    const sized = (sizes: readonly number[]) => {
      const map = new Map(served);
      four.forEach((name, i) => map.set(name, Buffer.alloc(sizes[i] ?? 0)));
      return findings({
        root,
        source: map,
        served: map,
        loads: [four.map((name) => `/orv-347/${name}`)],
      }).join("\n");
    };
    const edge = sized([16384, 16384, 16384, 16384]);
    expect(edge).not.toContain(`over the bound of ${PER_FILE}`);
    expect(edge).not.toContain(`over the bound of ${PER_WIDTH}`);
    const past = sized([16384, 16384, 16384, 16385]);
    expect(past).toContain(`over the bound of ${PER_FILE}`);
    expect(past).toContain(`over the bound of ${PER_WIDTH}`);
  });

  it.each([
    ["two slashes", "//cdn.example/orv-347/use-badge.webp"],
    ["a scheme", "http://example.com/orv-347/use-badge.webp"],
    ["a data address", "data:image/webp;base64,AAAA"],
    ["no leading slash", "orv-347/use-badge.webp"],
    ["another folder", "/orv-274/use-badge.webp"],
  ])("is red for a src with %s", (_form, src) => {
    expect(findings({ root, source, served, loads: [[src]] }).join("\n")).toContain(
      "is not a root-relative path",
    );
  });
});
