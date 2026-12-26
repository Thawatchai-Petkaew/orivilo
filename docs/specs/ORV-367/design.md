---
issue: ORV-367
spec: docs/specs/ORV-367/spec.md v1.1
version: 1.0
date: 2026-12-24
author: designer
---

# ORV-367 design: work on a node in a panel beside the board

## 1. The decision in short

**One column at the start side, two contents.** Today the board has a 352 px column at its start side with the next step and the nine steps. Opening a node replaces that list, in the same place, with the node's step. Closing the step brings the list back. The board stays at the end side the whole time.

Why this and not a third column at the end side:

- At 1280 px the list (352), a panel (480) and two gaps leave 352 px of board. That is one card.
- The next step's violet card and an agreed statement's violet card would stand in one view. DESIGN.md allows one emphasis plane per view (`uil-emphasis-1`), and Storybook's check fails on two.
- The list and the step answer the same question, "what do I do now", at two levels. The board itself still shows where the step sits.

Intent behind the look: the person is filling in one thing while their brand grows beside it. So the panel is a calm white card with grey fields on it, no line between its parts, one dark button at a time. The board keeps the only selection line on the screen, round the node being worked on.

## 2. Layout

Sizes are of the page's content box (the window less 24 px on each side).

| #   | Part                          | Value                                                                                                                                                    |
| --- | ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| L1  | Side by side from             | content 976 px, which is a window of 1024 px                                                                                                             |
| L2  | Under L1                      | the step covers the board in today's `Dialog size="viewer"` (section 6)                                                                                  |
| L3  | Panel width                   | 480 px at first, 400 at least, 640 at most, and never so wide that the board gets under 552: `max = min(640, content - 24 - 552)`                        |
| L4  | Board width                   | the rest, 552 at least. At 432 and 480 the zoom figure of the board's dock broke into two lines ("80" over "%"); at 552 it stands in one                 |
| L5  | Gap                           | 24 px (`gap-6`), as between the list and the board today                                                                                                 |
| L6  | Height                        | that of the board: `max(560px, calc(100dvh - 216px))`. The panel never makes the page scroll                                                             |
| L7  | Resize                        | drag the handle in the gap, or the arrow keys on it (16 px), Page keys (160), Home and End. The width is kept in this browser, key `business-step-panel` |
| L8  | List column with no step open | 352 px, as today                                                                                                                                         |

```
+-- panel 480 ------------------+  |  +-- board --------------------------+
| < All steps      Step 7 of 9  |  |  |                                   |
| Logo mark                     |  |  |        +- selected node -+        |
| (gate line, if any)           |  h  |        |                 |        |
| (draft state, ORV-368)        |  a  |        +-----------------+        |
|-- scrolls --------------------|  n  |                                   |
| today's content of the step   |  d  |                                   |
|-- stays ----------------------|  l  |                                   |
| [ Next step: Colour        > ]|  e  |            [ - 80% + fit ]        |
+-------------------------------+  |  +-----------------------------------+
```

The lines in the drawing are not drawn on screen. Space separates the parts.

## 3. The panel's parts

**Container.** `Resizable side="start" collapsible={false}` holding a `Card` (default variant) with 16 px padding and 12 px between parts. The card has `role="dialog"`, not modal (no `aria-modal`, no scrim), named by its title. The role keeps the nodes' existing `aria-haspopup="dialog"` true.

**Head** (stays while the body scrolls)

- Row 1: ghost button size `sm`, chevron and "ทุกขั้นตอน" / "All steps". It closes the step. Its icon lines up with the title's start edge. At the end of the row, "ขั้นที่ 7 จาก 9" / "Step 7 of 9" in `text-body-sm`, secondary ink. The four business nodes before Positioning are not in the path and show no count.
- Row 2: the node's name, `h2`, `text-heading-md`. Under it the gate line where there is one today, `text-body-sm`, secondary ink.
- Only one control closes the panel. There is no second X.

**Body.** `ScrollArea` named by the node, holding today's `BusinessNodeView` or `FoundationNodeView` with `heading={false}`. Give the content 4 px at the start and pull the scroll area out by the same 4 px, so a field's focus halo is not cut at the start edge. The mock pictures show it cut (`save-failed-360-en-dark.png`); this fix is not rendered yet, so visual QA looks at it.

**Foot** (stays while the body scrolls). One button, full width, size `lg`, trailing chevron: `business.next.inView`, "ขั้นต่อไป: {node}" / "Next step: {node}".

