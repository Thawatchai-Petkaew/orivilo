---
issue: ORV-374
lane: M
version: 6
---

# ORV-374: the run on the board, with stop, progress and cost

The screens of ORV-368. Its server side (rules, storage, doors) is ORV-368's own PR; this card shows it. The rows are those of `docs/specs/ORV-368/spec.md` with their numbers; no rule is added here.

## Acceptance criteria

| #   | Given                                                    | When                                          | User sees                                                                                                                  | Data effect                                           |
| --- | -------------------------------------------------------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| 1   | The business form is ready to send                       | The person looks at the send button           | One line beside it: that AI drafts the whole brand after this, and about how much it costs, pictures included              | None                                                  |
| 2   | The form is sent                                         | The board opens                               | The nodes fill from left to right, one after another. The node being worked on says so, and a line says how far the run is | One stored draft per node, one server action per step |
| 3   | A node holds a draft                                     | The person looks at the board                 | On the node: drafted by AI, worked out by rules, or confirmed by the person. A draft never looks like a decision           | None; worked out on each read                         |
| 4   | The run is going                                         | The person presses "หยุดก่อน" / "Stop"        | The step under way finishes, the run stops, and one button goes on from there                                              | Nothing done is lost                                  |
| 5   | The page was closed or loaded again before the run ended | The board opens                               | The run goes on from the first node with no draft, unless the person had stopped it                                        | No step runs twice                                    |
| 6   | The run is going                                         | The person opens a node and works on it       | The panel works as always; the run goes on for the other nodes and never writes over what the person saved                 | A saved answer wins over a draft that comes later     |
| 7   | A step fails, or meets a limit or the spend cap          | The run reaches it                            | The node says why, and offers to try again where that can work. Nodes that do not rest on it still fill                    | No second model tried                                 |
| 8   | The run reached positioning or the core idea             | The run goes on                               | These gates do not stop it. The nodes after them stay drafts, and say what they wait for the person to agree               | None                                                  |
| 9   | A draft on a node                                        | The person agrees, picks another, or edits it | The node becomes the person's. No other node changes its words by itself                                                   | One entry, as in ORV-362                              |
| 10  | A value that other nodes rest on has changed             | The person looks at the board                 | Those nodes are marked out of date, and each offers to be drafted or drawn again. Nothing is drawn again by itself         | None until the press                                  |
| 11  | The colour and the logo in the run                       | The run reaches them                          | One colour and one logo draft carried forward by a fixed rule, both marked as drafts; the others wait in the panel         | The rule is code, never the model                     |
| 12  | A business saved before this card                        | The board opens                               | What it held. No run starts by itself; one button offers it, with its cost                                                 | None until the press                                  |
| 13  | Two tabs with the same board                             | Both are open during a run                    | The same drafts in both                                                                                                    | Each step is stored once                              |

## Why

The owner's direction of 2026-12-24: every result after the form comes out as a node, and the AI runs on without a stop (ORV-360 comments 11487 and 11489). ORV-368 was one card with two PRs; this card is the second, so the server and the screens are built side by side.

## Bounds

- Design: `docs/specs/ORV-368/design.md`, and `design.md` here for what D19 to D39 add. Tech: `docs/specs/ORV-368/tech.md` sections 3, 8 and 12 (tasks T5 and T6), and the rows of section 13 that name a screen or a hook.
- The page keeps no list of its own: it reads `view.run` and calls the two actions of ORV-368.
- The run is turned on by the last task only, when the form sends that the cost was shown.
- Text in Thai and English together, from the string files. No middle dot and no long dash.

## Decisions taken while building

