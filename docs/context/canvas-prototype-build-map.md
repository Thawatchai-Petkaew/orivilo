# Canvas prototype: build map for ORV-379 to ORV-385

Status: planning aid, written 2026-12-25 for the builders of rounds 2 to 5 of ORV-110. It says what the clickable prototype of the canvas workspace holds, which component each part maps to, what exists today and which card builds it. Where it differs from a card or a spec, the card holds. Order and dates are the Master Plan's (ORV-110 comment 11527), not this file's.

- Prototype: https://claude.ai/artifact/1ihWHQon7dipY5TsMe5dNy. HTML, in Thai. The sample brand หมอกเช้า is made up. Every AI answer and every picture in it is scripted or drawn by code, and the screen says so.
- The plan for the owner, in Thai: https://claude.ai/artifact/LJWrLPsajFqxzw9Mwr5aQy.
- Checked against `develop` at `cb757b2` and the branches `feature/ORV-367-side-panel`, `feature/ORV-368-canvas-run`, `feature/ORV-369-canvas-chat` and `feature/ORV-373-draft-screens` as they stood on 2026-12-25.

## 1. What the owner decided

| Decision                                                                                                                    | When (Bangkok)   | Where                                |
| --------------------------------------------------------------------------------------------------------------------------- | ---------------- | ------------------------------------ |
| All of the canvas experience enters the MVP ("ทั้งหมด")                                                                     | 2026-12-25 03:05 | decision card; ORV-110 comment 11527 |
| The look of the prototype is approved for the screen frame and the node frame ("อนุมัติตามนี้"): G2 for ORV-379 and ORV-380 | 2026-12-25 04:44 | decision card in the design thread   |
| Default theme: dark ("มืด"). Light stays one press away                                                                     | 2026-12-25 04:44 | decision card                        |
| The React Flow name stays, small ("แสดงไว้ เล็ก ๆ")                                                                         | 2026-12-25 04:44 | decision card                        |

The yes is to the look, not to more scope. Section 7 lists what the prototype shows beyond the MVP.

## 2. How to read the prototype

- The switch "ป้าย MVP" at the top right puts the round and the card on every part and opens the five-round table.
- Each node's panel has a tab "สำหรับทีมสร้าง": components (have, draft, new), ports, size and every state.
- "ลองเล่น" walks thirteen scenarios, from the form to the Brand Book.
- Source: plain scripts that share `window.OV`. `js/data.js` holds the nodes, edges and words, `js/bodies.js` the node bodies, `js/board.js` the board, links and mini map, `js/shell.js` the screen frame, `js/run.js` the scripted run, `js/chat.js` the chat, `js/inspector.js` the panel, `js/book.js` the Brand Book, `css/app.css` and `css/book.css` the look. A copy is in the project's shared files under `canvas-prototype/`.
- It is a reference for look and behaviour, not a source to import. It has no React, no tokens and no locale catalog. Its hex values were picked to sit close to DESIGN.md; the build takes semantic tokens, never these values.

## 3. Parts of the prototype and what builds them

State today is one of four. **Used**: the app renders it. **Built, not wired**: it is in the catalog with stories, and no file in `apps/web` or the board screen uses it. **Extend**: it exists and needs more. **New**: it does not exist.