| Case                                                   | Foot                                                        |
| ------------------------------------------------------ | ----------------------------------------------------------- |
| The shown step is the next step                        | none: the action is in the body                             |
| The shown step is done and no editor is open in it     | `primary`                                                   |
| Any other node shown (skipped, waiting, business node) | `secondary`, so the body's own action stays the one primary |
| An editor is open in the step                          | none, so the editor's Save is not passed by (ORV-373)       |
| Every step done, or this version cannot go on          | the guidebook link, same shape, same rule for its variant   |

It replaces `ViewerPointer`. The line that said the next action in words is dropped from the foot, because the node's tile on the board now stands beside it and says the same.

## 4. The board beside the panel

| #   | When                                                                        | The board                                                                                                                                                                           |
| --- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1  | A node is pressed on the board                                              | Keeps its zoom. The cards stay at the same place in the window while the pane gets narrower. If the node is then not whole and clear of the dock, the board pans the least it needs |
| B2  | A node is opened from the list, from "next step" in the list or in the foot | The node goes to the middle of the free part (above the dock). Zoom is the present one held between 0.8 and 1, less only if the card with its label would not fit                   |
| B3  | A save lands                                                                | Nothing moves. The card changes in place                                                                                                                                            |
| B4  | The panel is resized or closed                                              | Nothing moves in the window; only the pane's edge does                                                                                                                              |
| B5  | The person pans or zooms                                                    | Theirs until B1 or B2                                                                                                                                                               |

- Movement takes 200 ms, and 0 with reduced motion.
- The opened node is the selected one, always and alone. Selection is worked out from the open node, not only stored in the graph: a save rebuilds the graph and would drop it.
- `FrameWhole` (the first view of ORV-346) runs only until the first node is opened. After that it must not run again, or a save would throw the person back to the first view. The "whole cards only" rule belongs to the first view; with a step open, neighbours may be cut at the board's edge.
- Pressing empty board does not close the step.

At zoom 0.8 the words on a card are 11 to 13 px. In the first mock the board kept the first view's search with the panel open and fell to 0.51, about 7 px, which nobody can read.

## 5. Unsaved text, saves and failures

**Text is kept, so no warning is needed.** The board already holds editor text outside the views, but only one foundation editor at a time: opening Name's editor would drop what was typed in Core idea. Hold the editors by node id instead. Each view gets only its own.

- A node with an open, unsaved editor that is not on screen says so: "มีข้อความที่ยังไม่ได้บันทึก" / "Text not saved" as the last line of its card on the board, `text-body-sm`, primary ink, and "ยังไม่ได้บันทึก" / "Not saved" as its word in the list of steps. Words, no colour and no badge.
- Cancel is the only thing that clears it, besides a successful save.
- A successful save must clear the editor even if the person has moved to another node. Today the view clears its own editor and only while it is on screen.
- Radio choices not saved yet (architecture, logo type, typography) are not text. They reset on leaving, as today.

**A save belongs to its node.** The board remembers which node asked. Moving to another node does not drop the outcome. The failure shows in that node's view, beside its button, in today's words. If the person is on another node, the failed node keeps its "not saved" mark and shows the failure when opened. While any save runs, save buttons in other steps are inert (`aria-disabled`), as the page can run one at a time.

**Drawing logos costs money.** `LogoMarkView` holds "drawing" and "picking" in its own state, so leaving and coming back in the middle of a round would offer the Draw button again and could buy a second round. Move the run state (drawing, picking, last answer, failed pick) up to the board. Coming back shows the round still running.

**On close** the last failure line is dropped, as today. The text stays.

### 5.1 A failure stands beside what failed (added 2026-12-24, second visual sign-off, F5 to F8)

- **A drafted option of Positioning.** A failed "ใช้อันนี้" / "Use this one", and a failed agree in that option's editor, show in the option's own tile, right under its row of buttons: a `role="alert"` box that is mounted with the tile and empty, then today's words as `p.mt-2.text-body-sm.text-pretty.break-words.text-feedback-danger-fg` with `data-step-failure`. A logo draft shows its failed pick the same way (ORV-339 P1). At the foot of the section the line would pull another option's button into view, and trying again there agrees to the wrong statement.
- Own statement and Skip keep the line at the foot of the section. At most one line stands in a step.
- **Scroll once the panel has its final width,** for the action, the option and the failure alike. The column first draws at 480 px, so a scroll before that ends in the wrong place at 1024 px and with a narrowed panel.
- **A finished logo** whose newer round came back empty opens at its top. Only a failure of this visit is scrolled to; the stored line stays where it is.
- The body has 4 px of room at its foot, as at its start edge (`pb-1` beside `ps-1`), so the message box keeps its lower line and stays clear of the focus halo.

