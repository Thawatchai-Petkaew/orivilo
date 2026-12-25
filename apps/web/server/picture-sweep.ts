import "server-only";
import { sweepPictures } from "@orivilo/auth";
import { after } from "next/server";
import { accessDeps } from "./auth";
import { logoStorageConfigured, pictureStorage } from "./logo-storage";

/**
 * Starts the sweep of a workspace's pictures after the answer of this request (ORV-383 tech notes
 * section 6). `workspaceId` must be the one that the request's own check has resolved: the sweep
 * reads no session. With no storage set up there is no file to delete, so it does not start.
 */
export function sweepAfterAnswer(workspaceId: string): void {
  if (!logoStorageConfigured()) return;
  after(() =>
    sweepPictures(
      { db: accessDeps().db, remove: (key) => pictureStorage().remove(key) },
      workspaceId,
    ),
  );
}
