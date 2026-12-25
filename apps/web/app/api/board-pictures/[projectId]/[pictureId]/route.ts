import {
  atBoundary,
  boardPictureService,
  BusinessError,
  Denied,
  type Ended,
  type ErrorCode,
  errorResponse,
  type Limit,
  LIMITS,
  logStep,
  type Reason,
  REQUEST_ID_HEADER,
  requestIdOf,
  type Subject,
  UUID_FORM,
} from "@orivilo/auth";
import { MissingEnvError } from "@orivilo/db";
import {
  type BoardPlace,
  boardPlaceSchema,
  BodyTooLargeError,
  isPictureId,
  readBounded,
} from "@orivilo/intent-engine";
import { accessDeps, auth } from "../../../../../server/auth";
import {
  logoStorageConfigured,
  type PictureKey,
  pictureKeyOf,
  pictureStorage,
} from "../../../../../server/logo-storage";
import { makePicture } from "../../../../../server/picture";
import { servePicture } from "../../../../../server/picture-route";
import { sweepAfterAnswer } from "../../../../../server/picture-sweep";
import { limiter, subjectFromHeaders } from "../../../../../server/rate-limit";
import { mayRead } from "../../../../../server/read-access";

/**
 * `/api/board-pictures/<project id>/<picture id>`: the reference pictures of a board (ORV-383 tech
 * notes sections 4 and 5). `PUT` takes one file, draws it again as WebP and puts it on the board;
 * `GET` sends that WebP and can send nothing else. The order of a `PUT` is fixed: session, approved
 * list, origin, address, `board-upload` limit, project and room, body, then the row, the file and the
 * board. An unknown project, another workspace's and a wrong id are the one 404 body (security rule
 * 9). No id, key, name, size or byte reaches a log line.
 */

/** Holds a slow upload, the 10 s of drawing it, the 10 s of storage and the sweep. */
export const maxDuration = 60;

/** The most bytes of a file; more is not read. Vercel itself stops a request at 4.5 MB. */
const FILE_MAX_BYTES = 4_000_000;

type Context = { params: Promise<{ projectId: string; pictureId: string }> };

export async function GET(request: Request, context: Context): Promise<Response> {
  return servePicture(
    request,
    "api/board-pictures",
    async () => (await context.params).pictureId,
    async (headers, workspaceId, id) => {
      const { projectId } = await context.params;
      if (!UUID_FORM.test(projectId)) throw new BusinessError("not-found");
      const row = await boardPictureService(accessDeps()).forRead(headers, workspaceId, {
        projectId,
        id,
      });
      return { ...row, mediaType: "image/webp" };
    },
    { limit: LIMITS["board-picture-read"], step: "board-picture", store: pictureStorage },
  );
}

/** Where the picture goes, from `?x=&y=`; null for anything but two whole numbers on the board. */
function placeOf(request: Request): BoardPlace | null {
  const { searchParams } = new URL(request.url);
  const whole = (name: string) => {
    const text = searchParams.get(name) ?? "";
    return /^-?\d{1,5}$/.test(text) ? Number(text) : null;
  };
  const place = boardPlaceSchema.safeParse({ x: whole("x"), y: whole("y") });
  return place.success ? place.data : null;
}

