"use client";

import { DesignProfileBoundary } from "@orivilo/design-system";
import { useSelectedLayoutSegments } from "next/navigation";
import { createContext, useContext, useState, type ReactNode } from "react";
import { isCanvasRoute, type CanvasTheme } from "./canvas-theme";

const CanvasThemeContext = createContext<{
  theme: CanvasTheme;
  setTheme: (theme: CanvasTheme) => void;
} | null>(null);

/** The device's canvas theme and what changes it on screen; `writeCanvasTheme` keeps it. */
export function useCanvasTheme() {
  return useContext(CanvasThemeContext);
}

/**
 * The root boundary and the page shell (ORV-379 design section 10, T3 and T5). The form and the
 * board take the device's theme; every other route follows the OS. `data-page` and
 * `data-shell-theme` stand on one element, which `globals.css` reads to set the browser's own
 * ground. It reads only the route, so page and theme change in one paint.
 */
export function ShellTheme({ theme, children }: { theme: CanvasTheme; children: ReactNode }) {
  const [current, setTheme] = useState(theme);
  const canvas = isCanvasRoute(useSelectedLayoutSegments());
  return (
    <CanvasThemeContext.Provider value={{ theme: current, setTheme }}>
      <DesignProfileBoundary profile="neutral" mode={canvas ? current : "system"}>
        <div
          data-page=""
          data-shell-theme={canvas ? current : undefined}
          className="min-h-dvh bg-surface-canvas font-body text-body-md text-text-primary"
        >
          {children}
        </div>
      </DesignProfileBoundary>
    </CanvasThemeContext.Provider>
  );
}
