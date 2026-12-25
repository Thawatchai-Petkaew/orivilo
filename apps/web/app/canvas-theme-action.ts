"use server";

import { atBoundary, type Ended, requestIdOf } from "@orivilo/auth";
import { cookies, headers } from "next/headers";
import { CANVAS_THEME_COOKIE, CANVAS_THEME_MAX_AGE, isCanvasTheme } from "./canvas-theme";

/**
 * Sets the canvas's theme cookie for a year from the server's own answer (ORV-379 design section 21,
 * 1): Safari keeps a cookie written by script for 7 days only. The page has written it already, so a
 * call that fails costs nothing but the year. It takes `dark` or `light` and nothing else, needs no
 * session and reads no data. It runs inside the request boundary as `setLocale` does (ADR 0015
 * decision 6): an unknown value is a refusal, not an error. Not `httpOnly`: the page writes over it
 * on the next press.
 */
export async function keepCanvasTheme(value: unknown): Promise<void> {
  const requestHeaders = await headers();
  await atBoundary(
    { requestId: requestIdOf(requestHeaders), route: "canvas/keepCanvasTheme" },
    async (): Promise<Ended<void>> => {
      if (!isCanvasTheme(value)) {
        return {
          value: undefined,
          ending: { level: "info", outcome: "refused", reason: "invalid-input" },
        };
      }
      (await cookies()).set(CANVAS_THEME_COOKIE, value, {
        path: "/",
        maxAge: CANVAS_THEME_MAX_AGE,
        sameSite: "lax",
        httpOnly: false,
        secure: process.env.NODE_ENV === "production",
      });
      return { value: undefined, ending: { level: "info", outcome: "ok" } };
    },
  );
}
