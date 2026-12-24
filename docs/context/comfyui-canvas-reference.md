# ComfyUI, Higgsfield and Dreamina as references for the canvas

Status: study, 2026-12-24. Not a decision and not a spec: a card takes a row in through its own spec. The owner asked what logic ORIVILO can take from ComfyUI (nodes, links, chat), and what results the team should expect; the same day the owner asked whether Higgsfield and Dreamina have repositories to learn from. The long form, in Thai with a picture, is the Claude Doc [แนวคิดจาก ComfyUI สำหรับ canvas ของ ORIVILO](https://claude.ai/artifact/95uciPmimFWYCgo6Hnppsz).

## Verdict

- **Ideas and behaviour: yes**, in our own code and our own words.
- **Code: no.** ComfyUI and ComfyUI_frontend are GPL-3.0. A web app sends its frontend code to the browser, which conveys a copy, so merging theirs would put our whole frontend under the GPL. `canvas-node-study.md` already lists ComfyUI_frontend as a UX reference only; the license text confirms it.
- **The MVP needs no outside code.** What is missing is our own data and screens.
- **Higgsfield and Dreamina keep their canvas code closed.** Higgsfield's open brand kit (MIT) is the useful find; see [Higgsfield and Dreamina](#higgsfield-and-dreamina).

## What to borrow

1. **A result remembers what it was made from.** ComfyUI keys each result by the node, its own values and the values of every node before it. The same key means the old result is still good, also after a value is changed and changed back.
2. **Check the whole run before it starts**, and list every problem at once.
3. **Run only what is needed.** Walk back from the wanted result; run a node when the nodes it rests on are ready.

## Proposals, by card

| #   | Card             | Proposal                                                                                                            | Rows   |
| --- | ---------------- | ------------------------------------------------------------------------------------------------------------------- | ------ |
| 1   | ORV-368, round 1 | Each draft stores a fingerprint of the values it was made from. Added later, old drafts would not know their source | N7, N8 |
| 2   | ORV-368          | Redraw in two ways: this node, or this node and every out-of-date node after it, each with its cost                 | N9     |
| 3   | ORV-368          | Check the whole run first (spend cap, missing answers) and say every problem once                                   | N3     |
| 4   | ORV-369, part b  | The proposal card in the chat names the node that changes, the nodes that go out of date, and the cost              | C9     |
| 5   | ORV-369, part a  | Three example questions per node kind, and a button on a failed node that asks why                                  | C2, C3 |
| 6   | ORV-361          | A Brand Book chapter that rests on an out-of-date node says so and opens the node                                   | N12    |

Smaller ones: N4, N11 and C10. ORV-367 needs nothing more for the panel and the camera.

### What stands in the way of proposal 1 on `develop` at 1d8c8aa

The first two points have an owner now, and the work is not on `develop` yet. ADR 0029 with migration 0027, on `feature/ORV-362-brand-draft` at f5b42cb, lets a name, a personality and a written core idea be saved again. ORV-368 widens the draft key to one per intake and basis (`docs/specs/ORV-362/tech.md` section 4.1 on the same branch).

- **A saved value cannot be saved again.** `business_foundation_entry_one_per_kind` (`packages/db/src/schema/business.ts:336`, migration 0023, ADR 0023) allows one row per project, node and kind for every kind but `lineup`. A second `name` `given`, `identity-frame` `given` or `core-idea` `written` row is refused with 23505, and `packages/db/src/access.test.ts:1457` pins it. ORV-368 comment 11488 says the storage already allows it; for these kinds it does not. So ORV-367 row 11 (task B4) needs a migration and a note on ADR 0023, not only the change to `entryAllowed`.
- **A redraw gives back the old draft.** `business_draft_one_per_job` (`business.ts:200`) allows one row per intake and job, and a second request is a replay. `brand-draft-1` (ORV-360 spec) stores the personality and the core ideas the same way. If the person agrees to another positioning than the drafted one, a redraw returns the draft made from the old one.
- **One agreed positioning per intake** (`business_positioning_choice_one_agreed`, `business.ts:265`). Changing an agreed positioning takes new answers (ORV-367 decision D1).

A shape that fits, for the architect to check: `fingerprintOf` (`packages/intent-engine/src/resolver.ts:139`) over the current values of every node the draft rests on, following `FOUNDATION_REQUIRES` (`packages/intent-engine/src/business/foundation-marks.ts:42`) to the roots; the draft's unique key gains that fingerprint. A node is out of date when its stored fingerprint differs from the one computed now. Leave the model id and the prompt version out of that test, or a release of ours would mark every brand out of date.

## Expected results

Status: **built** (in the code on `develop`), **in card** (a card or its spec already asks for it), **proposed** (new here), **later** (after the MVP).

### Nodes and the run

| Row | When                                        | The person sees                                                                                         | Card         | Status   |
| --- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------ | -------- |
| N1  | The form is sent                            | Nodes appear as drafts one by one, left to right. Each says AI draft, worked out by rules, or confirmed | ORV-368      | in card  |
| N2  | Before sending the form                     | The estimated cost of the whole run beside the send button                                              | ORV-368      | in card  |
| N3  | Some nodes cannot be made, cap too low      | All of them at once before the start: which node, why, what to do                                       | ORV-368      | proposed |
| N4  | The run is going                            | One line: how many nodes are done, out of how many                                                      | ORV-368      | proposed |
| N5  | One node fails                              | That node says why and offers a retry. Nodes that do not rest on it finish                              | ORV-368      | in card  |
| N6  | Stop, or the tab is closed and opened again | Finished nodes stay, and the run goes on from where it stopped                                          | ORV-368      | in card  |
| N7  | A node's value is changed                   | Only the nodes that rest on it are marked out of date. Nothing is drawn again by itself                 | ORV-368      | in card  |
| N8  | The value is changed back, or saved as is   | No out-of-date mark stays, and the old draft is good again with no second payment                       | ORV-368      | proposed |
| N9  | A redraw is asked for                       | A choice: this node, or with the out-of-date nodes after it. Each shows its cost                        | ORV-368      | proposed |
| N10 | A new logo round                            | The picked logo stays until another is picked                                                           | ORV-364      | in card  |
| N11 | A new mood board or colour offer            | The same rule: the old pick stays until another is picked                                               | ORV-370, 363 | proposed |
| N12 | The Brand Book opens with out-of-date nodes | The chapter says it is out of date and opens the node                                                   | ORV-361      | proposed |

Example for N7: change the name, and only the logo type and the logo mark go out of date. The other foundation nodes do not rest on the name.

### Links

The links of a brand come from its own rules. The owner decided on 2026-12-24 that a person can also draw links by hand in the MVP: [ORV-372](https://tpetkaew.atlassian.net/browse/ORV-372), round 3, which takes in L2 to L4, L6, L8 and L9.

A hand-drawn link means one thing: the next draft of the node it goes into also uses the text of the node it comes from, for example audience into the logo mark. It can go into the mood board, the colour and the logo mark, up to three each. A link that would change nothing is refused, and the reason is said.

| Row | When                                       | The person sees                                                          | Status  |
| --- | ------------------------------------------ | ------------------------------------------------------------------------ | ------- |
| L1  | The canvas opens                           | Which node uses which, with no linking by hand                           | built   |
| L2  | A drag starts from a port                  | Ports that fit stand out, the others fade                                | built   |
| L3  | A drop on a port of another kind           | No link, and the reason in words                                         | built   |
| L4  | Keyboard only                              | A target can be picked and linked without a mouse                        | built   |
| L5  | A link is dropped on an input that has one | The new link takes its place; one undo brings the old one back           | later   |
| L6  | A link would close a loop                  | It is refused while dragging, with the reason (ComfyUI only says at run) | in card |
| L7  | A drop on the empty board                  | A list of the nodes that take this link; a pick adds and links it        | later   |
| L8  | A drop on a node's body                    | The link goes to the port that fits                                      | in card |
| L9  | A link is deleted, or its source changes   | The target is out of date; its old result can still be read              | in card |

L2 to L4 are in `CanvasBoard` of the design system, in edit mode; the app's board is read only until ORV-372. L5 waits because a node takes up to three hand-drawn links, so none has to be replaced. L7 waits until a person can add a node.

### Chat

| Row | When                                       | The person sees                                                                                 | Part of ORV-369 | Status   |
| --- | ------------------------------------------ | ----------------------------------------------------------------------------------------------- | --------------- | -------- |
| C1  | The chat opens                             | Which node it is about, or the whole brand when none is selected                                | a               | in card  |
| C2  | Nothing is typed yet                       | Three example questions for this kind of node. A press fills the field and does not send        | a               | proposed |
| C3  | A node failed                              | A button that asks the chat why, and what to do                                                 | a               | proposed |
| C4  | An answer arrives                          | The names of the nodes it used; a press goes to the node                                        | a               | in card  |
| C5  | Another node is selected after sending     | The answer is still about the node at the time of sending                                       | a               | built    |
| C6  | Stop, or a failed send                     | The typed text is not lost and can be sent again                                                | a               | built    |
| C7  | Text in the brand holds an order to the AI | It is read as data and not obeyed                                                               | a               | in card  |
| C8  | A change is asked for                      | A proposed draft. Nothing changes until the person accepts it                                   | b               | in card  |
| C9  | Before accepting                           | The node that changes, the nodes that go out of date, the cost. The button works once           | b               | proposed |
| C10 | After accepting                            | How many nodes changed and a button to see them; "changed" is said only once the save succeeded | b               | proposed |
| C11 | Typing while an answer is still coming     | The message waits in a queue and can be edited or removed                                       | none            | later    |
| C12 | The page is closed and opened again        | The chat history is still there                                                                 | none            | later    |

## Do not copy

- **The whole run stops at the first error.** Ours finishes the nodes that do not rest on the failed one.
- **The chat edits without asking.** Comfy Agent asks before a run and before deleting a node; other edits apply at once. Ours waits for the person each time.
- **The person builds the graph** and reads technical words. Our person owns a business: nodes appear by themselves, in plain words. Drawing a link is an extra; a brand is complete without it.

## Higgsfield and Dreamina

What Dreamina's canvas does is in `canvas-node-study.md`, and which models Higgsfield runs is in K-0046. This section is about their code.

- **Higgsfield: the canvas is closed.** [Its GitHub](https://github.com/higgsfield-ai) has 11 repositories. Seven were searched for node canvas code and have none; the other four were judged by their description. By [its help page](https://higgsfield.ai/creator-hub/help-center/tools/how-do-i-use-canvas) the canvas works close to our plan: inputs on the left, the result on the right, building is free and only a run is paid.
- **Dreamina: no official repository was found.** Those checked under that name belong to outsiders, and the one with the most stars is a reverse-engineered API: do not use it. ByteDance, the company behind it, publishes [FlowGram](https://github.com/bytedance/flowgram.ai) (MIT), a canvas toolkit. Nothing found shows that Dreamina uses it.
- **`higgsfield-brandkit` (MIT) is the one to learn from.** Instructions and Python scripts for an agent that go from a brief through palette, logo, type and mockups to a brand book. That is our path.

| What it shows                                                                                                                                                                                                                                                                                                                                                 | Card                   | The person gets                       | Status  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | ------------------------------------- | ------- |
| Logo drafts "differ in mark construction, not presentation quality" (`references/logo.md` line 96). Our four variation lines change spacing, weight and layout (`logo-image.ts:173`), and no round of four drafts gave four different designs (ADR 0018, "Distinct drafts")                                                                                   | ORV-364, comment 11501 | Four choices that really differ       | in card |
| The symbol is an SVG from the first draft, made by a vector model. [Recraft V4.1 Vector](https://openrouter.ai/recraft/recraft-v4.1-vector) is on OpenRouter at US$0.08 an image. A second candidate beside our own job `logo-vector`, where `anthropic/claude-opus-5.5` writes the SVG as text (ADR 0009, not built). Quality and data retention not checked | none yet               | A mark that scales, with exact colour | later   |
| Code places the logo on a flat surface; an image model works only on folds and curves (`references/mockups.md` line 135)                                                                                                                                                                                                                                      | ORV-371                | The real logo in every picture        | in card |
| A link has to count. In Higgsfield's canvas the person also has to write in the prompt what a linked reference is for                                                                                                                                                                                                                                         | ORV-372                | A link works as soon as it is drawn   | in card |

Rules of the kit that match ours: colour before logo; a logo rests on the palette it was drawn from and goes out of date with it, while a change of typeface does not touch the symbol; silence is not approval.

Do not copy two things. The kit deletes the picked logo when the palette changes; ours stays and is marked out of date. A model writes its image prompts; ours are written by code only (ADR 0018 decision 3).

## Licenses

Read from the license file of each repository at the commit below. Not legal advice.

| Project                                                                    | License                           | What we could take                                                                                   | Commit       |
| -------------------------------------------------------------------------- | --------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------ |
| [ComfyUI](https://github.com/Comfy-Org/ComfyUI)                            | GPL-3.0                           | Ideas only                                                                                           | 25c0ed284459 |
| [ComfyUI_frontend](https://github.com/Comfy-Org/ComfyUI_frontend)          | GPL-3.0-only                      | Ideas only                                                                                           | ed1f3fa962bd |
| [InvokeAI](https://github.com/invoke-ai/InvokeAI)                          | Apache-2.0                        | Link rules with tests, loop check while dragging (`validateConnection.ts`). L6                       | 9a934dcda375 |
| [Sim](https://github.com/simstudioai/sim)                                  | Apache-2.0, but not `apps/sim/ee` | Which nodes to run again (`run-from-block.ts`), accept or reject an edit                             | d69854a8f450 |
| [shadcn/ui](https://github.com/shadcn-ui/ui)                               | MIT                               | Chat parts (AI Elements): confirmation, suggestions, queue. We use it already                        | b37b8de86abf |
| [Tersa](https://github.com/haydenbleasel/tersa)                            | MIT                               | Drop on the empty board, then pick a node (`canvas.tsx`). L7                                         | 496dd334129a |
| [Higgsfield skills](https://github.com/higgsfield-ai/skills)               | MIT                               | `higgsfield-brandkit`: the steps from brief to brand book, and a script that recolours an SVG logo   | 27000402070d |
| [Higgsfield app-templates](https://github.com/higgsfield-ai/app-templates) | none                              | Nothing. Without a license there is no permission: look only                                         | 2b6343a7f2cb |
| [FlowGram](https://github.com/bytedance/flowgram.ai)                       | MIT                               | Link rules asked while dragging, loop check. It takes the place of React Flow, so ideas only. L3, L6 | 6b7c2ee0c457 |

Apache-2.0 and MIT code may go into a paid product when its license text and copyright notices are kept. Taking any of it in is its own card.

## Limits of the study

- Code and official docs were read; ComfyUI was not installed or run.
- The code of Higgsfield and FlowGram was read on GitHub. The help pages of Higgsfield and the pages of Dreamina were read through search results, because the work environment cannot open the two sites. Neither product was tried.
- Statuses were compared with `develop` at 1d8c8aa, the cards ORV-361 to 372, and the specs of ORV-360, ORV-362 (on its branch) and ORV-367. The specs of ORV-368 and 369 were not in git, so a row marked proposed may already be in one of them.

## Sources in ComfyUI

- Result key: `comfy_execution/caching.py` line 84. Which node runs next: `comfy_execution/graph.py` line 221.
- Check before the run: `execution.py` line 1258. Stop at the first error: `execution.py` lines 899 to 901.
- L5: `ComfyUI_frontend`, `src/lib/litegraph/src/connectivitySystem.ts` line 221. L8: `canvas/LinkConnector.ts` line 821 in the same folder.
- L7: `basic-concepts/links.mdx`, and the chat: `agent-tools/in-app-agent.mdx`, both in [Comfy-Org/docs](https://github.com/Comfy-Org/docs) at eea30e6a0be6. Example prompts and the ask about an error: `src/workbench/extensions/agent/utils/` in `ComfyUI_frontend`.

## Sources in FlowGram

- The rule asked while dragging, with a quiet flag: `canAddLine` in `packages/canvas-engine/free-layout-core/src/workflow-lines-manager.ts` line 447. The loop check: `apps/demo-free-layout/src/hooks/use-editor-props.tsx` line 148.
