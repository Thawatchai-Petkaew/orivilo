"use client";

import { DesignProfileBoundary } from "@orivilo/design-system";
import { useSelectedLayoutSegments } from "next/navigation";
import { createContext, useContext, useRef, useSyncExternalStore, type ReactNode } from "react";
import { cookieTheme, isCanvasRoute, writeCanvasTheme, type CanvasTheme } from "./canvas-theme";
import { keepCanvasTheme } from "./canvas-theme-action";

const CanvasThemeContext = createContext<{
  theme: CanvasTheme;
  setTheme: (theme: CanvasTheme) => void;
} | null>(null);

/** Who is told of a press: the shell's reading of the cookie. */
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** The device's canvas theme, and the press that changes it and keeps it. */
export function useCanvasTheme() {
  return useContext(CanvasThemeContext);
}

/**
 * The root boundary and the page shell (ORV-379 design section 10, T3 and T5). The form and the
 * board take the device's theme; every other route follows the OS. `data-page` and
 * `data-shell-theme` stand on one element, which `globals.css` reads to set the browser's own
 * ground. It reads only the route, so page and theme change in one paint.
 *
 * The theme is read from the cookie at each render, so a change made in another tab is taken at the
 * next route (design section 21, 3); `theme`, the server's reading, stands for it on the server.
 */
export function ShellTheme({ theme, children }: { theme: CanvasTheme; children: ReactNode }) {
  /** The last press, for a browser that keeps no cookie. */
  const pressed = useRef<CanvasTheme | undefined>(undefined);
  const current = useSyncExternalStore(
    subscribe,
    () => cookieTheme(document.cookie) ?? pressed.current ?? theme,
    () => theme,
  );
  const setTheme = (next: CanvasTheme) => {
    pressed.current = next;
    writeCanvasTheme(next);
    for (const listener of listeners) listener();
    // The look has changed already; a call that fails only loses the year (design section 21, 1).
    void keepCanvasTheme(next).catch(() => {});
  };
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
