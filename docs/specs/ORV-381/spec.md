---
issue: ORV-381
lane: L
version: 1.8
---

# ORV-381: act on the node itself: pick a draft, change one's mind, ask for a new set, and find anything

## Benchmark

In the form of `docs/specs/ORV-229/spec.md`. The outside sources were read on 2026-12-25; a cell says so when it rests on source code or on a search instead of the page. "Ours" was read at `cc2dcc7`. "Add" and "Do not copy" are this spec's choices, and `tech.md` sections 8 to 12 hold them.

### Node toolbar (`NodeToolbar`)

<!-- prettier-ignore -->
| Item | Detail |
| --- | --- |
| Untitled UI | <https://www.untitledui.com/react/components/button-groups>, read as code (`untitleduico/react`, `components/base/button-group/button-group.tsx`). Variants: none; the buttons share one border. Sizes: sm, md (default), lg. States: hover, focus, selected, disabled; one or several items stay selected (React Aria toggle group). Slots: `iconLeading`, `iconTrailing`, a word; the icon alone when there is no word. |
| shadcn/ui | <https://ui.shadcn.com/docs/components/button-group>. `ButtonGroup`, `ButtonGroupSeparator`, `ButtonGroupText`; `orientation`; the size is each button's own. `role="group"`, and Tab goes from button to button. |
| Ours | `role="toolbar"` named after the node. Icons alone, the word and its key in a tooltip, and every button a Tab stop. It is kept inside the left and right edge only. Not shown for several nodes, nor on a board that is view only. |
| Add | The word beside the icon while the bar fits the board, the icon alone when it does not. One Tab stop, then the arrow keys, as the W3C pattern asks from three controls on (<https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/>). The bar goes under the node when there is no room above it. One line that says why an action is not there. The commands and their words come from the host. |
| Do not copy | The selected state (Untitled UI): these buttons act, none stays pressed. The shared border and the separators: the approved prototype has free buttons 2 px apart. Tab from button to button (shadcn/ui): up to six stops on the way to the next node. |

### Right-click menu (`CanvasContextMenu`)

<!-- prettier-ignore -->
| Item | Detail |
| --- | --- |
| Untitled UI | <https://www.untitledui.com/react/components/context-menus>, read as code (`components/base/dropdown/dropdown.tsx`): the Dropdown, opened by a press, a long press or a right click. Slots of an item: `icon` on the left, `label`, `addon` on the right for a key, `avatarUrl`. Sections with a header, separators, submenus, items that can be checked. 248 px wide. |
| shadcn/ui | <https://ui.shadcn.com/docs/components/context-menu>. Group, Label, Item (`inset`; `variant` default or destructive), Checkbox, Radio, Sub, Separator, Shortcut, and an example with icons. |
| Ours | The commands of the registry in groups, each with its label; the key on the right; a destructive one in red. What cannot run is grey. No icon, and nothing says which node the menu is about. |
| Add | The node's name as the heading. The toolbar's own icon before each word, from one shared map. What the host does not do is left out, not grey (row 3). |
| Do not copy | Submenus and items that can be checked: no action of this card needs one. The avatar: no item is a person. |

### Search (`CommandMenu`)

<!-- prettier-ignore -->
| Item | Detail |
| --- | --- |
| Untitled UI | <https://www.untitledui.com/react/components/command-menus>, read through a web search only: its code is not in the open repository. `CommandMenu` with List, Section, Item, Footer; `placeholder`, `emptyState`, `items`, `shortcut` ("⌘/" by default), `filter`; the list as a stack or a grid; six forms in Figma. |
| shadcn/ui | <https://ui.shadcn.com/docs/components/command>, on cmdk. Command, CommandDialog, Input with a search icon, List, Empty, Group with a heading, Item, Separator, Shortcut. |
| Ours | Two modes: commands (Mod+K) and nodes (Mod+F). A node is found by its name and its kind only. No icon, and no second line. |
| Add | One list with groups: nodes, pages of the Brand Book, commands. A node is also found by the text on it, and the row shows the line that matched. An icon before the name; the stage or the chapter after it. |
| Do not copy | The grid (Untitled UI): fewer than twenty nodes and some twenty commands fit a list. The footer with key hints: the shortcut sheet is one key away. cmdk (shadcn/ui): a new dependency for what our list does already. |

### Shortcut sheet (`ShortcutSheet`)

