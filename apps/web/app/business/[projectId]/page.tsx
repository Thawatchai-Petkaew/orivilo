import { BusinessBoardScreen } from "@orivilo/design-system/examples";
import { AI_MODEL_NAMES, CHAT_MODEL } from "@orivilo/intent-engine";
import type { Viewport } from "next";
import { notFound } from "next/navigation";
import { getWebMessages } from "../../../i18n/locale";
import { canvasViewport } from "../../canvas-viewport";
import { ShellHeader } from "../../ShellHeader";
import { loadOtherBrands, loadProject } from "../data";
import { ProjectBoard } from "./ProjectBoard";

export const dynamic = "force-dynamic";
// The actions of the page (ORV-292 draft, ORV-339 logo drafts) take the setting of the page that calls
// them. A logo round the run starts is the longest: 95.466 s at its worst, the 67.466 s abort among
// them (ORV-364 tech notes section 8; `../time-budget.test.ts` works the sum out from the constants).
export const maxDuration = 110;

export function generateViewport(): Promise<Viewport> {
  return canvasViewport("surface.board");
}

/**
 * One saved business (ORV-281 design section 6, slice 2): its board, which fills the window, with
 * the person's other brands in the brand's menu (ORV-379). Opening it reads what was saved and never
 * calls a model. An unknown id, an id of another form and another workspace's
 * project are the same 404. The board takes the whole window, so the page sets no maximum width. A ready board goes through `ProjectBoard`, the client
 * wrapper that saves the person's choice on the Positioning gate (ORV-285). The app header is not
 * drawn on this route (ORV-379); where there is no board to show, the page draws it itself.
 */
export default async function BusinessProjectPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const loaded = await loadProject(projectId);
  if (loaded.access === "not-found") notFound();
  const { locale, m } = await getWebMessages();
  if (loaded.access !== "ready") {
    return (
      <>
        <ShellHeader locale={locale} m={m} />
        <main className="w-full">
          <BusinessBoardScreen access={loaded.access} signInHref="/account" listHref="/business" />
        </main>
      </>
    );
  }
  const others = await loadOtherBrands(projectId);
  return (
    <main className="w-full">
      <ProjectBoard
        view={loaded.view}
        logoSources={loaded.logo.sources}
        projectId={projectId}
        chatModel={AI_MODEL_NAMES[CHAT_MODEL]}
        guidebookHref={`/business/${projectId}/guidebook`}
        brands={others.map((b) => ({ ...b, href: `/business/${b.id}` }))}
        errors={m.saved.errors}
        wait={m.wait}
        failure={m.failure}
      />
    </main>
  );
}
