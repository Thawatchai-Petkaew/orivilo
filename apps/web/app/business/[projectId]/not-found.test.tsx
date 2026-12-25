import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { webMessages } from "../../../i18n/messages";

vi.mock("server-only", () => ({}));
vi.mock("../../../i18n/LocaleSwitch", () => ({ LocaleSwitch: () => null }));
const state = vi.hoisted(() => ({ locale: "en" as "en" | "th", path: "" }));
vi.mock("next/navigation", () => ({ usePathname: () => state.path }));
vi.mock("../../../i18n/locale", async () => {
  const { webMessages: all } = await import("../../../i18n/messages");
  return { getWebMessages: async () => ({ locale: state.locale, m: all[state.locale] }) };
});

const { default: ProjectNotFound } = await import("./not-found");

const ID = "11111111-1111-4111-8111-111111111111";

// ORV-379 design section 10: the board's route draws no shell header, so its 404 brings it; the
// guidebook under it keeps the shell's own and must not get a second.
describe.each(["th", "en"] as const)("a project's not-found page in %s", (locale) => {
  const render = async (path: string) => {
    state.locale = locale;
    state.path = path;
    return renderToStaticMarkup(await ProjectNotFound());
  };

  it("shows the app header over today's 404 on the board's address", async () => {
    const html = await render(`/business/${ID}`);
    expect(html.match(/<header[\s>]/g)).toHaveLength(1);
    expect(html.indexOf("<header")).toBeLessThan(html.indexOf("<main"));
    expect(html).toContain(webMessages[locale].notFound.heading);
  });

  it("adds no header under the guidebook's address", async () => {
    const html = await render(`/business/${ID}/guidebook`);
    expect(html).not.toContain("<header");
    expect(html).toContain(webMessages[locale].notFound.heading);
  });
});
