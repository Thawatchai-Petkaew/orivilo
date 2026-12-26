---
issue: ORV-372
lane: L
version: 2.5
---

# ORV-372: a person links nodes by hand, and the node it goes into uses it in its next draft

## Acceptance criteria

The numbers of the rows are the card's. The look and every word: `design.md`.

| #   | Given                                                      | When                                                                                                                                  | User sees                                                                                                                                                                                                              | Data effect                                                                                                   |
| --- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| 1   | A brand's board is open                                    | The person drags a link from a node                                                                                                   | The nodes that can take it stand out, in words as well as in look. Over a node that cannot, the reason shows in words before the drop                                                                                  | None                                                                                                          |
| 2   | They are dragging a link                                   | They let go anywhere on the body of a node that can take it                                                                           | The link, on that node's one input for extra sources                                                                                                                                                                   | The link is saved                                                                                             |
| 3   | A link was drawn                                           | They look at the board, also after a reload                                                                                           | Their own link looks different from the brand's own links, with "คุณเชื่อมเอง" / "Linked by you" and a control that removes it. The brand's own links stay and have no such control                                    | The link is one stored row                                                                                    |
| 4   | The node that takes the link already has a draft           | The link is drawn                                                                                                                     | That node is marked out of date in the ORV-368 way, and so is what rests on it, once the node's own value changes. The old result stays readable, and the cost shows before the press                                  | Nothing is drafted, drawn or paid for until the person asks                                                   |
| 5   | A node has links                                           | It is drafted next                                                                                                                    | The panel names the linked nodes among the sources                                                                                                                                                                     | The draft uses the text each linked node holds at that moment, and the result records the nodes and the texts |
| 6   | A result rests on a linked text                            | The link is removed, or the source's text changes                                                                                     | The same mark as row 4. When the value goes back to what it was, the mark clears                                                                                                                                       | As row 4                                                                                                      |
| 7   | The mood board feeds the logo mark                         | They try to link the logo mark into the mood board                                                                                    | Refused while dragging, because it would go in a circle                                                                                                                                                                | Refused again on the server, and nothing is stored                                                            |
| 8   | A node has nothing yet                                     | They try to link it                                                                                                                   | "{source} ยังไม่มีข้อมูลให้ใช้" / "{source} has nothing to use yet."                                                                                                                                                   | None                                                                                                          |
| 9   | A node has three links                                     | They try a fourth                                                                                                                     | "เชื่อมเพิ่มได้ไม่เกินสามโนด เอาเส้นหนึ่งออกก่อน" / "You can link up to three nodes. Remove one first."                                                                                                                | None, also when two tabs try at the same moment                                                               |
| 10  | A keyboard, a screen reader, or a pointer that cannot drag | They link nodes                                                                                                                       | The panel offers "ใช้ข้อมูลจากโนดอื่นด้วย" / "Also use another node" and lists only the nodes that would change something. The board's own keyboard connect works too, and every refusal is read out (WCAG 2.2, 2.5.7) | As rows 2 and 6                                                                                               |
| 11  | A linked text holds an order to the model                  | The node it goes into is drafted                                                                                                      | A normal draft. The order is not carried out                                                                                                                                                                           | The text is recorded as data                                                                                  |
| 12  | A project the person cannot open                           | A link is sent for it                                                                                                                 | The one `not-found` answer                                                                                                                                                                                             | Nothing is stored                                                                                             |
| 13  | The approved prototype beside the built board, dark first  | A link while it is dragged, a node that can take it, a node that refuses it with the reason, the person's own link beside the brand's | As good as the prototype, from the components we have                                                                                                                                                                  | The pairs of pictures go on the card                                                                          |

## Why

The owner decided on 2026-12-24 that people can draw links between nodes by hand in the MVP ("ให้ลากเองได้"). Today every link comes from the brand's own rules, and the board opens as view only, so nobody can say "use this too".

## Bounds

- **One rule holds the card together:** a link means "use this node too when you draft that one". A link that would change nothing is refused.
- **What takes a link:** the mood board (ORV-370) and the logo mark (ORV-364), up to three links each. What each of them can take, and the words of every refusal: `tech.md` section 2.
- **The colour takes none.** Its request already reads all the person's answers and what the strategy nodes hold, so a link would change nothing. Someone who tries is told so.
- **Defaults the owner has not decided,** in section 09 of the Master Plan until they answer: these two nodes, the number three, and that the brand's own links cannot be removed.
- Competitive frame never goes into a picture, because its text names other brands (ADR 0009 point 6). In any other linked text a name from the person's own list of competitors is taken out, and the panel says so.
- No AI call, price, limit or model is added, and no paid run of this card's own. The set of ORV-364 holds an ordinary linked text and one that holds an order. The set of ORV-370 holds only the order so far; its second run, which waits for the owner's yes in any case, takes ordinary linked texts into brands it draws anyway.
- The board mode, the undo history and the door are those of ORV-382. The look rule of ORV-110 comment 11542 holds.
- A linked text is untrusted. Security reviews round 0 of both server PRs: `tech.md` section 9.
- Thai and English together. No middle dot and no long dash.

## Rows per PR

Three PRs, one more than the card says, so that the first can be built before rounds 3 and 4 are merged. The builder writes each PR's number here before the qa walk.

1. PR of the rules and the storage: rows 9 and 12, and the data effect of rows 2 and 3. It holds the logo mark's pairs, because the mood board is no node before ORV-370
2. PR of the drafts: rows 5, 7 and 11, and the data effect of rows 4 and 6
3. PR of the board and the panel: rows 1-10, 13

## Rows that render nothing

In the first two PRs: every row they hold. They are proven in the engine's tests, at the doors and in the database tests. qa walks the rows of the third signed in on staging (`docs/specs/ORV-382/tech.md` section 0).

## Out of scope

A link that takes the place of another one, dropping a link on the empty board to add a node, links into the core idea, links that the chat draws, a note on a link that says how to use it, and links from a note or a reference picture.

## Changelog

- v2.5 (2026-12-26): tech notes only: what going back to an older app does to a page that is still open (section 11).
- v2.4 (2026-12-25): tech notes only: task L11 names its two client files and their tests.
- v2.3 (2026-12-25): tech notes only, after the first PR (head 2005950): the call that waits for links, one step back for one press, and what that PR settled (section 5).
- v2.2 (2026-12-25): tech notes only, after the review of the planning documents (ORV-110 comment 11584): what a caller hands a picture door since ORV-388, and why a linked draft goes in without the mark "draft" (sections 4 and 7). No row changed.
- v2.1 (2026-12-25): the look, `design.md`, drawn on the approved prototype with the links this card allows. The words on a link stand where no card covers them; a refusal names only the nodes that take this source.
- v2 (2026-12-25): after the review of operations: the colour takes no link, a competitor's name is taken out instead of the link being refused, row 7 moves to the second PR, and what the evaluation sets really hold.
- v1 (2026-12-25): first version, from the card.
