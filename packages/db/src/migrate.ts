import { migrate } from "drizzle-orm/postgres-js/migrator";
import { readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createDb } from "./client.ts";
import { requireEnv } from "./env.ts";

export const MIGRATIONS = fileURLToPath(new URL("../migrations", import.meta.url));

/**
 * The migrator runs only what is later than the newest row it has, so a migration that a database
 * passed by is skipped with no error. Throws with the tags of the journal that have no row.
 */
async function checkAllApplied(db: ReturnType<typeof createDb>) {
  const { entries } = JSON.parse(
    readFileSync(path.join(MIGRATIONS, "meta/_journal.json"), "utf8"),
  ) as { entries: { when: number; tag: string }[] };
  const rows = await db.$client<{ created_at: string }[]>`
    select created_at from drizzle.__drizzle_migrations`;
  const applied = new Set(rows.map((row) => Number(row.created_at)));
  const missing = entries.filter((entry) => !applied.has(entry.when)).map((entry) => entry.tag);
  if (missing.length > 0) throw new Error(`migrations not applied: ${missing.join(", ")}`);
}

/** Applies every migration as the owner role. Never run with the app's `DATABASE_URL`. */
export async function runMigrations(url: string) {
  const db = createDb(url);
  try {
    await migrate(db, { migrationsFolder: MIGRATIONS });
    await checkAllApplied(db);
  } finally {
    await db.$client.end();
  }
}

/**
 * True when `moduleUrl` is the script node was started with. Compares file paths, not strings:
 * `import.meta.url` is URL-encoded, so a repo path with a space (`My Work`) never matched the
 * raw `file://${argv[1]}` and the script exited without migrating (ORV-73). Node resolves symlinks
 * in `import.meta.url`, so argv is resolved the same way.
 */
export function isEntry(moduleUrl: string, argv1: string | undefined): boolean {
  if (argv1 === undefined) return false;
  const started = path.resolve(argv1);
  let real = started;
  try {
    real = realpathSync(started);
  } catch {
    // A path that does not exist on disk is compared as given.
  }
  return fileURLToPath(moduleUrl) === real;
}

if (isEntry(import.meta.url, process.argv[1])) {
  await runMigrations(requireEnv("MIGRATION_DATABASE_URL"));
  console.log("migrations applied");
}
