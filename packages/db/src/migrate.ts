import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createDb } from "./client.ts";
import { requireEnv } from "./env.ts";

export const MIGRATIONS = fileURLToPath(new URL("../migrations", import.meta.url));

/** The entries of the migrations' journal, in their order. */
export function readJournal(): readonly { idx: number; when: number; tag: string }[] {
  return JSON.parse(readFileSync(path.join(MIGRATIONS, "meta/_journal.json"), "utf8")).entries;
}

/**
 * Applies every migration as the owner role. Never run with the app's `DATABASE_URL`. The migrator
 * skips an entry that is older than the newest one applied and says nothing, so a migration made
 * early and merged late would never run: here that fails the run (ORV-382).
 */
export async function runMigrations(url: string) {
  const db = createDb(url);
  try {
    await migrate(db, { migrationsFolder: MIGRATIONS });
    const rows = await db.execute<{ created_at: string }>(
      sql`select created_at from drizzle.__drizzle_migrations`,
    );
    const applied = new Set(rows.map((row) => Number(row.created_at)));
    const skipped = readJournal().filter((entry) => !applied.has(entry.when));
    if (skipped.length > 0) {
      throw new Error(`migrations were skipped: ${skipped.map((entry) => entry.tag).join(", ")}`);
    }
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