| Part in the prototype                                  | Component                                                                                                                  | State today                                                                                                                                                              | Card, round                                 |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------- |
| Board fills the screen                                 | `CanvasBoard`                                                                                                              | Used. `src/examples/business-board.tsx` renders `variant="present" chrome={false} minimap={false}` inside a reading page                                                 | ORV-379, 2                                  |
| Node panel at the side, floating                       | `Resizable`; `Sheet` on a narrow window                                                                                    | In work. `step-panel.tsx` on `feature/ORV-367-side-panel` uses `Resizable`                                                                                               | ORV-367 (round 1), floated by ORV-379, 2    |
| Run line with stop and go on                           | the screens of ORV-374                                                                                                     | In work in round 1. Server side on `feature/ORV-368-canvas-run` (`run-actions.ts`, `server/run-step.ts`, migration 0028)                                                 | moved over as it is by ORV-379, 2           |
| Zoom out, percent, zoom in, fit                        | `CanvasControls`                                                                                                           | Used, as the centre dock (`position="center"`)                                                                                                                           | ORV-379, 2                                  |
| Mini map                                               | `MiniMap`                                                                                                                  | Built, not wired (`minimap={false}`)                                                                                                                                     | ORV-379, 2                                  |
| Theme button, remembered per device                    | a button in the top bar; the command `app.toggle-mode` is in the registry                                                  | New, small                                                                                                                                                               | ORV-379 row 8, 2                            |
| React Flow credit, small and never covered             | `CanvasBoard`, which keeps the credit on a board with its ground                                                           | Used                                                                                                                                                                     | ORV-379, 2                                  |
| Chat box at the bottom centre                          | `CanvasChat`                                                                                                               | Extend. Catalog status draft, variant `sidebar`, answers by rules in Storybook. The route and the panel form are on `feature/ORV-369-canvas-chat`                        | ORV-385, 2                                  |
| Node frame with seven states                           | `CanvasNode`                                                                                                               | Extend. Add "waiting for your pick" and the new look                                                                                                                     | ORV-380, 2                                  |
| Ports as dots, the name on hover and focus             | `NodePort`                                                                                                                 | Built. A present board already draws a 16 px dot with a name pill (ORV-274)                                                                                              | ORV-380, 2                                  |
| Links coloured by what flows through them              | `CanvasEdge`                                                                                                               | Built. On a present board the hue follows the source port's kind (ORV-274), but `business-graph.ts` gives every port the kind `text`, so every link has one colour today | ORV-380, 2                                  |
| Bodies: quote, text, scale                             | `NodeQuote`, `NodeText`, `NodeScale` (provisional names)                                                                   | New. Today the content is drawn by the views in `src/examples/*-view.tsx`                                                                                                | ORV-380, 2                                  |
| Body: swatches                                         | `NodeSwatches`                                                                                                             | New                                                                                                                                                                      | ORV-363, 3                                  |
| Body: images                                           | `NodeImages`                                                                                                               | New. Reused by ORV-370, ORV-371 and ORV-383                                                                                                                              | ORV-364, 3                                  |
| Bodies: type sample, pages                             | `NodeType`, `NodePages`                                                                                                    | New. `NodePages` is reused by ORV-375 and ORV-377                                                                                                                        | ORV-361, 3                                  |
| Body: list                                             | `NodeList`                                                                                                                 | New                                                                                                                                                                      | ORV-376, 4                                  |
| Brand Book, 51 pages, and its reader                   | the book itself                                                                                                            | New. Its look follows the 51 pages of the Storybook prototype (`BOOK` in `orivilo-canvas.data.ts`, spec ORV-323) and the ten rules of ORV-361 comment 11516              | ORV-361, ORV-375 (3); ORV-371, 376, 377 (4) |
| Node toolbar, right-click menu, search, shortcut sheet | `NodeToolbar`, `CanvasContextMenu`, `CommandMenu`, `ShortcutSheet`; one registry, `catalog/commands/canvas.yaml` (69 rows) | Built, not wired (E4-3, ORV-43)                                                                                                                                          | ORV-381, 5                                  |
| Drag, tidy up, undo and redo                           | `CanvasBoard` with a mode between `edit` and `present`; `CanvasControls` takes `canUndo` and `canRedo`                     | Extend. Storage is new: positions are the fixed table `BUSINESS_POSITIONS` today and nothing is saved on the board                                                       | ORV-382, 5                                  |
| Notes                                                  | `CanvasNode`, variant `note`                                                                                               | Built, not wired                                                                                                                                                         | ORV-382, 5                                  |
| Hand-drawn links                                       | `NodePort` (drag, and keyboard connect with C), `CanvasEdge`                                                               | Extend. Store the link and use it in the target's next draft                                                                                                             | ORV-372, 5                                  |
| Reference pictures                                     | `FileUpload`, `IMAGE_UPLOAD_LIMITS`, the private bucket of the logo drafts (ORV-339)                                       | Extend. `FileUpload` shows limits and state only and uploads nothing today                                                                                               | ORV-383, 5                                  |

