import type { Viewport } from "next";
import { cookies } from "next/headers";
// The token set itself, not the package barrel: the neutral profile is the base set and has no
// `Profile` to ask (`profileById("neutral")` is undefined), and the barrel loads every component.
import { tokens } from "../../../packages/design-system/src/tokens/index";
import { CANVAS_THEME_COOKIE, readCanvasTheme, type CanvasTheme } from "./canvas-theme";

/** The device's theme from the cookie, checked against the closed list. */
export async function storedCanvasTheme(): Promise<CanvasTheme> {
  return readCanvasTheme((await cookies()).get(CANVAS_THEME_COOKIE)?.value);
}

/**
 * The browser's scheme and bar colour for a canvas page (ORV-379 design section 10, T5): the
 * device's theme and the page's own ground in it.
 */
export async function canvasViewport(
  ground: "surface.canvas" | "surface.board",
): Promise<Viewport> {
  const theme = await storedCanvasTheme();
  const token = tokens.get("semantic", ground);
  if (!token) throw new Error(`no ${ground} token`);
  return { colorScheme: theme, themeColor: String(tokens.resolve(token, theme).value) };
}