Pictures, with the line moved by a script and nothing built: `failed-pick-*.png` and `failed-edit-*.png` in `mock/`.

## 6. Narrow windows (row 7)

Under a 1024 px window, the step opens in the same `Dialog size="viewer"` as today, over the board, with the same body.

- Foot: the next step button by the rules of section 3, then a ghost button, full width, "กลับไปที่กระดาน" / "Back to the board". The X keeps its place, with the same name for a screen reader.
- After "next step", the dialog stays and shows the next node; the board behind it has moved to that node.
- If the window crosses 1024 px with a step open, the step stays open and changes its container. Editor text is safe because the board holds it.

`Sheet` was considered: at 360 px it leaves a 16 px strip of dimmed board and is 32 px narrower than the viewer, which fills the window there. The strip helps nobody.

## 7. Focus and keyboard (row 8)

| Event                                                                            | Focus goes to                                                                                                                                                                                                                                                                                                                                                             |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Opened from a card on the board                                                  | the body's scroll region, so the arrow keys read it                                                                                                                                                                                                                                                                                                                       |
| Opened from the list or from "next step"                                         | the step's action (`data-next-action`), the scroll region if there is none                                                                                                                                                                                                                                                                                                |
| Opened from the list or "next step" while a failed save still stands in the step | what failed comes into view first. A failure inside a draft or an option: that one's own button. Any other: the step's action when it is in view too, else the scroll region. Never a control out of view, also when the call still runs on return and fails only then: a button the scroll takes out of view gives the focus to the scroll region, a text field keeps it |
| "All steps" or Escape                                                            | the card of the node that was shown, without moving the page. With a dialog: scrolled into view if hidden                                                                                                                                                                                                                                                                 |
| Escape in the picture viewer                                                     | the picture that opened it; the step stays open                                                                                                                                                                                                                                                                                                                           |
| A save lands, a check fails, an editor opens or closes                           | as each view does today                                                                                                                                                                                                                                                                                                                                                   |

- Tab order: head, body, foot, resize handle, board. Nothing is trapped at the side. Tried in the mock: Tab ran from the panel to the handle to the board's cards.
- Escape closes the step from the panel and from the board. It does nothing while an input method is composing (Thai and other keyboards), and it is not taken from a menu, a dialog or a control that used it first.
- The panel shows focus on the scroll region with the shared scroll area ring. Selected (violet line on the card, no halo) and focused (line with halo) stay different.

## 8. What each step looks like at 480

Measured in the mock at 1280 by 800, Thai. "Body" is the height the step can show, "content" the height it needs. Nothing overflowed sideways in any step.

| Step           | State              | Body / content | What happens at this width                                                                                                                     | Re-laid      |
| -------------- | ------------------ | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| Positioning    | three drafts       | 439 / 1605     | fields one up; options one under the other. Focus lands on "use this one" of option 1                                                          | no           |
| Positioning    | agreed             | 375 / 390      | the violet statement reads whole                                                                                                               | no           |
| Personality    | editor             | 467 / 885      | five scales of five stacked radios are too long a column: each scale becomes one row                                                           | **yes**      |
| Personality    | given              | 403 / 990      | the five results one up                                                                                                                        | no           |
| Architecture   | question           | fits           |                                                                                                                                                | no           |
| Name           | empty and editor   | fits           |                                                                                                                                                | no           |
| Core idea      | editor             | fits           |                                                                                                                                                | no           |
| Logo type      | question / decided | fits / 528     |                                                                                                                                                | no           |
| Logo mark      | ready to draw      | 467 / 562      |                                                                                                                                                | no           |
| Logo mark      | four drafts        | 467 / 1712     | picture 120 px beside its label, its button under it, one draft a row. The card on the board shows all four together. Each picture opens large | picture only |
| Logo mark      | picked             | 403 / 2109     | the picked picture at full width, then its label                                                                                               | picture only |
| Colour         | decided            | 403 / 2317     | light and dark swatches side by side, set rows two up with their name above; hex values whole                                                  | no           |
| Colour         | competitor editor  | 467 / 570      | name over colour, one brand a block                                                                                                            | no           |
| Typography     | decided            | 403 / 1018     |                                                                                                                                                | no           |
| Business nodes | question to ask    | 403 / 658      | the question gets a field (section 9)                                                                                                          | **yes**      |