Not in the MVP, and marked so in the prototype: `TaskBar`, `BlockLibrary` (the shelf), versions and compare, a second direction, sharing (ORV-384).

## 4. The 17 nodes

Thirteen nodes are on today's board (`BUSINESS_NODES` and the foundation nodes, positions in `business-graph.ts`). Four are new. The ids of the four new nodes are the prototype's, not a contract.

| Node id             | Title in Thai    | Body                          | Out port | Its value comes from                                                           | Card, round                      |
| ------------------- | ---------------- | ----------------------------- | -------- | ------------------------------------------------------------------------------ | -------------------------------- |
| `situation`         | สถานการณ์ตั้งต้น | `NodeQuote`                   | text     | the form's answers and the AI reading of them                                  | ORV-380, 2                       |
| `competitive-frame` | ตลาดและคู่แข่ง   | `NodeQuote`                   | text     | the same                                                                       | ORV-380, 2                       |
| `business-core`     | แก่นธุรกิจ       | `NodeQuote`                   | text     | the same                                                                       | ORV-380, 2                       |
| `audience`          | กลุ่มลูกค้า      | `NodeQuote`                   | text     | the same                                                                       | ORV-380, 2                       |
| `positioning`       | จุดยืน           | `NodeText`                    | text     | AI drafts three options; the person picks, edits or writes their own (ORV-292) | run ORV-368 (1); body ORV-380, 2 |
| `identity-frame`    | บุคลิกของแบรนด์  | `NodeScale`                   | profile  | AI drafts three words, one feeling to avoid and five scales (ORV-362, ORV-373) | body ORV-380, 2                  |
| `architecture`      | โครงสร้างแบรนด์  | small node, icon and one word | text     | rules, from positioning and situation                                          | ORV-380, 2                       |
| `core-idea`         | แนวคิดหลัก       | `NodeText`                    | text     | AI drafts three ideas with the person's words each rests on (ORV-362, ORV-373) | body ORV-380, 2                  |
| `name`              | ชื่อแบรนด์       | `NodeText`                    | text     | starts from the form's name; the person confirms it or gives another           | body ORV-380, 2                  |
| `wording` (new)     | ถ้อยคำของแบรนด์  | `NodeList`                    | text     | AI drafts the vision, values, voice and key messages                           | ORV-376, 4                       |
| `color`             | สี               | `NodeSwatches`                | palette  | AI proposes three sets, code checks them, the person picks one                 | ORV-363, 3                       |
| `typography`        | ตัวอักษร         | `NodeType`                    | type     | rules; the same typefaces for every brand in the MVP (ORV-298)                 | ORV-361, 3                       |
| `logo-type`         | ประเภทโลโก้      | small node, icon and one word | text     | rules, from name and architecture                                              | ORV-380, 2                       |
| `logo-mark`         | สัญลักษณ์โลโก้   | `NodeImages`                  | image    | AI draws four drafts in the brand's colour; pick, open large, draw again       | ORV-364, 3                       |
| `mood-board` (new)  | Mood board       | `NodeImages`                  | image    | AI: three pictures and 3 to 5 words for the look, from the brand's own answers | ORV-370, 4                       |
| `in-use` (new)      | การใช้งานจริง    | `NodeImages`                  | image    | code: the picked logo and colour on blank scenes, no model call                | ORV-371, 4                       |
| `brand-book` (new)  | Brand Book       | `NodePages`                   | none     | rules, from every node before it; 31 pages in round 3, 51 in round 4           | ORV-361, 3                       |

- Until their own cards land, colour, typography and logo mark keep today's content inside the new frame (ORV-380).
- Sizes in the prototype: cards 320 px wide, the two small nodes 240 px, the Brand Book node 480 px. The layout rule for the real board is ORV-380's to set.
- The five port kinds are the ones `NodePort` already has: text, image, palette, type, profile, each with its own shape.

## 5. States and words on a node

The seven states of ORV-380, with the words that hold (ORV-368 `design.md` sections 6 and 9; ORV-373):

