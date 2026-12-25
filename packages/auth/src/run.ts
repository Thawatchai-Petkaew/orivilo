import { randomUUID } from "node:crypto";
import { and, businessIntake, businessRunEvent, desc, eq, project, sql } from "@orivilo/db";
import type { Tx } from "@orivilo/db/client";
import {
  RUN_CLAIM_LIVE_MS,
  RUN_OUTCOMES,
  RUN_STEP_IDS,
  type RunEvent,
  type RunStepId,
} from "@orivilo/intent-engine";
import { z } from "zod";
import { type AccessDeps, withWorkspace } from "./access.ts";
import { BusinessError } from "./business.ts";

/**
 * The events of the run after the form (ORV-368 tech notes section 4), every call through the one
 * door (ADR 0002). An event is one inserted `business_run_event` row of an intake; a row is never
 * changed, and the run's state is worked out from the rows by `run-steps-1`. A run belongs to one
 * set of answers, so a claim and a switch read the project's newest intake only. A claim guards
 * against paying twice and nothing else: the door of a step checks session, limit, cap and
 * preconditions again. Ids and closed words only; nothing here reaches a log line.
 */

const eventSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("started"), steps: z.array(z.string()), at: z.number() }),
  z.object({ kind: z.literal("stopped"), at: z.number() }),
  z.object({
    kind: z.literal("claimed"),
    id: z.string(),
    step: z.string(),
    by: z.enum(["run", "person"]),
    at: z.number(),
  }),
  z.object({
    kind: z.literal("ended"),
    claimId: z.string(),
    outcome: z.enum(RUN_OUTCOMES),
    retryAt: z.number().nullable(),
    at: z.number(),
  }),
]);

const id = z.string().min(1).max(100);
const claimInput = z
  .object({
    projectId: id,
    step: z.enum(RUN_STEP_IDS),
    by: z.enum(["run", "person"]),
    /** How many events the view the caller claims on had; another number now is `not-now`. */
    seen: z.number().int().nonnegative().optional(),
  })
  .strict();
const endInput = z
  .object({
    projectId: id,
    claimId: id,
    outcome: z.enum(RUN_OUTCOMES),
    /** Milliseconds since the epoch. */
    retryAt: z.number().int().positive().nullable(),
  })
  .strict()
  .refine((end) => end.retryAt === null || end.outcome === "ai-rate-limited");
const setInput = z
  .object({
    projectId: id,
    to: z.enum(["on", "stopped"]),
    /** With `on` only: the steps whose cost the person was shown now, added to their consent. */
    add: z.array(z.enum(RUN_STEP_IDS)).optional(),
    /** With `add`: how many events the view that offered them had; another number now is `not-now`. */
    seen: z.number().int().nonnegative().optional(),
  })
  .strict()
  .refine((set) => (set.add === undefined && set.seen === undefined) || set.to === "on");
const readInput = z.object({ projectId: id }).strict();

const parsed = <T extends z.ZodType>(schema: T, raw: unknown): z.output<T> => {
  const checked = schema.safeParse(raw);
  if (!checked.success) throw new BusinessError("invalid-input");
  return checked.data;
};

/**
 * The events that decide the run of an intake of the workspace, oldest first, how many it has in
 * all, and the database's time: the clock that stamped them, so a claim's age holds whatever the
 * server's clock says. What is read does not grow with the events (review SEC-1): the newest switch
 * and the newest `started`, for each step the run's own claim and the newest two claims, their ends,
 * and the count. The newest rows are found by the table's partial indexes (review SEC-4). The count
 * is read first, so an event that lands during the read is at most one the page reads again for
 * (review S6). Must run inside `withWorkspace`. A row changed outside the app fails as
 * `invalid-stored`.
 */