<!-- prettier-ignore -->
| Item | Detail |
| --- | --- |
| Untitled UI | None found by a web search on untitledui.com. |
| shadcn/ui | None. Its parts: `Kbd`, `KbdGroup`, <https://ui.shadcn.com/docs/components/kbd>. |
| Ours | A dialog with the whole registry, by scope. A command of a later story is listed as not available yet. |
| Add | On a board whose host says what it does: those commands and the board's own, and nothing else (row 3). |
| Do not copy | Nothing to refuse. |

### Option pager (new, a part of a node's body)

<!-- prettier-ignore -->
| Item | Detail |
| --- | --- |
| Untitled UI | <https://www.untitledui.com/react/components/carousels>, read as code (`components/application/carousel/carousel-base.tsx`), on Embla. `role="region"`, arrow keys, "Previous slide" and "Next slide", both disabled at the ends. Indicators: dots or lines, md, lg, framed. |
| shadcn/ui | <https://ui.shadcn.com/docs/components/carousel>, on Embla too. Content, Item, Previous, Next; `orientation`, `loop`, `setApi`. |
| Ours | None. The nearest is `Pagination` (ORV-229): `Button` ghost, icon only, with `ChevronLeftIcon` and `ChevronRightIcon`. |
| Add | `OptionPager`: back, "ตัวเลือก 1 จาก 3" / "Option 1 of 3", on. It goes round at the ends, as in the prototype. It browses and never saves. |
| Do not copy | Embla: a new dependency, and a swipe on the node would fight with moving the board. A landmark for each carousel: every node with drafts would join the list of landmarks. Dots with no number: they say where you are by a shape alone. |

## Acceptance criteria

Rows 1 to 10 are the card's. Rows 11 to 14 joined on 2026-12-25 (see Why). The words are those of `design.md`, which also has every state drawn; they are proposals until the built parts stand beside the prototype.

| #   | Given                                                                                                                      | When                                                                                         | User sees                                                                                                                                                                                                                                                                                                                                                                                                                                              | Data effect                                                                                                                                                                                         |
| --- | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | A node holds drafts to choose from: positioning, core idea, colour, logo                                                   | The person looks through them on the node and presses "ใช้ข้อนี้" / "Use this one"           | The pick on the node, with "เลือกแล้ว" / "Picked". An open panel shows it at once, and a pick in the panel shows on the node at once. The other drafts stay                                                                                                                                                                                                                                                                                            | The same saved choice as that press in the panel. Looking through saves nothing                                                                                                                     |
| 2   | A node that AI can draft                                                                                                   | They ask for a new draft on the node                                                         | First a dialog: the node, what stays, and the cost in the button. The press closes it, and the node is being drafted. When a limit or the workspace's spend cap says no, nothing is drafted: the node says why, as after any try that failed, and what stands on it stays                                                                                                                                                                              | One draft call after the press and none before it; the limit and the cap are checked before the call (ADR 0018 decision 4)                                                                          |
| 3   | Any node, or the empty board                                                                                               | They open the toolbar, the right-click menu, the search or the shortcut sheet                | Only actions that work there. One the app does not do yet is left out, not grey                                                                                                                                                                                                                                                                                                                                                                        | None                                                                                                                                                                                                |
| 4   | Any node                                                                                                                   | They press "ถาม AI" / "Ask AI"                                                               | The chat box says it is about this node, and the focus is in its field                                                                                                                                                                                                                                                                                                                                                                                 | None                                                                                                                                                                                                |
| 5   | The board is open                                                                                                          | They search by the name of a node, by words that stand on it, or by a page of the Brand Book | The matches, each with the line that matched. Choosing a node moves the board to it and picks it; choosing a page opens the Brand Book there                                                                                                                                                                                                                                                                                                           | None                                                                                                                                                                                                |
| 6   | A node that is being drafted, or that waits for another node                                                               | Its toolbar opens                                                                            | One line that says why an action is not there                                                                                                                                                                                                                                                                                                                                                                                                          | None                                                                                                                                                                                                |
| 7   | A keyboard, a screen reader or a touch screen                                                                              | They do any of the above                                                                     | Everything the toolbar and the menu do is also in the panel or in the command menu                                                                                                                                                                                                                                                                                                                                                                     | As the row it belongs to                                                                                                                                                                            |
| 8   | Thai or English, light or dark                                                                                             | They do any of the above                                                                     | Every word from the string files, both modes complete                                                                                                                                                                                                                                                                                                                                                                                                  | None                                                                                                                                                                                                |
| 9   | A node with others after it that rest on it                                                                                | They ask for a new draft on the node                                                         | Two choices, each with its cost: this node alone, or this node and the nodes after it, named one by one. What they picked stays until they pick again                                                                                                                                                                                                                                                                                                  | The second choice starts the run of ORV-374 with those nodes: the same queue, the same stop, the same cap                                                                                           |
| 10  | The approved prototype beside the built board, dark first, then light                                                      | The toolbar over a node, the menu, the search, the sheet, a pick on a node, the new draft    | As good as the prototype, from the components we have                                                                                                                                                                                                                                                                                                                                                                                                  | The pairs of pictures go on the card                                                                                                                                                                |
| 11  | A positioning or a core idea that they picked, edited or wrote                                                             | They pick another draft of the set, or change the text                                       | The new one in use, with no answer of the form touched. What rested on the old one says "ต้องดูใหม่" / "Out of date"                                                                                                                                                                                                                                                                                                                                   | One more saved choice; the earlier ones stay in the database. The same choice again on the same answers saves nothing                                                                               |
| 12  | A positioning or a core idea, picked or not, or a personality that is still AI's draft                                     | They ask for a new set on the same answers, with its cost shown                              | The new set in place of the old one, and what they picked stays. A try that fails says why, and nothing is lost                                                                                                                                                                                                                                                                                                                                        | One more draft row. The run by itself never pays twice for the same answers                                                                                                                         |
| 13  | A positioning, a personality, a core idea, a colour they picked or a logo of theirs that says "ต้องดูใหม่" / "Out of date" | They press "ใช้ตามเดิม" / "Keep it as it is"                                                 | The mark goes. The text, the colour or the picture is the same as before, and so is the line that says who made it. After a small correction in the form, one press on the positioning is enough for the nodes after it. The mark comes back when something the node rests on changes again                                                                                                                                                            | The same answer saved again, with what it rests on now. No AI call and no cost                                                                                                                      |
| 14  | The board is open and nothing is being drafted                                                                             | They look at the line at the top of the board, and press what stands there                   | While nodes say "ต้องดูใหม่" / "Out of date": how many there are, that none is drafted again by itself, and "ดูโนด" / "Show the node". When all of them are still AI's drafts, also one button that drafts them all again, with the cost; it opens the dialog of row 2 with every node and its cost. With no such node: what AI can still draft, with its cost; when there is nothing, the next step; and at the end how many pages the Brand Book has | None from the line, but for the offer of ORV-374: it starts the run, as in the list of steps. The button in the dialog starts the run as in row 9, with the nodes that are out of date and no other |