| State                 | Words, Thai and English                                                           | Note                                                     |
| --------------------- | --------------------------------------------------------------------------------- | -------------------------------------------------------- |
| empty                 | today's line, no glyph; "รอขั้นก่อนหน้า" / "Waits for an earlier step"            |                                                          |
| drafting              | "กำลังร่างจากคำตอบของคุณ" / "Drafting from your answers"                          | the AI ring; still under reduced motion                  |
| waiting for your pick | "รอให้คุณเลือก" / "Waits for your pick"; also "รอให้คุณตรวจ" and "รอให้คุณยืนยัน" | new in `CanvasNode`                                      |
| done                  | "AI ร่าง คุณเป็นคนเลือก" / "Drafted by AI, chosen by you", or today's line        | who made a draft: "AI ร่าง", "ร่างด้วยกฎ", "จากแบบฟอร์ม" |
| out of date           | "ต้องดูใหม่" / "Out of date"                                                      | the old value stays; nothing is drawn again by itself    |
| failed                | "ร่างไม่สำเร็จ" / "Not drafted"; "วาดไม่สำเร็จ" / "Not drawn" for the logo        | says why and offers to try again                         |
| locked                | the frame's locked state only                                                     | the lock action is after the MVP (ORV-384)               |

## 6. What done looks like

From the cards as read on 2026-12-25. The card and its spec hold.

**ORV-379, the screen frame (lane M, about 1.5 days).** Only the board's route changes.

1. At 1280 x 800 with a node open, nothing covers anything.
2. The board moves so an opened node is clear of the panel.
3. On a narrow window one panel shows at a time, and nothing covers the chat's honesty line.
4. The panels move over as they are: the node panel (ORV-367, ORV-373), the run (ORV-374), the chat (ORV-369).
5. The React Flow credit is small and uncovered.
6. Keyboard and screen reader: named regions; focus moves canvas, panel, chat; Escape closes the top one.
7. Thai and English, light and dark.
8. A theme button at the top right, remembered per device. The first view is dark (owner, 2026-12-25).

About 300 browser checks move with the card. `DESIGN.md` gets a section for the canvas workspace.

**ORV-380, the node frame (lane L, about 2.5 days).** One frame for every node; seven states; zoomed out, the kind and the state read from shape and mark; ports are small dots without words, the name shows on hover, on focus and to a screen reader; three typed bodies as catalog components, each with a story and a catalog entry in the same PR; brand architecture and logo type become small nodes; an English fixture board. Reuse `CanvasNode`, `NodePort`, `CanvasEdge`, `Tag`, `DropdownMenu` and the data colours of ORV-41. The bodies in `src/examples/orivilo-canvas.tsx` are a look reference, not a source to import. The five other bodies take about one day in all, inside their own cards.

**ORV-385, the chat box (lane L, after ORV-379).** Rows 1, 2, 4 and 6 of `docs/specs/ORV-369/spec.md` slice a: the chat is about this node or about the whole brand and says which; an answer names the nodes it used and a press on a name opens that node; one conversation goes on as the scope changes. The model name comes from the server. 2,500 output tokens.

**ORV-381, act on the node (lane M).** A pick on the node equals a pick in the panel. A redraw shows its cost and checks the spend cap first (ADR 0018 decision 4). Only actions that work are offered. "ถาม AI" puts the node in the chat. Search finds a node by its name or its content. The toolbar says why an action is absent while a node is drafting or locked. Row 9: redraw a node together with the out-of-date nodes after it. The app wires `onCommand`; nothing invents a command outside the registry.

**ORV-382, arrange, notes, undo (lane L).** A drag is saved per brand. Tidy up. Notes are text only. Undo covers moves, tidy up, notes and hand-drawn links, and never an AI draft, a pick or an edited text. Arrow keys move the selected node (`selection.nudge`). One migration, through the central authorization helper.

**ORV-372, hand-drawn links (lane L).** A link means "use this node too when you draft that one". Team defaults, not the owner's words (Master Plan section 09, item 7): text ports only; targets are mood board, colour and logo mark; up to three links into each. A drop that cannot connect says why.

