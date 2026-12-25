import { logoService } from "@orivilo/auth";
import { accessDeps } from "../../../../server/auth";
import { servePicture } from "../../../../server/picture-route";

/**
 * `GET /api/logo-drafts/<draft id>`: the one way a browser reads a logo draft (ORV-339
 * `logo-store-1`, tech notes section 3, ORV-340). The order, the checks and the headers are those
 * of `server/picture-route.ts`.
 */

export const maxDuration = 15;

export async function GET(
  request: Request,
  context: { params: Promise<{ draftId: string }> },
): Promise<Response> {
  return servePicture(
    request,
    "api/logo-drafts",
    async () => (await context.params).draftId,
    (headers, workspaceId, draftId) =>
      logoService(accessDeps()).draftForRead(headers, workspaceId, draftId),
  );
}
