import "server-only";

import {
  atBoundary,
  BusinessError,
  businessService,
  Denied,
  type Ended,
  type OpenedProject,
  type ProjectSummary,
  type Route,
  requestIdOf,
} from "@orivilo/auth";
import { MissingEnvError } from "@orivilo/db";
import { type BusinessView, type SavedBusiness, toBusinessView } from "@orivilo/intent-engine";
import { headers } from "next/headers";
import { accessDeps, auth } from "../../server/auth";
import { mayRead } from "../../server/read-access";

/**
 * The page loaders of the business screens (ORV-281 tech notes section 6.2). Each reads the
 * session, then the approved list, then the database through `businessService`, and answers either
 * the data or the one reason the screen shows no content. Neither counts a limit, as
 * `listDirections` does not, and neither calls a model. Each is one boundary line with closed words
 * only: no project name, answer or website reaches it.
 */

/** Why a screen shows a line and no content. The screen's `access` states, less `ready`. */
export type Withheld = { access: "signed-out" | "not-allowed" | "not-configured" };

export type ListLoad =
  { access: "ready"; projects: Array<{ id: string; name: string; createdAt: string }> } | Withheld;

/** The route of a draft's image (tech notes section 3): the one path the screens ever use. */
const LOGO_DRAFT_ROUTE = "/api/logo-drafts/";

/**
 * The one place a draft's image path is built: the route of section 3 and the id, encoded. It is a
 * same-origin path the server gives the screen as a plain `src`; the client never builds one, and no
 * storage key, hash or Storage URL stands in it. The route reads access again on every request.
 */
export function logoDraftSrc(draftId: string): string {
  return `${LOGO_DRAFT_ROUTE}${encodeURIComponent(draftId)}`;
}

export type LogoImages = {
  /** One path per draft of the newest round, and one for the picked draft, keyed by draft id. */
  sources: Record<string, string>;
  /** The picked draft for the guidebook, or null with no pick. */
  picked: { src: string; draftNumber: number } | null;
};

/**
 * What the screens need of the stored logo to show images, from `SavedBusiness.logo` only: a path for
 * each draft of the newest round and for the picked draft (which may be of an older round), and the
 * picked draft's number. The number is the draft's place among the newest round's drafts from 1 when
 * that round holds it, else its variation plus 1: the board's own rule (`placeOf`, `logo-node-1` and
 * W11), so the guidebook's alt text and the board give one draft one number.
 */
export function logoImagesOf(logo: SavedBusiness["logo"]): LogoImages {
  const newest = logo?.newest ?? null;
  const picked = logo?.picked ?? null;
  const sources: Record<string, string> = {};
  for (const draft of newest?.drafts ?? []) sources[draft.id] = logoDraftSrc(draft.id);
  if (picked === null) return { sources, picked: null };
  sources[picked.draftId] = logoDraftSrc(picked.draftId);
  const place = newest?.drafts.findIndex((d) => d.id === picked.draftId) ?? -1;
  return {
    sources,
    picked: {
      src: logoDraftSrc(picked.draftId),
      draftNumber: place < 0 ? picked.variation + 1 : place + 1,
    },
  };
}

