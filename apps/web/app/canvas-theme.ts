/**
 * The canvas's theme (ORV-379 design section 10): one cookie holding one of two words, kept on the
 * device, nothing about a person. Shared by the server, which reads it before the first paint, and
 * the browser, which writes it; it imports nothing.
 */
export const CANVAS_THEME_COOKIE = "orv-canvas-theme";

export type CanvasTheme = "dark" | "light";

/** The closed list is `light` and `dark`; no cookie, or any other value, is the dark default. */
export function readCanvasTheme(value: string | undefined): CanvasTheme {
  return value === "light" ? "light" : "dark";
}

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export function writeCanvasTheme(
  theme: CanvasTheme,
  jar: { cookie: string } = document,
  secure: boolean = process.env.NODE_ENV === "production",
): void {
  jar.cookie = `${CANVAS_THEME_COOKIE}=${theme}; Path=/; Max-Age=${ONE_YEAR_SECONDS}; SameSite=Lax${secure ? "; Secure" : ""}`;
}

/** The form and the board: `/business/new` and `/business/<id>`, as the root layout's segments. */
export function isCanvasRoute(segments: readonly string[]): boolean {
  return segments.length === 2 && segments[0] === "business";
}

/** The board's address, `/business/<id>`: a canvas that draws no app header of its own. */
export function isBoardRoute(segments: readonly string[]): boolean {
  return isCanvasRoute(segments) && segments[1] !== "new";
}