Two drafts a row was tried in the panel and dropped: the picture grew to 180 px, but the label under it took nine lines and pushed the pick button out of the first screen. From a 34 rem body (the panel near its 640 limit) the view's own rule puts them two up.

**On the canvas this gives way to ORV-393** (the owner, 2026-12-26, ORV-393 comment 11599): the four stand two by two, each with a short mark, and the whole notice stands once under them. The "four drafts" row above holds for the panel of this card.

**Personality editor.** One row per scale: `RadioGroup orientation="horizontal"`, full width, points spread from edge to edge. A point shows its digit; its accessible name stays the full "1 จาก 5" / "1 of 5". Under the row, the low word at the start and the high word at the end (`text-body-sm`, secondary ink, hidden from a screen reader because the question above says both). No point is chosen when it opens, as today. It is the same at every width, also in the dialog at 360. The given view keeps its words and never draws a scale.

**Picture (row 6).** The picture of a draft and of the pick is a button named "ดูภาพร่างที่ {n} แบบใหญ่" / "See draft {n} large", with the focus line and halo on its edge and a zoom-in pointer. It opens `Dialog size="viewer"`: title "ภาพร่างที่ {n}", the AI draft label as its description, then the picture as a square on a `Panel` ground so a white draft has an edge. Square size: the panel's width or `100dvh - 12rem`, the smaller; at 360 px make sure the longer label does not push it out of the window. No other control. A picture that failed to load is not a button. The small pictures inside a card on the board are not buttons: the card is the control.

## 9. A question still to ask (row 5)

- A `Panel` titled "ยังต้องถาม" / "Still to ask" comes first in the body, under the state line. In it, one `Field` per question with a `Textarea` (3 rows, grows to 8), then one `primary` button "บันทึกคำตอบ" / "Save answers" for the node.
- A blank field stays a question. Saving with every field blank makes no call and shows "พิมพ์อย่างน้อยหนึ่งคำตอบก่อนบันทึก" / "Type at least one answer before you save." on the first field. Too long uses the form's words (`business.intake.tooLong`).
- After the save the question is gone, the answer stands in its field with "your words" under it, the card shows it, and focus goes to the scroll region.
- States: empty, typing, saving (button `loading`, "กำลังบันทึก"), refused on the field, failed (the notice under the button), saved.
- Without the controls (the board with no actions) the questions stay a list, as today.
- Positioning's question ("what only you give") gets the same field. Its save opens "draft options".

**What a new answer does to an agreed positioning.** The form's answers are stored as one record, and a positioning is agreed on one record. A new record makes the agreed one out of date by the existing rule `positioning-stale-1`: it opens again, its drafts go, and the steps after it wait. The person must know before pressing. When positioning is agreed, picked or drafted, one line stands above the button: "บันทึกแล้วคุณต้องตรวจจุดยืนอีกครั้ง" / "After you save, you check your positioning again." See D1.

### 9.1 Change a saved answer (row 11, not in the mock)

- Name, personality and core idea with a saved answer show one `secondary` button "แก้ไข" / "Edit" under their fields, in the row where "write my own" stands today. It is never on the violet core idea card, which holds text only. The foot's "next step" stays the one primary.
- It opens today's editor, filled with the saved answer and, for personality, with the five saved points chosen. Focus goes to the first field. While it is open, its save button is the primary and there is no foot (ORV-373 second sign-off, F11).
- Cancel keeps the saved answer and returns focus to "Edit". A failed save keeps the typed text. An unchanged answer saved again makes no call and closes the editor.
- After a save the node shows the new answer and the view reads as saved.
- The three views clear their editor whenever the node has a saved answer (`name-view.tsx:71` to `76` and its two siblings). That must go, or the editor closes as it opens.

## 10. Places kept for later cards

Neither is drawn now: no empty tab, no disabled button.

- **Chat (ORV-369).** A small tab row under the title: "ขั้นนี้" / "คุย" ("This step" / "Chat"). Chat takes the body and its writing field takes the foot; the step keeps its text and place. With a step open the chat is about that node. On the list of steps the same two tabs make it about the whole brand. One column, no second panel, no floating bubble over the board. On narrow windows the tabs sit in the dialog.
- **Draft state (ORV-368).** A slot between the title block and the body, outside the scroll: one line that says this step is a draft and, at its end, its action. It holds at most two lines at 400 px.

## 11. Components

