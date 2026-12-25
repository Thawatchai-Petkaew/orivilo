import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * ORV-379 design section 21, 1 and 3. There is no DOM here: `useSyncExternalStore` is replaced by
 * one that asks the browser's snapshot, `document` is a jar of cookies, and the action is a spy.
 */
const state = vi.hoisted(() => ({
  segment: "business/new",
  keep: vi.fn<(theme: string) => Promise<void>>(),
  subscribe: undefined as undefined | ((listener: () => void) => () => void),
}));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useSyncExternalStore: (
    subscribe: (listener: () => void) => () => void,
    snapshot: () => unknown,
  ) => {
    state.subscribe = subscribe;
    return snapshot();
  },
}));
vi.mock("next/navigation", () => ({
  useSelectedLayoutSegments: () => state.segment.split("/"),
}));
vi.mock("./canvas-theme-action", () => ({ keepCanvasTheme: state.keep }));

const { ShellTheme, useCanvasTheme } = await import("./ShellTheme");

const jar = { cookie: "" };
/** The `setTheme` the shell last handed down. */
const handed = vi.fn<(press: (theme: "dark" | "light") => void) => void>();
const press = (theme: "dark" | "light") => handed.mock.lastCall?.[0](theme);
function Press() {
  handed(useCanvasTheme()!.setTheme);
  return null;
}
const mode = (server: "dark" | "light" = "dark") =>
  /data-mode="([^"]*)"/.exec(
    renderToStaticMarkup(
      <ShellTheme theme={server}>
        <Press />
      </ShellTheme>,
    ),
  )?.[1];

beforeEach(() => {
  jar.cookie = "";
  state.segment = "business/new";
  state.keep.mockReset().mockResolvedValue(undefined);
  vi.stubGlobal("document", jar);
});
afterEach(() => vi.unstubAllGlobals());

describe("the theme on screen", () => {
  it("is the cookie's at each route, so another tab's change is taken (21, 3)", () => {
    jar.cookie = "other=1; orv-canvas-theme=dark";
    expect(mode()).toBe("dark");
    jar.cookie = "other=1; orv-canvas-theme=light";
    state.segment = "business/11111111-1111-4111-8111-111111111111";
    expect(mode()).toBe("light");
  });

  it("is the server's where the browser holds no cookie", () => {
    expect(mode("light")).toBe("light");
  });

  it("on a press writes the cookie in the page, tells the store, then asks the server (21, 1)", () => {
    mode();
    const told = vi.fn(() => expect(jar.cookie).toContain("orv-canvas-theme=light"));
    const stop = state.subscribe?.(told);
    press("light");
    stop?.();
    expect(jar.cookie).toContain("orv-canvas-theme=light; Path=/; Max-Age=31536000");
    expect(told).toHaveBeenCalledOnce();
    expect(state.keep.mock.calls).toEqual([["light"]]);
  });

  it("keeps the look and says nothing when the server call fails", async () => {
    mode();
    const caught = vi.fn();
    state.keep.mockReturnValue({ catch: caught } as unknown as Promise<void>);
    press("light");
    expect(caught).toHaveBeenCalledOnce();
    expect(() => caught.mock.calls[0]?.[0](new Error("offline"))).not.toThrow();
    expect(jar.cookie).toContain("orv-canvas-theme=light");
  });
});
