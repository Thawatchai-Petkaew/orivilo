import { captureLines, expectLineShape } from "@orivilo/auth/log-testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const set = vi.hoisted(() => vi.fn());
// `cookies` and `headers` alone: an action that asked for a session would fail here.
vi.mock("next/headers", () => ({
  cookies: async () => ({ set }),
  headers: async () => new Headers({ "x-request-id": "2f6c0b1e-5a3d-4c7e-8b9a-0d1e2f3a4b5c" }),
}));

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

/** Every captured line, each checked against the line shape. */
const written = () => capture.lines.map((line) => expectLineShape(line));
const line = (rest: object) =>
  expect.objectContaining({
    requestId: "2f6c0b1e-5a3d-4c7e-8b9a-0d1e2f3a4b5c",
    route: "canvas/keepCanvasTheme",
    ...rest,
  });

// ORV-379 design section 21, 1: the server sets the theme's cookie for a year.
describe("keepCanvasTheme", () => {
  it.each(["dark", "light"])(
    "sets %s for a year, readable by the page, and writes one boundary line",
    async (value) => {
      await keepCanvasTheme(value);
      expect(set.mock.calls).toEqual([
        [
          "orv-canvas-theme",
          value,
          { path: "/", maxAge: 31_536_000, sameSite: "lax", httpOnly: false, secure: false },
        ],
      ]);
      expect(written()).toEqual([line({ level: "info", outcome: "ok" })]);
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
      expect(written()).toEqual([
        line({ level: "info", outcome: "refused", reason: "invalid-input" }),
      ]);
    },
  );

  it("writes a failed line by name only when the cookie cannot be set", async () => {
    set.mockImplementation(() => {
      throw new TypeError("secret words");
    });
    await expect(keepCanvasTheme("dark")).rejects.toThrow(TypeError);
    expect(written()).toEqual([
      line({ level: "error", outcome: "failed", reason: "unexpected", errorName: "TypeError" }),
    ]);
  });
});
