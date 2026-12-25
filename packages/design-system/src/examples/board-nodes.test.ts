import { BOARD_NODES, type BusinessView } from "@orivilo/intent-engine";
import { describe, expect, it } from "vitest";
import { messagesFor } from "../i18n/messages/index";
import { SKIPPED_VIEW, THAI_VIEW } from "./business-fixtures";
import { boardGraphOf } from "./business-graph";
import { allDecided } from "./expression-fixtures";
import { pickedView } from "./logo-mark-fixtures";

/**
 * ORV-382 tech notes section 3, task T1. A save of the board is checked against the engine's
 * `BOARD_NODES`, and a node outside that list is refused as `unknown`: its card would never keep the
 * place a person gave it. The card that adds a node to the board therefore adds its id in the same
 * PR, to `BUSINESS_NODES`, `FOUNDATION_NODES` or `OTHER_CARDS` (`business/board.ts` in the engine).
 * A node that only some boards draw brings a view that draws it here.
 */
const VIEWS: ReadonlyArray<[string, BusinessView]> = [
  ["a brand with only its form, every optional answer skipped", SKIPPED_VIEW],
  ["a brand with its form filled in", THAI_VIEW],
  ["a brand with every node decided", allDecided("th")],
  ["a brand with a logo picked", pickedView("th", "ready")],
];

describe("BOARD_NODES holds every node the board draws", () => {
  it.each(VIEWS)("%s", (_name, view) => {
    const drawn = boardGraphOf(view, messagesFor("th")).nodes.map((node) => node.id);
    expect(drawn.length).toBeGreaterThan(0);
    expect(drawn.filter((id) => !(BOARD_NODES as readonly string[]).includes(id))).toEqual([]);
  });
});