## Why

The owner chose on 2026-12-25 that all of the canvas look and working experience enters the MVP (ORV-110 comment 11527). After round 1 every pick and every redraw still happens in the panel. In the tools the owner compared us with, the work is done on the node.

**Rows 11 and 12.** The approved prototype has "เปลี่ยน" on a picked node and "ร่างใหม่" on every node that AI drafts. The code of round 1 allows neither: an agreed positioning is closed for good, and the same answers never get a second set of text drafts. The buttons of this card would have had nothing behind them. ORV-388 (a change asked for in the chat) meets the second wall too, so the rule is built first, on its own (PR S).

**Row 13.** Tried on 2026-12-25 on the rules of `cc2dcc7`. One word put right in the form marks the positioning, the personality and the core idea as out of date, and nothing but a paid draft or a changed text takes a mark off. A logo that the person picks from an earlier round is marked right after the press. The approved prototype has no such button; the promise is in ORV-362 (tech notes, section 5: "it is how a person says 'still right'"), and ORV-374 meets the same wall for the text nodes (its decision D29).

**Row 14.** The approved prototype has one line at the top of the board that always says the next thing to do. While AI works it belongs to ORV-368, 374 and 379, and ORV-374 counts the nodes that are out of date in its list of steps. No card held what the line says after a run, nor the prototype's one button that drafts all of those nodes again. Two things about that button:

- **It takes the nodes that are marked now, and no other,** as the prototype promises. Tried on the rules of `cc2dcc7`: another positioning over a finished run marks the personality and the core idea at once (about US$0.02), and the logo only once the new core idea has come (about US$0.22). So a person sees the new idea before they pay for new pictures.
- **It is not there while one of the nodes is the person's own.** This differs from the prototype. Keeping their own answer costs nothing and can take the mark off the nodes after it (row 13), so a paid press before that look could be for nothing.

## Bounds

- **Five defaults the owner has not decided.** They stand in section 09 of the Master Plan until the owner answers:
  - one click picks a node and shows its toolbar; a double click, Enter or "รายละเอียด" / "Details" opens the panel. Today one click opens it;
  - an agreed positioning can be changed at any time, as the name, the personality and the core idea can since ADR 0029;
  - a new set of drafts takes the place of the old one on the board. The old one is kept in the database and is not shown;
  - an answer that is out of date can stay as it is, by one free press;
  - the button that drafts every node that is out of date is there only when none of them is the person's own.