export async function readRun(
  tx: Tx,
  workspaceId: string,
  intakeId: string,
): Promise<{ events: RunEvent[]; count: number; now: number }> {
  const ofIntake = and(
    eq(businessRunEvent.intakeId, intakeId),
    eq(businessRunEvent.workspaceId, workspaceId),
  );
  const [totals] = await tx
    .select({
      count: sql<number>`count(*)::int`,
      now: sql<number>`(extract(epoch from clock_timestamp()) * 1000)::float8`,
    })
    .from(businessRunEvent)
    .where(ofIntake);
  if (!totals) throw new BusinessError("invalid-stored");
  const newest = (rows: number, ...which: Parameters<typeof and>) =>
    tx
      .select()
      .from(businessRunEvent)
      .where(and(ofIntake, ...which))
      .orderBy(desc(businessRunEvent.createdAt), desc(businessRunEvent.id))
      .limit(rows);
  const claimOf = (step: RunStepId) => [
    eq(businessRunEvent.kind, "claimed"),
    eq(businessRunEvent.step, step),
  ];
  const found = (
    await Promise.all([
      newest(1, sql`${businessRunEvent.kind} in ('started', 'stopped')`),
      newest(1, eq(businessRunEvent.kind, "started")),
      ...RUN_STEP_IDS.flatMap((step) => [
        // Two: while a person tries a step again, the claim before theirs still says it failed.
        newest(2, ...claimOf(step)),
        newest(1, ...claimOf(step), eq(businessRunEvent.by, "run")),
      ]),
    ])
  ).flat();
  const claimIds = found.filter((row) => row.kind === "claimed").map((row) => row.id);
  const ends =
    claimIds.length === 0
      ? []
      : await tx
          .select()
          .from(businessRunEvent)
          .where(
            and(
              ofIntake,
              eq(businessRunEvent.kind, "ended"),
              // An array in `sql` is written as a list of parameters.
              sql`${businessRunEvent.claimId} in ${claimIds}`,
            ),
          );
  // One row may answer two of the questions.
  const rows = [...new Map([...found, ...ends].map((row) => [row.id, row])).values()].sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id),
  );
  const events = rows.map((row) => {
    const event = eventSchema.safeParse({
      ...row,
      retryAt: row.retryAt?.getTime() ?? null,
      at: row.createdAt.getTime(),
    });
    if (!event.success) throw new BusinessError("invalid-stored");
    return event.data;
  });
  return { events, count: totals.count, now: Math.floor(totals.now) };
}

/**
 * The run's `started` event with the steps whose cost the person was shown: every step, for a new
 * project. It is written in the caller's transaction, so `create` saves it with the project.
 */
export async function insertStarted(
  tx: Tx,
  at: { workspaceId: string; intakeId: string; userId: string },
  steps: readonly string[] = RUN_STEP_IDS,
): Promise<void> {
  await tx.insert(businessRunEvent).values({
    id: randomUUID(),
    workspaceId: at.workspaceId,
    intakeId: at.intakeId,
    kind: "started",
    steps: [...steps],
    createdBy: at.userId,
  });
}

/**
 * The id of the project's newest intake. One `not-found` for another workspace's project, an unknown
 * id and a project with no intake.
 */
async function newestIntake(tx: Tx, workspaceId: string, projectId: string): Promise<string> {
  const [intake] = await tx
    .select({ id: businessIntake.id })
    .from(businessIntake)
    .where(
      and(eq(businessIntake.projectId, projectId), eq(businessIntake.workspaceId, workspaceId)),
    )
    .orderBy(desc(businessIntake.createdAt), desc(businessIntake.id))
    .limit(1);
  if (!intake) throw new BusinessError("not-found");
  return intake.id;
}

/**
 * Locks the project row, so two requests for one project run one after the other, and gives the id
 * of its newest intake.
 */
async function lockNewestIntake(tx: Tx, workspaceId: string, projectId: string): Promise<string> {
  const [found] = await tx
    .select({ id: project.id })
    .from(project)
    .where(and(eq(project.id, projectId), eq(project.workspaceId, workspaceId)))
    .for("update");
  if (!found) throw new BusinessError("not-found");
  return newestIntake(tx, workspaceId, found.id);
}

export type RunClaim = { status: "claimed"; claimId: string } | { status: "not-now" };

