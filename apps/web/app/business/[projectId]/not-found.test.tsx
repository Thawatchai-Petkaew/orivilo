import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { webMessages } from "../../../i18n/messages";

vi.mock("server-only", () => ({}));
vi.mock("../../../i18n/LocaleSwitch", () => ({ LocaleSwitch: () => null }));
const state = vi.hoisted(() => ({ locale: "en" as "en" | "th", theme: "" }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (state.theme === "" ? undefined : { value: state.theme }) }),
}));
vi.mock("../../../i18n/locale", async () => {
  const { webMessages: all } = await import("../../../i18n/messages");
  return { getWebMessages: async () => ({ locale: state.locale, m: all[state.locale] }) };
});

const { default: ProjectNotFound, generateViewport } = await import("./not-found");

// ORV-379 design section 10: the board's route draws no shell header, so its 404 brings it.
describe.each(["th", "en"] as const)("a board's not-found page in %s", (locale) => {
  it("shows the app header over today's 404", async () => {
    state.locale = locale;
    const html = renderToStaticMarkup(await ProjectNotFound());
    expect(html.match(/<header[\s>]/g)).toHaveLength(1);
    expect(html.indexOf("<header")).toBeLessThan(html.indexOf("<main"));
    expect(html).toContain(webMessages[locale].notFound.heading);
  });
});

// ORV-379 design section 21, 4: the empty document of the 404 is in the board's theme.
describe("the not-found page's viewport", () => {
  it.each([
    ["", { colorScheme: "dark", themeColor: "#060606" }],
    ["light", { colorScheme: "light", themeColor: "#F1F1F1" }],
  ])("with the cookie %j is the board's", async (theme, viewport) => {
    state.theme = theme;
    expect(await generateViewport()).toEqual(viewport);
    state.theme = "";
  });
});