export async function PUT(request: Request, context: Context): Promise<Response> {
  const h = request.headers;
  const requestId = requestIdOf(h);
  const started = performance.now();
  const ended = (
    code: ErrorCode,
    ending: Ended<Response>["ending"],
    extra: Record<string, string> = {},
  ): Ended<Response> => ({
    value: errorResponse(code, requestId, { headers: { "cache-control": "no-store", ...extra } }),
    ending,
  });
  const refused = (code: ErrorCode, reason: Reason) =>
    ended(code, { level: "info", outcome: "refused", reason });
  const step = (outcome: "stored" | "refused" | "full" | "put-failed") =>
    logStep({
      step: "board-picture",
      outcome,
      level: outcome === "put-failed" ? "warn" : "info",
      durationMs: performance.now() - started,
    });
  /** A file that is not taken in. */
  const notTaken = (code: "INVALID_INPUT" | "PAYLOAD_TOO_LARGE") => {
    step("refused");
    return refused(code, "invalid-file");
  };
  const full = () => {
    step("full");
    return ended("CONFLICT", { level: "info", outcome: "refused" });
  };
  const stored = ({ width, height, bytes }: { width: number; height: number; bytes: number }) => ({
    value: Response.json(
      { width, height, bytes },
      { headers: { "cache-control": "no-store", [REQUEST_ID_HEADER]: requestId } },
    ),
    ending: { level: "info", outcome: "ok" } as const,
  });

  /** Counts one unit. Null when it was counted, else the answer; no count is a refusal too. */
  const counted = async (limit: Limit, subject: () => Subject): Promise<Ended<Response> | null> => {
    const result = await Promise.resolve()
      .then(() => limiter().consume(limit, subject()))
      .catch(() => ({ ok: false, reason: "unavailable" }) as const);
    if (result.ok) return null;
    return result.reason === "limited"
      ? ended(
          "RATE_LIMITED",
          { level: "warn", outcome: "limited", reason: "rate-limited" },
          { "retry-after": String(result.retryAfter) },
        )
      : ended("SERVICE_UNAVAILABLE", {
          level: "error",
          outcome: "unavailable",
          reason: "rate-limit",
        });
  };

  return atBoundary<Response>({ requestId, route: "api/board-pictures" }, async () => {
    try {
      // 1. The session (with none, the `signed-out` limit by address is counted), then the list.
      const session = await auth().api.getSession({ headers: h });
      if (!session) {
        const stopped = await counted(LIMITS["signed-out"], () => ({ ip: subjectFromHeaders(h) }));
        return stopped ?? refused("UNAUTHENTICATED", "signed-out");
      }
      if (!mayRead(session.user.email)) return refused("FORBIDDEN", "forbidden");

      // 2. The origin. Next.js checks none for a route handler: another site cannot send a PUT
      // without a preflight this app never allows, and a browser says where it is. The content type
      // is not looked at, because only the content of the file counts.
      const site = h.get("sec-fetch-site");
      if (site !== null && site !== "same-origin") return refused("FORBIDDEN", "forbidden");

      // 3. The address.
      const { projectId, pictureId: id } = await context.params;
      if (!UUID_FORM.test(projectId) || !isPictureId(id)) return refused("NOT_FOUND", "not-found");
      const at = placeOf(request);
      if (at === null) return refused("INVALID_INPUT", "invalid-input");

      // 4. The limit, by person.
      const limited = await counted(LIMITS["board-upload"], () => ({ user: session.user.id }));
      if (limited) return limited;

      // 5. The project in the session's workspace, and room for one more, before the body is read.
      if (!logoStorageConfigured()) {
        return ended("INTERNAL_ERROR", {
          level: "error",
          outcome: "failed",
          reason: "not-configured",
        });
      }
      const workspaceId = session.session.activeOrganizationId ?? "";
      const where = { projectId, id };
      const pictures = boardPictureService(accessDeps());
      const found = await pictures.look(h, workspaceId, where);
      // The person's workspace is checked now, whatever comes of the file.
      sweepAfterAnswer(workspaceId);
      if (found.state === "stored") return stored(found);
      if (found.state === "full") return full();

      // 6. The file, made again as WebP.
      let file: Uint8Array;
      try {
        file = await readBounded(request.body, FILE_MAX_BYTES);
      } catch (error) {
        if (error instanceof BodyTooLargeError) return notTaken("PAYLOAD_TOO_LARGE");
        return refused("BAD_REQUEST", "invalid-input");
      }
      const made = await makePicture(file);
      if (!made.ok) {
        const large = made.reason === "too-many-pixels" || made.reason === "too-large";
        return notTaken(large ? "PAYLOAD_TOO_LARGE" : "INVALID_INPUT");
      }

      // 7. The row, then the file, then the board: a file never lies in storage with no row.
      const size = { width: made.width, height: made.height, bytes: made.bytes.byteLength };
      const row = await pictures.reserve(h, workspaceId, {
        ...where,
        ...size,
        sha256: made.sha256,
        storageKey: pictureKeyOf(workspaceId),
      });
      if (row.state === "stored") return stored(row);
      if (row.state === "full") return full();
      try {
        // The row's key is this one or, on a repeat, one that `pictureKeyOf` made before.
        await pictureStorage().put(row.storageKey as PictureKey, made.bytes);
      } catch {
        step("put-failed");
        return ended("UPSTREAM_FAILED", { level: "error", outcome: "failed", reason: "failed" });
      }
      await pictures.confirm(h, workspaceId, { ...where, at, sha256: made.sha256 });
      step("stored");
      return stored(size);
    } catch (error) {
      if (error instanceof Denied) {
        return error.status === 401
          ? refused("UNAUTHENTICATED", "signed-out")
          : refused("NOT_FOUND", "not-found");
      }
      if (error instanceof BusinessError && error.reason === "not-found") {
        return refused("NOT_FOUND", "not-found");
      }
      const failed = { level: "error", outcome: "failed" } as const;
      if (error instanceof BusinessError) {
        return ended("INTERNAL_ERROR", { ...failed, reason: "failed" });
      }
      if (error instanceof MissingEnvError) {
        return ended("INTERNAL_ERROR", { ...failed, reason: "not-configured" });
      }
      return ended("INTERNAL_ERROR", {
        ...failed,
        reason: "unexpected",
        errorName: error instanceof Error ? error.name : "unknown",
      });
    }
  });
}
