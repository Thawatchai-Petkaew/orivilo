// The recorded step of the sign-in stage's pictures (ORV-347 `signin-stage-1` clause 4, tech notes 9;
// ORV-350): the design system's static folder holds the ten WebP once, and the app serves a byte copy
// of them from its own origin at /orv-347/<file>. Run it by hand after the source folder changes:
//
//   node apps/web/scripts/copy-stage-pictures.mjs      (or: pnpm --filter @orivilo/web copy:stage-pictures)
//
// It reads only the repo's own static folder, never the brand book folder under .claude/ and never a
// run folder; it copies bytes and never re-encodes; it copies a closed list of ten names and only
// where the source is a regular file (a symlink, a folder or a stray `.webp` of another name is never
// served); it deletes any other entry in the app's folder (a maker record, an old picture) and
// nothing outside `public/orv-347`. `app/account/stage-pictures.test.ts` holds the result and the
// ten names against the source folder, so a name added there without one here turns it red.
import { copyFileSync, lstatSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";

/** The ten pictures the stage draws (the `file` of each `STAGE_SAMPLES` record, in the design system). */
const PICTURES = [
  "book-clearspace.webp",
  "book-construction.webp",
  "book-contrast.webp",
  "book-grounds.webp",
  "book-palette.webp",
  "book-type.webp",
  "use-badge.webp",
  "use-billboard.webp",
  "use-landing.webp",
  "use-phone.webp",
];

const web = path.resolve(import.meta.dirname, "..");
const source = path.resolve(web, "../../packages/design-system/.storybook/static/orv-347");
const target = path.join(web, "public/orv-347");

mkdirSync(target, { recursive: true });
for (const name of readdirSync(target)) {
  if (!PICTURES.includes(name)) rmSync(path.join(target, name), { recursive: true, force: true });
}

let copied = 0;
for (const name of PICTURES) {
  const from = path.join(source, name);
  if (!lstatSync(from, { throwIfNoEntry: false })?.isFile()) {
    console.error(`skipped ${name}: not a regular file in the source folder`);
    process.exitCode = 1;
    continue;
  }
  rmSync(path.join(target, name), { force: true });
  copyFileSync(from, path.join(target, name));
  copied += 1;
}

console.log(`copied ${copied} pictures to ${path.relative(process.cwd(), target)}`);
