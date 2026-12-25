import { type Db } from "@orivilo/db/client";
import { eq, member, organization, requireEnv } from "@orivilo/db";
import * as schema from "@orivilo/db";
import { betterAuth, type BetterAuthPlugin } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { oAuthProxy, organization as organizationPlugin } from "better-auth/plugins";
import { logBetterAuth } from "./log.ts";
import { pickBaseURL } from "./configured-address.ts";
import { createRateLimiter, type RateLimitDeps } from "./rate-limit.ts";
import { randomUUID } from "node:crypto";

export interface AuthSettings {
  db: Db;
  secret: string;
  baseURL: string;
  /** The production origin; a preview's Google sign-in goes through it and back (oAuthProxy). */
  productionURL?: string | undefined;
  google: { clientId: string; clientSecret: string };
  /** Extra plugins, for tests only (`testUtils`). */
  plugins?: BetterAuthPlugin[];
  /** Clock, pruning and timeout for the limiter; tests only. */
  rateLimit?: Omit<RateLimitDeps, "db">;
}

const slugOf = (id: string) => `ws-${id.slice(0, 12).toLowerCase()}`;

/**
 * Better Auth for ORIVILO (ADR 0002, spec ORV-38): Google sign-in only, workspaces through the
 * organization plugin. The first sign-in creates the person's own workspace with them as owner,
 * and every new session starts in a workspace they belong to.
 */
export function createAuth(settings: AuthSettings) {
  const { db } = settings;
  const limiter = createRateLimiter({ db, ...settings.rateLimit });
  return betterAuth({
    secret: settings.secret,
    baseURL: settings.baseURL,
    database: drizzleAdapter(db, { provider: "pg", schema }),
    emailAndPassword: { enabled: false },
    socialProviders: { google: settings.google },
    // Always the shared store: Better Auth's memory map counts per instance (ORV-112, ADR 0015).
    rateLimit: { enabled: true, customStorage: limiter.betterAuthStorage(settings.secret) },
    // Every failure of the Google callback, and Better Auth's own `/error` endpoint, lands on the
    // sign-in page, which says the sign-in did not finish (ORV-286 `signin-failure-1`). Without
    // it a production build sends the person to `/?error=<code>` and the home page says nothing.
    onAPIError: { errorURL: "/account" },
    // Better Auth's own lines go through the JSON logger, with no argument (ORV-288 `ba-log-1`).
    // Its default writes the raw request values it was given, such as the provider's `error`.
    // No `level` key: any level turns on the router's own raw `console.error` for every API error,
    // and `logBetterAuth` already drops what is below `warn`.
    logger: { log: logBetterAuth },
    advanced: { ipAddress: { ipAddressHeaders: ["x-forwarded-for"] } },
    plugins: [
      // Nothing deletes a workspace yet. The library would take its rows and leave the files they
      // name in storage, so its own way is closed (ORV-383 tech notes section 11): it answers 404.
      organizationPlugin({ disableOrganizationDeletion: true }),
      // `currentURL` is this app's own origin. Without it the proxy takes Vercel's per-deployment
      // URL (sign-in runs in a server action, so there is no request to read the origin from),
      // and production sends the person back to orivilo-<hash>.vercel.app after signing in.
      oAuthProxy({
        currentURL: settings.baseURL,
        ...(settings.productionURL ? { productionURL: settings.productionURL } : {}),
      }),
      ...(settings.plugins ?? []),
    ],
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            const id = randomUUID();
            const now = new Date();
            await db.transaction(async (tx) => {
              await tx
                .insert(organization)
                .values({ id, name: user.name || user.email, slug: slugOf(id), createdAt: now });
              await tx.insert(member).values({
                id: randomUUID(),
                organizationId: id,
                userId: user.id,
                role: "owner",
                createdAt: now,
              });
            });
          },
        },
      },
      session: {
        create: {
          before: async (session) => {
            const [first] = await db
              .select({ id: member.organizationId })
              .from(member)
              .where(eq(member.userId, session.userId))
              .orderBy(member.createdAt)
              .limit(1);
            return { data: { ...session, activeOrganizationId: first?.id ?? null } };
          },
        },
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;

/** Settings from the environment; names a missing variable, never prints a value. */
export function settingsFromEnv(db: Db, env: Record<string, string | undefined> = process.env) {
  // Which origin signs in is decided in `configured-address.ts`, which the request proxy also reads.
  const baseURL = pickBaseURL(env) || requireEnv("BETTER_AUTH_URL", env);
  const production =
    env["VERCEL_PROJECT_PRODUCTION_URL"] && `https://${env["VERCEL_PROJECT_PRODUCTION_URL"]}`;
  return {
    db,
    secret: requireEnv("BETTER_AUTH_SECRET", env),
    baseURL,
    productionURL: production || env["BETTER_AUTH_URL"],
    google: {
      clientId: requireEnv("GOOGLE_CLIENT_ID", env),
      clientSecret: requireEnv("GOOGLE_CLIENT_SECRET", env),
    },
  } satisfies AuthSettings;
}
