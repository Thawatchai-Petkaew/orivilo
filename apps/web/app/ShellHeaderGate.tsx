"use client";

import { useSelectedLayoutSegments } from "next/navigation";
import type { ReactNode } from "react";
import { isBoardRoute } from "./canvas-theme";

/** The routes whose screen draws no shell header (ORV-347 `signin-screen-1`). Closed list. */
const HEADERLESS_SEGMENTS: readonly (string | undefined)[] = ["account"];

/**
 * Draws its children, the shell header, except on `/account`, whose signed-out screen has no
 * navigation, and on the board's address, where the canvas is the page (ORV-379). It reads only the
 * route segments and renders no element of its own: it decides which markup shows, never who may
 * see a route. Those two pages draw the header themselves in the views that keep the shell.
 */
export function ShellHeaderGate({ children }: { children: ReactNode }) {
  const segments = useSelectedLayoutSegments();
  return HEADERLESS_SEGMENTS.includes(segments[0]) || isBoardRoute(segments) ? null : children;
}
