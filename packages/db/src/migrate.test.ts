import { randomBytes } from "node:crypto";
import { readdirSync } from "node:fs";
import postgres from "postgres";
import { describe, expect, it } from "vitest";
import { MIGRATIONS, readJournal, runMigrations } from "./migrate.ts";
import { HAS_TEST_DATABASE, TEST_DATABASE_URL } from "./testing/database.ts";

// Hosted Postgres (Supabase) runs migrations as an owner that is not a superuser. The first run
// against staging failed because 0001 named SUPERUSER, which only a superuser may do. This test
// migrates a fresh database as an owner with the same attributes as Supabase's postgres role.
describe.runIf(HAS_TEST_DATABASE)("migrations as a hosted owner", () => {
  it("apply without superuser rights and leave row security on", async () => {
    if (!TEST_DATABASE_URL) throw new Error("TEST_DATABASE_URL is not set");
    const root = postgres(TEST_DATABASE_URL, { max: 1, onnotice: () => {} });
    const suffix = randomBytes(4).toString("hex");
    const owner = `hosted_owner_${suffix}`;
    const name = `orivilo_hosted_${suffix}`;
    try {
      // The owner creates orivilo_app itself on Supabase, so it holds admin rights on that role.
      await root.unsafe(`
        DO $$ BEGIN
          CREATE ROLE orivilo_app NOLOGIN;
        EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
      await root.unsafe(
        `create role ${owner} login createdb createrole bypassrls nosuperuser password 'hosted'`,
      );
      await root.unsafe(`grant orivilo_app to ${owner} with admin option`);
      await root.unsafe(`create database ${name} owner ${owner}`);
      const u = new URL(TEST_DATABASE_URL);
      u.pathname = `/${name}`;
      const asRoot = postgres(u.toString(), { max: 1, onnotice: () => {} });
      await asRoot.unsafe(`alter schema public owner to ${owner}`);
      await asRoot.end();
      u.username = owner;
      u.password = "hosted";

      await expect(runMigrations(u.toString())).resolves.toBeUndefined();

      const db = postgres(u.toString(), { max: 1, onnotice: () => {} });
      const open = await db`select tablename from pg_tables
        where schemaname = 'public' and not rowsecurity`;
      await db.end();
      expect(open).toEqual([]);
    } finally {
      await root.unsafe(`drop database if exists ${name} with (force)`);
      await root.unsafe(`drop role if exists ${owner}`);
      await root.end();
    }
  }, 60_000);
});

// ORV-382 tech notes section 2: the migrator runs an entry only when its `when` is later than the
// newest one applied, and says nothing of the entries it skips. So the run checks them itself, and
// the journal is read here before it can meet a database.
describe.runIf(HAS_TEST_DATABASE)("a migration that is skipped", () => {
  it("fails the run and is named", async () => {
    if (!TEST_DATABASE_URL) throw new Error("TEST_DATABASE_URL is not set");
    const root = postgres(TEST_DATABASE_URL, { max: 1, onnotice: () => {} });
    const name = `orivilo_skipped_${randomBytes(4).toString("hex")}`;
    const last = readJournal().at(-1);
    if (!last) throw new Error("the journal is empty");
    try {
      await root.unsafe(`create database ${name}`);
      const u = new URL(TEST_DATABASE_URL);
      u.pathname = `/${name}`;
      const db = postgres(u.toString(), { max: 1, onnotice: () => {} });
      // Every entry but the last is there, and one that was made later and merged first.
      await db.unsafe(`create schema drizzle;
        create table drizzle.__drizzle_migrations
          (id serial primary key, hash text not null, created_at bigint);`);
      for (const { when } of [...readJournal().slice(0, -1), { when: last.when + 1 }]) {
        await db`insert into drizzle.__drizzle_migrations (hash, created_at) values ('x', ${when})`;
      }
      await db.end();
      await expect(runMigrations(u.toString())).rejects.toThrow(
        `migrations were skipped: ${last.tag}`,
      );
    } finally {
      await root.unsafe(`drop database if exists ${name} with (force)`);
      await root.end();
    }
  }, 60_000);
});

describe("the journal of the migrations", () => {
  const entries = readJournal();

  it("counts without a gap, and each tag starts with its number", () => {
    expect(entries.map((entry) => entry.idx)).toEqual(entries.map((_, n) => n));
    for (const { idx, tag } of entries) {
      expect(tag).toMatch(new RegExp(`^${String(idx).padStart(4, "0")}_`));
    }
  });

  it("names every file, and each entry is later than the one before", () => {
    const files = readdirSync(MIGRATIONS).filter((file) => file.endsWith(".sql"));
    expect(files.sort()).toEqual(entries.map(({ tag }) => `${tag}.sql`));
    for (const [n, { tag, when }] of entries.entries()) {
      expect(when, tag).toBeGreaterThan(entries[n - 1]?.when ?? 0);
    }
  });
});