export function runService(deps: AccessDeps) {
  return {
    /**
     * Claims a step on the project's newest answers. No claim while one of the step is live. The run
     * also needs the newest switch to be `started` and to hold the step, no claim of its own that is
     * live, and none of its own on this step ever. With `seen`, the events must number that many.
     */
    async claim(headers: Headers, workspaceId: string, raw: unknown): Promise<RunClaim> {
      const { projectId, step, by, seen } = parsed(claimInput, raw);
      return withWorkspace(deps, headers, workspaceId, "member", async ({ tx, userId }) => {
        const intakeId = await lockNewestIntake(tx, workspaceId, projectId);
        const { events, count, now } = await readRun(tx, workspaceId, intakeId);
        if (seen !== undefined && seen !== count) return { status: "not-now" };
        const claims = events.filter((e) => e.kind === "claimed");
        const ended = new Set(events.flatMap((e) => (e.kind === "ended" ? [e.claimId] : [])));
        const live = claims.filter((c) => !ended.has(c.id) && now - c.at < RUN_CLAIM_LIVE_MS);
        if (live.some((c) => c.step === step)) return { status: "not-now" };
        if (by === "run") {
          const switched = events
            .filter((e) => e.kind === "started" || e.kind === "stopped")
            .at(-1);
          const allowed =
            switched?.kind === "started" &&
            switched.steps.includes(step) &&
            !live.some((c) => c.by === "run") &&
            !claims.some((c) => c.by === "run" && c.step === step);
          if (!allowed) return { status: "not-now" };
        }
        const claimId = randomUUID();
        await tx.insert(businessRunEvent).values({
          id: claimId,
          workspaceId,
          intakeId,
          kind: "claimed",
          step,
          by,
          createdBy: userId,
        });
        return { status: "claimed", claimId };
      });
    },

    /**
     * Ends a claim of the project, on the intake it was claimed on, which may no longer be the
     * newest. A claim not of this project is `not-found`; a second end is `not-saved`.
     */
    async end(headers: Headers, workspaceId: string, raw: unknown): Promise<void> {
      const { projectId, claimId, outcome, retryAt } = parsed(endInput, raw);
      await withWorkspace(deps, headers, workspaceId, "member", async ({ tx, userId }) => {
        const [claim] = await tx
          .select({ intakeId: businessRunEvent.intakeId })
          .from(businessRunEvent)
          .innerJoin(
            businessIntake,
            and(
              eq(businessIntake.id, businessRunEvent.intakeId),
              eq(businessIntake.workspaceId, businessRunEvent.workspaceId),
            ),
          )
          .where(
            and(
              eq(businessRunEvent.id, claimId),
              eq(businessRunEvent.kind, "claimed"),
              eq(businessRunEvent.workspaceId, workspaceId),
              eq(businessIntake.projectId, projectId),
            ),
          );
        if (!claim) throw new BusinessError("not-found");
        try {
          await tx.insert(businessRunEvent).values({
            id: randomUUID(),
            workspaceId,
            intakeId: claim.intakeId,
            kind: "ended",
            claimId,
            outcome,
            retryAt: retryAt === null ? null : new Date(retryAt),
            createdBy: userId,
          });
        } catch {
          throw new BusinessError("not-saved");
        }
      });
    },

    /**
     * The number of the run's events on the project's newest answers, the one thing a page polls
     * for. It takes no lock and writes nothing.
     */
    async read(headers: Headers, workspaceId: string, raw: unknown): Promise<{ events: number }> {
      const { projectId } = parsed(readInput, raw);
      return withWorkspace(deps, headers, workspaceId, "member", async ({ tx }) => {
        const intakeId = await newestIntake(tx, workspaceId, projectId);
        const [row] = await tx
          .select({ events: sql<number>`count(*)::int` })
          .from(businessRunEvent)
          .where(
            and(
              eq(businessRunEvent.intakeId, intakeId),
              eq(businessRunEvent.workspaceId, workspaceId),
            ),
          );
        return { events: row?.events ?? 0 };
      });
    },

    /**
     * Stops the run of the project's newest answers, or lets it go on with the steps the person
     * agreed to before and no other; `add` names steps they agree to now (review SEC-2). A stop with
     * no start, a start with no step and a press that changes nothing write nothing. With `seen`,
     * the events must number that many, else nothing is written and the answer is `not-now`: a stop
     * that landed after the offer's view is not lifted by it (review SEC-3).
     */
    async set(
      headers: Headers,
      workspaceId: string,
      raw: unknown,
    ): Promise<{ status: "set" | "not-now" }> {
      const { projectId, to, add = [], seen } = parsed(setInput, raw);
      const done = { status: "set" } as const;
      return withWorkspace(deps, headers, workspaceId, "member", async ({ tx, userId }) => {
        const intakeId = await lockNewestIntake(tx, workspaceId, projectId);
        const { events, count } = await readRun(tx, workspaceId, intakeId);
        if (seen !== undefined && seen !== count) return { status: "not-now" };
        const switches = events.filter((e) => e.kind === "started" || e.kind === "stopped");
        const switched = switches.at(-1);
        const agreed = switches.filter((e) => e.kind === "started").at(-1)?.steps;
        if (to === "stopped") {
          if (agreed === undefined || switched?.kind === "stopped") return done;
          await tx.insert(businessRunEvent).values({
            id: randomUUID(),
            workspaceId,
            intakeId,
            kind: "stopped",
            createdBy: userId,
          });
          return done;
        }
        const added = add.filter((step) => !agreed?.includes(step));
        const steps = [...(agreed ?? []), ...new Set(added)];
        if (steps.length === 0 || (switched?.kind === "started" && added.length === 0)) return done;
        await insertStarted(tx, { workspaceId, intakeId, userId }, steps);
        return done;
      });
    },
  };
}

export type RunService = ReturnType<typeof runService>;
