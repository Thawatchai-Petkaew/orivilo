// The recorded step of the sign-in stage's pictures (ORV-347 `signin-stage-1` clause 4, tech notes 9;
// ORV-350): the design system's static folder holds the ten WebP once, and the app serves a byte copy
// of them from its own origin at /orv-347/<file>. Run it by hand after the source folder changes:
//
//   node apps/web/scripts/copy-stage-pictures.mjs      (or: pnpm --filter @orivilo/web copy:stage-pictures)
//
// It reads only the repo's own static folder, never the brand book folder under .claude/ and never a
// run folder; it copies bytes and never re-encodes; it deletes any other file in the app's folder
// (a maker record, an old picture). `app/account/stage-pictures.test.ts` holds the result.
import { copyFileSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";

const web = path.resolve(import.meta.dirname, "..");
const source = path.resolve(web, "../../packages/design-system/.storybook/static/orv-347");
const target = path.join(web, "public/orv-347");

const pictures = readdirSync(source)
  .filter((name) => name.endsWith(".webp"))
  .sort();

mkdirSync(target, { recursive: true });
for (const name of readdirSync(target)) {
  if (!pictures.includes(name)) rmSync(path.join(target, name), { recursive: true, force: true });
}
for (const name of pictures) copyFileSync(path.join(source, name), path.join(target, name));

console.log(`copied ${pictures.length} pictures to ${path.relative(process.cwd(), target)}`);
