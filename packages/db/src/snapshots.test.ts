import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import * as schema from "./schema/index.ts";

// drizzle-kit writes the next migration as the difference between the newest snapshot and the schema,
// and never reads the database. A snapshot made before an earlier migration was amended (ORV-363, a
// merge) repeats that migration's statements, which then fail on a database that has them.
const kit = createRequire(import.meta.url)("drizzle-kit/api") as typeof import("drizzle-kit/api");

type Snapshot = Parameters<typeof kit.generateMigration>[0];
type Entry = { idx: number; when: number; tag: string };

const meta = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`../migrations/meta/${name}`, import.meta.url), "utf8"));
const { entries } = meta("_journal.json") as { entries: Entry[] };
const snapshots = entries.map(
  ({ idx }) => meta(`${String(idx).padStart(4, "0")}_snapshot.json`) as Snapshot,
);

describe("the migration snapshots", () => {
  it("chain each one to the one before it", () => {
    expect(snapshots.slice(1).map((s) => s.prevId)).toEqual(
      snapshots.slice(0, -1).map((s) => s.id),
    );
  });

  it("are numbered without a gap, and each tag starts with its number", () => {
    expect(entries.map(({ idx }) => idx)).toEqual(entries.map((_, at) => at));
    const unnamed = entries.filter(
      ({ idx, tag }) => !tag.startsWith(`${String(idx).padStart(4, "0")}_`),
    );
    expect(unnamed).toEqual([]);
  });

  // The migrator runs only what is later than the newest entry it has applied.
  it("are applied in the order of their numbers", () => {
    const times = entries.map((entry) => entry.when);
    expect(times).toEqual([...new Set(times)].sort((a, b) => a - b));
  });

  it("leave drizzle-kit no schema change to write", async () => {
    const newest = snapshots.at(-1) as Snapshot;
    expect(await kit.generateMigration(newest, kit.generateDrizzleJson(schema))).toEqual([]);
  });
});
