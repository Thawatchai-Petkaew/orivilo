import { BrandBookScreen, bookSaysOf } from "@orivilo/design-system/examples";
import { bookPagesOf } from "@orivilo/intent-engine";
import { notFound } from "next/navigation";
import { loadProject } from "../../data";

export const dynamic = "force-dynamic";

/** The record and our own sentences are made here, so one dictionary chooses every Thai line. */
function madeOf(view: Parameters<typeof bookPagesOf>[0]) {
  const book = bookPagesOf(view);
  return { book, says: bookSaysOf(book) };
}

/**
 * The Brand Book of one saved business (ORV-361 design section 10), at the address the guidebook had,
 * so links to it keep working: the same read as the board's page, then `bookPagesOf`, a pure function
 * of the view. Opening it reads rows and nothing else: no write, no limit, no model. An unknown id,
 * an id of another form and another workspace's project are the same 404 as on the board. The screen
 * gets the book's record and no view, so a reading of the model never reaches the client. The logo
 * pictures arrive as their paths and the file name, built on the server (`logoImagesOf`).
 * The page exports no metadata: no project name reaches a title or a link preview, and the board's
 * address is built only once the loader has accepted the id.
 */
export default async function BrandBookPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const loaded = await loadProject(projectId);
  if (loaded.access === "not-found") notFound();
  return (
    <main className="w-full">
      {loaded.access === "ready" ? (
        <BrandBookScreen
          access="ready"
          {...madeOf(loaded.view)}
          pictures={loaded.logo}
          boardHref={`/business/${projectId}`}
          signInHref="/account"
        />
      ) : (
        <BrandBookScreen access={loaded.access} signInHref="/account" />
      )}
    </main>
  );
}