- **D1. A call the server refuses** (signed out, not allowed, too many saves), the hook's `halted: "refused"`. The run line and the floating line show it in the place of "no answer from the server", as an `Alert` of tone `danger` with the go on button. Title `business.run.refused`: "ไปต่อไม่ได้ในตอนนี้" / "Could not go on". Line `business.run.refusedLine`: "ที่ร่างไว้ยังอยู่ครบ โหลดหน้านี้ใหม่แล้วลองอีกครั้ง" / "What is drafted stays. Load this page again, then go on." The offer card shows the same when its press is refused.
- **D2. AI not set up.** On the card the words after the pill are `business.mark.look`, "เปิดเพื่อตรวจ" / "Open to check", because the panel offers no retry then. The same with the month's budget used up.
- **D3. A picked AI logo** keeps today's line "Direction picked" with a check.
- **D4. An answered step that still waits** says `business.mark.before`, "รอขั้นก่อนหน้า" / "Waits for an earlier step".
- **D5. The colour that goes on** shows in the panel wherever it shows on the card, also when the personality is the person's own and no competitors' colours are given, with "ยังไม่ได้เทียบกับสีคู่แข่ง" / "Not compared with competitors yet".
- **D6. A board with no run** shows the values that rules work out, marked as drafts. They cost nothing and nothing starts by itself.
- **D7. A step that goes silent.** When the page has read a step as running for 120 s, it refreshes once, so a claim nobody will end reads as failed and the run goes on.
- **D8. Every button that starts an AI call** goes through `runStep` with `by: "person"`, the logo's draw button too.

- **D9. A step answered `not-now`** claimed nothing, because the page was old. The hook asks again once the run has another number of events; without that, such a page would stop driving the run until a reload.
- **D10. A try that gave nothing over a node that already holds something** (draft again, draw again) leaves its reason in the step's slot, with no second button.
- **D11. A person's press the server does not take** says why in the open step's slot and under the run's region.
- **D12. In the list, after the run hands over,** the next row keeps its own glyph and word over a draft's.

- **D13. After the sign-off** (`ORV-374-signoff-1`, F1 to F5 and S1 to S8): the design's sections 4 to 9 hold the changes, section 13 lists them. "Try again" comes at a limit once the time has passed, and not when the month's budget is used up (row 7).
- **D14. The board page may run 110 seconds**, as in ORV-364: the logo step's own bounds add up to 95.5 seconds.
- **D15. A press the server refuses before a step is claimed** never says that the round counts toward the limit.
- **D16. A stored logo round in black on white, the next one in a drafted colour** (ORV-368 review S14). One line beside the draw button names the colour before the paid press: `business.logoMark.frame.nextColour`, "ร่างชุดถัดไปจะวาดด้วยสี{family} ซึ่งยังเป็นสีร่างอยู่" / "The next drafts are drawn in {family}, a colour that is still a draft."
- **D17. The Colour line with the person's own personality** does not ask to check it: `business.mark.assumedColorOwn`, "ตั้งต้นไว้ให้ก่อน ระบุสีของคู่แข่งเพื่อยืนยัน" / "Set for now. Give competitors' colours to settle it."
- **D18. A brand draft that stops** (ORV-373 rule for a kept stop) is the run's: its reason stands in the step's slot, above the person's own editor too, until it is tried again, so the line `business.draft.failed` is gone. A press the server does not take is kept by its step until the step closes, also when the answer comes while it is closed.

## Decisions from the early read (2026-12-25)

Four readers went through the finished code before its review, and a second one checked each of their points. The points stand on the card with their ids. No row changes; these decisions say how a row is kept in the cases they found. The words and the look of those marked "drawn" are settled in `design.md` of this folder.

**The page and the server**

