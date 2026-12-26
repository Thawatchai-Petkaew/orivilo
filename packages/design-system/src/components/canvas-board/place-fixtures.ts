/**
 * Test data for `place.ts` (ORV-387), not exported from the package: today's 13 nodes with their
 * links, and the 20 the board has when the seven to come stand on it. The rooms are those of
<<<<<<< 2c983807
 * `docs/specs/ORV-387/tech.md`, measured on the built bodies. The links are typed here as the nodes are, so a node the engine gains
=======
 * `docs/specs/ORV-387/tech.md`. The links are typed here as the nodes are, so a node the engine gains
>>>>>>> feature/ORV-369-canvas-chat
 * later changes nothing here.
 */
import type { PlaceInput, PlaceNode } from "./place";

const STAGES = ["told", "strategy", "identity", "book"] as const;

const node = (id: string, stage: string, width: number, room: number): PlaceNode => ({
  id,
  stage,
  width,
  room,
});

/** In path order. */
const NODES_13: PlaceNode[] = [
<<<<<<< 2c983807
  node("situation", "told", 320, 360),
  node("business-core", "told", 320, 360),
  node("audience", "told", 320, 360),
  node("competitive-frame", "told", 320, 248),
  node("positioning", "strategy", 320, 416),
  node("identity-frame", "strategy", 320, 496),
  node("architecture", "strategy", 240, 296),
  node("name", "strategy", 320, 304),
  node("core-idea", "strategy", 320, 368),
  node("logo-type", "identity", 240, 296),
  node("logo-mark", "identity", 320, 376),
  node("color", "identity", 320, 320),
=======
  node("situation", "told", 320, 352),
  node("business-core", "told", 320, 352),
  node("audience", "told", 320, 352),
  node("competitive-frame", "told", 320, 248),
  node("positioning", "strategy", 320, 392),
  node("identity-frame", "strategy", 320, 464),
  node("architecture", "strategy", 240, 296),
  node("name", "strategy", 320, 280),
  node("core-idea", "strategy", 320, 344),
  node("logo-type", "identity", 240, 296),
  node("logo-mark", "identity", 320, 376),
  node("color", "identity", 320, 296),
>>>>>>> feature/ORV-369-canvas-chat
  node("typography", "identity", 320, 304),
];

const LINKS_13: PlaceInput["links"] = [
  ["situation", "business-core"],
  ["situation", "audience"],
  ["situation", "competitive-frame"],
  ["business-core", "positioning"],
  ["audience", "positioning"],
  ["competitive-frame", "positioning"],
  ["positioning", "identity-frame"],
  ["situation", "architecture"],
  ["positioning", "architecture"],
  ["positioning", "name"],
  ["architecture", "name"],
  ["positioning", "core-idea"],
  ["identity-frame", "core-idea"],
  ["architecture", "logo-type"],
  ["name", "logo-type"],
  ["core-idea", "logo-mark"],
  ["logo-type", "logo-mark"],
  ["competitive-frame", "color"],
  ["identity-frame", "color"],
  ["identity-frame", "typography"],
];

export const BOARD_13: PlaceInput = { stages: STAGES, nodes: NODES_13, links: LINKS_13 };

/** Brand words, mood board, brand in use, the Brand Book's cover and three chapters. */
export const BOARD_20: PlaceInput = {
  stages: STAGES,
  nodes: [
    ...NODES_13.slice(0, 9),
    node("wording", "strategy", 320, 336),
    node("mood-board", "identity", 320, 360),
    ...NODES_13.slice(9),
    node("in-use", "identity", 560, 360),
    node("book", "book", 480, 416),
    node("book-brand", "book", 320, 264),
    node("book-logo", "book", 320, 264),
    node("book-colour", "book", 320, 264),
  ],
  links: [
    ...LINKS_13,
    ["identity-frame", "wording"],
    ["positioning", "wording"],
    ["core-idea", "wording"],
    ["identity-frame", "mood-board"],
    ["core-idea", "mood-board"],
    ["color", "logo-mark"],
    ["typography", "in-use"],
    ["color", "in-use"],
    ["logo-mark", "in-use"],
    ["wording", "book"],
    ["mood-board", "book"],
    ["in-use", "book"],
  ],
};
