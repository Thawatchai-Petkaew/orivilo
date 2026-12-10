# Master plan: where ORIVILO stands

The main copy of this plan is the artifact [ORIVILO Master Plan](https://claude.ai/artifact/HjFtHmc1rUdisC2H4zMjkZ) (private, in Thai). The owner made it the main copy and approved its order A to D on 2026-12-07 (ORV-337 comment 11108). This file gives the same plan in English, with the issue keys, for every session that reads git. Where the two differ, the artifact wins; where either differs from Jira on status, Jira wins.

Update the artifact and this file together when a horizon ends, when the order changes, when the owner rules on an open decision, and when the counts move after a release batch. Daily detail stays in the [progress doc](https://claude.ai/artifact/WiTsC13it9yESkFiRU7wL7).

Last updated on 2026-12-10 (ORV-354), with the Jira counts of 17:58 (+07) that day.

## 1. Structure: six modules and one shared core

- **Discover** (understand the business): on staging. The business intake form, the business board, and the page reader that returns a brand evidence report; the owner signed the last (ORV-266 to 268).
- **Brand** (make the brand): in progress. 14 of 22 nodes on staging, which is every POC node; 8 nodes are outside the POC (section 3).
- **Design System**: on staging. The Intent Studio MVP, 17 stories.
- **Product** (flows and screens from the business brief): not started.
- **Build** (the front end from the design system and the screens): not started.
- **Review** (try, check consistency, hand over): not started.
- **Intent Engine**, the shared core every module uses to interpret, decide and keep the reasons of each artifact: the rule-based resolver, the knowledge schema and the rule grammar are on staging; real knowledge content has begun with colour only.

## 2. Status on 2026-12-10

These figures are as of 17:58 (+07) on 2026-12-10. Cards in Jira project ORV, epics not counted:

| Status    | Cards |
| --------- | ----- |
| Done      | 14    |
| Staging   | 190   |
| G4 review | 7     |
| Build     | 11    |
| Design    | 3     |
| Backlog   | 117   |
| In all    | 342   |

Done holds the cards of the first acceptance, 2026-12-06. Staging and G4 review together hold 197 cards of work that is built and checked and waits for the owner's acceptance (decision 3 in section 7). Backlog is the 117 cards not started.

The planned stories under the five epics number 45, one of them superseded. Read the four layers from the bottom: a layer stands only on the one below it.

- **0 Foundation**: done. E0 delivery loop: 6 of 6 on staging. 7 leftover cards in Build block nothing: ORV-161, 159, 45 with 105, 135, 114, 81.
- **1 Structure**: done. 13 component PRs are parked (ORV-253 to 265) until a screen needs them. E1 knowledge base: 3 of 7 on staging; backlog ORV-18, 19, 21, 22.
- **2 First product**: E2 Intent Studio MVP: 17 of 17 on staging; E2-13 (ORV-36) is superseded by E4. E4 canvas: 5 of 9 on staging, ORV-45 in Build, ORV-46, 47, 48 in backlog.
- **3 Expansion**: the Brand module started early, on the owner's product-first decision of 2026-11-07 (14 of 22 nodes on staging). E3 ORIVILO brand: 1 of 5; backlog ORV-49, 50, 51, 53. The other modules have not started.

## 3. The brand path: 6 stages, 22 nodes, 3 gates

The person starts from business data and walks node by node to a guidebook. At each of the three gates (node 6 positioning, node 11 core idea, node 18 IP screening) the person agrees before the next node counts. The graph's source is the ORV-126 spec (`docs/specs/ORV-126/spec.md`).

| Stage                | Node | Name                 | State on 2026-12-08                               |
| -------------------- | ---- | -------------------- | ------------------------------------------------- |
| 1 Start and research | 1    | Situation            | Staging                                           |
| 1 Start and research | 2    | Research and audits  | Outside the POC                                   |
| 2 Strategy           | 3    | Business core        | Staging                                           |
| 2 Strategy           | 4    | Audience             | Staging                                           |
| 2 Strategy           | 5    | Competitive frame    | Staging                                           |
| 2 Strategy           | 6    | Positioning, gate 1  | Staging                                           |
| 2 Strategy           | 7    | Identity frame       | Staging                                           |
| 2 Strategy           | 8    | Architecture         | Staging                                           |
| 3 Name and voice     | 9    | Name                 | Staging, a working name, not screened             |
| 3 Name and voice     | 10   | Verbal identity      | Outside the POC                                   |
| 4 Core idea          | 11   | Core idea, gate 2    | Staging                                           |
| 5 Expression         | 12   | Look and feel        | Outside the POC                                   |
| 5 Expression         | 13   | Logo type            | Staging                                           |
| 5 Expression         | 14   | Logo mark            | Staging, open since 2026-12-08, under a spend cap |
| 5 Expression         | 15   | Colour               | Staging                                           |
| 5 Expression         | 16   | Typography           | Staging                                           |
| 5 Expression         | 17   | Expression kit       | Outside the POC                                   |
| 6 Prove and publish  | 18   | IP screening, gate 3 | Outside the POC                                   |
| 6 Prove and publish  | 19   | Touchpoints          | Outside the POC                                   |
| 6 Prove and publish  | 20   | Validation           | Outside the POC                                   |
| 6 Prove and publish  | 21   | Brandbook            | Staging                                           |
| 6 Prove and publish  | 22   | Launch               | Outside the POC                                   |

- The POC takes 14 nodes, and all 14 are on staging; none is in progress. Node 14 (logo mark) went live on staging on 2026-12-08: the owner approved AI image generation for the logo on 2026-12-07 (decision 2 in section 7); the drawing was tested in the logo evaluation run of 2026-12-07 (ORV-342); the engine job and the server part are on staging (ORV-339, ORV-340); the screens are on staging (ORV-341, PR 290) and ADR 0018 is accepted. The drawing is open to people under a spend cap, and it waits for the owner's acceptance.
- The 8 nodes outside the POC are 2, 10, 12, 17, 18, 19, 20 and 22. Horizon B takes the four that can be done inside the system (10, 12, 17, 19); horizon C takes the four that need people or outside services (2, 18, 20, 22).

### What is real, and what is not yet

- **Rules, not AI, for most nodes.** Most nodes decide by written rules. A model is called in three places: reading the business answers (ORV-283), drafting positioning options (ORV-292) and drawing logo drafts. Each is labelled on screen. The logo drawing is open on staging under a spend cap.
- **The customer's guidebook is one page.** The guidebook on staging is one page. The 51-page brand book (ORV-323, 331, 332) is a prototype on ORIVILO's own sample data, and the two are not joined.
- **Two ways in.** Today's entries are a website URL and the business intake form. The full plan has five input kinds and five entry groups; the POC takes groups A and B only, not an existing brand and not a merger.
- **No one outside the team has walked the path to its end.** The owner tried the path himself on 2026-12-08 and got stuck at the board, which does not say what to do next (ORV-346, queued).
- **The name is a working name.** Node 9 gives a working name; there is no trademark screening (node 18 is outside the POC), and the screen says so.

## 4. How we got here

Day 50 on 2026-12-10.

- 2026-10-21: first commit.
- 2026-10-24: the AI team loop complete.
- 2026-11-07: the owner's product-first decision; the page reader merged the same day.
- 2026-11-18: the business intake and the business board.
- 2026-11-21: colour, typography, logo type and the first guidebook: 13 POC nodes.
- 2026-11-26: the prototype canvas of the sample brand.
- 2026-12-02: the gated palette on staging, and the owner's own colour with the change of competitor colours (ORV-321, PRs 264 and 266).
- 2026-12-05: the 51-page brand book.
- 2026-12-06: the first acceptance, 14 cards Done.
- 2026-12-07: a competitor's colour from an image the person picks on staging (ORV-338); the logo evaluation run, 14 of the 16 images asked returned, and the owner scored every returned image as spelling the name right, matching the logo type and following the colour of the frame (ORV-342).
- 2026-12-08: the logo mark open on staging and the prototype at 14 of 14 steps (ORV-341); the knowledge pages complete, 3 pages (ORV-345); the Studio's grey with no hue (ORV-348); the screen pass begun at the sign-in page (ORV-347).
- 2026-12-09: the new sign-in screen on staging, the first real screen that follows our Storybook (ORV-347, ORV-350, ORV-351).
- 2026-12-10: the sign-in screen fills wide screens, on staging (ORV-352); a canvas test that failed on some CI runs fixed at its cause (ORV-353).

## 5. Principles that set the order

1. **Vertical slice before library.** Prove that two profiles dress the same components without changing behaviour before building every component.
2. **Contract before UI.** Profile, token, knowledge and rule schemas settle first; everything above reads them.
3. **Knowledge is the moat.** Collect per-node knowledge with its source from the structural layer on, not after the product.
4. **Honest about what is real.** The first interpreter is rule-based, Figma sync is bounded, and anything mocked says so in the UI.
5. **Product first (the owner, 2026-11-07).** Foundation work stopped so the product could move: the Brand module started ahead of its layer. Foundation leftovers and parked components wait until a horizon needs them.

## 6. Order from here: horizons A to D

The owner approved this order on 2026-12-07. Each horizon has an exit criterion; a later horizon starts when the earlier one passes it. Times are estimates from measured pace: one piece takes about 5 to 6 working hours with one rework round.

### A. Close the POC (now, about one working week)

- **Product:** the logo mark node (node 14, the last POC node): on staging since 2026-12-08, waiting for acceptance (ORV-341); a competitor's colour from an image the person picks, on staging since 2026-12-07 (ORV-338, ORV-314 slice 4, the last slice of the colour work).
- **Knowledge and AI:** the knowledge pages complete: pages 2 and 3 have been on staging since 2026-12-08 and show in the team's Storybook only, not the public one (ORV-317, ORV-345); close the AI model policy (ORV-284); the logo method library, learned from designers' process videos, principles only, with the engine selecting a method from the brand's intent (the owner's ruling of 2026-12-07): five methods read, the know-how document's first draft written, the owner's seven answers in, and the work waits behind the screen pass (ORV-343).
- **System and look:** UI polish batch 2 in one PR (ORV-334); the Studio's grey with no hue, on staging (ORV-348); the screen pass, which redesigns real screens to follow our Storybook one at a time, sign-in first: the sign-in screen has been on staging since 2026-12-09 and waits for acceptance (ORV-347, ORV-350, ORV-351); since 2026-12-10 the card and the group of sample pieces sit in the middle of a wide screen as one composition, walked on staging at widths 1024 to 2560 and at phone width, Thai and English (ORV-352); the landing still waits for product examples; the board says the next step (ORV-346); a canvas test that failed on some CI runs fixed at its cause (ORV-353).
- **The owner decides:** acceptance of the logo mark, the grey and the new sign-in screen with its wide-screen form; the face of the Google button on the sign-in screen before a public launch; whether the sample pieces stay slightly smaller on screens 1024 to 1199 wide (the main session's ruling, ORV-352 comment 11273); one real AI call to close the model policy; his own walk of the path on staging; how to accept the 197 cards.
- **Exit:** one person fills in the business data and gets a guidebook with logo, colour and typography on staging, with no help.

### B. Usable by a real customer (next, about two to three weeks)

- **Product:** the full brand book generated from the customer's own data; the four nodes that can be done inside the system (10 verbal identity, 12 look and feel, 17 expression kit, 19 touchpoints); the create and open project screen (ORV-117).
- **Knowledge and AI:** real knowledge content per node with its source (four E1 stories left); the knowledge base by business category, colour, logo and UI (ORV-109, ORV-127); a palette by formula from a seed colour (ORV-316).
- **System and look:** production split from staging (ORV-63); the security controls still missing before customers, and the secret and code scans made blocking (ORV-113, ORV-114); English for the five old screens that are Thai only (ORV-294); the seven foundation leftovers.
- **The owner decides:** declare the POC over; the production database, domain and keys; who the first customer is.
- **Exit:** the first customer outside the team walks the path to its end on production and gets a brand book of their own.

### C. Join the brand to the design system (after that, not estimated)

- **Product:** the brand path's result becomes a design-system profile directly; ORIVILO's own brand run through the product (four E3 stories left); the canvas (compare, present mode, chat at the cursor; four E4 stories left); the four nodes that need people or outside services (2 research and audits, 18 IP screening, 20 validation, 22 launch); existing brands and mergers, and the three other input kinds.
- **Knowledge and AI:** the impact list when a business answer changes.
- **System and look:** canvas look direction v2 (ORV-110); the 13 parked components, built when a screen needs them.
- **The owner decides:** the budget for trademark screening.
- **Exit:** change one business answer and see colour, typography and the sample screen follow, with the list of what it touched.

### D. The full loop (later; the first customer sets the order)

- **Product:** the Product, Build and Review modules.
- **Knowledge and AI:** voice.
- **System and look:** bounded Figma sync with no promise of automatic two-way edits; AI team automation (an approval in Jira wakes the next stage).
- **The owner decides:** the order, from what the first customer needs.
- **Exit:** not set; it is set when B ends.

Not in this plan: payments and booking backend, a Figma plugin with automatic two-way sync, a model call in every interaction, a large component library before a screen needs it.

## 7. The owner's decisions

Two decided, five open. An open decision with no answer follows its default; where the default is to wait for the owner, the work waits.

1. **The order A to D.** Decided by the owner on 2026-12-07.
2. **Approve AI image generation for the logo.** Decided by the owner on 2026-12-07: approved, and the image count and the estimated cost are stated to him before each real run.
3. **How to accept the 197 cards on staging.** Default: by topic batch from staging pictures, at most 30 minutes a session, as on 2026-12-06.
4. **The POC's end.** Default: horizon A's exit criterion.
5. **The first customer.** Default: founders and small teams in Thailand, as recorded in ORIVILO's own brand work.
6. **Production (second database, domain, keys).** Default: wait for the owner; prepare the list before B.
7. **Smaller answers open since November.** Lessons L-0050 to L-0052; three points where the orivilo profile differs from the brand spec in ORV-216; old cards ORV-191, 157, 143, 152; the approval files for five guard cards ORV-196, 193, 163, 147, 166; who scores the AI reading evaluation; one business board or two. Default: none blocks A; they are asked as one list.

## 8. AI team: state

The AI team loop has been complete since 2026-10-24. The main session runs it through the `ovl` skill (`.claude/skills/ovl/SKILL.md`): one envelope per task to a role agent in `.claude/agents/`, one JSON report back, and hooks that guard dispatches, writes and merges (ADR 0013). Gates and Jira statuses follow ADR 0012. During the POC the skill's "POC mode" section sets the lean rules. Automation in which an approval in Jira wakes the next stage is not built; it is horizon D work. The detail this section used to hold (phases, slices, follow-ups) lives in ADR 0013, the ORV-81 spec and the `ovl` skill.

## 9. Not in the MVP (handoff section 19)

Payments and booking backend, a full map, a Figma plugin and automatic two-way sync, an LLM in every interaction, agent swarms, multi-tenant, a large component library before the vertical slice, slop or emotion scores that cannot be checked.
