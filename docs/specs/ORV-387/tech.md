---
issue: ORV-387
version: 2
---

# ORV-387 tech: the rule that lays the board out

Section 11 of `docs/specs/ORV-380/design.md` as of 2026-12-25, copied here because that branch merges later. "This card" below is ORV-380. Its pictures (`mock/board-13-*.png`, `mock/board-20-*.png`) stand on that branch. Where the built rule differs from that section, this copy says what is built (v2).

## The rule

`placeBoard({ stages, nodes, links })` in `canvas-board/place.ts`. Pure: no clock, no random source, no measuring, so the same board gives the same places on every machine.

1. **Columns.** A node stands in the column after its last source, and a stage starts after the last column of the stage before it.
2. **A link that passes a column gets a place in it,** like a card with no height.
<<<<<<< 2c983807
3. **Order.** The one with the fewest crossings. Eight fixed starts: path order with the odd, the even, both or no columns turned round, and the long links laid longest first or last. In each, every item tries every place of its column and every long link takes its cheapest way column by column, until a round brings nothing, eight rounds at the most. The first of the best wins, and a start with no crossing ends the search. The search compares 17 million pairs of line pieces at the most (`MOST_COMPARISONS`, about 0.3 s on the machine it was tried on), whatever the links are, on a board of up to 63 nodes (from 64 with every pair linked, the one count kept back is over it by itself): in every item's tries, in every way of a long link, and in the first laying of the long links. When the ceiling is reached the best order so far stands, and any order gives places without a fault. The nodes come in path order: it settles every tie and the search starts from it, so another order can leave more crossings.
=======
3. **Order.** The one with the fewest crossings. Eight fixed starts: path order with the odd, the even, both or no columns turned round, and the long links laid longest first or last. In each, every item tries every place of its column and every long link takes its cheapest way column by column, until a round brings nothing, eight rounds at the most. The first of the best wins, and a start with no crossing ends the search. The search compares 17 million pairs of line pieces at the most (`MOST_COMPARISONS`, about 0.3 s on the machine it was tried on), whatever the links are: in every item's tries, in every way of a long link, and in the first laying of the long links. When the ceiling is reached the best order so far stands, and any order gives places without a fault. The nodes come in path order: it settles every tie and the search starts from it, so another order can leave more crossings.
>>>>>>> feature/ORV-369-canvas-chat
4. **Heights.** Every item as near to the ports it hangs on as the least distances let it: least squares that keeps the order (pool adjacent violators). Six rounds from the sources and back from the targets, twelve from both. Between two passing points of one link the pull is 8 times a card's, so a long line stays straight; then it runs level where there is room.
5. **Out.** Places on a grid of 8 (`PLACE_STEP`; the board's own `GRID` is 24, so a board laid out by this rule has to snap by 8 when a node is moved by hand, which is ORV-382's), the order of each node's input ports from top to bottom as the lines arrive, and the level stretches of every link. A level line within 12 px of a port takes the port's height, and a card narrower than its column sends its line level to the column's edge.

| Distance                                        | Board px                     |
| ----------------------------------------------- | ---------------------------- |
| Lane between two columns                        | 96                           |
| Between two cards                               | 72 or more                   |
| Between a card and a passing line               | 24 under a card, 72 over one |
| Between two passing lines                       | 24                           |
| First port under the card's top, then the pitch | 32, 24                       |

<<<<<<< 2c983807
A level line that takes a port's height (step 5) moves 8 without looking at its neighbours, so beside such a line the 24 under a card can be 16, the 72 over a card can be 64, and two passing lines that both move can be 8 apart.

- **A card's ports stand inside its room:** a new node's room is at least 32 + 24 x (inputs - 1), or lines arrive under the card.
=======
A level line that takes a port's height (step 5) moves 8 without looking at its neighbours, so beside such a line the two distances of 24 can be 16 and the 72 over a card can be 64.

>>>>>>> feature/ORV-369-canvas-chat
- **A card with no link** stands in rows under the last column of its stage.
- **A node's place reads its room, not its height.** The room is the most its body ever takes, so nothing moves when a body fills. Rooms belong to the kind of body, and a story per body holds its longest state against its room. The told nodes are the person's own and never go out of date, so their rooms leave the reason strip out.

<!-- prettier-ignore -->
| Body | Tallest measured | Room |
| --- | --- | --- |
<<<<<<< 2c983807
| Quotes, one field (market) and two | 246, 353 | 248, 360 |
| Sentence of seven lines, of five, a name | 416, 361, 300 | 416, 368, 304 |
| Scales, the words or a draft quoted whole | 496 | 496 |
| Picture of a kind | 290 | 296 |
| Logo mark, colour, type | 367, 302, 296 | 376, 320, 304 |
=======
| Quotes, one field (market) and two | 239, 346 | 248, 352 |
| Sentence of seven lines, of five, a name | 389, 335, 274 | 392, 344, 280 |
| Scales | 458 | 464 |
| Picture of a kind | 290 | 296 |
| Logo mark, colour, type | 367, 263, 296 | 376, 296, 304 |
>>>>>>> feature/ORV-369-canvas-chat
| Later, set by their own cards. Used here to try the rule | | wording 336, mood board 360, brand in use 560 wide and 360, book 480 wide and 416, a chapter 264 |