- **D19. The page goes on asking as long as a step runs,** also when the run has ended or never began (a person's own press). An ask with no answer and one answered `failed` count the same. After three in a row the page says that the server cannot be reached, whatever state the run is in, and one button asks again. That button reads, and starts nothing: it is "ลองอีกครั้ง" / "Try again", never "ร่างต่อ". Only signed out, not allowed and not found end it at once. The next answer clears it, and so does a page that was read again. (PAGE-1, P5, F2; drawn)
- **D20. The page asks once** when the browser is online again and when its tab comes back into view, whatever the run's state, and reads the page when the number of events differs. (PAGE-7)
- **D21. A stop the server did not take is not a stopped run.** The line says that AI is still drafting and that the stop did not get through, Stop stays the button, and this page starts no step. It sends the stop up to three times by itself, and never more: each answered press counts toward the limit on saves. The button after a lost read never lifts a stop. (PAGE-2; drawn)
- **D22. The page is read again only after an answer that was taken.** A refused press keeps the board, with everything typed in it, and says why. (PAGE-4, P8)
- **D23. A refusal is said where the press was.** The floating line shows its own loading and its own refusal while another step is open, and a refusal goes only when the step it belongs to closes. (PAGE-5, F4)
- **D24. While a step the person asked for is being made, the region says what is being made,** in place of the next step. (PAGE-6)
- **D25. A form whose answer was lost may have been saved.** The line says so and leads to the list of businesses before it offers to send again. (PAGE-8; drawn)
- **D26. Two sentences end where they stop being true:** "only your own words are shown" on a board whose run goes on, and the working mark of a step after the server refused. (W9)

**What a person can do on a node**

- **D27. While AI makes a node, only its AI button waits.** Write, describe, save, cancel and skip work: the server takes the answer, and a saved answer wins (row 6). (PAGE-3, W10, F6)
- **D28. A paid draft is offered only where its result can be seen and used.** On a core idea the person has answered and that is out of date, the new ideas stand under the answer, each with "ใช้ข้อนี้" / "Use this one", once the draft rests on what holds now. A personality the person has answered is never drafted again for money, because the job takes it as settled. (W1, P1, F1; drawn)
- **D29. "Still right" is one free press.** An answer of the person's own that is out of date has a button that keeps it as it is, which stores the same words with what they rest on now. Saving the same words in the editor does the same, and the editor closes. (W4, P2; drawn)
- **D30. Typed words over an older draft can be saved** when a newer draft has landed meanwhile: the server reads the draft that the entry names, so the label stays "edited by you". (P3)

**Trying again, and what a button promises**

- **D31. "Try again" stands only where the press would be taken.** Where the step waits for an earlier one, that is said in its place. The floating line's button has the guard against a second press. (W3)
- **D32. A used-up budget ends with the month, and a limit with its time.** The time is worked out on each read, from the failure's own time (the first of the next month in Bangkok). After it the step reads as failed, with "Try again". (W6)
- **D33. One button for one act.** While a step has failed, its slot holds the AI button and the body has none. Where a new try cannot work now, there is no AI button in the step at all, the step's own ways stay, and a core idea with no personality says what it waits for. The logo's price stands with its button. (W7, P6, F5; drawn)
- **D34. An out of date logo's card** says "draw again" only when there is something to draw again, "choose" when a newer round waits, and that it waits when the step is held. (W5, P7)
- **D35. Drawing again over a picked logo is seen.** The button stays with its price and loads while the round is drawn, and a round that gave nothing leaves its reason until the next pick or press. (W2, P4; drawn)
- **D36. Three lines name only what the screen holds** (W8), and a pressed AI button stays until its step ends, then hands the focus on. (P9)
- **D37. The camera leaves a person's view alone,** however they moved it: before it glides it compares the view with the one it set. (P10)
- **D38. No card grows over the next label:** the tile of the next step takes the draft's place on an out of date core idea too, and a draft with unsaved words is cut as an answer is. (F3)

- **D39. One round has one price everywhere:** the logo's body rounds up as the slot, the alert and the offer do. (`design.md`, section 10)

Three of these change code that came with ORV-368. Its pull request is approved and stays as it is, so they are built and reviewed here: the time of a used-up budget (`run.ts`), the pick on an out of date answer (`view.ts`), and the draft read by its id (`packages/auth/src/foundation.ts`).

## Rows per PR

- PR 325: rows 1-13

## Rows that render nothing

None: every row is seen on screen.

## Out of scope

Any rule, table, action or prompt; the three colours, the logo in the brand's colour and the Brand Book.

## Changelog

- v6 (2026-12-25): D19 to D39, from the early read of the finished code; words and look in `design.md`. No row changed.
- v5 (2026-12-25): D16 to D18, and D2 also covers the used-up budget. Merged with the last round of ORV-373. No row changed.
- v4 (2026-12-25): what the visual sign-off changed, D13 to D15. Row 7 says when the offer to try again comes.
- v3 (2026-12-24): D9 to D12, taken while building the board. No row changed.
- v2 (2026-12-24): the decisions taken while building. No row changed.
- v1 (2026-12-24): the screens split off from ORV-368, rows unchanged.
