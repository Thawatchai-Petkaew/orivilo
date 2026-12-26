import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CanvasBoard } from "./CanvasBoard";

const MESSAGE =
  "CanvasBoard: ground none is for a present board; an edit board's status line is its live region (ORV-347 D5)";
const board = (variant: "edit" | "present", ground?: "board" | "none" | "window") =>
  createElement(CanvasBoard, {
    graph: { nodes: [], edges: [] },
    label: "board",
    variant,
    ...(ground ? { ground } : {}),
  });

/** ORV-347 `signin-stage-1` clause 10 and tech notes D5: the board option that drops the status line. */
describe("the board option ground (ORV-347)", () => {
  it("refuses ground none on an edit board", () => {
    expect(() => renderToStaticMarkup(board("edit", "none"))).toThrow(MESSAGE);
  });

  it("refuses ground none on a board whose variant is left out, which is an edit board", () => {
    expect(() =>
      renderToStaticMarkup(
        createElement(CanvasBoard, {
          graph: { nodes: [], edges: [] },
          label: "board",
          ground: "none",
        }),
      ),
    ).toThrow(MESSAGE);
  });

  it("draws a present board with no ground: data-ground, no read-only words, no status line", () => {
    const html = renderToStaticMarkup(board("present", "none"));
    expect(html).toContain('data-ground="none"');
    expect(html).not.toContain("ds-board__mode");
    expect(html).not.toContain("ds-board__status");
  });

  // D14: the library's own option, so the markup holds no credit and no link to the library's site.
  it("renders no credit of the board library with ground none, and keeps it on every other board", () => {
    const none = renderToStaticMarkup(board("present", "none"));
    expect(none).not.toContain("react-flow__attribution");
    expect(none).not.toContain("reactflow.dev");
    for (const html of [
      renderToStaticMarkup(board("present")),
      renderToStaticMarkup(board("present", "board")),
      renderToStaticMarkup(board("edit")),
    ]) {
      expect(html).toContain("react-flow__attribution");
    }
  });

  it("leaves the default board's markup as it was: no data-ground, the words and the status line", () => {
    for (const html of [
      renderToStaticMarkup(board("present")),
      renderToStaticMarkup(board("present", "board")),
    ]) {
      expect(html).not.toContain("data-ground");
      expect(html).toContain("ds-board__mode");
      expect(html).toContain("ds-board__status");
    }
    expect(renderToStaticMarkup(board("edit"))).toContain("ds-board__status");
  });
});

/** ORV-379 design 14: the window's own ground is a present board. */
describe("the board option ground window (ORV-379)", () => {
  const message = "CanvasBoard: ground window is for a present board (ORV-379)";

  it("refuses ground window on an edit board", () => {
    expect(() => renderToStaticMarkup(board("edit", "window"))).toThrow(message);
  });

  it("renders it on a present board", () => {
    expect(renderToStaticMarkup(board("present", "window"))).toContain('data-ground="window"');
  });
});
