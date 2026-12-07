---
issue: ORV-339 (https://tpetkaew.atlassian.net/browse/ORV-339)
spec: docs/specs/ORV-339/spec.md v1.1 (2c9a92c), slice S3, rows 19 to 29; aligned with v1.7 (0755795) on 2026-12-07
task: ORV-339-design
author: designer
date: 2026-12-07
---

# ORV-339 design: the logo mark node, its round of four drafts, the pick and the guidebook item

One new card on the business board, one new node view in the existing viewer dialog, and one changed item in the guidebook. No new screen, component, token or public prop. One small recipe rule is proposed for the main session (row I3, section 13): the swatch edge the Panel already draws on a person's colour, laid over a draft image. Every word is a key of the spec's copy table or a key the catalog holds; the three proposals of section 11 are in the spec since v1.2.

Built from catalog components only: `CanvasBoard` (present), `Dialog` with `DialogContent size="viewer"`, `ScrollArea`, `Panel` (with and without `title`), `Button` (`intent`, `secondary`), `Alert` (`warning`, `danger`, `info`), `Skeleton` with `SkeletonGroup`, and the guidebook's own item markup (ORV-302 design section 6). Everything else is semantic HTML with the layout utilities named here and the existing `FIELD_NOTE` (`text-body-sm text-text-secondary`).

Every number below was measured on a rendered mock (section 12): the markup written with the classes named here, composed from this worktree's design-system source and token CSS (`feature/ORV-339-logo-mark-drafts`, head 2c9a92c), under the neutral profile, in headed Google Chrome, at 360, 800, 1024 and 1440, Thai and English, light and dark. The four drafts on the mock are stand-ins: plain shapes drawn by code, each with the word STAND-IN in it, never model output. Nothing here is built code.

## How to read this file

<!-- prettier-ignore -->
| Reader | Reads |
| --- | --- |
| S3 builder, engine half | 1 Flow, 3 Board (B rows), 9 Guidebook (G rows), 11 Strings |
| S3 builder, view half | 1 to 10, 11 Strings, 13 Points for the main session |
| qa | 10 Plays, 12 Measured, 15 Screens for visual QA |
| Visual sign-off | 2 Intent, 12 Measured, 15 Screens for visual QA, 16 Decided against |

## 1. Flow

1. On the business board the person sees the Logo mark card in column 7, below Typography, fed by Core idea and Logo type (B1). The card shows its title, its state line and three field names, never an image.
2. Click, or Tab to it and press Enter: the viewer opens titled "Logo mark" ("สัญลักษณ์โลโก้"), focus on its scroll region (unchanged).
3. **Waiting:** one line says what it waits for. Nothing else: no frame, no estimate, no button (spec row 19).
4. **Ready, no round:** the frame panel says what the drafts will be drawn from, then the estimate in two lines, then the one action, "Draw four logo drafts", on the intent button. The estimate sits above the button in reading order and is the button's description (V8), so it is read before the press.
5. **Drawing:** the button keeps its name, shows its spinner and says "Drawing four drafts" in its status; a second press does nothing; the view is `aria-busy` (row 21).
6. **A round came back:** focus goes to the scroll region at its top, so the new state line "Waiting for your choice" is read first (V10). The four drafts sit side by side in one row at desktop width, each with its number, its image, the draft label, the model line and "Use this draft". The frame panel follows once, then the estimate and "Draw four more drafts".
7. **Partial:** a warning above the drafts says how many came back and that the round counts. **Stopped:** the outcome shows under the button, in words, and the button stays offered (row 24). 2026-12-07, after the evaluation run: six answers, the sixth `ai-failed` (no price set for the model) shown with the unavailable line and never the counted line (R5).
8. **Pick:** "Use this draft" stores the pick. The picked draft moves to the top, alone and larger, with "You picked this draft as the direction for your logo." and the direction line; the other drafts stay below with their own "Use this draft". After colour is decided, one line above the estimate invites another round in the brand colour (row 25). 2026-12-07: **a failed pick** shows one line under the pressed draft's own button, focus stays on that button, and nothing else moves (section 7.1).
9. **Guidebook:** the Logo mark item shows the picked draft with its label, model line, frame and direction line, or, with no pick, the line that sends the person back to the board (row 26). 2026-12-07: while the node waits, the item shows its state line only (G3).

## 2. Source intent, and what it asks of the look

- **The decision belongs to the person, and the drafts are not the logo.** ORV-126 D8 and ADR 0009 point 6: the drafts are AI raster images, directions to choose among, labelled as drafts on every image before and after the pick. So the label sits with each draft, not once per round, and nothing on screen calls a draft final, a logo, unique or owned.
- **Compare, then choose.** Four drafts of one round answer one frame; a choice among them is a visual comparison. At desktop width the four sit in one row with their images on one line (199 px each at 1440); at 800 two by two (323 px); at 360 one per row with the image beside its text (120 px), so two drafts are in view on a phone at once.
- **The cost is read before the press.** The estimate is the line directly above the button and is the button's `aria-describedby`; a screen reader hears it on the button.
- **Calm, like the rest of the board.** The drafts sit on the same `Panel` the other views use for a field: one tonal step under the dialog, no rim, the media radius, no stroke. The image's own colours are never touched; only a 1 px edge of the existing swatch edge is drawn over its outermost pixel so a draft of unknown ground keeps its bounds (I3).
- **One clear action per state.** Ready: Draw (intent). Waiting for a choice: four "Use this draft" (secondary) and one Draw (intent). Picked: the same, minus the picked draft's button. The lime intent button is the one engine button of the screen, as the positioning view's Draft button is.

## 3. The board (engine view and example view)

<!-- prettier-ignore -->
| # | What | Value | Why |
| --- | --- | --- | --- |
| B1 | Position of `logo-mark` in `BUSINESS_POSITIONS` | `{ x: 2864, y: 397 }`: column 7, below Typography (2864, 0) | Right of Logo type (2376), which it requires. Column 7 adds no width, so the 1440 fit stays 0.380 (measured: card width 121.6 at 1440 = 320 x 0.380). A column 8 would shrink every card |
| B2 | Inputs, top to bottom | `from-core-idea` (Core idea), `from-logo-type` (Logo type); `INPUT_ORDER["logo-mark"] = ["core-idea", "logo-type"]` | The upper source enters the upper port, so the two edges do not cross at the card |
| B3 | New outputs | Core idea and Logo type each gain `out` (they feed nothing today) | `FOUNDATION_EDGES` gains the two requires of `logo-node-1` |
| B4 | Edge clearance at the fit (world px, bezier at 400 points, title band 73 at 0.380) | Core idea to Logo mark: 116.8 from every card, 45.0 from Logo type's title band; Logo type to Logo mark: 343.9 | Neither runs under a card or a title; Logo mark's label top (323.8) sits 178.1 under Typography's card |
| B5 | Card body (`renderBody`) | the foundation card body: `p` `FIELD_NOTE` `[data-node-state]` state line, then `ul` `flex flex-col gap-1 text-body-sm` of `business.field.logoType`, `business.field.workingName`, `business.field.coreIdea` | What the drafts are drawn from; the same three names in every state, so the card height never changes (measured 145.3 world, as Typography's). No image, no count, no AI word on the card |
| B6 | Card state line | `waiting` ("Waits for Logo type"), `empty` ("Nothing given yet"), `awaitingChoice` ("Waiting for your choice"), `picked` ("Direction picked") | `logo-node-1` |
| B7 | Tab order | `FOUNDATION_NODES` order: ... Core idea, Logo type, Logo mark, Colour, Typography | ORV-126 fill order (logo mark 14 before colour 15) |

Board plays: `Board` (Business board stories) counts 13 cards and 20 edges with Core idea (12 and 18 before), reads `logo-mark` at (2864, 397), `expectPortPillsClear` on Logo mark, Core idea and Logo type; `BoardAt1440` keeps 0.380 within 0.01 and every title whole in Thai and English.

## 4. The view: frame and anatomy

`FoundationNodeView` gains `logo-mark`. Its head is the shared head, unchanged (state line `role=status`, the provisional pair). Its root keeps every class but takes `max-w-[60rem]` in place of `max-w-[42rem]` for this node only (V1).

```text
div.flex.min-w-0.max-w-[60rem].flex-col.gap-6 [data-node=logo-mark] [aria-busy while drawing]
  div.flex.flex-col.gap-2 [data-head]                                  shared head, unchanged
  div.@container.flex.min-w-0.flex-col.gap-3 [data-fields]             only with a ready frame
    div role=status .max-w-[42rem]  > Alert warning live=off             partial only (V6)
    Panel.@container.min-w-0 [data-draft=n][data-picked]                 the pick (D5)
    ul.grid.min-w-0.grid-cols-1.gap-3.@[34rem]:grid-cols-2.@[56rem]:grid-cols-4 [data-drafts]
      li.flex.min-w-0 > Panel.min-w-0.flex-1 [data-draft=n]              one draft (D1)
    Panel.@container.min-w-0 title=frame.title [data-frame]              the frame (F1)
    div.flex.min-w-0.max-w-[42rem].flex-col.gap-2 [data-round-controls]  (R1)
      p.text-body-sm [data-colour-after]                                 colourAfter, only when asked (R2)
      div#estimate.flex.min-w-0.flex-col.gap-1 [data-estimate]           p.text-body-sm line, p FIELD_NOTE [data-estimate-note] note in phrases (R3, P3)
      div.flex.flex-wrap.items-center.gap-2 [data-row] > Button intent  Draw / Draw again
      div role=status > div.mt-1 > Alert info live=off                   stopped by a rule (R5)
      div role=alert  > div.mt-1 > Alert danger live=off                 failed, unavailable, ai-failed (R5)
```

<!-- prettier-ignore -->
| # | Rule | Measured |
| --- | --- | --- |
| V1 | The view is 60rem wide at most (the other views keep 42rem). Text blocks that are read as running text (the round controls, the alerts) keep 42rem | 960 at 1440, 946 at 1024, 722 at 800, 314 at 360 |
| V2 | One start edge: the head lines, every Panel, the alerts and the controls start at the view's left | x 33 at 800 to 1440, x 17 at 360, in every frame |
| V3 | Blocks of `[data-fields]` are 12 apart (`gap-3`), as the field grid of the other views; head to fields 24 (`gap-6`) | measured on every frame |
| V4 | Waiting (`logo-node-1` `waiting`): only the head. No `[data-fields]` | view 23.8 tall |
| V5 | No round yet: frame panel, then the controls | 388.3 tall at 1440 en |
| V6 | Partial: an Alert `warning`, `title` = `business.logoMark.partial`, `description` = `business.logoMark.counted`, first child of `[data-fields]`, in a `role=status` container that is mounted with the view, the Alert `live="off"` (`alert-mount-1`, `alert-load-1`). It describes the stored round, so it stays while the round is the newest | 672 wide, above the drafts |
| V7 | Drafts: the newest round, in variation order, numbered 1 to k by their place among the drafts that came back (a partial round of variations 0 and 2 shows Draft 1 and Draft 2). A failed draft leaves no empty tile: the alert says how many came back | 2 tiles keep the 4-up size at 1440 |
| V8 | The Draw button carries `aria-describedby` = the estimate block's id, so the estimate is its description | |
| V9 | While drawing: the Draw button `loading` with `loadingLabel` = `business.logoMark.drawing`; its visible name does not change (catalog Button rule "keeps its name through the flow"); every "Use this draft" takes `aria-disabled`; the view root `aria-busy="true"` | Draw 199.5 wide with the spinner |
| V10 | Focus: a round that returned one or more drafts moves focus to the viewer's scroll region, scrolled to its top, so the head's state line (polite status) is read first and the next Tab reaches Draft 1's "Use this draft". A stopped round leaves focus on the Draw button; its alert container speaks. A pick moves focus to the region top too, where the picked draft now is. No heading and no text line takes focus (ORV-298 design 10, F3) | |

## 5. One draft, the pick, and the image frame

### 5.1 One draft (`[data-draft=n]`)

```text
li.flex.min-w-0
  Panel.min-w-0.flex-1 [data-draft=n]
    h3#name FIELD_NOTE                                          business.logoMark.draft ("Draft 1")
    div.grid.min-w-0.grid-cols-1.gap-2
       .@max-[34rem]:grid-cols-[7.5rem_minmax(0,1fr)].@max-[34rem]:items-start.@max-[34rem]:gap-x-3 [data-draft-body]
      div.relative.aspect-square.w-full.min-w-0 [data-swatch=image][data-draft-image=loaded|loading|failed]
        img.block.size-full.object-contain  src={draft path} alt={business.logoMark.alt} width=1024 height=1024
      div.flex.min-w-0.flex-col.gap-2.@max-[34rem]:contents [data-labels]
        p FIELD_NOTE                                            business.logoMark.draftLabel, in phrases (P3)
        p FIELD_NOTE.@max-[34rem]:col-span-2                    business.logoMark.model with the stored model id, in phrases, the id split after its slash (P3)
        div.mt-1.flex.flex-wrap.items-center.gap-2 [data-row]
          Button secondary #pick aria-labelledby="pick name"    business.logoMark.pick
        div role=alert [data-pick-failure]                      mounted with the tile, empty (0 px) until a pick of this draft fails (7.1)
          p.mt-2.text-body-sm.text-pretty.break-words.text-feedback-danger-fg   business.logoMark.errors.pickFailed, in phrases (P3)
```

2026-12-07, after the evaluation run: the last two lines are new (section 7.1). The picked Panel (D5) has no button, so it never holds the line. 2026-12-08, after the sign-off of PR 290: the two narrow-only classes on `[data-labels]` and the model line are new (P3 e), and only the grid tile takes them; every copy line of the view and the guidebook item is set in phrases (P3, list A of 7.2).

<!-- prettier-ignore -->
| # | Rule | Measured |
| --- | --- | --- |
| D1 | A draft is a `Panel`, the same block a field is in the other views: name, value (the image), notes (label, model line), control. The `li` is the grid item and stretches; the Panel fills it (`flex-1`) | |
| D2 | Wide (the drafts block at 34rem or more): the image on top at the Panel's content width, the text under it. Narrow (under 34rem): the image in a 7.5rem column at the start, the text beside it. The query is the drafts block's container (`[data-fields]` is `@container`), so the choice follows the view's width, not the tile's | 1440: tile 231 x 497.4, image 199; 1024: 227.5 x 493.9, image 195.5; 800: 355 x 550, image 323; 360: 314 x 361.8, image 120, text column 150 |
| D3 | Siblings of one height: every tile of a round holds the same text, so the tiles of one row are equal and their buttons sit on one line | 497.4 for all four, Thai and English at 1440; 361.8 at 360. 2026-12-08, with P3 on the built stories: Thai 553 each at 1440 and the four buttons' tops equal; 369.8 at 360; English 505.4 at 1440 |
| D4 | The name is the Panel's field name (`FIELD_NOTE` `h3`); "Use this draft" is named "Use this draft, Draft 1" through `aria-labelledby`, as the positioning view's pick buttons are | 123.4 x 40 en, 103.2 x 40 th |
| D5 | **The pick** (`[data-picked]`): its own Panel, first in `[data-fields]`, above the other drafts. Inside: the name, then `div.grid.min-w-0.grid-cols-1.gap-3.@[36rem]:grid-cols-[15rem_minmax(0,1fr)].@[36rem]:gap-x-4`, the image and a text column of: `p.text-body-md` `business.logoMark.picked`, then `div.flex.min-w-0.flex-col.gap-2` `[data-labels]` of `FIELD_NOTE` `business.logoMark.direction`, `business.logoMark.draftLabel`, `business.logoMark.model`. No button | 960 x 303.8 at 1440, image 240; at 360 stacked, image 282, panel 599.4 |
| D6 | The pick is unmistakable without colour: it is first, alone in its row, its image is the largest (240 against 199), it says "You picked this draft..." in 16 px primary ink, the state line says "Direction picked", and it has no "Use this draft". No selection ground: the pick is the node's decision, as an agreed statement is, not a selection in a list (DESIGN.md section 8) | |
| D7 | The grid under the pick holds the newest round's drafts less the picked one (3 tiles when the pick is in the newest round, 4 when it is from an older round). It keeps the 4-up size, so a short row leaves its last cells empty | |
| D8 | When the pick comes from an older round than the grid, the picked Panel ends with its own frame lines (F2, without the panel title, `p` `FIELD_NOTE` lead-in "Drawn from:"), because the frame panel below describes the grid's round. When the pick is in the newest round, the frame shows once (row 22, "the frame lines once") | not on the mock: no fixture of the spec reaches it; a story `LogoMarkPickedOlderRound` is asked for |

### 5.2 The image frame

<!-- prettier-ignore -->
| # | Rule | Measured |
| --- | --- | --- |
| I1 | Aspect 1 to 1 always (`aspect-square`), `object-contain`: an image that is not square is shown whole on the Panel's ground, never cropped, never stretched. No radius on the image: inside a 16 radius Panel with 16 padding, the concentric radius is 0, so no corner of a draft is clipped | |
| I2 | The ground the image sits on is the Panel (`surface.sunken`: neutral.150 in light, gray.750 in dark). A white draft reads as a white square on light grey; a black one on either ground; a white one in dark | shots 08, 09, 11 |
| I3 | **Proposed recipe rule** (section 13): the existing swatch edge (`--_swatch-edge`: `text.primary` at `opacity.swatch-edge`, 16 percent) drawn by an `::after` over the image box of `.ds-panel [data-swatch="image"]`. Without it a draft whose ground is near the dark card (gray.800) has no visible bounds in dark mode (shot 09b); with it every draft keeps a 1 px edge in both modes (shots 08, 09). It covers the image's outermost pixel only; the image's own colours are not filtered, tinted or re-encoded | shots 09 and 09b side by side |
| I4 | **Loading** (`data-draft-image=loading`, until the `img` fires `load`): a `SkeletonGroup` filling the square with one `Skeleton shape="block"` (static, no shimmer, `aria-busy`, one hidden status). The text, the label and the button are there from the start | shot 28, Draft 2 |
| I5 | r2. **Failed to load** (`error` on the `img`: a read the draft route refused, or a network fault): the square keeps its size and shows, centred, `p` `FIELD_NOTE` `text-center` with `business.logoMark.imageFailed`, a key of the spec; the label, the model line and "Use this draft" stay. The draft exists; only its picture did not arrive | shot 28, Draft 3 |
| I6 | r2. The `img` loads eagerly (no `loading="lazy"`), the picked draft first in document order: a view holds at most five small images (four of a round and one older pick, the reads W10 already counts), and a comparison wants all four in view together rather than a Skeleton appearing as the person scrolls between them | |
| I7 | r2. The `src` is the path `/api/logo-drafts/<draft id>` the server gave, as data, never built on the client; `alt` is `business.logoMark.alt` with the stored name as text (row 29) | shot 32 shows the hostile name as text |

When the draft route answers 429 for a read (spec row 35, the `logo-draft-read` limit), the `img` fires `error` as for any refused read, so the tile shows the same `imageFailed` line of I5, with no new state.

## 6. The frame panel ("Drawn from:")

<!-- prettier-ignore -->
| # | Rule | Measured |
| --- | --- | --- |
| F1 | `Panel` with `title={business.logoMark.frame.title}` (its `h3` title, the Panel's own type), `@container`, holding F2 | 960 x 213 en, 960 x 185.8 th at 1440; 314 x 374.1 at 360 |
| F2 | `dl.grid.min-w-0.grid-cols-1.gap-x-4.gap-y-3.@[44rem]:grid-cols-2`, one `div.flex.min-w-0.flex-col.gap-1` per row: `dt` `FIELD_NOTE` the field name, `dd.text-body-md` the value. Two up where the panel is 44rem or wider, one up below (the guidebook column, 800 and 360) | |
| F3 | Rows, in order: Logo type (`business.field.logoType`, the value by `logoTypeWord`); Working name (`business.field.workingName`, the name in `bdi.block.whitespace-pre-wrap`); Core idea (`business.field.coreIdea`, the statement in `bdi.block.whitespace-pre-wrap`, or `business.state.skipped` when skipped); Signature colour family (`business.field.signature`, the family by `familyWord`, or the sentence `business.logoMark.frame.oneColour` when the frame has no colour); Headlines (`business.field.displayFace`, the style word), only when the frame holds a display style | |
| F4 | The frame shown is the newest round's when there is a round, and the ready frame when there is none (it is what the next round will be drawn from). The one-colour sentence sits in the colour row, so the person reads it beside the one-colour drafts it explains (shot 18) | |

## 7. The round controls

<!-- prettier-ignore -->
| # | Rule | Measured |
| --- | --- | --- |
| R1 | `div.flex.min-w-0.max-w-[42rem].flex-col.gap-2` after the frame panel; shown whenever the frame is ready | |
| R2 | `business.logoMark.frame.colourAfter` as `p.text-body-sm` (primary ink, a line to act on), first in the block, only when the newest round's frame lists `color` under `madeWithout` and the view's colour is now decided (row 25, second fixture) | shot 19 |
| R3 | The estimate, two lines (proposal C1): `p.text-body-sm` "Estimated cost: $0.21 for 4 images." in primary ink, then `p` `FIELD_NOTE` `[data-estimate-note]` the note `business.logoMark.estimateNote` ("This figure was measured on one test run. The real charge can differ."), in phrases (P3), 4 apart (a style change). `{amount}` by `Intl.NumberFormat` with the catalog locale and USD: "$0.21" en, "US$0.21" th (W1). 2026-12-07, after the evaluation run: the figure was $0.13 and US$0.13 and the note said the request text was left out; spec v1.7 row 20 holds the new figure and words. Play (row 20): `[data-estimate]` text equals the two lines of row 20; every child of `[data-estimate-note]` is a `span` with computed `display` `inline-block`; in the Thai story at 360 the note's two spans have different `top` and each span's height equals the note's line height within 0.5 | each line one line at 1440 in both languages. Note, Thai: one line at 1440 and 414 (370 wide), two lines at 360 (316) and 390 (346), broken at its one space: "ตัวเลขนี้วัดจากการทดสอบครั้งเดียว" / "ค่าใช้จ่ายจริงอาจต่างออกไป". English: one line at 1440, two at 360, 390 and 414. Shots `ready-*` |
| R4 | The Draw button, `variant="intent"`, `md`: `business.logoMark.draw` with no round, `business.logoMark.drawAgain` with one; 8 under the estimate | 175.5 en, 164.5 th (draw); 180.7 en, 176.8 th (again); 40 tall |
| R5 | Outcomes under the button, 12 below it (`gap-2` and `mt-1`), as the failure region of the other views: `role=status` container for an `info` Alert, `role=alert` container for a `danger` Alert, both mounted with the view, each Alert `live="off"`. Kinds: `failed` danger, title `errors.aiFailed`, description `counted`; `unavailable` danger, title `errors.unavailable`; `ai-failed` danger, title `errors.unavailable`, no description, never `counted`; `ai-not-configured`, `ai-rate-limited` (with `{time}`), `ai-spend-cap` info, title only. Danger when something broke (the job ran and failed, the service is down, or the model has no price, `logo-round-1` step 6); info when a rule stopped the round before it ran. No image, no AI label, the button still offered (row 24). Each title is set in phrases (P3), one phrasing `span` holding the parts (the Alert rule allows one phrasing element). 2026-12-07, after the evaluation run: six kinds, was five; `ai-failed` looks exactly as `unavailable`, so the view's answer type gains `ai-failed` and maps it to the same lines, and a Thai title breaks only at its spaces (without phrases, "ลองใหม่ภาย / หลัง" broke inside a word at 390, shot `stopped-light-th-390`) | 672 wide; shots 13 to 17; `stopped-*`, `stopped-phrases-*`: the Thai unavailable title one line at 1440 and 414, two at 360 and 390, "ตอนนี้ยังวาดภาพร่างโลโก้ไม่ได้" / "ลองใหม่ภายหลัง" |

### 7.1 A failed pick (`logo-pick-1`, row 25), added 2026-12-07 after the evaluation run

Before this, the design gave a failed pick no line, so the built view showed nothing. Spec v1.7 asks for one line, `business.logoMark.errors.pickFailed`, with the view as it was before the press.

<!-- prettier-ignore -->
| # | Rule | Measured |
| --- | --- | --- |
| P1 | **Where.** In the pressed draft's own Panel, after its `[data-row]` (the "Use this draft" row), on the tile's start edge. Every grid tile holds `div role="alert" [data-pick-failure]`, mounted with the tile and empty; after a failed pick of draft n, draft n's container holds `p.mt-2.text-body-sm.text-pretty.break-words.text-feedback-danger-fg` with the line. One line in the view at most: a failure on another draft moves it there. Play (row 25): after each of the four answers, draft 2's `[data-pick-failure]` text equals `errors.pickFailed`; the other three are empty with height 0; the line's left equals the left of draft 2's `h3` within 0.5 | empty container 0 tall; line x 275 = the tile's content x at 1440, x 32 at 360, 390 and 414 |
| P2 | **What it is.** A line, not an Alert: the danger ink `feedback.danger.fg` through the existing `text-feedback-danger-fg`, as the Colour view's image refusal line (`[data-image-error]`, `color-view.tsx`), no icon, no surface, no edge. The words say what happened and the fix, so the ink is not the only sign. An Alert in a 199 px tile broke its Thai title inside "ไม่ / สำเร็จ" and drew a second edged box inside the Panel (tried on the proof, section 17) | text `rgb(180, 35, 24)` on the Panel `rgb(234, 234, 234)` in light, `rgb(245, 138, 128)` on `rgb(37, 36, 46)` in dark; ratios computed in the browser from those values: 5.46 and 6.44. `pnpm contrast` does not hold this pair (`feedback.danger.fg` on `surface.sunken`), so nothing here claims it passes a check |
| P3 | **Phrases, one rule for every copy line.** Rewritten 2026-12-08, after the sign-off of PR 290: the row named three lines, and the sign-off found Thai broken inside words in the others (F1 to F6). (a) **Which.** Every line of list A in 7.2 (each catalog sentence or clause the logo mark view shows in any state, and each the guidebook's logo mark item shows) renders through `Phrases` (`color-view.tsx`): each part of `phraseParts` a `span.inline-block.max-w-full`, parts joined by single spaces, the text content unchanged. An Alert title or description holds one phrasing `span` around its parts (the Alert rule); a `p` that is a flex box (the failed image line, I5) holds one `span` around its parts, so they stay inline and centred. The lines of list B (names and button labels) are not split. (b) **A phrase longer than its line.** Where one Thai phrase is wider than the narrowest line it sits in, the catalog writes U+200B (the escape `\u200b`) at the one place it may break; `Phrases` splits each part at U+200B into adjacent spans and keeps the U+200B as a text node between them, so the text is unchanged and the line breaks there with no visible space. Two strings carry it (C5, C6). (c) **The model id stays whole.** In `business.logoMark.model` the filled `{model}` is split after each slash into adjacent `span.inline-block.max-w-full` joined by a `<wbr>`, the template's own characters attached (the bracket before it to the first span; the bracket and full stop after it to the last). The id breaks only after its slash, never at a hyphen, a dot or a digit; an id with no slash is one span. (d) **A time stays with its unit** (C7, C8). Thai `errors.aiRateLimited` writes U+00A0 (`\u00a0`) on both sides of `{time}`, so "หลังเวลา 14:00 น." is one part; English has no unit after the time and is unchanged. Thai `partial` writes U+00A0 between `{total}` and its unit ภาพ, so "2 จาก 4 ภาพ" is one part (without it the lead rule of `phraseParts` joins ภาพ to the next clause). (e) **The model line in a narrow tile.** Under 34rem (D2) a grid tile's `[data-labels]` takes `@max-[34rem]:contents` and its model `p` `@max-[34rem]:col-span-2`: the label stays beside the image and the model line runs under both at the tile's content width, on the tile's start edge. The pick (D5) and the guidebook item keep `[data-labels]` as it is. English reads as normal word wrap throughout. Play (rows 22 to 26 and 28), through `atWindow` at 360, 390, 414 and 1440 in the Thai stories `LogoMarkDrafts`, `LogoMarkPicked`, `LogoMarkPartial`, `LogoMarkStopped` (on its `ai-rate-limited` answer), `LogoMarkPickedAfterColour`, `LogoMarkImageStates`, `GuidebookLogoPicked` and `GuidebookLogoOpen`: for every element of list A shown, each descendant `span` with computed `display` `inline-block` and no such span inside it has a height equal to the element's line height within 0.5, so no rendered line starts or ends inside a phrase; each `[data-draft-model]` holds the id in exactly two such spans, the first ending in "/"; the rate-limited title holds "14:00\u00a0น." inside one span; `documentElement.scrollWidth` is at most the window | The proof of 2026-12-08 (section 16, `ORV-341-design-r2`): 64 Thai frames (eight states, light and dark, 360, 390, 414, 1440) and 16 English reads; no inline-block phrase taller than one line in any frame; "14:00 น." on one line at all four widths; `scrollWidth` equal to the window; light and dark break alike. Without (b): "ยังไม่ได้ตรวจสอบเครื่องหมายการค้า" is 201 px against the 199 px tile line at 1440 and broke inside itself, and "และไม่รับประกันความเป็นเจ้าของ" (189) broke "ความเป็น / เจ้าของ" at 360 and 390. Without (c) and (e): "gemini-nano-banana-2.1)" is 166.7 px against the 152 px text column at 360 and broke at its hyphen; as one moving phrase at 1440 it left "AI" alone on the first line. Without (d): "14:00" and "น." were two parts and "น." stood alone at 360 (F5). Tiles after the rule, Thai: 553 each at 1440 (505.4 before; the label 6 lines, the model line 3), buttons on one line; 369.8 at 360 (unchanged); 346 at 390 (298.4 before). English tiles 505.4 at 1440 (unchanged). Every rendered line: 7.2 |
| P4 | **Live role and focus.** The container is `role=alert` mounted before the answer (`alert-mount-1` form), so the line is spoken once when it arrives; the `p` has no role. Focus stays on the pressed "Use this draft", which is not `aria-disabled` once the answer is in. No focus move: the view is as it was (V10 moves focus only for a new round or a new pick). Play: `document.activeElement` is draft 2's pick button; it has no `aria-disabled` | focused button with its ring in every `pick-failed` shot |
| P5 | **How long.** No timer, no close. Cleared when any "Use this draft" is pressed (at the press, so a second failure is inserted again and spoken again), when Draw is pressed, and when the node gets a new round or a new pick. The state line, the drafts' order, `[data-picked]` and the picked line do not change. Play: after the four answers the state line is still `awaitingChoice`'s, the tiles read `data-draft` 1, 2, 3, 4, there is no `[data-picked]` and no `business.logoMark.picked` text; a next press empties `[data-pick-failure]` before its answer resolves | |
| P6 | **Look.** At desktop width the four tiles of the row stretch to one height and their buttons stay on one line; the line sits under its own button only. At 360 a tile is alone in its row, so only that tile grows. Play at 1440: tile heights equal within 0.5 and button tops equal within 0.5 with the line shown; `expectNoGlyphClip` on the Thai line | 1440: Thai one line, 199 wide, tiles 537.2 each; English two lines ("This draft could not be" / "picked. Try again."), tiles 561 each; button tops 561 in all four. 360: one line in both languages (284 wide), the tile 401.6 against 369.8. 390 and 414: one line. 1024 story width: as 1440. Shots `pick-failed-*` |

The view needs to know that a pick failed: the caller's `onPick` answers whether a pick was stored, and a call that throws counts as failed, as `onDraw` does today (the type is the builder's).

### 7.2 Every copy line, read in place (P3), added 2026-12-08 after the sign-off of PR 290

**List A, set in phrases.** Thai, as rendered on the proof with P3 injected; "/" marks a line break; "one line" means one line at that width. Widths are the element's line: the drafts story's tile text column (152 at 360, 182 at 390, 206 at 414, 199 at 1440), the pick panel's text (284, 314, 338, 672), the guidebook column (328, 358, 382, 640), the round controls and alerts (316, 346, 370, 672; alert titles 238, 268, 292, 462).

<!-- prettier-ignore -->
| # | Key, where | Finding | 360 | 390 | 414 | 1440 |
| --- | --- | --- | --- | --- | --- | --- |
| A1 | `business.logoMark.draftLabel`, grid tile `[data-draft-label]` | F1 | ภาพร่างจาก AI / สำหรับสำรวจแนวทาง / ยังไม่ใช่โลโก้จริง / ยังไม่ได้ตรวจสอบ / เครื่องหมายการค้า / ไม่ได้ยืนยันว่าไม่ซ้ำกับใคร / และไม่รับประกัน / ความเป็นเจ้าของ | as 360 | ภาพร่างจาก AI / สำหรับสำรวจแนวทาง / ยังไม่ใช่โลโก้จริง ยังไม่ได้ตรวจสอบ / เครื่องหมายการค้า / ไม่ได้ยืนยันว่าไม่ซ้ำกับใคร / และไม่รับประกันความเป็นเจ้าของ | as 414 |
| A2 | `business.logoMark.draftLabel`, the pick (D5) | F2 | ภาพร่างจาก AI สำหรับสำรวจแนวทาง / ยังไม่ใช่โลโก้จริง ยังไม่ได้ตรวจสอบ / เครื่องหมายการค้า ไม่ได้ยืนยันว่าไม่ซ้ำกับใคร / และไม่รับประกันความเป็นเจ้าของ | ภาพร่างจาก AI สำหรับสำรวจแนวทาง ยังไม่ใช่โลโก้จริง / ยังไม่ได้ตรวจสอบเครื่องหมายการค้า / ไม่ได้ยืนยันว่าไม่ซ้ำกับใคร และไม่รับประกัน / ความเป็นเจ้าของ | ...ยังไม่ใช่โลโก้จริง / ยังไม่ได้ตรวจสอบเครื่องหมายการค้า / ไม่ได้ยืนยันว่าไม่ซ้ำกับใคร และไม่รับประกันความเป็นเจ้าของ | ...ไม่ได้ยืนยันว่าไม่ซ้ำกับใคร / และไม่รับประกันความเป็นเจ้าของ |
| A3 | `business.logoMark.draftLabel`, guidebook item | F4 | ...ยังไม่ใช่โลโก้จริง / ยังไม่ได้ตรวจสอบเครื่องหมายการค้า / ไม่ได้ยืนยันว่าไม่ซ้ำกับใคร และไม่รับประกัน / ความเป็นเจ้าของ | ...ยังไม่ใช่โลโก้จริง / ยังไม่ได้ตรวจสอบเครื่องหมายการค้า ไม่ได้ยืนยันว่าไม่ซ้ำกับใคร / และไม่รับประกันความเป็นเจ้าของ | as 390 | ...ยังไม่ได้ตรวจสอบเครื่องหมายการค้า / ไม่ได้ยืนยันว่าไม่ซ้ำกับใคร และไม่รับประกันความเป็นเจ้าของ |
| A4 | `business.logoMark.model`, grid tile `[data-draft-model]` (P3 c, e) | F1 | AI (google/gemini-nano-banana-2.1) / วาดภาพนี้ | one line | one line | AI (google/ / gemini-nano-banana-2.1) / วาดภาพนี้ |
| A5 | `business.logoMark.model`, the pick and the guidebook item | F2, F4 | pick: AI (google/gemini-nano-banana-2.1) / วาดภาพนี้; guidebook: one line | one line | one line | one line |
| A6 | `business.logoMark.picked`, the pick's `p.text-body-md` | F2 | one line | one line | one line | one line |
| A7 | `business.logoMark.direction`, the pick and the guidebook item `[data-direction]` | F2, F4 | นี่คือแนวทางของสัญลักษณ์ ยังไม่ใช่ไฟล์โลโก้ / โลโก้แบบเวกเตอร์จะมาในขั้นต่อไป ซึ่งยังไม่ได้สร้าง | as 360 | as 360 | one line |
| A8 | `business.logoMark.partial`, warning title (V6) | F3 | ได้ภาพร่างกลับมา 2 จาก 4 ภาพ / ภาพที่เหลือวาดไม่สำเร็จ | as 360 | as 360 | one line |
| A9 | `business.logoMark.counted`, warning description, and the `failed` description (R5) | F3 | one line | one line | one line | one line |
| A10 | `business.logoMark.errors.aiRateLimited`, info title (R5) | F5 | คุณใช้รอบวาดโลโก้ครบแล้วในตอนนี้ / จึงยังไม่ได้วาด / วาดใหม่ได้หลังเวลา 14:00 น. | คุณใช้รอบวาดโลโก้ครบแล้วในตอนนี้ / จึงยังไม่ได้วาด วาดใหม่ได้หลังเวลา 14:00 น. | ...ในตอนนี้ จึงยังไม่ได้วาด / วาดใหม่ได้หลังเวลา 14:00 น. | one line |
| A11 | `errors.aiFailed`, `errors.unavailable`, `errors.aiNotConfigured`, `errors.aiSpendCap`, R5 titles (already in phrases) | | aiFailed: AI วาดภาพร่างโลโก้ไม่สำเร็จในครั้งนี้ / ลองใหม่ภายหลัง; unavailable: ตอนนี้ยังวาดภาพร่างโลโก้ไม่ได้ / ลองใหม่ภายหลัง; aiNotConfigured: สภาพแวดล้อมนี้ยังไม่ได้ตั้งค่า AI / จึงไม่ได้วาดภาพร่างโลโก้; aiSpendCap: รอบนี้จะใช้เกินงบ AI / ของเวิร์กสเปซในเดือนนี้ จึงไม่ได้วาด | as 360, but aiSpendCap: ...ในเดือนนี้ / จึงไม่ได้วาด | as 390; unavailable one line | one line each |
| A12 | `business.logoMark.errors.pickFailed`, `[data-pick-failure] p` (already) | | as P6 | as P6 | as P6 | as P6 |
| A13 | `business.logoMark.estimate`, `[data-estimate] p:first-child` | | one line | one line | one line | one line |
| A14 | `business.logoMark.estimateNote` (already) | | ตัวเลขนี้วัดจากการทดสอบครั้งเดียว / ค่าใช้จ่ายจริงอาจต่างออกไป | as 360 | one line | one line |
| A15 | `business.logoMark.frame.oneColour`, the signature row's `dd` (frame panel and the guidebook's frame lines) | F6 | ใช้สีเดียว คือดำบนขาว / เพราะยังไม่ได้ตัดสินสีของแบรนด์ | as 360 | as 360 | one line |
| A16 | Every other frame value that is not the person's text: `logoTypeWord`, `familyWord`, `styleWord`, `business.state.skipped` (the `dd` of F3 without `bdi`) | | one line | one line | one line | one line |
| A17 | `business.logoMark.frame.colourAfter`, `[data-colour-after]` | F6 | ตอนนี้ตัดสินสีแล้ว / วาดภาพร่างใหม่อีกสี่แบบเพื่อดูในสีของแบรนด์ | as 360 | one line | one line |
| A18 | `business.logoMark.imageFailed`, the failed image box (I5), one `span` in the flex `p` | F6 | แสดงภาพร่างนี้ไม่ได้ / โหลดหน้านี้ใหม่ / เพื่อลองอีกครั้ง (box 120) | as 360 | as 360 | แสดงภาพร่างนี้ไม่ได้ / โหลดหน้านี้ใหม่เพื่อลองอีกครั้ง (box 199) |
| A19 | `business.guidebook.logoMarkOpen`, the item's note in `[data-notes]` (this item's note only) | F4 | ยังไม่ได้เลือกภาพร่างโลโก้ / วาดภาพร่างและเลือกได้บนกระดาน | one line | one line | one line |

**List B, kept whole, not split** (a name or a button label; each measured one line at every width, none overflowing): `business.logoMark.draft` (the tile's `h3`), `business.logoMark.frame.title` (the frame Panel title and the lead-in "Drawn from:"), `business.field.logoType`, `business.field.workingName`, `business.field.coreIdea`, `business.field.signature`, `business.field.displayFace` (the `dt`), `business.logoMark.pick`, `business.logoMark.draw`, `business.logoMark.drawAgain` (the Button recipe's `white-space: nowrap`), `business.logoMark.drawing` (the Button's own status), `business.node.logoMark` (the dialog title and the item's `h3`). `business.logoMark.alt` is an attribute and is never laid out.

**Outside this rule.** The state line and the provisional pair of the shared view head, and the guidebook item's state line (`business.state.*`, `waitingFor`), are drawn by code every node view and every item share; each measured one line at 360 here ("รอให้คุณเลือก", "เลือกแนวทางแล้ว", "ยังไม่มีข้อมูล"; "รอ ประเภทโลโก้ ก่อน" of G3 on the proof of 2026-12-07). The person's own text (the working name and the core idea, `bdi.block.whitespace-pre-wrap`) is not copy: it keeps its own spaces and line breaks, so it is not split; at 360 to 414 the fixture's core idea breaks "...ได้ / นั่งพักอย่างสงบ" or "...ได้นั่งพัก / อย่างสงบ", a width break no catalog string can prevent.

**Read in place, still less than ideal.** `errors.aiSpendCap` at 360 breaks at its own space inside "งบ AI ของเวิร์กสเปซ" ("รอบนี้จะใช้เกินงบ AI / ของเวิร์กสเปซในเดือนนี้ จึงไม่ได้วาด"); the copy's space is a phrase boundary, and joining the two would make a part of about 250 px against a 238 px line, so it stays. `imageFailed`'s first phrase is 113 px in the 120 px box at 360 to 414, about 3.5 px from each side of the box; it fits and is not clipped.

## 8. States of the view (`logo-node-1`)

<!-- prettier-ignore -->
| # | State (spec row) | State line | Head marks | Fields | Controls | Shot |
| --- | --- | --- | --- | --- | --- | --- |
| M1 | Waiting, Logo type (19) | "Waits for Logo type" | none | none | none | 01 |
| M2 | Waiting, Core idea (19) | "Waits for Core idea" | none | none | none | 02 |
| M3 | Ready, one colour (20 b) | "Nothing given yet" | none | frame (one-colour row) | estimate, Draw | 03 |
| M4 | Ready, provisional (20 c) | as M3 | provisional pair, "Rests on: Core idea" | frame, Core idea "Skipped for now" | estimate, Draw | 04 |
| M5 | Drawing (21) | as M3 | as M3 | as M3 | Draw loading, status "Drawing four drafts" | 05 |
| M6 | Waiting for a choice (22) | "Waiting for your choice" | by the frame | 4 drafts, frame | estimate, Draw again | 06, 08, 09, 10 |
| M7 | Partial (23) | as M6 | by the frame | warning, 2 drafts, frame | as M6 | 12, 36 |
| M8 | Stopped (24), six answers (five before 2026-12-07; `ai-failed` shows as `unavailable`) | the state before the press | as before | as before | as before, the outcome alert | 13 to 17, `stopped-*` |
| M9 | Picked (25) | "Direction picked" | by the frame | the pick, 3 drafts, frame | as M6 | 07, 11 |
| M10 | Picked, colour decided since (25) | as M9 | as M9 | as M9 | colourAfter, estimate, Draw again | 19 |
| M11 | A round in colour | "Waiting for your choice" | by the frame | 4 drafts, frame with family and display style | as M6 | 20 |
| M12 | Drawing again over a round | as M6 or M9 | as before | as before, every pick button `aria-disabled` | Draw again loading | (as 05) |
| M13 | A failed pick (25), added 2026-12-07 | as before the press | as before | as before, plus the line of 7.1 under the pressed draft's button | as before | `pick-failed-*` |

## 9. The guidebook item (`logo-mark`)

The ORV-302 item anatomy (its design section 6), in the visual section between Logo type and Colour. Section 7.3 of that design (Logo mark not in this version) is replaced.

<!-- prettier-ignore -->
| # | State | Head | Value block (`div.flex.min-w-0.flex-col.gap-3` `[data-value]`) |
| --- | --- | --- | --- |
| G1 | Picked (`done`, method `ai-draft-picked`) | `h3` "Logo mark", state line `business.state.picked`, the provisional pair when the frame rests on a skipped step (`mt-1`) | `Panel.w-full.max-w-[17rem]` holding the image box of 5.2 (I1 to I7, the same edge); then `div.flex.min-w-0.flex-col.gap-2` `[data-labels]` of `FIELD_NOTE` draft label and model line; then the frame lines (F2 with a `p` `FIELD_NOTE` lead-in "Drawn from:" in place of a panel title, one up at 640); then `p.text-body-sm` `[data-direction]` `business.logoMark.direction` in primary ink, the item's closing line |
| G2 | Round, no pick, or no round (`open`) | `h3`, state line, then the note `p` `FIELD_NOTE` `business.guidebook.logoMarkOpen` in `[data-notes]` (`mt-1`) | none: no image |
| G3 | Waiting | `h3`, `business.state.waiting` naming `waitingFor`, and nothing else: no `[data-notes]` (no `logoMarkOpen` note), no provisional pair, no `[data-ask]`. 2026-12-07, after the evaluation run: spec v1.7 (`logo-node-1`, row 26) says so in words; the look was already this. Play (`GuidebookLogoWaiting` and English): the item's state text equals "Waits for Logo type" / "รอ ประเภทโลโก้ ก่อน"; `[data-head]` has exactly two children, the `h3` and `[data-state]`; the item has no `[data-notes]`, `[data-value]` or `img` and does not contain `business.guidebook.logoMarkOpen`; the trademark line of "Not in this guidebook" is on the page | none. Measured: the item is its head only (1 child, head 2 children), between Logo type and Colour at the items' `gap-8`, x 400 at 1440 and 16 at 360. Shots `guidebook-waiting-*` |

- The Panel is the image's ground, for the reason of I2; it holds the image only, so the page stays a text column with one figure in it. Measured: image 240 x 240 at 1440 and 360 (Panel 272), start x 400 at 1440 and 16 at 360, `scrollWidth` equal to the window.
- The trademark line stays in "Not in this guidebook" (`ip-screen`) in all three states (the four guidebooks of row 26); no other line about trademarks is added.
- `business.guidebook.notYet.logoMark` is removed (spec "Copy keys").
- 2026-12-08, after the sign-off of PR 290: the item's label, model line, frame values, direction line and, in G2, its `logoMarkOpen` note are set in phrases (P3, rows A3, A5, A7, A15, A16, A19 of 7.2). Only this item's note: the other items' notes keep their markup.

## 10. Plays (spec rows 19 to 29)

<!-- prettier-ignore -->
| Row | Story | Play clause and bound |
| --- | --- | --- |
| 19 | `LogoMarkWaiting`, `LogoMarkWaitingEnglish` | two labelled cases; state line text; no `[data-fields]`, no `[data-estimate]`, no button inside `[data-node=logo-mark]` |
| 20 | `LogoMarkReady`, `LogoMarkReadyProvisional` and English | `[data-frame]` holds the Panel title and the four rows of F3 in order (b: the one-colour sentence as the colour row's `dd`; c: "Skipped for now" and the provisional pair in the head); `[data-estimate]` text equals the two estimate lines; Draw's `aria-describedby` resolves to `[data-estimate]`; the estimate's bottom is above Draw's top |
| 21 | `LogoMarkDrawing` | after the first press the button has `data-loading`, `aria-disabled="true"`, its visible text still "Draw four logo drafts" and its `[role=status]` "Drawing four drafts"; the view root `aria-busy="true"`; a second press leaves the call counter at 1 |
| 22 | `LogoMarkDrafts`, `LogoMarkDraftsEnglish` | four `[data-draft]` tiles, four `img` with the alt of their number, four label lines, four model lines; `[data-frame]` once; tiles equal in height within 0.5 and their buttons' tops equal within 0.5 at 1440; the four images' tops equal; Draw text "Draw four more drafts" |
| 23 | `LogoMarkPartial`, `LogoMarkPartialEnglish` | the warning Alert's title and description; two tiles, numbered 1 and 2; tile width equal to the 4-up width of row 22 within 0.5 |
| 24 | `LogoMarkStopped`, `LogoMarkStoppedEnglish` | per answer, six in turn (`failed`, `ai-not-configured`, `ai-rate-limited`, `ai-spend-cap`, `unavailable`, `ai-failed`): the alert of R5 with its kind (`data-variant`), title and description, in the container of its role; for `ai-failed` `data-variant` `danger`, title `errors.unavailable`, description empty, and the view's text does not contain `business.logoMark.counted`; no `img` and no label line in the view; Draw present and not `aria-disabled`. 2026-12-07: was five answers |
| 25 | `LogoMarkPicked`, `LogoMarkPickedAfterColour` and English | `[data-picked]` is the first Panel of `[data-fields]`; it has no button; its image box is wider than every grid tile's; its text holds the picked line, the direction line, the label and the model line; three grid tiles; the after-colour case shows `[data-colour-after]` first in the controls |
| 25 | `LogoMarkPickFailed`, `LogoMarkPickFailedEnglish` (2026-12-07) | one play, the pick stub answering `signed-out`, `forbidden`, `invalid-input` and `unavailable` in turn, each a press of "Use this draft, Draft 2": the clauses of P1, P4, P5 and P6 after each answer; one pick call per press |
| 26 | `GuidebookLogoPicked`, `GuidebookLogoOpen` and English | as G1 and G2; one `img` in the picked item, none in the open one; the item order of G1 |
| 26 | `GuidebookLogoWaiting`, `GuidebookLogoWaitingEnglish` (2026-12-07) | the clauses of G3 on the guidebook of `DONE` without `LOGO_TYPE` |
| 27 | play "logo honesty" | every `img` in a story has exactly one label line and one model line in its `[data-draft]` or `[data-item]`; the words of `logo-label-1` appear only in its lines |
| 28 | `LogoMarkNarrow`, `LogoMarkNarrowEnglish` | inside `atWindow(360, 800)`: `documentElement.scrollWidth` at most 360; each tile's image box 120 within 1 and the text column right of it; Tab order Draw (M3), then after the round each "Use this draft" in draft order and Draw again; each focused control inside the region's box after `scrollIntoView`; `expectFocusBorderForm` on "Use this draft" and Draw; `expectNoGlyphClip` on the Thai label line of Draft 1; after a round, `document.activeElement` is the scroll region and its `scrollTop` is 0 (V10) |
| 29 | `LogoMarkUntrustedText` | the hostile name as text in the frame's working name `dd` and in each `img` `alt`; no element from it; each `src` equals the fixture's URL |
| edge | `LogoMarkImageStates` | one loading, one failed, two loaded tiles: the loading tile holds a `SkeletonGroup` with `aria-busy`; the failed tile shows the `imageFailed` line and keeps its label, model line and button; every `[data-swatch=image]` has a computed `::after` `box-shadow` that is not `none` (I3) |

The stories use labelled fixture images, small synthetic PNGs that say they are fixtures, never model output (spec, "Simulated"): one white ground, one black ground, one white ground, one near-black ground equal to gray.800, so I2 and I3 are proven by the fixture itself.

## 11. Strings

Every key is the spec's. The spec holds C1 to C3 since v1.2 and C4 since v1.7, with the wording below; the rows keep their numbers as the record of the proposals:

<!-- prettier-ignore -->
| # | Key | English | Thai | Why |
| --- | --- | --- | --- | --- |
| C1 | `business.logoMark.estimate` (changed, in the spec) | Estimated cost: {amount} for {count} images. | ค่าใช้จ่ายโดยประมาณ {amount} สำหรับภาพ {count} ภาพ | One key of two sentences wrapped mid-phrase at 672 ("...ไม่ได้แจ้ง / ราคาไว้"); split, each line ends at a phrase, and the amount reads first in primary ink |
| C1 | `business.logoMark.estimateNote` (new, in the spec; new words in v1.7) | This figure was measured on one test run. The real charge can differ. | ตัวเลขนี้วัดจากการทดสอบครั้งเดียว ค่าใช้จ่ายจริงอาจต่างออกไป | The note, in the note ink under the amount; the words are the spec's. 2026-12-07, after the evaluation run: the words were "It leaves out the charge for the request text, which the provider does not list." / "ยังไม่รวมค่าข้อความที่ส่งไปกับคำขอ เพราะผู้ให้บริการไม่ได้แจ้งราคาไว้"; the run's figure includes the request text. Read in place at 1440, 360, 390 and 414 in both languages: no word changed (R3, P3) |
| C4 | `business.logoMark.errors.pickFailed` (new in spec v1.7) | This draft could not be picked. Try again. | เลือกภาพร่างนี้ไม่สำเร็จ ลองอีกครั้ง | The line of 7.1; the words are the spec's. Read in place at 1440, 1024, 360, 390 and 414 in both languages: no word changed; with phrases the Thai line breaks only at its space (P3, P6) |
| C2 | r2. `business.logoMark.imageFailed` (new, in the spec) | This draft could not be shown. Reload the page to try again. | แสดงภาพร่างนี้ไม่ได้ โหลดหน้านี้ใหม่เพื่อลองอีกครั้ง | The spec has no line for a stored draft whose picture did not load from the draft route (I5); a reload asks the route again, since no URL expires (the spec's wording) |
| C3 | `business.state.skipped` (reused, in the spec's reused list) | Skipped for now | ข้ามไว้ก่อน | The Core idea row of a frame that rests on a skipped step (F3) |
| C5 | `business.logoMark.draftLabel` (2026-12-08, proposed, P3 b) | unchanged | `ภาพร่างจาก AI สำหรับสำรวจแนวทาง ยังไม่ใช่โลโก้จริง ยังไม่ได้ตรวจสอบ\u200bเครื่องหมายการค้า ไม่ได้ยืนยันว่าไม่ซ้ำกับใคร และไม่รับประกัน\u200bความเป็นเจ้าของ` | Two phrases wider than the tile's line (201 and 189 px against 152 to 199): U+200B marks the one break in each, no visible space, no word changed |
| C6 | `business.logoMark.imageFailed` (2026-12-08, proposed, P3 b) | unchanged | `แสดงภาพร่างนี้ไม่ได้ โหลดหน้านี้ใหม่\u200bเพื่อลองอีกครั้ง` | "โหลดหน้านี้ใหม่เพื่อลองอีกครั้ง" is 170 px in a 120 px box at 360 to 414: U+200B marks its one break |
| C7 | `business.logoMark.partial` (2026-12-08, proposed, P3 d) | unchanged | `ได้ภาพร่างกลับมา {count} จาก {total}\u00a0ภาพ ภาพที่เหลือวาดไม่สำเร็จ` | The count keeps its unit: "2 จาก 4 ภาพ" is one part |
| C8 | `business.logoMark.errors.aiRateLimited` (2026-12-08, proposed, P3 d) | unchanged | `คุณใช้รอบวาดโลโก้ครบแล้วในตอนนี้ จึงยังไม่ได้วาด วาดใหม่ได้หลังเวลา\u00a0{time}\u00a0น.` | The time keeps its unit and the word before it: "วาดใหม่ได้หลังเวลา 14:00 น." is one part (F5) |

C5 to C8 add invisible marks only: no word changes, English unchanged. The message files write them as escapes, as the image strings already do for U+00A0 (ORV-338 C12). They are proposals to the product role, which holds the spec's copy table; the builder starts after the table holds them.

Spec readings, not word changes (in rows 21 and 28 of the spec since v1.2):

- Row 21, "Drawing four drafts on the disabled button": the button keeps its name and says "Drawing four drafts" in its status, which is inside the button (V9, catalog Button rule).
- Row 28, "focus is on the round's status line": focus goes to the scroll region at its top so the state line, a polite status, is read first (V10); a focused text line would show the focus ring on glyphs (ORV-298 F3).

Reused, unchanged: the spec's reused list, `business.node.logoMark` on the card and as the dialog title, `business.field.*` on the card (B5).

## 12. Measured on the proof

Mock app in the scratchpad, headed Chrome (`channel: chrome`, own profile), 37 frames, every frame headed by the line "MOCK: ORV-339 design proof, stand-in drafts drawn by code, not product UI". In all 37: `documentElement.scrollWidth` equal to the window; no text box wider than its content box; no element holding Thai with letter spacing other than `normal`; every view block starting on one edge (x 33, or x 17 at 360).

<!-- prettier-ignore -->
| Width | View | Tile | Image | Pick panel, image | Frame panel | Buttons |
| --- | --- | --- | --- | --- | --- | --- |
| 1440 | 960 | 231 x 497.4 (en and th), 4 up | 199 | 960 x 303.8, 240 | 213 en, 185.8 th, 279.9 with colour and display style | pick 123.4 en, 103.2 th; draw 175.5 en, 164.5 th; again 180.7 en, 176.8 th; all 40 tall |
| 1024 | 946 | 227.5 x 493.9, 4 up | 195.5 | | 213 | as 1440 |
| 800 | 722 | 355 x 550, 2 up | 323 | | 319.7 | as 1440 |
| 360 | 314 | 314 x 361.8, image beside text | 120, text column 150 | 314 x 599.4, 282 stacked | 374.1, 401.3 with a long Thai name | as 1440 |

View heights at 1440 en: waiting 23.8, ready 388.3, ready provisional 447.9, stopped 482, four drafts 897.7, picked 1213.5. Thai at 1440: four drafts 870.5. Thai at 360: four drafts 2068.4, picked with a long name 2333.1. Board: 13 cards at the fit 0.380, Logo mark card 121.6 x 55.2 screen (320 x 145.3 world).

## 13. Points for the main session

1. **The image edge (I3), a recipe rule.** `recipes.css` gains, beside the swatch edge rule: `.ds-panel [data-swatch="image"]::after { content: ""; position: absolute; inset: 0; box-shadow: var(--_swatch-edge); pointer-events: none; }`. Scope: an image box inside a Panel that a view marks `data-swatch="image"` and `relative`; no token, class name, prop or catalog entry; the Panel catalog entry gains one rule line. Reason: an `img` hides the inset shadow the swatch rule draws on its own box, and a draft's ground is unknown. Benchmark, not read in this task: shadcn/ui's `AspectRatio` draws no edge; Untitled UI, as remembered, draws a low-opacity inner outline on image and avatar media for the same reason. Without the rule the design still holds in light mode and for every draft whose ground is lighter or darker than gray.750 to gray.800; a draft drawn on a ground near the dark card loses its bounds in dark mode (shot 09b). The owner's "no strokes" look (Gridkeeper reference) is kept: this is the existing user-data edge at 16 percent, not a new stroke.
2. **The spec revision of section 11** (C1, C2, C3 and the two readings): done, the spec holds them since v1.2.
3. **The board position (B1) and the card's field list (B5)** are this design's choices; the owner may move either.

## 14. Tokens and components used

- Components: `CanvasBoard`, `Dialog`, `DialogContent size="viewer"`, `ScrollArea`, `Panel` (title and untitled), `Button` (`intent`, `secondary`, `md`, `loading`, `loadingLabel`, `aria-labelledby`, `aria-describedby`, `aria-disabled`), `Alert` (`warning`, `danger`, `info`, `live="off"`), `Skeleton` (`block`), `SkeletonGroup`.
- Type and ink: `text-body-sm`, `text-body-md`, `FIELD_NOTE`; the Panel title's own type; the inherited primary ink.
- Layout only: `flex`, `flex-col`, `flex-wrap`, `flex-1`, `grid`, `grid-cols-1`, `@[34rem]:grid-cols-2`, `@[56rem]:grid-cols-4`, `@[44rem]:grid-cols-2`, `@[36rem]:grid-cols-[15rem_minmax(0,1fr)]`, `@max-[34rem]:grid-cols-[7.5rem_minmax(0,1fr)]`, `@max-[34rem]:items-start`, `@max-[34rem]:gap-x-3`, `@[36rem]:gap-x-4`, `@container`, `items-center`, `gap-1`, `gap-2`, `gap-3`, `gap-6`, `gap-x-4`, `gap-y-3`, `mt-1`, `min-w-0`, `max-w-[60rem]`, `max-w-[42rem]`, `max-w-[17rem]`, `w-full`, `size-full`, `aspect-square`, `relative`, `block`, `object-contain`, `whitespace-pre-wrap`, `text-center`, `p-3`, `items-center`, `justify-center`; since 2026-12-07 also `mt-2`, `inline-block`, `max-w-full`, `text-pretty`, `break-words` (P1, P3); since 2026-12-08 also `@max-[34rem]:contents` and `@max-[34rem]:col-span-2` (P3 e), and the `<wbr>` element in the model id (P3 c).
- Ink: since 2026-12-07 `text-feedback-danger-fg`, the existing utility of the `feedback.danger.fg` token the Colour view already uses, for the line of 7.1 only.
- Data hooks: `data-swatch="image"` (I3), `data-draft`, `data-picked`, `data-draft-image`, `data-frame`, `data-estimate`, `data-round-controls`, `data-colour-after`; since 2026-12-07 `data-estimate-note` (R3) and `data-pick-failure` (P1).
- No radius, shadow or font utility and no colour utility other than the one ink above; no inline style; no new token; no recipe class named in a view.

## 15. Impact on what exists

- `packages/intent-engine`: `FOUNDATION_NODES` gains `logo-mark` after `logo-type`; `FOUNDATION_EDGES` gains Core idea to Logo mark and Logo type to Logo mark (both sources gain an output).
- `business-graph.ts`: `BUSINESS_POSITIONS["logo-mark"]`, `INPUT_ORDER["logo-mark"]`. `business-board.stories.tsx` and `foundation.stories.tsx`: card and edge counts; the fit stays 0.380.
- `foundation-view.tsx`: the root's `max-w-[42rem]` becomes `max-w-[60rem]` for `logo-mark` only; a new `logo-mark-view.tsx` beside the other node views.
- `guidebook.tsx`: the `logo-mark` item of section 9 replaces ORV-302 design 7.3.
- `recipes.css` and `catalog/application/panel.yaml`: the rule of section 13 point 1, if taken.
- `node-views.test.ts`: the new view names no recipe class.
- Since 2026-12-07: `logo-mark-text.ts` `LogoDrawAnswer` gains `ai-failed`, mapped by `logoStopLines` to the `unavailable` lines (R5); `LogoMarkControls.onPick` answers whether the pick was stored (7.1); the view gains the phrase split of P3 (beside the one in `knowledge-palettes.tsx`, or that one shared); the catalogs gain `errors.pickFailed` and the new `estimateNote` words (spec v1.7); `logo-mark.stories.tsx` gains `LogoMarkPickFailed` and English and a sixth answer in the stopped play; `guidebook.stories.tsx` gains `GuidebookLogoWaiting` and English.
- ORV-302 design 7.3 and section 13 row `logo-mark`, and ORV-298 design 2.1 (column 7 holds two cards), are superseded by sections 3 and 9 here.
- Since 2026-12-08 (P3 rewritten): `Phrases` (`color-view.tsx`, shared with the Colour and Typography views) also splits a part at U+200B into adjacent spans with the U+200B kept between them; no string of those views holds one, so their render does not change. `logo-mark-view.tsx`: `DraftLabels` sets the label in phrases and the model line with the id split after its slash, and takes the two narrow classes in the grid tile only; the picked line, the direction line, the partial Alert's title and description, the `failed` description, the estimate line, `colourAfter`, `imageFailed` (one `span` in its flex `p`) and every frame value that is not the person's text (`FrameRows`) are set in phrases. `guidebook.tsx`: the logo mark item's `logoMarkOpen` note is set in phrases. `th.ts`: the four strings of C5 to C8, as escapes. The spec's copy table (rows C5 to C8) and its reader in `business-strings.test.ts` (`LOGO_ROWS`, which reads the cells as written today) take the escapes `\u00a0` and `\u200b` as the image rows' reader does. The plays of P3 join the stories named there.

## 16. Screens for visual QA

- Board at 1440 Thai and English, light and dark: Logo mark whole at the fit, its two edges clear (shots 26, 27).
- M6 at 1440 Thai and English, light and dark, and at 360 Thai: four tiles of one height, images on one line, buttons on one line, the white draft and the near-black draft both bounded (08, 09, 10).
- M9 at 1440 English dark and 360 Thai with a long name (11, 33).
- M7, M8 (each kind once), M10, M11 (12, 13 to 17, 19, 20).
- Image loading and failed (28, 29); focus on "Use this draft" and on Draw (30, 31); the hostile name (32).
- Guidebook G1 at 1440 English light, Thai dark, Thai 360; G2; G1 with the provisional pair (21 to 25).
- Thai marks above and below in every Thai frame, at the label lines and the frame values.
- Since 2026-12-07: the failed pick (M13) at 1440 and 360, Thai and English, light and dark: the line under draft 2's button only, the four tiles of one height and their buttons on one line at 1440, focus on the pressed button; the estimate note (R3) and the unavailable alert of `ai-failed` (R5) at 360 Thai, each broken at a space; the waiting guidebook item (G3), its state line only.

Proof of 2026-12-07 (task ORV-341-design-r1): the proposed markup injected into the built stories `LogoMarkReady`, `LogoMarkDrafts`, `LogoMarkStopped` (the play ends on the `unavailable` look, which `ai-failed` shares) and `GuidebookVisualOpen` (Logo mark waits for Logo type), static Storybook from this branch, headed Google Chrome, neutral profile. PNGs in `.orivilo/runs/ORV-341/ORV-341-design-r1/screenshots/`, each named `ORV-341-design-r1-<state>-<mode>-<locale>-<width>.png`: states `ready`, `pick-failed`, `stopped` and `guidebook-waiting` in Thai and English, light and dark, at 1440 and 360, plus light crops at 390 and 414 (and 1024 for `pick-failed`) for the first three; `stopped-phrases`, the R5 title in phrases, in Thai light at 360, 390 and 414 and dark at 360 and 1440; the contact sheet `ORV-341-design-r1-contact-sheet.png` holds all 51.

Proof PNGs, `/private/tmp/claude-501/-Users-tawatchaipetkaew-My-Work-NOXIOUS-ORIVILO/1a700de3-9f5f-41df-9e15-cdbbfd48f205/scratchpad/orv-339-design/shots/`: `01-state-waiting-logo-type-en-light-1440`, `02-state-waiting-core-idea-en-light-1440`, `03-state-ready-en-light-1440`, `04-state-ready-provisional-en-light-1440`, `05-state-drawing-en-light-1440`, `06-state-awaiting-choice-en-light-1440`, `07-state-picked-en-light-1440`, `08-round-th-light-1440`, `09-round-th-dark-1440`, `09b-round-th-dark-1440-edge-off`, `10-round-th-light-360`, `11-picked-en-dark-1440`, `12-partial-en-light-1440`, `13-failed-en-light-1440`, `14-rate-limited-en-light-1440`, `15-spend-cap-en-light-1440`, `16-not-configured-th-light-360`, `17-unavailable-th-dark-360`, `18-one-colour-round-th-light-1440`, `19-picked-after-colour-th-light-1440`, `20-colour-round-en-dark-1440`, `21-guidebook-picked-en-light-1440`, `22-guidebook-picked-th-dark-1440`, `23-guidebook-picked-th-light-360`, `24-guidebook-open-en-light-1440`, `25-guidebook-skipped-th-light-1440`, `26-board-en-light-1440`, `27-board-th-dark-1440`, `28-image-loading-failed-en-light-1440`, `29-image-loading-failed-th-dark-360`, `30-focus-pick-en-light-1440`, `31-focus-draw-th-dark-360`, `32-untrusted-name-en-light-1440`, `33-long-thai-name-th-light-360`, `34-round-en-light-1024`, `35-round-en-light-800`, `36-partial-th-dark-360` (each `.png`).

Proof of 2026-12-08 (task ORV-341-design-r2, after the sign-off of PR 290): P3 as rewritten (phrases, the U+200B and U+00A0 marks of C5 to C8, the model id split after its slash, the narrow model line) injected into the static Storybook built by the sign-off at head acbaa6e, served from a copy, headed Google Chrome, neutral profile. Thai, light and dark, at 360, 390, 414 and 1440, the view or the item cropped whole: states `drafts` (`LogoMarkDrafts`), `picked` (`LogoMarkPicked`), `partial` (`LogoMarkPartial`), `stopped-rate-limited-injected` (`LogoMarkStopped` after its play, the Alert's title set to the rate-limited line, so it shows in the end state's danger look at the same width; every R5 title was read in that Alert at each width), `picked-after-colour`, `image-states` (the view's own tiles), `guidebook-picked` and `guidebook-open`. PNGs in `.orivilo/runs/ORV-341/ORV-341-design-r2/screenshots/`, each `ORV-341-design-r2-<state>-<mode>-th-<width>.png`, 64 in all, and `ORV-341-design-r2-contact-sheet.png` (eight to a row: light 360, 390, 414, 1440, then dark). In those crops the stopped Alert's bottom edge sits on the crop's last pixel; the Alert is whole on the page.

Visual QA for P3: list A of 7.2 at 360, 390, 414 and 1440 in Thai, each line against its row; the tile at 360 with the model line under the image and the label; the four tiles of one height at 1440.

## 17. Decided against

- **ASCII spaces inside a long Thai phrase** (2026-12-08), in place of U+200B. A space shows as a gap inside a clause wherever the phrase fits on one line (414 and 1440), and Thai does not write one there.
- **The model id as one moving phrase** (2026-12-08). At 1440 the id (222 px) is wider than the 199 px tile line, so it went to its own line and left "AI" alone above it; split after the slash, "AI (google/" fills the first line.
- **Letting the id wrap at its hyphens, or a narrower image at 360** (2026-12-08). A hyphen break cuts the model name; a 6rem image (96 px) shrinks the comparison D2 chose 120 px for. The model line runs under the image and the label instead (P3 e).
- **Every guidebook note in phrases** (2026-12-08). Only the logo mark item's note was read in place; the others keep their markup until they are read.

- **Row tiles in a RowList, with the selection ground for the pick.** A row tile is white inside a Panel, so a white draft loses its bounds on it; `.ds-row-list` is a flex column whose recipe wins over a grid utility, so four could not sit side by side; and the pick is the node's decision, not a selection.
- **One draft per row at 360 with the image on top** (image 282, about 2230 px for four, one draft per phone screen), and **two up at 360** (the label at about 110 px wide, twelve Thai lines). The image beside its text shows two drafts per screen.
- **One label per round.** `logo-label-1` and row 27 put the label and the model line on every image; the four repeats are the cost of honesty and are set in the quiet note ink.
- **Placeholder tiles for drafts that did not come back.** They would be tiles without a draft; the warning says the count.
- **A visible "Drawing four drafts" label and Skeleton squares while a round runs.** The button keeps its name (catalog rule) and Skeleton is for data on its way, not the engine at work.
- **A border or stroke round each image** (`border.control` is transparent in the Studio sets, and a new stroke is a new edge); the existing swatch edge is proposed instead (I3).
- **A label and value table for the frame** (tried first: label column beside the value). Field name over value matches every other view and the guidebook, and stacks cleanly at 360.
- **The estimate as one line of two sentences.** Proposal C1 splits it.
- **A wider guidebook figure.** 240 px keeps the guidebook a text column with one figure in it; the board is where drafts are compared.
- **An Alert for the failed pick, inside the tile** (2026-12-07). Rendered at 1440: the danger Alert's edge drew a second box in the Panel, and its title, about 121 px wide beside the icon tile, broke the Thai line inside "ไม่ / สำเร็จ". The line of 7.1 says the same in one line of danger ink.
- **One failed-pick line for the whole view**, above the drafts or in the round controls (2026-12-07). At 360 the four tiles stack about 370 px each, so a line away from the pressed button is off screen when the person presses Draft 3 or 4; the line belongs where the pick was pressed (`alert-use-1`).
- **A separate look for `ai-failed`** (2026-12-07). The person cannot act on "no price set"; spec v1.7 gives it the unavailable line, and one look for one line keeps the six answers to two kinds.

Seen on the mock, not changed here: the loading Skeleton takes the media radius while a loaded draft is square (the catalog Skeleton shape); at 360 the Thai direction line breaks inside the loanword เวกเตอร์ (Chrome's dictionary, a width break no catalog string can prevent); the guidebook preface "No AI was used to put it together" sits above an AI-drawn draft, as it already does above a positioning option drafted by AI: the item's own label says what drew it.

## Changelog

- 2026-12-07, ORV-339-design: first version, slice S3 (spec rows 19 to 29), with the rendered proof of section 12.
- 2026-12-07, ORV-341-design-fix: words aligned with spec v1.6 and the same-origin draft route of slice S2 (a path read on every view, nothing expires): the anatomy's `src`, I5, I6 (eager, reason restated), I7 and C2 say r2; a sentence on a 429 read under 5.2; section 11, the opening paragraph and section 13 point 2 say the spec holds C1 to C3 and the readings. No row renumbered, no state added, the proof frames not reshot.
- 2026-12-07, ORV-341-design-r1: aligned with spec v1.7 after the evaluation run: R3 ($0.21, US$0.21, the new note), R5 (six answers, `ai-failed` as unavailable, never the counted line), new section 7.1 (P1 to P6, the failed pick line under the pressed draft's button) and M13, G3 (state line only), C1 words and new C4, plays of rows 24 to 26 with `LogoMarkPickFailed`, `GuidebookLogoWaiting` and their English stories, the phrase split of P3 for Thai lines; no copy word changed; proof re-rendered in light and dark at 1440 and 360 (section 16).
- 2026-12-08, ORV-341-design-r2, after the sign-off of PR 290 (F1 to F6): P3 rewritten in place as one rule for every copy line of the logo mark view and the guidebook's logo mark item (phrases; U+200B at the one break of a phrase longer than its line; the model id split after its slash only; a time and a count kept with their unit by U+00A0; the model line under the image in a narrow tile), new 7.2 naming every copy key and its rendered Thai lines at 360, 390, 414 and 1440, C5 to C8 proposed (invisible marks only, no word changed), anatomy, D3, section 9, 14, 15, 16 and 17 updated; proof of 64 Thai frames, light and dark (section 16).