| Need                          | Component                                                                      |
| ----------------------------- | ------------------------------------------------------------------------------ |
| Column with a handle          | `Resizable`                                                                    |
| Surface                       | `Card`                                                                         |
| Scroll                        | `ScrollArea`                                                                   |
| Narrow window, picture viewer | `Dialog size="viewer"`                                                         |
| Controls and fields           | `Button`, `Field`, `Textarea`, `RadioGroup`, `Panel`, `Alert` through `Notice` |
| Board                         | `CanvasBoard`, `CanvasControls`, with props that exist                         |

`Inspector` does not fit: it draws questions of the block registry in three fixed tabs from the board's graph, and these nine steps are none of that. No shared component, token or recipe changes. The new pieces are parts of this screen and live in `examples`.

## 12. New words

| Key (`business.panel.*`) | Thai                                | English                                           |
| ------------------------ | ----------------------------------- | ------------------------------------------------- |
| `label`                  | แผงของขั้นตอน                       | Step panel                                        |
| `allSteps`               | ทุกขั้นตอน                          | All steps                                         |
| `stepOf`                 | ขั้นที่ {n} จาก {total}             | Step {n} of {total}                               |
| `back`                   | กลับไปที่กระดาน                     | Back to the board                                 |
| `unsavedCard`            | มีข้อความที่ยังไม่ได้บันทึก         | Text not saved                                    |
| `unsavedRail`            | ยังไม่ได้บันทึก                     | Not saved                                         |
| `enlarge`                | ดูภาพร่างที่ {n} แบบใหญ่            | See draft {n} large                               |
| `saveAnswers`            | บันทึกคำตอบ                         | Save answers                                      |
| `answerRequired`         | พิมพ์อย่างน้อยหนึ่งคำตอบก่อนบันทึก  | Type at least one answer before you save.         |
| `staleWarning`           | บันทึกแล้วคุณต้องตรวจจุดยืนอีกครั้ง | After you save, you check your positioning again. |

Everything else uses keys that exist.

## 13. Builder tasks

Paths under `examples/` are `packages/design-system/src/examples/`. B2 and B3 start after B1 is merged; they touch files B1 touches.

### B1. The step panel beside the board (rows 1, 2, 3, 4, 7, 8, 10, and 9 but for the personality editor)

- `examples/step-panel.tsx` (new): head, body, foot, and the two containers (side and dialog).
- `examples/business-board.tsx`: the column that swaps, selection from the open node, editors by node, the owner of a save, focus, Escape, the first view that runs once, the unsaved words on card and list. `ViewerPointer` goes.
- `examples/next-step.ts` and `next-step.test.ts`: the pure sums for B1 and B2 of section 4 (least pan, centre and zoom).
- `examples/logo-mark-view.tsx`, `examples/foundation-view.tsx`: the logo run state comes from the board.
- `apps/web/app/business/[projectId]/ProjectBoard.tsx` and `ProjectBoard.test.tsx`: an outcome is kept until its own node cancels or the panel closes.
- `packages/design-system/src/i18n/messages/th.ts`, `en.ts`: the first six keys.
- Stories: `business-board.stories.tsx`, `core-idea.stories.tsx`, `logo-mark.stories.tsx`. Plays that look for the dialog at 1024 px and wider look for the panel; the ones at 360 stay. `readNode` and `closeViewer` in the board stories are the shared helpers to change first. `guidebook.stories.tsx` and `orivilo-canvas.stories.tsx` are checked, not expected to change.
- Plays to add: pan with the panel open; swap nodes with typed text and come back; save with the panel open, node changed, selection kept, viewport the same; next step from the foot; Tab from panel to board; Escape from both; 1023 and 1024 px; a failed save after moving to another node; a round still drawing after leaving and coming back; one emphasis plane.

### B2. The personality scales in a row and the large picture (row 6, and the rest of 9)

- `examples/identity-frame-view.tsx`: section 8.
- `examples/logo-mark-view.tsx`: the picture as a button in a draft and in the pick, and the viewer. `DraftImage` on the board card stays plain.
- `th.ts`, `en.ts`: `enlarge`.
- `foundation.stories.tsx`, `logo-mark.stories.tsx`: a play each at 1280 and 360, in both languages.

### B3. Answer a question from the board (row 5)

It writes workspace data and changes the stored form, so it is planned with the architect first (D2).