**ORV-383, reference pictures (lane L, security in review round 0).** PNG, JPEG or WebP, up to 5 files of 4,000,000 bytes. The server decides by file content. Private bucket, random key, place data removed from EXIF, a limit per brand. Team defaults: a reference picture is not sent to AI and is not in the Brand Book.

## 7. Where the prototype and the cards differ

Six things in the prototype are in no MVP card. The table with reasons is in ORV-110 comment 11527; their home is ORV-384, and ORV-316 for the second hue. The prototype marks them "หลัง MVP".

| In the prototype                                       | In the MVP                                                                        |
| ------------------------------------------------------ | --------------------------------------------------------------------------------- |
| Typefaces picked per brand, from nine, by personality  | the same typefaces for every brand (ORV-298)                                      |
| A second hue in every colour set                       | one main colour per offer, the rest from code (ORV-363, ADR 0030)                 |
| Three more names from AI                               | the person's own name (ORV-373)                                                   |
| A spending limit per run, and one check before a start | the cost before every paid press and the workspace's monthly limit (ORV-374, 284) |
| A lock action on a node                                | the locked state in the frame only                                                |
| The form as a card over the canvas                     | the form keeps its own page                                                       |

Where the two differ on a detail, the card holds. The prototype was brought in line on 2026-12-25 (section 9):

1. Mood board: three pictures and 3 to 5 words (ORV-370). It showed four pictures.
2. The state word is "ต้องดูใหม่" (ORV-368 `design.md` section 6). It said "ล้าสมัย".
3. Arrow keys move the selected node (`selection.nudge`, ORV-382).
4. Zoom and the mini map are round 2 (ORV-379). Only undo and redo wait for round 5 (ORV-382).
5. The keyboard link starts with C (`node.connect` in the registry). It used L.
6. The chat box is ORV-385, the redraw with the nodes after it is row 9 of ORV-381, the theme button is row 8 of ORV-379.
7. At 1280 x 800 with a node open, the chat covered the mini map by about 32 px (row 1 of ORV-379).

## 8. How each part gets the prototype's look from what exists

The owner, 2026-12-25 04:53, by voice: "ใช้ตัว Component ที่เรามีอยู่แต่ว่า Look and Feel ต้องออกมาได้ดีเหมือนที่เห็นใน Prototype HTML". Use the components we have, and the look and feel must come out as good as in the HTML prototype.

### 8.1 Every colour, radius and size in the prototype is a token that exists

The prototype was drawn with the values of `DESIGN.md` section 3. Its CSS variables map one to one:

| Prototype variable                                | Semantic token                                                                                              | Light, dark          |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | -------------------- |
| `--board`                                         | `surface.board`                                                                                             | `#F1F1F1`, `#060606` |
| `--dot`, 24 px pitch                              | `canvas.grid`, `space.grid-gap`                                                                             | `#C6C6C6`, `#2B2B2B` |
| `--card`                                          | `surface.card`                                                                                              | `#FFFFFF`, `#1E1E1E` |
| `--raised`, `--hover`                             | `surface.sunken`, `surface.hover`                                                                           |                      |
| `--text`, `--text2`                               | `text.primary`, `text.secondary`                                                                            |                      |
| `--action`, `--on-action`                         | `action.primary`, `text.on-action`                                                                          | ink                  |
| `--intent`, `--intent-hover`                      | `action.intent`, `action.intent-hover`, with `text.on-intent`                                               | `#D9F66F` in both    |
| `--violet`, `--focus`                             | `canvas.selection`, `focus.ring`                                                                            | `#7A22C7`, `#B07FEE` |
| `--violet-text`, `--sel-bg`                       | `text.link`, `surface.selected`                                                                             |                      |
| `--ok`, `--warn`, `--bad`, `--info`               | `feedback.success.fg`, `feedback.warning.fg`, `feedback.danger.fg`, `feedback.info.fg` and their `.surface` |                      |
| out of date                                       | `status.stale`, `edge.stroke-stale`                                                                         | amber                |
| `--ai-a`, `--ai-b`                                | `ai.gradient-start`, `ai.gradient-end`                                                                      | violet into blue     |
| `--k-text` and the four other kinds               | `port.text`, `port.image`, `port.palette`, `port.type`, `port.profile`                                      | the graphic palette  |
| `--edge`                                          | `edge.stroke`                                                                                               | `#5B5B5B`, `#A8A8A8` |
| `--r-control`, `--r-tile`, `--r-media`, `--r-box` | `shape.control.radius` 999, `shape.tile.radius` 12, `shape.media.radius` 16, `shape.container.radius` 24    |                      |
| node widths 240, 320, 480; port                   | `size.node.sm`, `size.node.md`, `size.node.lg`; `size.port` 16 (drawn 14 in the prototype)                  |                      |
| `--line`, the hairline on floating layers         | the rim (`rim.*`, `uil-rim-1`)                                                                              |                      |
| `--shadow` under a floating layer                 | `elevation.overlay` with the `float` rim                                                                    |                      |

