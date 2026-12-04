import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Backdrop } from "../backdrop/Backdrop";
import { Card } from "../card/Card";
import { Table } from "../table/Table";
import { Panel } from "./Panel";

const MESSAGE =
  "Panel: a nested panel never holds a nested panel, and a top panel holds tiles, never a panel (uil-layer-1)";
const table = (surface: "card" | "panel") =>
  createElement(Table<{ id: string }>, {
    caption: "t",
    columns: [{ key: "id", header: "id" }],
    rows: [{ id: "a" }],
    rowKey: (row) => row.id,
    surface,
  });

/** The refusals of tech notes 56.2, 56.4, 56.5 and 56.7, which are render errors. */
describe("the ladder refusals (uil-layer-1, uil-glass-1)", () => {
  it("refuses a Panel inside a Panel", () => {
    expect(() =>
      renderToStaticMarkup(createElement(Panel, null, createElement(Panel, null, "x"))),
    ).toThrow(MESSAGE);
  });

  it("refuses a Panel inside a Card top panel", () => {
    expect(() =>
      renderToStaticMarkup(
        createElement(
          Backdrop,
          null,
          createElement(Card, { variant: "panel" }, createElement(Panel, null, "x")),
        ),
      ),
    ).toThrow(MESSAGE);
  });

  it("refuses a Panel inside a Table panel's cell", () => {
    expect(() =>
      renderToStaticMarkup(
        createElement(
          Backdrop,
          null,
          createElement(Table<{ id: string }>, {
            caption: "t",
            columns: [{ key: "id", header: "id", cell: () => createElement(Panel, null, "x") }],
            rows: [{ id: "a" }],
            rowKey: (row) => row.id,
            surface: "panel",
          }),
        ),
      ),
    ).toThrow(MESSAGE);
  });

  it("holds a Panel in a default Card and in a Table on the card", () => {
    expect(() =>
      renderToStaticMarkup(createElement(Card, null, createElement(Panel, null, "x"))),
    ).not.toThrow();
    expect(() => renderToStaticMarkup(table("card"))).not.toThrow();
  });

  it("refuses a Card top panel outside a Backdrop", () => {
    expect(() => renderToStaticMarkup(createElement(Card, { variant: "panel" }, "x"))).toThrow(
      "Card: a top panel sits on the Backdrop (uil-glass-1)",
    );
  });

  it("refuses a Table panel outside a Backdrop", () => {
    expect(() => renderToStaticMarkup(table("panel"))).toThrow(
      "Table: a panel table sits on the Backdrop (uil-glass-1)",
    );
  });

  it("refuses a Backdrop inside a Backdrop", () => {
    expect(() =>
      renderToStaticMarkup(createElement(Backdrop, null, createElement(Backdrop, null, "x"))),
    ).toThrow("Backdrop: a backdrop never holds a backdrop");
  });

  it("holds a top panel and a panel table on a Backdrop", () => {
    const html = renderToStaticMarkup(
      createElement(Backdrop, null, createElement(Card, { variant: "panel" }, "x"), table("panel")),
    );
    expect(html).toContain('data-variant="panel"');
    expect(html).toContain('data-surface="panel"');
  });

  it("labels a section panel by its title", () => {
    const html = renderToStaticMarkup(
      createElement(Panel, { as: "section", title: "T", children: "x" }),
    );
    expect(html).toMatch(
      /<section aria-labelledby="([^"]+)"[^>]*class="ds-panel"><h3 id="\1" class="ds-panel__title">T<\/h3>/,
    );
  });
});