- **No new AI job, prompt or table.** PR S changes three rules of the data, in ADR 0031, and adds one column, empty on every row there is. The card said "no new rule" before this was found.
- One list of commands runs all four parts: `packages/design-system/catalog/commands/canvas.yaml`. No part and no page adds a second list.
- The look rule of ORV-110 comment 11542: use the components we have; where the look falls short, the component changes and not the look.
- A cost is an estimate from the prices of ADR 0009 and is worded "ราว" / "about".
- Security review in round 0 of PR S and of PR B: both change what a press may pay for (`tech.md` section 16).
- Thai and English together. No middle dot and no long dash.

## Rows per PR

Three PRs. The builder writes each PR's number here before the qa walk.

1. PR S, the rule and the panel: rows 8, 11, 12, 13
2. PR A, the four parts, the text nodes and the line at the top: rows 1-8, 10-14
3. PR B, colour, pictures and the nodes after: rows 1-3, 5, 7-10, 13, 14

In PR S, rows 11 to 13 are seen in the panel, row 13 for all five nodes. In PR A, row 1 covers positioning and core idea, row 5 covers nodes, row 13 the text nodes, and row 14 the line with "ดูโนด", the offer and the next step. PR B adds colour and logo to row 1, the pages of the Brand Book to row 5, the colour and the logo node to row 13, and the button with the cost to row 14.

## Rows that render nothing

None.

## Out of scope

Dragging, notes and undo (ORV-382); links by hand (ORV-372); comparing two sets of drafts, and going back to an older one (after the MVP); a lock on a node (ORV-384): the prototype has it, and nothing in the MVP locks a node, so row 6 has no locked case. Asking AI for a new personality once the person has given one: they move the scales themselves. Drafting one half of a call: Personality and Core idea come from one call, and the dialog says so.

## Changelog

- v1.8 (2026-12-26), after PR S was built (a623a8e8): tech notes only. A person's failed press speaks only while nothing newer stands (section 2). What the colour's "keep" does before PR S, put right. The line at the top on a phone, and after a failed first step (section 13). A failed colour step over a colour from the rules moved to ORV-396 (its row J2).
- v1.7 (2026-12-25), after the review of the second documents PR: row 13 holds for a picked colour too. The button of ORV-389 stays where it is and takes the word and the rule of the others (tech notes, section 2). PR S comes after ORV-363, 389 and 376. A step that fails in a second round does not hold the line at the top (section 13).
- v1.6 (2026-12-25), after reading ORV-363, 389 and 376: the tech notes name the shared reader of drafts, the check of ORV-376 on a row's options, and how a picked colour stays as it is after new answers (sections 2, 3 and 5). Section 17 holds a rule in place of a list of lines. From ORV-374, 379 and 380: the button that keeps an answer says "ใช้ตามเดิม", and it is there for two nodes already; ORV-380's jumps stay in the menu; row 14 adds one state to ORV-379's line. No row changed.
- v1.5 (2026-12-25): row 14, the line at the top of the board after a run, and one button for every node that is out of date. The look of all parts is in `design.md` with 20 pictures. Tech notes: the lists of rows 9 and 14 as two functions, `redrawFrom` and `redrawStale`, tried on the rules (section 14); what the line says, `line-1` (section 13); "ใช้ตามเดิม" is an outline (section 6); more states of a node (section 12); `next-step.ts` does need a change (section 7); the "…" on a node opens the menu of the right click (section 10).
- v1.4 (2026-12-25), after the review of the planning documents (ORV-110 comment 11584): row 2, a limit or the spend cap that says no stands on the node and not in the dialog, because the server reads them after the press was taken. ADR 0031 and the tech notes name what they amend in ADR 0009, leave `node-change` out, and say what the claim of a press proves.
- v1.3 (2026-12-25): row 13, an answer that is out of date can stay as it is (`keep-1`); row 11 says "on the same answers". Tech notes: `keep-1` in section 2, its part in sections 4 to 7, 12 and 14 to 16; the migration was tried on a real database.
- v1.2 (2026-12-25): the chat's changes are a card of their own, ORV-388. Tech notes: a row of `business_draft` may hold one option (section 5), the draft an answer names is read by its job (section 2), and the list of nodes that go out of date is `previewOf` of ORV-388 (sections 13 and 14). No row changed.
- v1.1 (2026-12-25): tech notes, section 11: PR A brings the tool rail, for which ORV-379 keeps the place. No row changed.
- v1 (2026-12-25): first version, from the card; rows 11 and 12 added.