### 8.2 What the look needs that the contract does not hold yet

These are the real differences between the approved look and `DESIGN.md`. Each needs a line in the canvas workspace section that ORV-379 adds to `DESIGN.md`, and a token in the contract before a recipe uses it. The first three were sent to the strategy thread with the prototype and agreed; the rest were found while writing this map.

| #   | In the prototype                                                                                                    | `DESIGN.md` today                                                                                             | Recommendation                                                                                                                                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | A node's body sits on a tray darker than the card in dark and lighter grey in light: the values of `surface.canvas` | The nested level inside a card is `surface.sunken`, which is lighter than the card in dark                    | One component token for the node's tray that points at the primitives `surface.canvas` uses. Impact: `CanvasNode` only                                                                  |
| 2   | A soft shadow under a node in light, a hairline in dark                                                             | Depth is flat: no shadow in the shell                                                                         | Take it for the board only, as the ORV-379 card says. In dark the hairline is the rim                                                                                                   |
| 3   | Lime on the start button of the form and on Send in the chat                                                        | `action.intent`: the one Intent Engine button per screen                                                      | Holds as it is: one per screen. `CanvasChat`'s Send takes the intent look on the canvas                                                                                                 |
| 4   | Small chrome: bars with 30 and 36 px controls, labels at 11.5 to 13 px                                              | `size.control.min-height` 40, sm 32; the smallest body style is 13 px                                         | Controls at 32 (sm) in the floating bars; no text under 12 px; the designer of ORV-379 sets the styles                                                                                  |
| 5   | Chrome labels, buttons, tabs, badges and node titles are set in Inter with Anuphan                                  | Label, control and body styles use Sarabun for Thai; Anuphan is for the four heading styles (ORV-58, ORV-275) | Follow the prototype for one-line labels of the workspace chrome and for node titles, as the look the owner approved; reading text stays Sarabun. A team default: list it for the owner |
| 6   | Reading text at 1.55 to 1.65 line height                                                                            | Running Thai text is 1.7, with a measured reason (stacks touch below it)                                      | `DESIGN.md` holds: 1.7                                                                                                                                                                  |
| 7   | The node's header is inside the card: kind icon, title, state badge, menu                                           | On a present board the title is a label above the card (ORV-274)                                              | A header inside the card, as approved. The label above the card goes on the new board; zoomed out, shape and mark carry kind and state                                                  |
| 8   | An out-of-date node has an amber edge and the word                                                                  | Stale is shown with an edge and a word, not a tint                                                            | Fits: an edge and a word, no fill                                                                                                                                                       |

### 8.3 Part by part

