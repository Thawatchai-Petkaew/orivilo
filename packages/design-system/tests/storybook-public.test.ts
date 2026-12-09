/**
 * The public Storybook build leaves out pages 2 and 3 of the knowledge pages and page 1 links to
 * page 2 only outside it (ORV-317 row 23 part (a), `knowledge-pages-public-1`).
 *
 * The stories list is read the way Storybook reads it: through its own `normalizeStories`, so a
 * glob form Storybook's indexer does not honour fails here and not only in a build. The files are
 * every `*.stories.ts` and `*.stories.tsx` under `src`, read from the disk, so a stories file added
 * later is judged without the test changing. Part (b) of the row, the two real builds, is run by
 * hand and by the qa walk (`docs/context/previews.md`).
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { normalizeStories, normalizeStoryPath } from "storybook/internal/common";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  holdsPage2,
  isPublicBuild,
  PRIVATE_PAGES,
  PUBLIC_BUILD_SETTING,
  storiesFor,
} from "../.storybook/public-build.ts";

const root = path.join(import.meta.dirname, "..");
const configDir = path.join(root, ".storybook");

const storiesFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((dirent) => {
    const full = path.join(dir, dirent.name);
    if (dirent.isDirectory()) return storiesFiles(full);
    return /\.stories\.(ts|tsx)$/.test(dirent.name) ? [full] : [];
  });

const FILES = storiesFiles(path.join(root, "src"));
const PAGE_2 = "knowledge-entries.stories.tsx";
const PAGE_3 = "knowledge-node-map.stories.tsx";
const PAGE_1 = "knowledge-palettes.stories.tsx";

/** The files a stories list picks, by the matcher Storybook builds from it. */
const picked = (list: string[]): string[] => {
  const specifiers = normalizeStories(list, { configDir, workingDir: root });
  return FILES.filter((file) =>
    specifiers.some((specifier) =>
      specifier.importPathMatcher.test(normalizeStoryPath(path.relative(root, file))),
    ),
  );
};

describe("the public build leaves out pages 2 and 3, and page 1 links to page 2 only outside it", () => {
  it("finds the three knowledge pages and many other stories files on the disk", () => {
    const names = FILES.map((file) => path.basename(file));
    expect(names).toEqual(expect.arrayContaining([PAGE_1, PAGE_2, PAGE_3]));
    expect(FILES.length).toBeGreaterThan(PRIVATE_PAGES.length + 1);
    expect(PRIVATE_PAGES).toEqual(["knowledge-entries", "knowledge-node-map"]);
  });

  it("without the setting the list picks every stories file", () => {
    expect(picked(storiesFor(undefined)).sort()).toEqual([...FILES].sort());
  });

  it("with the setting the list picks every stories file but page 2's and page 3's", () => {
    const left = FILES.filter((file) => [PAGE_2, PAGE_3].includes(path.basename(file)));
    expect(left).toHaveLength(PRIVATE_PAGES.length);
    expect(picked(storiesFor("1")).sort()).toEqual(
      FILES.filter((file) => !left.includes(file)).sort(),
    );
  });

  it("only the value 1 asks for the public build", () => {
    expect(isPublicBuild("1")).toBe(true);
    for (const other of [undefined, "", "0", "true", "yes", "11", " 1"]) {
      expect(isPublicBuild(other), String(other)).toBe(false);
      expect(storiesFor(other), String(other)).toEqual(storiesFor(undefined));
    }
  });

  it("page 1 gets the link to page 2 only without the setting", () => {
    expect(holdsPage2(undefined)).toBe(true);
    expect(holdsPage2("0")).toBe(true);
    expect(holdsPage2("1")).toBe(false);
  });

  describe("main.ts and vercel.json use the setting", () => {
    afterEach(() => {
      vi.unstubAllEnvs();
      vi.resetModules();
    });

    const mainStories = async () => {
      vi.resetModules();
      const { default: config } = await import("../.storybook/main.ts");
      return config.stories;
    };

    it("main.ts reads the stories list from the environment", async () => {
      vi.stubEnv(PUBLIC_BUILD_SETTING, "");
      expect(await mainStories()).toEqual(storiesFor(undefined));
      vi.stubEnv(PUBLIC_BUILD_SETTING, "1");
      expect(await mainStories()).toEqual(storiesFor("1"));
    });

    // Row 19's public clause: page 1's stories read the setting through the selection module's own
    // constant and function. A second typed key in the stories, or a function that answers the other
    // way, leaves every unit test of the pure functions green and ships links to a page 2 the public
    // build does not hold.
    const page1Link = async () => {
      vi.resetModules();
      const { default: meta } = await import("../src/examples/knowledge-palettes.stories.tsx");
      return meta.args?.link;
    };

    it("page 1's stories give the view no link with the public setting, and the link without it", async () => {
      vi.stubEnv(PUBLIC_BUILD_SETTING, "1");
      expect(await page1Link()).toBeUndefined();
      vi.stubEnv(PUBLIC_BUILD_SETTING, "");
      const link = await page1Link();
      expect(link).toBeTypeOf("function");
      expect(link?.("color.action-is-functional")).toContain(
        "args=entry:color_action-is-functional",
      );
      // Two imports of the stories file (react, the test helpers, the page's code): 0.5 s alone and
      // over 5 s in the full parallel run, which hit the 5 s default (a ratio near 10); 60 s is
      // the timeout of the storybook project.
    }, 60_000);

    it("the build command of vercel.json sets the setting", () => {
      const vercel = JSON.parse(readFileSync(path.join(root, "vercel.json"), "utf8")) as {
        buildCommand: string;
      };
      expect(vercel.buildCommand).toBe(`${PUBLIC_BUILD_SETTING}=1 pnpm build`);
    });
  });
});
