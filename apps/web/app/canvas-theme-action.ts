"use server";

import { cookies } from "next/headers";
import { CANVAS_THEME_COOKIE, CANVAS_THEME_MAX_AGE, isCanvasTheme } from "./canvas-theme";

/**
 * Sets the canvas's theme cookie for a year from the server's own answer (ORV-379 design section 21,
 * 1): Safari keeps a cookie written by script for 7 days only. The page has written it already, so a
 * call that fails costs nothing but the year. It takes `dark` or `light` and nothing else, needs no
 * session, reads no data and logs nothing. Not `httpOnly`: the page writes over it on the next press.
 */
export async function keepCanvasTheme(value: unknown): Promise<void> {
  if (!isCanvasTheme(value)) return;
  (await cookies()).set(CANVAS_THEME_COOKIE, value, {
    path: "/",
    maxAge: CANVAS_THEME_MAX_AGE,
    sameSite: "lax",
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
  });
}
