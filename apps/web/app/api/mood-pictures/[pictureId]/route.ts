import { moodService } from "@orivilo/auth";
import { accessDeps } from "../../../../server/auth";
import { servePicture } from "../../../../server/picture-route";

/**
 * `GET /api/mood-pictures/<picture id>`: the one way a browser reads a mood picture (ORV-370 tech
 * notes section 5). The order, the checks, the headers and the read limit are those of the logo
 * draft route (`server/picture-route.ts`).
 */

export const maxDuration = 15;

export async function GET(
  request: Request,
  context: { params: Promise<{ pictureId: string }> },
): Promise<Response> {
  return servePicture(
    request,
    "api/mood-pictures",
    async () => (await context.params).pictureId,
    (headers, workspaceId, pictureId) =>
      moodService(accessDeps()).pictureForRead(headers, workspaceId, pictureId),
  );
}
