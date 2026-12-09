"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import type { ReactNode } from "react";

/** The routes whose screen draws no shell header (ORV-347 `signin-screen-1`). Closed list. */
const HEADERLESS_SEGMENTS: readonly (string | null)[] = ["account"];

/**
 * Draws its children, the shell header, except on `/account`, whose signed-out screen has no
 * navigation. It reads only the route segment and renders no element of its own: it decides which
 * markup shows, never who may see a route. The account page draws the header itself in the views
 * that keep the shell.
 */
export function ShellHeaderGate({ children }: { children: ReactNode }) {
  return HEADERLESS_SEGMENTS.includes(useSelectedLayoutSegment()) ? null : children;
}
