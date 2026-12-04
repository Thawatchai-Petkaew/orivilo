"use client";

import { createContext, useContext } from "react";

/**
 * Where a block sits on the ladder of grounds (`uil-layer-1`, design R3-A.0): the page, a nested
 * panel, or a top panel. `Panel`, `Card variant="panel"` and `Table surface="panel"` provide their
 * level; `Panel` reads it and refuses a second panel under any of them.
 */
export type Ladder = "page" | "panel" | "top-panel";

const LadderContext = createContext<Ladder>("page");

export const LadderProvider = LadderContext.Provider;

export const useLadder = () => useContext(LadderContext);
