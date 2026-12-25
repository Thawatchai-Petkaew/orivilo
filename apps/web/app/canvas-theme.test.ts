import { readdirSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  CANVAS_THEME_COOKIE,
  isBoardRoute,
  isCanvasRoute,
  readCanvasTheme,
  writeCanvasTheme,
} from "./canvas-theme";

// ORV-379 design section 10, T1: one cookie of two words; anything else reads as dark.
describe("reading the cookie", () => {
  it("is named orv-canvas-theme", () => {
    expect(CANVAS_THEME_COOKIE).toBe("orv-canvas-theme");
  });

  it.each(["dark", "light"] as const)("keeps %s", (value) => {
    expect(readCanvasTheme(value)).toBe(value);
  });

  it.each([undefined, "", "Light", "LIGHT", " light", "light;", "system", "1"])(
    "reads %j as no cookie, so dark",
    (value) => {
      expect(readCanvasTheme(value)).toBe("dark");
    },
  );
});

describe("writing the cookie", () => {
  const written = (theme: "dark" | "light", secure: boolean) => {
    const jar = { cookie: "" };
    writeCanvasTheme(theme, jar, secure);
    return jar.cookie;
  };

  it("holds the word for one year, on every path, SameSite Lax", () => {
    expect(written("light", false)).toBe(
      "orv-canvas-theme=light; Path=/; Max-Age=31536000; SameSite=Lax",
    );
    expect(written("dark", false)).toBe(
      "orv-canvas-theme=dark; Path=/; Max-Age=31536000; SameSite=Lax",
    );
  });

  it("is Secure in production and not elsewhere", () => {
    expect(written("light", true)).toMatch(/; Secure$/);
    for (const [env, secure] of [
      ["production", true],
      ["development", false],
    ] as const) {
      vi.stubEnv("NODE_ENV", env);
      const jar = { cookie: "" };
      writeCanvasTheme("dark", jar);
      expect(jar.cookie.includes("Secure"), env).toBe(secure);
      vi.unstubAllEnvs();
    }
  });
});

/**
 * Every page of the app, as the segments the root layout sees, with its frame: `canvas` takes the
 * canvas's theme, `board` (a canvas too) also leaves out the app header. A new `page.tsx` makes the
 * first test fail until it is listed here.
 */
const ROUTES: Record<string, { canvas: boolean; board: boolean }> = {
  "": { canvas: false, board: false },
  account: { canvas: false, board: false },
  business: { canvas: false, board: false },
  "business/new": { canvas: true, board: false },
  "business/[projectId]": { canvas: true, board: true },
  "business/[projectId]/guidebook": { canvas: false, board: false },
  directions: { canvas: false, board: false },
  read: { canvas: false, board: false },
  workspace: { canvas: false, board: false },
};

describe("the frame by route", () => {
  it("lists every page of the app", () => {
    const pages = (readdirSync(new URL(".", import.meta.url), { recursive: true }) as string[])
      .filter((file) => /(^|\/)page\.tsx$/.test(file))
      .map((file) => file.replace(/\/?page\.tsx$/, ""));
    expect(pages.sort()).toEqual(Object.keys(ROUTES).sort());
  });

  it.each(Object.entries(ROUTES))("route /%s", (route, frame) => {
    const segments = route
      .split("/")
      .filter(Boolean)
      .map((s) => (s === "[projectId]" ? "11111111-1111-4111-8111-111111111111" : s));
    expect(isCanvasRoute(segments)).toBe(frame.canvas);
    expect(isBoardRoute(segments)).toBe(frame.board);
  });

  it("takes two segments under `business` only", () => {
    for (const segments of [
      ["directions", "new"],
      ["workspace", "x"],
      ["account", "x"],
    ]) {
      expect(isCanvasRoute(segments), segments.join("/")).toBe(false);
      expect(isBoardRoute(segments), segments.join("/")).toBe(false);
    }
  });

  it("leaves the page of an unknown address as it is", () => {
    expect(isCanvasRoute(["/_not-found"])).toBe(false);
  });
});
