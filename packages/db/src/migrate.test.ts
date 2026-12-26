import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { describe, expect, it } from "vitest";
import { MIGRATIONS, runMigrations } from "./migrate.ts";
import { createTestDatabase, HAS_TEST_DATABASE, TEST_DATABASE_URL } from "./testing/database.ts";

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

// The migrator runs only what is later than the newest row it has, and says nothing of the rest
// (ORV-382 tech notes section 2). Every test database starts empty, so only this one can skip.
describe.runIf(HAS_TEST_DATABASE)("a migration the migrator skips", () => {
  it("fails the run and names each missing tag, and nothing else", async () => {
    const { entries } = JSON.parse(readFileSync(`${MIGRATIONS}/meta/_journal.json`, "utf8")) as {
      entries: { when: number; tag: string }[];
    };
    const [middle, last] = [entries[1], entries.at(-1)];
    if (!TEST_DATABASE_URL || !middle || !last) throw new Error("no database or no journal");
    const t = await createTestDatabase();
    try {
      const url = new URL(TEST_DATABASE_URL);
      url.pathname = new URL(t.appUrl).pathname;
      await expect(runMigrations(url.toString())).resolves.toBeUndefined();
      await t.admin.$client`delete from drizzle.__drizzle_migrations
        where created_at in (${middle.when}, ${last.when})`;
      // Another branch's migration, later than the whole journal.
      await t.admin.$client`insert into drizzle.__drizzle_migrations (hash, created_at)
        values ('later', ${last.when + 1})`;

      await expect(runMigrations(url.toString())).rejects.toHaveProperty(
        "message",
        `migrations not applied: ${middle.tag}, ${last.tag}`,
      );
    } finally {
      await t.drop();
    }
  }, 60_000);
});
