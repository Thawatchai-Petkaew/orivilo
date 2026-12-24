# Master plan: where ORIVILO stands

The main copy of this plan is the artifact [ORIVILO Master Plan](https://claude.ai/artifact/HjFtHmc1rUdisC2H4zMjkZ) (private, in Thai). The owner made it the main copy and approved its order A to D on 2026-12-07 (ORV-337 comment 11108). On 2026-12-24 the owner confirmed the picture of the MVP, and the content of horizon A changed (ORV-360 comment 11487). This file gives the same plan in English, with the issue keys, for every session that reads git. Its section numbers follow the artifact. Where the two differ, the artifact wins; where either differs from Jira on status, Jira wins.

Update the artifact and this file together when a round or a horizon ends, when the order changes, when the owner rules on an open decision, and when the counts move after a release batch. The owner retired the daily progress doc (ORIVILO Project Set Up) on 2026-12-22; do not update it. Daily detail is on the Jira cards.

Last updated on 2026-12-24 (ORV-372), with the Jira counts of 11:02 (+07) that day.

## 1. The way to the MVP: from the form to the Brand Book, on the canvas

An invited person fills in the business form once. Then their own brand appears on the canvas, node by node, up to a Brand Book they can save as a PDF. To change something they press that node and edit it, or talk to the AI, in a panel beside the board. The canvas has 13 nodes today and about 19 when the MVP is complete.

| Part                   | What the person gets                                                                                                                                       | Round      | Cards        |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------ |
| 1 Form                 | The business data, filled in once. The owner says this part is right, so it stays                                                                          | On staging |              |
| 2 Strategy             | Positioning, personality, name and core idea appear by themselves, as drafts to edit                                                                       | 1          | ORV-362, 368 |
| 3 Mood board           | Pictures and words that show the mood of the brand; a new node                                                                                             | 3          | ORV-370      |
| 4 Colour and typefaces | Three colours that fit the brand to choose from, with the codes on the node                                                                                | 2          | ORV-363      |
| 5 Logo                 | Draft pictures in the brand's colour; each opens large and can be downloaded, labelled as a draft                                                          | 2          | ORV-364      |
| 6 In use               | The logo and colour on a card, a sign, a phone and a poster; a new node                                                                                    | 3          | ORV-371      |
| 7 Brand Book           | About 12 pages from the customer's own data, one node per chapter, read page by page on the canvas, saved as a PDF                                         | 2          | ORV-361      |
| Panel beside the board | Work on a node with the board still in view, in place of today's full-screen dialogs                                                                       | 1          | ORV-367      |
| Chat                   | With a node selected it is about that node; with none selected it is about the whole brand. Slice a answers questions, slice b changes the work on request | 1 and 3    | ORV-369      |
| Hand-drawn links       | Drag from one node into the mood board, the colour or the logo to tell the AI to use it in the next draft, for example from the audience into the logo     | 3          | ORV-372      |

Three rounds. Each one ends on staging for the owner to try. The dates are estimates (section 6).

1. **About 27 December: the strategy appears by itself.** Start from the home page, fill in the form, and the strategy nodes appear as drafts one after another; edit them in the panel and ask the AI. ORV-365, 367, 362, 368, 369 slice a.
2. **About 29 December: up to the Brand Book.** Three colours to choose from, the logo in the brand's colour, then the Brand Book on the canvas, saved as a PDF. ORV-363, 364, 361.
3. **About 1 January: the full picture, hand-drawn links, and changes by chat.** The mood board and the in-use node, links between nodes drawn by hand, changes through the chat, and plain words on every step. ORV-370, 371, 372, 369 slice b, 366.

### Where the finished MVP still differs from the prototype

- **The Brand Book is shorter.** About 12 pages, not 51: the 51 pages were made by hand for the sample brand. The long version is in horizon B. Design System and Product are in C and D.
- **The logo is still an AI draft picture.** It is not a vector file for print, and no trademark is checked; the screen says so. The vector file is in B.
- **Typefaces and chat are first versions.** Every brand uses the same typefaces, and the chat keeps no history after the page closes. Typefaces chosen per brand are in B.

### Where the earlier plan left the owner's picture

- 2026-10-21: the owner's brief says that filled blocks make the next group of work, for example a mood board, and that there is a chat.
- 2026-10-26: the POC took 14 nodes and left out the mood board and the in-use pictures (ORV-126).
- 2026-11-18: the team asked in Jira whether the AI should draft on after the form, then used the default, no. No answer from the owner was found (ORV-281).
- 2026-12-07: the order A to D put the customer's brand book and the mood board in B, and the chat in C.
- 2026-12-24: the owner said the site does not match the picture. Horizon A became the MVP on the canvas, and principle 6 was added (section 5).

## 2. Structure: six modules and one shared core

- **Discover** (understand the business): on staging. The business intake form, the business board, and the page reader that returns a brand evidence report; the owner signed the last (ORV-266 to 268).
- **Brand** (make the brand): in progress. 14 of 22 nodes on staging, still worked in full-screen dialogs. The MVP moves the work onto the canvas and adds 2 nodes (section 4).
- **Design System**: on staging. The Intent Studio MVP, 17 stories.
- **Product** (flows and screens from the business brief): not started.
- **Build** (the front end from the design system and the screens): not started.
- **Review** (try, check consistency, hand over): not started.
- **Intent Engine**, the shared core every module uses to interpret, decide and keep the reasons of each artifact: the rule-based resolver, the knowledge schema and the rule grammar are on staging; real knowledge content has begun with colour only, 4 stories left.

## 3. Status on 2026-12-24

These figures are as of 11:02 (+07) on 2026-12-24. Cards in Jira project ORV, the 7 epics not counted:

| Status       | Cards |
| ------------ | ----- |
| Done         | 28    |
| Staging      | 189   |
| G3 PR review | 3     |
| Build        | 10    |
| Design       | 3     |
| Backlog      | 128   |
| In all       | 361   |

- **Done** holds the cards the owner signed, or that the team's review accepted under the owner's delegation.
- **Staging** is built, checked and waiting for the owner's acceptance (decision 3 in section 9).
- **In work, 13 cards:** six product cards (ORV-280, 314, 317, 359, 360, 365) and seven foundation leftovers (below).
- **Design, 3 cards:** the project screen (ORV-117), the brand guide phase 1 (ORV-126), the colour lineups by business category (ORV-127).
- **Backlog** includes 11 MVP cards: ORV-361 to 364 and ORV-366 to 372. Four of them, ORV-362 and 367 to 369, are being built; their cards had not moved yet. The rest is mostly follow-ups and parked components.

Read the four layers from the bottom: a layer stands only on the one below it.

- **0 Foundation**: done. E0 delivery loop: 6 of 6 on staging. 7 leftover cards in Build block nothing: ORV-161, 159, 45 with 105, 135, 114, 81.
- **1 Structure**: done. 13 component cards are parked (ORV-253 to 265) until a screen needs them. E1 knowledge base: 3 of 7 on staging; backlog ORV-18, 19, 21, 22.
- **2 First product**: E2 Intent Studio MVP: 17 of 17 on staging; E2-13 (ORV-36) is superseded by E4. E4 canvas: 5 of 10 on staging, ORV-45 in Build, ORV-46, 47, 48 and the MVP chat (ORV-369) in backlog.
- **3 Expansion**: the Brand module started early, on the owner's product-first decision of 2026-11-07 (14 of 22 nodes on staging). The canvas MVP cards ORV-367, 368, 370, 371 and 372 sit under ORV-110. E3 ORIVILO brand: 1 of 5; backlog ORV-49, 50, 51, 53. The other modules have not started.

## 4. The brand path: 6 stages, 22 nodes, 3 gates

The person starts from business data and walks node by node to a guidebook. At each of the three gates (node 6 positioning, node 11 core idea, node 18 IP screening) the person agrees before the next node counts. The graph's source is the ORV-126 spec (`docs/specs/ORV-126/spec.md`). When the AI runs on after the form, a gate does not stop the run: every node after it stays a draft until the person agrees at that gate (ORV-368 comment 11491).

| Stage                | Node | Name                       | State on 2026-12-24                   |
| -------------------- | ---- | -------------------------- | ------------------------------------- |
| 1 Start and research | 1    | Situation                  | Staging                               |
| 1 Start and research | 2    | Research and audits        | After the MVP (C)                     |
| 2 Strategy           | 3    | Business core              | Staging                               |
| 2 Strategy           | 4    | Audience                   | Staging                               |
| 2 Strategy           | 5    | Competitive frame          | Staging                               |
| 2 Strategy           | 6    | Positioning, gate 1        | Staging                               |
| 2 Strategy           | 7    | Identity frame             | Staging                               |
| 2 Strategy           | 8    | Architecture               | Staging                               |
| 3 Name and voice     | 9    | Name                       | Staging, a working name, not screened |
| 3 Name and voice     | 10   | Verbal identity            | After the MVP (B)                     |
| 4 Core idea          | 11   | Core idea, gate 2          | Staging                               |
| 5 Expression         | 12   | Look and feel (mood board) | In the MVP, round 3 (ORV-370)         |
| 5 Expression         | 13   | Logo type                  | Staging                               |
| 5 Expression         | 14   | Logo mark                  | Staging, under a spend cap            |
| 5 Expression         | 15   | Colour                     | Staging                               |
| 5 Expression         | 16   | Typography                 | Staging                               |
| 5 Expression         | 17   | Expression kit             | After the MVP (B)                     |
| 6 Prove and publish  | 18   | IP screening, gate 3       | After the MVP (C)                     |
| 6 Prove and publish  | 19   | Touchpoints (in use)       | In the MVP, round 3 (ORV-371)         |
| 6 Prove and publish  | 20   | Validation                 | After the MVP (C)                     |
| 6 Prove and publish  | 21   | Brandbook                  | Staging, one page                     |
| 6 Prove and publish  | 22   | Launch                     | After the MVP (C)                     |

14 nodes are on staging, the MVP adds 2, and 6 come after it: horizon B takes the two that can be done inside the system (10 and 17), horizon C the four that need people or outside services (2, 18, 20, 22).

### What is real, and what is not yet

- **Rules, not AI, for most nodes.** Most nodes decide by written rules. A model is called in three places: reading the business answers (ORV-283), drafting positioning options (ORV-292) and drawing logo drafts (ORV-341). Each is labelled on screen. The MVP adds four: drafting the core idea and the personality, proposing colours, making the mood board, and the chat. All of them stay under the same spend cap.
- **The customer's guidebook is one page.** The 51-page brand book (ORV-323, 331, 332) is a prototype on the sample brand's data. The MVP turns the one page into a Brand Book of about 12 pages on the canvas (ORV-361).
- **Two ways in.** Today's entries are a website URL and the business intake form. The full plan has five input kinds and five entry groups; the POC takes groups A and B only, not an existing brand and not a merger.
- **The path can be walked to its end, but its result cannot be used yet.** On 2026-12-23 Claude walked staging with a made-up business as far as the guidebook. Nothing broke, and 23 points need a fix: the person starts from blank fields, the colour does not fit the brand, and the guidebook cannot be taken away. The main ones are in the MVP cards, the rest wait until after it (ORV-360). No one outside the team has walked the path to its end.
- **The name is a working name.** There is no trademark screening (node 18), and the screen says so.

## 5. Direction, and the principles that set the order

**The canvas is where the work happens from start to end.** The form is used at the start only. Every result comes out as a node that shows the real thing, the person can talk to the AI about one node or about the whole brand, and can link nodes by hand. This is the direction of the brief of 2026-10-21, and the owner confirmed it on 2026-12-24.

When new work goes against the direction or a principle, ask the owner first.

1. **Product first (the owner, 2026-11-07).** Foundation work stopped so the product could move. Foundation leftovers and parked components wait until a horizon needs them.
2. **Vertical slice before library.** Prove that two profiles dress the same components without changing behaviour before building every component.
3. **Contract before UI.** Profile, token, knowledge and rule schemas settle first; everything above reads them.
4. **Knowledge is the moat.** Collect per-node knowledge with its source while building, not after the product.
5. **Honest about what is real.** Anything rule-based or mocked says so in the UI. Never claim AI, Figma sync or export without an implementation and a test.
6. **No answer is not approval (2026-12-24).** A default the team chose for the owner, and that a customer sees, stays in section 9 until the owner answers. Never leave such a question in a Jira comment only.

## 6. Order from here: horizons A to D

### How we got here

Day 64 on 2026-12-24.

- 2026-10-21: first commit.
- 2026-10-24: the AI team loop complete.
- 2026-11-07: the owner's product-first decision; the page reader merged the same day.
- 2026-11-18: the business intake and the business board.
- 2026-11-21: colour, typography, logo type and the first guidebook: 13 POC nodes.
- 2026-11-26: the prototype canvas of the sample brand.
- 2026-12-02: the gated palette on staging, and the owner's own colour with the change of competitor colours (ORV-321, PRs 264 and 266).
- 2026-12-05: the 51-page brand book.
- 2026-12-06: the first acceptance, 14 cards Done.
- 2026-12-07: a competitor's colour from an image on staging (ORV-338); the logo evaluation run, 14 images scored by the owner (ORV-342).
- 2026-12-08: the logo mark open on staging and the POC at 14 of 14 nodes (ORV-341); the knowledge pages complete (ORV-345); the Studio's grey with no hue (ORV-348); the screen pass begun at the sign-in page (ORV-347).
- 2026-12-09: the new sign-in screen on staging, the first real screen that follows our Storybook (ORV-347, 350, 351).
- 2026-12-10: the sign-in screen fills wide screens, on staging (ORV-352); a canvas test that failed on some CI runs fixed at its cause (ORV-353).
- 2026-12-11: the business board says the next step and starts it in one press, on staging (ORV-346, part 1).
- 2026-12-12 to 21: no new work merged.
- 2026-12-22: the second acceptance, 6 cards; the business board's new look on staging (ORV-355).
- 2026-12-23: 6 more cards accepted; the AI spend count on staging (ORV-284); the staging walk with 23 points to fix (ORV-360).
- 2026-12-24: the owner confirmed the picture of the MVP; round 1 began; the owner brought hand-drawn links into the MVP (ORV-372).

### Milestones ahead

| When                       | Milestone                                                                                                    | Horizon   |
| -------------------------- | ------------------------------------------------------------------------------------------------------------ | --------- |
| About 27 December 2026     | Round 1: the strategy appears by itself                                                                      | A         |
| About 29 December 2026     | Round 2: up to the Brand Book. The free credit for AI tests expires the next day, 30 December 09:28 (+07)    | A         |
| About 1 January 2027       | Round 3: the MVP complete                                                                                    | A         |
| First week of January 2027 | **End of A:** the owner walks from the form to the Brand Book alone and accepts the waiting cards in batches | A         |
| Mid January 2027           | Production ready, apart from staging, with the security controls customers need (ORV-63, 113, 114)           | B         |
| End of January 2027        | **End of B:** the first customer walks the path to its end on production                                     | B         |
| Not estimated              | The brand joined to the design system, then the Product, Build and Review modules                            | C, then D |

The dates are estimates. The three rounds rest on the pace of 18 to 21 November, when seven large PRs merged in about 67 hours, and assume the work runs without a break. Round 3 moved one day, from 31 December, when hand-drawn links joined it. The dates of B are the earlier targets with the new year holiday taken out.

The owner approved the order A to D on 2026-12-07, and the content of A changed on 2026-12-24. Each horizon has an exit criterion; a later horizon starts when the earlier one passes it.

### A. The MVP on the canvas (now, to the first week of January 2027)

- **Product:** round 1: the home page that starts a brand, work in the panel beside the board, nodes that fill themselves after the form (ORV-365, 367, 368). Round 2: three colours to choose from, the logo in the brand's colour, the Brand Book on the canvas with colour bars and real type samples (ORV-363, 364, 361, 311). Round 3: the mood board, the in-use node, hand-drawn links, plain words on every step (ORV-370, 371, 372, 366).
- **Knowledge and AI:** round 1: the AI drafts the core idea and the personality, and the chat answers questions (ORV-362, 369 slice a). Round 3: changes through the chat (ORV-369 slice b). Prompts are tested on the free credit before 30 December 09:28 (+07), with made-up data only; the first model comparison ran on 2026-12-23 (ORV-359).
- **System and look, done in this horizon:** the logo mark, a competitor's colour from an image, the knowledge pages, the grey with no hue, the sign-in screen, the board that says the next step, the AI spend count (ORV-341, 338, 317, 348, 347, 352, 346, 355, 284).
- **The owner decides:** the owner's own walk after round 3, then the 189 cards in batches. Decisions 1 and 2 were made on 2026-12-24.
- **Exit:** one person fills in the form once and gets, on the canvas, a Brand Book with logo, colour, typefaces and in-use pictures, can edit and talk at each node, and can save it as a PDF, with no help.

### B. Usable by a real customer (next, about two to three weeks)

- **Product:** the long Brand Book from the customer's own data, and a link to share it; the two nodes that can be done inside the system (10 verbal identity, 17 expression kit); the logo as a vector file and typefaces chosen per brand; the create and open project screen (ORV-117).
- **Knowledge and AI:** real knowledge content per node with its source (four E1 stories left); the knowledge base by business category, colour, logo and UI (ORV-109, 127); a palette by formula from a seed colour (ORV-316); the logo method library, and the rule that reads a mood answer in Thai (ORV-343, 310).
- **System and look:** production split from staging (ORV-63); the security controls still missing before customers, and the secret and code scans made blocking (ORV-113, 114); English for the five old screens that are Thai only (ORV-294); two polish batches, system and board (ORV-334, 356); the seven foundation leftovers.
- **The owner decides:** declare the POC over; the production database, domain and keys; who the first customer is; the face of the Google button on the sign-in screen before a public launch.
- **Exit:** the first customer outside the team walks the path to its end on production and gets a Brand Book of their own.

### C. Join the brand to the design system (after that, not estimated)

- **Product:** the brand path's result becomes a design-system profile directly; ORIVILO's own brand run through the product (four E3 stories left); the rest of the canvas (compare, present mode, chat at the cursor; four E4 stories left); the four nodes that need people or outside services (2 research and audits, 18 IP screening, 20 validation, 22 launch); existing brands and mergers, and the three other input kinds.
- **Knowledge and AI:** the impact list when a business answer changes.
- **System and look:** the rest of canvas look direction v2 (ORV-110); the 13 parked components, built when a screen needs them.
- **The owner decides:** the budget for trademark screening.
- **Exit:** change one business answer and see colour, typography and the sample screen follow, with the list of what it touched.

### D. The full loop (later; the first customer sets the order)

- **Product:** the Product, Build and Review modules.
- **Knowledge and AI:** voice.
- **System and look:** bounded Figma sync with no promise of automatic two-way edits; AI team automation (an approval in Jira wakes the next stage).
- **The owner decides:** the order, from what the first customer needs.
- **Exit:** not set; it is set when B ends.

Not in this plan: payments and booking backend, a Figma plugin with automatic two-way sync, a model call in every interaction, a large component library before a screen needs it.

## 7. Work map

The artifact draws every Jira card by feature and by time: the months behind us, horizons A to C, and a pool of follow-ups tied to no horizon. This file does not copy that list; read it from Jira. A card the plan does not name was placed by the strategy session, not by the owner.

## 8. Project set-up, components and the AI team: state

Set-up was phase 1 of the project and stopped on 2026-11-07 for the product. 8 of 11 systems are ready:

- **Ready:** the code structure and the developer machine (ORV-73); the automatic checks on every PR; staging from `main` (ORV-103, 115); the public Storybook; the database and Google sign-in (ORV-38); AI calls through OpenRouter on the server, capped at 5 US dollars per workspace per month (ORV-62, 284); the GitHub rules on `develop` and `main` (ORV-97, card still open); the AI team loop (ORV-81, 108).
- **Partly:** security. The baseline and rate limits work; the missing controls, blocking scans, a 404 for people outside a workspace and the accessibility scan are in B (ORV-113, 114, 159, 161).
- **Not started:** production (ORV-63, in B, waits for decision 6); the AI team automation (in D).

The component plan of `docs/specs/ORV-64/audit.md` section D: D.2 is on staging, 9 of 9 rows; D.1 is on staging, 8 of 8 rows, its chat still answers by rules until ORV-369; D.3 has 5 of 11 rows complete, and its 13 remaining pieces are parked (ORV-253 to 265) until a real screen needs them.

The AI team loop has been complete since 2026-10-24. The main session runs it through the `ovl` skill (`.claude/skills/ovl/SKILL.md`): one envelope per task to a role agent in `.claude/agents/`, one JSON report back, and hooks that guard dispatches, writes and merges (ADR 0013). Gates and Jira statuses follow ADR 0012. During the POC the skill's "POC mode" section sets the lean rules. The guards load on the owner's Mac only, so building and merging run there; cloud sessions plan.

## 9. The owner's decisions

Six open, seven decided; items 1 and 2 were decided on 2026-12-24 and keep their numbers. An open decision with no answer follows its default, except where money is spent: there the work waits for the owner. An open decision stays here; silence does not close it (principle 6).

Open:

1. **After the form, the AI runs on to the Brand Book.** Decided by the owner on 2026-12-24 (ORV-360 comment 11489): every node comes out as a draft that can be edited. The form shows the estimated cost of the whole run, the four logo pictures included, beside its send button, as ADR 0018 decision 4 asks. ORV-368 builds it.
2. **Logo, colour and test money.** Decided by the owner on 2026-12-24 (ORV-360 comment 11489). Logo: people can download the AI draft, labelled as a draft. Colour: the AI proposes three colours from the person's words and the system checks that they read well. Money: AI tests for the drafts, the colours and the logo (ORV-362 to ORV-364), at most 3 US dollars in all; each run states its calls and cost first.
3. **How to accept the 189 cards on staging.** Default: by topic batch from staging pictures, at most 30 minutes a session, as on 2026-12-06.
4. **The POC's end.** Default: horizon A's exit criterion.
5. **The first customer.** Default: founders and small teams in Thailand, as recorded in ORIVILO's own brand work.
6. **Production (second database, domain, keys).** Waits for the owner; the list is prepared before B.
7. **Defaults the team chose for the owner, and that a customer sees.**
   - The MVP changes these four: the AI does not draft the core idea and the personality, and drafts positioning only on request (ORV-291, 285); a saved name, personality or core idea cannot be changed (ORV-291); a competitor's colour is needed before a brand colour (ORV-298); the guidebook is a text page apart from the board (ORV-302).
   - The MVP keeps these three: the same typefaces for every brand, and two logo kinds, the name alone or a symbol with the name (ORV-298); the guidebook always says "draft" (ORV-302); personality is five scales of 1 to 5 (ORV-291).
   - One new default comes with the MVP: a hand-drawn link goes only into the mood board, the colour and the logo, at most three into each, and the links the system draws cannot be removed (ORV-372).
   - Default: keep the three and the new one, and rule on them after the owner's own walk.
8. **Smaller answers open since November.** Lessons L-0050 to L-0052; three points where the orivilo profile differs from the brand spec in ORV-216; old cards ORV-191, 157, 143, 152; the approval files for five guard cards ORV-196, 193, 163, 147, 166; who scores the AI reading evaluation; the size of the sample pieces on the sign-in screen at 1024 to 1199 wide (ORV-352 comment 11273); the designs of ORV-126 and ORV-127. Default: none blocks A; they are asked as one list.

Decided:

9. **The MVP runs on the canvas up to the Brand Book, with chat.** The form at the start stays, every result after it is a node, the chat covers one node and the whole brand, and all of it is on one board, not two (the owner, 2026-12-24, ORV-360 comment 11487).
10. **The order A to D.** The owner, 2026-12-07. The order of B to D stands; the content of A changed with decision 9.
11. **AI image generation for the logo.** The owner, 2026-12-07: approved, and the image count and the estimated cost are stated before each real run.
12. **How AI is paid for.** The owner, 2026-12-23: the app pays from OpenRouter credits and keeps zero data retention. Tests on made-up data only may use the free Anthropic credit through a separate set-up, never on staging, which holds the owner's real projects. Logo images cannot use that credit, because their models are Google's (ORV-284).
13. **Hand-drawn links in the MVP.** The owner, 2026-12-24: a link drawn by hand means "use this node too when you draft that one", for example from the audience into the logo. Nothing is drafted again until the person asks, and the cost shows first (ORV-372). The MVP moved from about 31 December to about 1 January for it.

## 10. Not in the Intent Studio MVP (handoff section 19)

Payments and booking backend, a full map, a Figma plugin and automatic two-way sync, an LLM in every interaction, agent swarms, multi-tenant, a large component library before the vertical slice, slop or emotion scores that cannot be checked.
