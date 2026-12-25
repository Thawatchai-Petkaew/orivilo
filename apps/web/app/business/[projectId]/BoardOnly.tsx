"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { isBoardRoute } from "../../canvas-theme";

/**
 * Draws its children on the board's own address only. The board's not-found page also answers for
 * the guidebook under it, where the shell already has its header.
 */
export function BoardOnly({ children }: { children: ReactNode }) {
  return isBoardRoute(usePathname().split("/").filter(Boolean)) ? children : null;
}