| Part                         | Component we have                          | What already gives the look                                                                            | What to change to reach it                                                                                                            |
| ---------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| Board ground                 | `CanvasBoard`                              | `surface.board`, the dot grid, the React Flow credit                                                   | The board's route gives it the whole window; no page header, no column of text beside it                                              |
| Floating bars                | `CanvasControls`, `TopNavigation` parts    | Glass bars over the board, tooltips with shortcuts, the registry behind every button                   | Place them 12 px from the window's edges; small controls; one bar at the top left (brand, name, tabs), one at the top right (actions) |
| Mini map                     | `MiniMap`                                  | Token fills, the viewport mask, Shift+M                                                                | Turn it on (`minimap`); bottom right, 200 by 124 in the prototype; never under the chat or the panel                                  |
| Node panel                   | `Resizable`, `Sheet`, `Inspector`'s header | Resizing, keyboard, focus return, a sheet on a narrow window                                           | Float it: 12 px from the right and the bottom, under the top bar, container radius; the board pans so the open node is clear of it    |
| Node                         | `CanvasNode`, `Tag`, `DropdownMenu`        | Card ground, selection line, focus shape, the AI ring while it runs, the stale word, sizes sm, md, lg  | Header inside the card, the tray (8.2 row 1), a foot line with who made it; the seventh state; the shadow in light (8.2 row 2)        |
| Ports and links              | `NodePort`, `CanvasEdge`                   | Dots on the card's edge, name pills on hover and focus, hue by the source port's kind, dash by meaning | Give each port its real kind in the graph (today every port is `text`)                                                                |
| Typed bodies                 | new, on the tray                           | `Tag`, `RangeSlider`'s look for a scale, `Card`, `ScrollArea`                                          | Eight small components, each with a story and a catalog entry; the prototype's bodies are the reference                               |
| Run line                     | the screens of ORV-374                     | Words and states of ORV-368 `design.md` section 5                                                      | A pill at the top centre of the free area, never under the panel                                                                      |
| Chat box                     | `CanvasChat`                               | Composer box, honesty line, chips, streaming with Stop, copy, mentions                                 | A variant that sits at the bottom centre as a floating card and opens upward; Send takes `action.intent`                              |
| Toolbar, menu, search, sheet | the four components of ORV-381             | Glass toolbar that does not scale with zoom, the solid palette, the registry                           | Wiring only (`onCommand`)                                                                                                             |
| Notes                        | `CanvasNode`, variant `note`               | The glass note card                                                                                    | Wiring and storage                                                                                                                    |

### 8.4 How to check that it is as good as the prototype

The design gate of `DESIGN.md` section 11 blocks G3. For ORV-379, ORV-380 and ORV-385, add a look check against the prototype:

- Same scenes, side by side with the prototype: the board after the run with nothing open; a node open with its panel; the run under way; a chat answer; the board zoomed out to fit; the Brand Book reader (from round 3).
- Sizes 1280 x 800, 1440 x 900, 1920 x 1080 and 360 wide; dark and light; Thai and English.
- Read these off the screenshots: the board's ground and dot pitch; the gap of every floating layer to the window's edge (12 px) and to each other; radii by level (24 card, 16 tray and bars, 12 tile, pill controls); the node's header, tray and foot; link width and colour by kind; type face and size of labels and of reading text; one lime button on the screen.
- Nothing covers anything at 1280 x 800 with a node open (row 1 of ORV-379).

The prototype's own values for these are in `css/app.css` of the source copy: `.stage`, `.node`, `.nh`, `.nb`, `.nf`, `.port`, `.bar`, `.minimap`, `.panel`, `.chat`.

## 9. Versions of the prototype

| Version           | Published (Bangkok) | What                                  |
| ----------------- | ------------------- | ------------------------------------- |
| `1798147418-6214` | 2026-12-25 04:26    | The state the owner approved at 04:44 |

The changes after the approval are listed here, file by file, when they are published.

## 10. Order

- ORV-379 and ORV-380 can be built side by side: one touches the board's route, the other the node component. Both follow round 1, because the node panel, the run line and the chat move into the new frame as they are.
- ORV-385 follows ORV-379 (it needs the place at the bottom centre) and the chat's server side of round 1.
- The five other bodies follow ORV-380. Each is built inside the card of its content, so no card waits for "all bodies".
- The Brand Book as a page of its own (round 3, first part) does not wait for the new workspace. The Brand Book on the board (second part) waits for the frame of ORV-380.
- Round 5 is the first round in which the board is edited, not only read. It needs storage for positions, notes and hand-drawn links, which does not exist today.
- Every new shared component comes with its story, its catalog entry and its Thai and English strings in the same PR (AGENTS.md).