- `packages/intent-engine/src/business/intake.ts`, `place.ts`, `view.ts` and their tests: a check for a set of answers, and a place for "why did you start this", which has none today.
- `packages/db/src/schema/business.ts` and one migration: a nullable `why` column, if D2 is accepted.
- `packages/auth/src/business.ts` and `business.integration.test.ts`: save a new record made of the newest one plus the answers, through the authorization helper.
- `apps/web/app/business/actions.ts` and `actions.test.ts`: the action, with the checks and limits of `createProject`.
- `ProjectBoard.tsx`, `ProjectBoard.test.tsx`: the wiring.
- `examples/business-node-view.tsx`, `business-board.tsx`, `business-board.stories.tsx`, `business-text.ts`, and `business-intake.tsx` only to keep the new question out of the first form.
- `th.ts`, `en.ts`: the last three keys.

### B4. Change a saved answer (row 11)

After B1 and B2.

- `packages/intent-engine/src/business/foundation-marks.ts` and `view.ts` with their tests: `entryAllowed` lets a name, a personality and a core idea be given once only; they must be allowed again, and the view must offer an `edit` control. This is engine logic (D4).
- `packages/auth/src/foundation.integration.test.ts`: a second entry is stored and the first one stays.
- `examples/name-view.tsx`, `identity-frame-view.tsx`, `core-idea-view.tsx`, `foundation.stories.tsx`, `core-idea.stories.tsx`: section 9.1.
- `th.ts`, `en.ts`: `edit`, "แก้ไข" / "Edit".

## 14. Decisions for the main session

- **D1. A new answer reopens an agreed positioning.** Recommended: keep the rule and warn, as in section 9. It is honest, and the steps after positioning do rest on those answers. The other way, changing the record in place, would leave an agreement on words the person never agreed to.
- **D2. "Why did you start this" has no place to be stored.** It is always listed on Business core, yet the form never asks it and the table has no column. Recommended: add it as an optional answer, asked on the board only. This is a data change, so it may lift B3 to lane L. Without it, row 5 cannot hold for Business core.
- **D3. A new record has no AI reading.** The readings on the business nodes belong to the old record. Recommended: read again on save, as the form does, inside the same limits and spend cap. It is one paid call per save. Without it the "AI read" lines vanish after the first answer.

- **D4. Row 11 changes engine rules.** It came into the spec (v1.1) while this design was being written and is outside its envelope (rows 1 to 10), so it has no picture. The architect says what happens to steps already worked out from the old answer: colours and typography are worked out again from the personality, and a picked logo was drawn for the old name.

## 15. Pictures

In `docs/specs/ORV-367/mock/`. They are a mock: scratch copies of the board, the logo mark, the personality and the business node views with these changes, on the real components, tokens, strings and fixtures, in headless Chromium with reduced motion. The projects are fixtures and the logo drafts are fixture pictures, not AI work.

| Files                                                                                         | Show                                                                                      |
| --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `positioning-`, `colour-`, `logo-mark-` then `1280` or `360`, `th` or `en`, `light` or `dark` | the three steps asked for, 24 pictures                                                    |
| `positioning-1024-th-light`, `positioning-1023-th-light`, `logo-mark-1024-th-light`           | the narrowest side by side, and one pixel under it                                        |
| `positioning-1600-th-light`                                                                   | a wide window                                                                             |
| `logo-viewer-1280-th-light`, `logo-viewer-1280-en-dark`, `logo-viewer-360-th-light`           | the large picture                                                                         |
| `still-to-ask-1280-en-light`, `still-to-ask-360-th-light`                                     | the question's field (its button says "Save this answer"; section 12 has the final words) |
| `personality-edit-*`                                                                          | the scales in a row at 360, 1024 and 1280                                                 |
| `save-failed-1280-th-light`, `save-failed-360-en-dark`                                        | a failed save beside its button (stand-in words)                                          |

Not in the pictures: the unsaved words, the least pan of B1, the resize handle in use, the warning line of section 9, the picture button's focus, and the 4 px that frees the focus halo.

## 16. Visual QA

- [ ] 1280 and 1024 at the side, 1023 and 360 covering: Thai and English, light and dark, for all nine steps and one business node.
- [ ] Panel at 400 and at 640: no clipped word, hex value or model name; the board's dock on one line.
- [ ] Head, body and foot share one start edge.
- [ ] One primary button in the panel in every state; one emphasis plane on the screen.
- [ ] The focus halo is whole on a field's start edge.
- [ ] The selected node is whole and clear of the dock after every opening.
- [ ] The two unsaved words are seen on the card at zoom 0.8 and in the list.
- [ ] A long Thai project name and a 2,000 character answer.
