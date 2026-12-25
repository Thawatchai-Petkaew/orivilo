import type { Viewport } from "next";
import { getWebMessages } from "../../../i18n/locale";
import { canvasViewport } from "../../canvas-viewport";
import NotFound from "../../not-found";
import { ShellHeader } from "../../ShellHeader";

/**
 * The browser's scheme for the empty document Next sends before it draws this page, so an address
 * with no board is dark from its first byte (ORV-379 design section 21, 4).
 */
export function generateViewport(): Promise<Viewport> {
  return canvasViewport("surface.board");
}

/**
 * The 404 of the board's address (ORV-379 design section 10): today's page, under the app header the
 * shell draws none of there. The guidebook under it has its own.
 */
export default async function ProjectNotFound() {
  const { locale, m } = await getWebMessages();
  return (
    <>
      <ShellHeader locale={locale} m={m} />
      {await NotFound()}
    </>
  );
}
