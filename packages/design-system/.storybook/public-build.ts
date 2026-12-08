/**
 * The public Storybook build (ORV-317 `knowledge-pages-public-1`, ORV-345).
 *
 * The build command of `vercel.json` sets `STORYBOOK_PUBLIC_BUILD=1`; the local Storybook, a plain
 * `pnpm build` and the test run set nothing. A setting whose name starts with `STORYBOOK_` reaches
 * the preview as `import.meta.env`, so `main.ts` (in node) and the stories (in the browser) read it
 * through the functions below and cannot disagree. Pure: each function takes the setting.
 */

/** The name of the setting; the build command of `vercel.json` writes the same name. */
export const PUBLIC_BUILD_SETTING = "STORYBOOK_PUBLIC_BUILD";

/** The base names of the stories files the public build leaves out: page 2 and page 3. */
export const PRIVATE_PAGES = ["knowledge-entries", "knowledge-node-map"] as const;

const EVERY_STORIES_FILE = "../src/**/*.stories.@(ts|tsx)";
const EVERY_STORIES_FILE_BUT_PRIVATE = `../src/**/!(${PRIVATE_PAGES.join("|")}).stories.@(ts|tsx)`;

/** Whether the setting asks for the public build: only the value `1` does. */
export const isPublicBuild = (setting: string | undefined): boolean => setting === "1";

/** The stories list of `main.ts`: every stories file, but in the public build not pages 2 and 3. */
export const storiesFor = (setting: string | undefined): string[] => [
  isPublicBuild(setting) ? EVERY_STORIES_FILE_BUT_PRIVATE : EVERY_STORIES_FILE,
];

/** Whether the build holds page 2: page 1 links its knowledge ids to page 2 only then. */
export const holdsPage2 = (setting: string | undefined): boolean => !isPublicBuild(setting);