/** `not-found` is one answer for an unknown id, an id of another form and another workspace's project. */
export type ProjectLoad =
  { access: "ready"; view: BusinessView; logo: LogoImages } | Withheld | { access: "not-found" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * What the screens show of an opened project, the run and its events among it (ORV-368). The page
 * and `runStep` read this one view, so a step is claimed only on what the person is shown.
 */
export function viewOfOpened(opened: OpenedProject): BusinessView {
  return toBusinessView({
    project: {
      id: opened.project.id,
      name: opened.project.name,
      createdAt: opened.savedAt.toISOString(),
    },
    intake: opened.intake,
    reading: opened.reading,
    positioning: opened.positioning,
    brandDraft: opened.brandDraft,
    colorDraft: opened.colorDraft,
    pickedColorDraft: opened.pickedColorDraft,
    verbalDraft: opened.verbalDraft,
    draftModels: opened.draftModels,
    foundation: opened.foundation,
    logo: opened.logo,
    run: opened.run,
  });
}

/**
 * The shared door: session, approved list, then the work. `fn` gets the request's headers and the
 * session's active workspace and answers what the page shows. A refusal is a closed reason; a
 * `Denied` (no workspace, not a member) is `denied` for the caller to word.
 */
async function load<T extends { access: string }>(
  route: Route,
  denied: T,
  fn: (h: Headers, workspaceId: string) => Promise<Ended<T>>,
): Promise<T | Withheld> {
  const h = await headers();
  const requestId = requestIdOf(h);
  return atBoundary<T | Withheld>({ requestId, route }, async () => {
    try {
      const session = await auth().api.getSession({ headers: h });
      if (!session) {
        return {
          value: { access: "signed-out" },
          ending: { level: "info", outcome: "refused", reason: "signed-out" },
        };
      }
      if (!mayRead(session.user.email)) {
        return {
          value: { access: "not-allowed" },
          ending: { level: "info", outcome: "refused", reason: "forbidden" },
        };
      }
      return await fn(h, session.session.activeOrganizationId ?? "");
    } catch (error) {
      if (error instanceof MissingEnvError) {
        return {
          value: { access: "not-configured" },
          ending: { level: "error", outcome: "failed", reason: "not-configured" },
        };
      }
      // No active workspace, or one the person is not in: a person with no workspace has no projects.
      if (error instanceof Denied && error.status !== 401) {
        return {
          value: denied,
          ending: { level: "info", outcome: "refused", reason: "workspace-not-found" },
        };
      }
      if (error instanceof Denied) {
        return {
          value: { access: "signed-out" },
          ending: { level: "info", outcome: "refused", reason: "signed-out" },
        };
      }
      throw error;
    }
  });
}

/** The workspace's projects that have an intake, newest first, at most 100. */
export async function loadList(): Promise<ListLoad> {
  return load<ListLoad>(
    "business/listProjects",
    { access: "ready", projects: [] },
    async (h, workspaceId) => {
      const projects: ProjectSummary[] = await businessService(accessDeps()).list(h, workspaceId);
      return {
        value: {
          access: "ready",
          projects: projects.map((p) => ({
            id: p.id,
            name: p.name,
            createdAt: p.createdAt.toISOString(),
          })),
        },
        ending: { level: "info", outcome: "ok" },
      };
    },
  );
}

/** As many brands as the board's menu shows beside the one that is open (ORV-379). */
const OTHER_BRANDS = 5;

/**
 * The person's other brands for the board's brand menu, newest first: the list page's own read, with
 * its access check and its boundary line, less the open one. Anything that stops the list, a failure
 * among them, gives none: the menu then holds the list page's link alone and the board stays. The
 * boundary has written the failure's line by then.
 */
export async function loadOtherBrands(
  currentId: string,
): Promise<Array<{ id: string; name: string }>> {
  const loaded = await loadList().catch(() => null);
  if (loaded?.access !== "ready") return [];
  return loaded.projects
    .filter((p) => p.id !== currentId.toLowerCase())
    .slice(0, OTHER_BRANDS)
    .map(({ id, name }) => ({ id, name }));
}

/**
 * One project with its newest intake, that intake's saved reading and the project's newest
 * positioning choice (ORV-285) and its brand foundation entries (ORV-291), as the view the screen
 * takes. Opening reads rows and never calls a model. The id is a name to look up: one that is not
 * in UUID form never reaches the database. Another workspace's project, an unknown
 * id and a bad form all answer `not-found`, one answer for the page's one 404 body (security rule 9).
 * A stored intake that no longer parses shows as the same 404 and an error line: the page tells
 * nothing about the row. A saved reading that no longer parses is not an error here: `open` answers
 * with no reading (`orv287-unparsed-reading-1`), so the project is `ready` with reading status
 * `none`, its own answers shown and the boundary line `ok`.
 */
export async function loadProject(id: string): Promise<ProjectLoad> {
  return load<ProjectLoad>(
    "business/openProject",
    { access: "not-found" },
    async (h, workspaceId) => {
      if (!UUID.test(id)) {
        return {
          value: { access: "not-found" },
          ending: { level: "info", outcome: "refused", reason: "not-found" },
        };
      }
      try {
        const opened = await businessService(accessDeps()).open(h, workspaceId, id);
        const view = viewOfOpened(opened);
        return {
          value: { access: "ready", view, logo: logoImagesOf(opened.logo) },
          ending: { level: "info", outcome: "ok" },
        };
      } catch (error) {
        if (error instanceof BusinessError && error.reason === "not-found") {
          return {
            value: { access: "not-found" },
            ending: { level: "info", outcome: "refused", reason: "not-found" },
          };
        }
        // A row that fails its own check is ours to fix, so the boundary line is an error line.
        if (error instanceof BusinessError) {
          return {
            value: { access: "not-found" },
            ending: { level: "error", outcome: "failed", reason: "failed" },
          };
        }
        throw error;
      }
    },
  );
}
