import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));

const { default: WorkspacePage } = await import("./page");

// ORV-161 row 1: the layout renders no landmark for the page body, so the page owns its one main.
describe("/workspace", () => {
  it("renders the reference screen inside one main", () => {
    const html = renderToStaticMarkup(<WorkspacePage />);
    expect(html.match(/<main[\s>]/g)).toHaveLength(1);
    const main = /<main[^>]*>([\s\S]*)<\/main>/.exec(html)?.[1] ?? "";
    // ORV-325 row 24: the title is two-toned, so the h1 holds a span; read its text with the tags removed.
    const h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(main)?.[1] ?? "";
    expect(h1.replace(/<[^>]*>/g, "")).toBe("ทีมออกแบบ Brand Canvas");
    expect(html.startsWith("<main")).toBe(true);
  });

  // ORV-325 row 24: the quiet second part of the title sits in the title-rest span, inside the h1.
  it("puts the rest of the title in the title-rest span", () => {
    const html = renderToStaticMarkup(<WorkspacePage />);
    const h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1] ?? "";
    const rest = /<span class="ds-page-header__title-rest">([^<]*)<\/span>/.exec(h1)?.[1];
    expect(rest).toBe("Brand Canvas");
  });
});