### Tried on 13 and on 20 nodes

`mock/board-13-th-dark.png`, `mock/board-13-en-light.png`, `mock/board-20-th-dark.png`, `mock/board-20-th-light.png`. The 20 are today's 13 and seven to come: brand words (ORV-376), mood board (ORV-370), brand in use (ORV-371), the Brand Book and three chapters (ORV-361), with ORV-364's link from colour to logo mark.

<<<<<<< 2c983807
The pictures, the sizes and the zooms below are the tried rule's, on the rooms before they were measured on the built bodies. With the measured rooms the built rule keeps 0 and 5 crossings; the 13 take 2816 x 1464 board px of cards and the 20 take 4464 x 2304. `place.test.ts` holds both sets of places.
=======
The pictures, the size and the zooms of the 20 below are the tried rule's. The built rule stands the 20 in other places (the board is 2288 high where the tried one is 2104, with the same 5 crossings), so ORV-380's task B1 does not measure against them. The 13 stand where the tried rule put them.
>>>>>>> feature/ORV-369-canvas-chat

<!-- prettier-ignore -->
| | 13 nodes, 20 links | 20 nodes, 32 links |
| --- | --- | --- |
| Columns, board with stages | 7, 2864 x 1544 | 10, 4512 x 2152 |
| Crossings | 0 | 5 |
| A line behind a card | none | none |
| Least distance of two cards, by their rooms | 72 | 72 |
| Zoom that shows all at 1280 x 800, 1440 x 900, 1920 x 1080 | 0.43, 0.49, 0.64 | 0.27, 0.31, 0.42 |
| Processor time, first call and later | about 35 ms, 9 ms | about 16 ms after the first |

- Drawn and measured on 40 boards (the 13 in four moments of the run and the 20 in one, in Thai and English, in windows of 1280 x 800 to 2560 x 1318): no label, card or stage name lies on another, and no line runs under a card.
- 500 made-up boards of 5 to 25 nodes, seeded: none with a fault.
<<<<<<< 2c983807
- **13 nodes, the places the built rule gives:** situation 0, 896; market 416, 352; audience 416, 672; business core 416, 1104; Positioning 832, 728; personality 1248, 312; architecture 1248, 1064; core idea 1664, 480; name 1664, 920; colour 2080, 0; typography 2080, 392; logo type 2080, 984; logo mark 2496, 832.
=======
- **13 nodes, the places the tried rule gave:** situation 0, 864; market 416, 328; audience 416, 648; business core 416, 1072; Positioning 832, 696; personality 1248, 312; architecture 1248, 1016; core idea 1664, 464; name 1664, 880; colour 2080, 0; typography 2080, 368; logo type 2080, 936; logo mark 2496, 792. If the built rule gives others, what decides is no crossing, no line behind a card and 72 between two cards; the test then holds the new places and the pictures are looked at again.
>>>>>>> feature/ORV-369-canvas-chat
- **What a new node needs:** a stage, a width, its body's room, and its links in the engine. No coordinates, no port order. `BUSINESS_POSITIONS` keeps its name and its keys in path order and is worked out once when the module loads; `INPUT_ORDER` and `DERIVED_TARGETS` go.
- **The lines round the parts of the board** are ORV-379's (`stage-lines.tsx`, dashed, 40 px round the cards, the name inside). Two of them fit in a lane of 96 with 16 to spare. This layout asks two things of them: the line of a link that passes a part lies inside it, and under zoom 0.65 the top edge stands high enough for the far name of the first card (24 px on screen) and the part's own name over it. The pictures here draw them closer, with the name outside.
- **The frames of the run get smaller, because the cards now hold the work.** Positioning with the four told nodes is 1152 x 1006 with the sample's answers; today it is about 1264 x 640. In ORV-379's free part, with the line and the small map there:

| Framed set                          | 1280 x 800 | 1440 x 900 | 1920 x 1080 |
| ----------------------------------- | ---------- | ---------- | ----------- |
| Positioning and the four told nodes | 0.48       | 0.57       | 0.75        |
| Personality, core idea, Positioning | 0.74       | 0.89       | 1           |
| The six nodes of the run's end      | 0.40       | 0.49       | 0.64        |
| All 13, the list closed             | 0.36       | 0.43       | 0.57        |

Recommended for ORV-379's sums: a frame never goes under 0.65 while the node it is about stays whole. It centres on that node, and the others run on under a part or the window's edge, which that design allows already (section 15, decision 5).
