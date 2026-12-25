import { BusinessBoardScreen } from "@orivilo/design-system/examples";
import { AI_MODEL_NAMES, CHAT_MODEL } from "@orivilo/intent-engine";
import { notFound } from "next/navigation";
import { getWebMessages } from "../../../i18n/locale";
import { loadProject } from "../data";
import { ProjectBoard } from "./ProjectBoard";

export const dynamic = "force-dynamic";
// The actions of the page (ORV-292 draft, ORV-339 logo drafts) take the setting of the page that calls
// them. A logo round the run starts is the longest: 95.466 s at its worst, the 67.466 s abort among
// them (ORV-364 tech notes section 8; `../time-budget.test.ts` works the sum out from the constants).
export const maxDuration = 110;

/**
 * One saved business (ORV-281 design section 6, slice 2): the project name, when it was saved and
 * the five business nodes on a read-only board, each opening its view. Opening it reads what was
 * saved and never calls a model. An unknown id, an id of another form and another workspace's
 * project are the same 404. The board takes the full width of the window less the screen's own
 * padding, so the page sets no maximum width. A ready board goes through `ProjectBoard`, the client
 * wrapper that saves the person's choice on the Positioning gate (ORV-285).
 */
export default async function BusinessProjectPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const loaded = await loadProject(projectId);
  if (loaded.access === "not-found") notFound();
  const { m } = await getWebMessages();
  return (
    <main className="w-full">
      {loaded.access === "ready" ? (
        <ProjectBoard
          view={loaded.view}
          logoSources={loaded.logo.sources}
          projectId={projectId}
          chatModel={AI_MODEL_NAMES[CHAT_MODEL]}
          guidebookHref={`/business/${projectId}/guidebook`}
          errors={m.saved.errors}
          wait={m.wait}
          failure={m.failure}
        />
      ) : (
        <BusinessBoardScreen access={loaded.access} signInHref="/account" listHref="/business" />
      )}
    </main>
  );
}
