import { captureLines } from "@orivilo/auth/log-testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const set = vi.hoisted(() => vi.fn());
// `cookies` alone: an action that asked for the request's headers or a session would fail here.
vi.mock("next/headers", () => ({ cookies: async () => ({ set }) }));

const { keepCanvasTheme } = await import("./canvas-theme-action");

let capture: ReturnType<typeof captureLines>;
beforeEach(() => {
  set.mockReset();
  capture = captureLines();
});
afterEach(() => {
  capture.restore();
  vi.unstubAllEnvs();
});

// ORV-379 design section 21, 1: the server sets the theme's cookie for a year.
describe("keepCanvasTheme", () => {
  it.each(["dark", "light"])(
    "sets %s for a year, readable by the page, and logs nothing",
    async (value) => {
      await keepCanvasTheme(value);
      expect(set.mock.calls).toEqual([
        [
          "orv-canvas-theme",
          value,
          { path: "/", maxAge: 31_536_000, sameSite: "lax", httpOnly: false, secure: false },
        ],
      ]);
      expect(capture.lines).toEqual([]);
    },
  );

  it("is Secure in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    await keepCanvasTheme("light");
    expect(set.mock.calls[0]?.[2]).toMatchObject({ secure: true });
  });

  it.each([undefined, null, "", "Light", "system", " dark", 1, ["dark"], { theme: "dark" }])(
    "takes nothing but dark and light: %j sets nothing",
    async (value) => {
      await keepCanvasTheme(value);
      expect(set).not.toHaveBeenCalled();
      expect(capture.lines).toEqual([]);
    },
  );
});
