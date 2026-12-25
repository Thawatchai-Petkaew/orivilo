import { type BoardNodeId, linkProblem } from "@orivilo/intent-engine";
import { describe, expect, it } from "vitest";
import { messagesFor } from "../i18n/messages/index";
import { boardGraphOf } from "./business-graph";
import { allDecided } from "./expression-fixtures";
import { pickedView } from "./logo-mark-fixtures";

/**
 * ORV-372 tech notes section 2, task L1. The engine refuses a hand-drawn link that repeats a line of
 * the board or goes against one, and it cannot see the board: it asks its own lists. So a card that
 * draws a new line between two of the brand's nodes brings it into those lists too (`BUSINESS_EDGES`,
 * `FOUNDATION_REQUIRES` or `DRAFT_READS`). They may hold more than the board draws.
 */
describe("the rule for hand-drawn links knows every line the board draws", () => {
  it.each([
    ["a brand with every node decided", allDecided("th")],
    ["a brand with a logo picked", pickedView("th", "ready")],
  ])("%s", (_name, view) => {
    const { edges } = boardGraphOf(view, messagesFor("th"));
    expect(edges.length).toBeGreaterThan(0);
    for (const { source, target } of edges) {
      const [from, to] = [source as BoardNodeId, target as BoardNodeId];
      expect(linkProblem([], from, to), `${from}>${to}`).toBe("used");
      expect(linkProblem([], to, from), `${to}>${from}`).toBe("circle");
    }
  });
});
