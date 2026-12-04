import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Row, RowList } from "./RowList";

/**
 * The refusals of tech notes 56.3. The first three are type errors: `pnpm typecheck` compiles this
 * file, and an `@ts-expect-error` that no longer expects an error fails it. The last two are render
 * errors, read here on the server.
 */
describe("Row refuses what tech notes 56.3 refuses", () => {
  it("refuses href and onClick together", () => {
    // @ts-expect-error a row is a link or a button, never both
    createElement(Row, { title: "x", href: "#a", onClick: () => undefined });
    expect(true).toBe(true);
  });

  it("refuses selected and current together", () => {
    // @ts-expect-error a row is picked or it is the one happening now, never both
    createElement(Row, { title: "x", selected: true, current: true });
    expect(true).toBe(true);
  });

  it("refuses disabled with href", () => {
    // @ts-expect-error a link is never disabled
    createElement(Row, { title: "x", href: "#a", disabled: true });
    expect(true).toBe(true);
  });

  it("accepts each allowed form", () => {
    createElement(Row, { title: "x" });
    createElement(Row, { title: "x", href: "#a", selected: true });
    createElement(Row, { title: "x", onClick: () => undefined, disabled: true });
    createElement(Row, { title: "x", current: true });
    expect(true).toBe(true);
  });

  it("refuses an interactive row in a dl at render", () => {
    expect(() =>
      renderToStaticMarkup(
        createElement(RowList, {
          as: "dl",
          children: createElement(Row, { title: "x", href: "#a" }),
        }),
      ),
    ).toThrow("Row: a row in a dl is not a link or a button");
  });

  it("renders a link row as a list item holding the link, and a dl row as dt and dd", () => {
    const list = renderToStaticMarkup(
      createElement(RowList, { children: createElement(Row, { title: "x", href: "#a" }) }),
    );
    expect(list).toContain("<li><a");
    const dl = renderToStaticMarkup(
      createElement(RowList, {
        as: "dl",
        children: createElement(Row, { title: "name", meta: "hex" }),
      }),
    );
    expect(dl).toMatch(
      /<dl[^>]*><div[^>]*><dt[^>]*>name<\/dt><dd[^>]*><span[^>]*>hex<\/span><\/dd><\/div><\/dl>/,
    );
  });
});
