# ADR 0030: AI proposes a brand's signature colour, code checks it, and a person chooses it

- Status: accepted on 2026-12-24, on spec ORV-363 v2. G2 passed by Claude under the owner's POC delegation (ADR 0012 decision 4; ORV-363 comment 11506). What confirms it has not run in the repo yet (see the Confirmation line).
- Date: 2026-12-24
- Decided by: the owner chose that AI proposes three colours from the person's own words and that code checks that they read well (ORV-360 comment 11489, on open question 2 of the ORV-360 spec, option (a)). The `ds-architect` role wrote how, in task `ORV-363-arch-1`; the design is `docs/specs/ORV-363/tech.md`.
- Builds on: ADR 0022 (the signature rules), ADR 0017 (node-scoped colour decisions), ADR 0009 (its addition of 2026-12-24 for ORV-363 holds the job), ADR 0023 and ADR 0029 (answers saved again).
- Supersedes: no ADR. "How earlier decisions read from here" names four clauses that read differently.

## Context

The rules of ADR 0022 pick one of three colour families from the personality and the competitors' colours. The walk of 2026-12-23, with a made-up business, showed what that gives (`docs/specs/ORV-360/walk.md`, findings W5 and W6). A calm tea brand from the hills got magenta, as every calm brand does. Its business and its core idea were not read. There was one answer and nothing to choose from. The step stopped until the person gave a competitor's colour.

ADR 0022 says that a rule set that reads more than the personality needs its own ADR. More rules would not help: we have no tested rule that ties a kind of business to a colour, and K-0038 records that colour meaning is learned and bound to a culture, "not a fixed chart".

## Decision

1. **AI proposes.** The job `color-draft` reads the person's answers, the personality, the positioning and the core idea, and proposes five colours. Each has a hex, a plain name and one reason that rests on the person's exact words.
2. **Code decides what may be shown** (`colour-offer-1`). An offer shows only when text can be read on it, when it stands out on the least favourable light background the rules can choose, and when no offer kept before it has its colour family. The first three stay, in the model's order. A failed offer is dropped, never repaired. With fewer than two left, no draft is stored.
3. **A person chooses.** What stands as the brand's colour, first match: the colour the person picked or gave; the first offer of the stored draft, marked as a draft; the signature the rules decided; none. No colour is guessed from the personality alone.
4. **The rules of ADR 0022 keep their work.** They decide the greys and the background of every brand. Their signature stands only where there is no choice and no draft, so a brand saved before this ADR keeps the colour it had. No rule, candidate, threshold, swatch or version changes.
5. **A small brand palette, apart from the product palette.** Signature, text on it, three greys and the background. The signature in light is the chosen hex and code never changes it. When that hex does not stand out on a dark background, a fixed rule works out one lighter value of the same hue for dark. The 35 product roles are not built from it, and no screen says they are.
6. **A colour can be chosen again.** Each choice is a new row and the newest counts. A picked or drafted colour is marked out of date when the positioning, the personality or the core idea it rested on has changed. It stays until another is chosen.
7. **What is never claimed.** That research says the colour suits the business, what it does to people, what it means in a culture, or that it is free to use. The Thai culture lines (K-0040), the closeness to status colours and the crowd among competitors are cautions worked out by code. None of them drops or changes a colour.

### How earlier decisions read from here

- **ADR 0017 decision 4** ("Hex values are never computed from decisions") and **ADR 0007** ("Generating token values from decisions", not chosen) stand for the product palette and its tokens. The dark value of decision 5 is neither: it belongs to the customer's brand and never becomes a token.
- **ADR 0022 decision 2**, last bullet. With both families crowded the rules' signature still stays open. The input it waits for is no longer only the person's own colour: an offer will do.
- **ADR 0023 decision 1 and ADR 0029 decision 2.** The kind `own` leaves the unique index too, so an owner's colour is no longer given only once.
- **ADR 0018 decision 3** ("the model never chooses ... the colours"). The image model still chooses none. The colour in a logo's frame may be the first offer that passed. The addition to ADR 0018 that ORV-364 writes has to say so.

## Consequences

- One more text call per brand, about 1.5 US cents, inferred and not measured.
- A colour value written by a model now reaches a style. Its form is checked when the answer is parsed, by the stored schema on each read, and by the database when the person picks it.
- Asked again for changed answers, the model can give other colours. The draft is stored, so every read shows the same ones.
- Whether the colours fit the brand is not measured. The evaluation set marks the reasons and the names. The fit is the person's to judge.
- Light brand colours cannot be offered as they are: a coral, a gold or a sky blue fails the page check, so the offer is a deeper one. A person can still give such a colour as their own, with its cautions.
- Asking for offers replaces the colour of a brand that had the rules' one, before anybody chooses: the first offer stands as a draft, its product roles and seven checks are no longer shown, the guidebook's Colour item goes from done to open, and a logo picked in the old colour is marked out of date. A stored draft stays, so nothing brings the rules' colour back; the person can pick an offer or type a colour. The button that asks has to say so before the screens of the next pull request ship it.
- The rules' three families stay in the code for the greys, the background and the saved brands. Removing the signature rules is a later decision, once no brand rests on them.
- ORV-316, the full palette for product screens, starts from the chosen hex.

## Alternatives considered

- **Rules that pick three from a fixed list** (option (b) of the owner's question). No AI cost, but no tested rule ties a business to a colour. Not chosen by the owner.
- **The person picks among today's three families** (option (c)). A calm tea brand still has no green. Not chosen by the owner.
- **Supersede ADR 0022.** Its rules still decide the greys and the background, and they hold the colour of saved brands. Not chosen.
- **Ask for exactly three offers.** One bad colour would then leave two and two would leave none, after the call was paid for. Not chosen.
- **Repair a failed offer in code.** The colour would no longer be the one its reason speaks of. Not chosen.
- **One signature value for light and dark.** On a grid of colours that pass in light, 55% fall under 3 to 1 on a dark background, so the brand would vanish there. Not chosen.
- **Send the competitors' colours to the model.** A crowd is measured by code and never claimed by a model (ADR 0017 decision 2). Not chosen.
- **A new entry kind for a picked offer.** The draft notes of ORV-362 keep one kind per answer and record where it came from. A second way for colour alone would need its own readers. Not chosen.

## Confirmation

Confirmation: not confirmed yet; follow-up: PR 1 and PR 2 of ORV-363. In `packages/intent-engine/src/business`, `brand-color.test.ts` fails when an offer that fails a check is kept, when two kept offers share a family, when the light signature differs from the chosen hex, when a dark value is under 3 to 1 on any dark background of `COLOR_SWATCHES`, or when the order of decision 3 changes; `color-draft.test.ts` › "untrusted input" fails when anything but the listed values enters the prompt; `view.test.ts` fails when a brand saved before shows another colour. `packages/db/src/access.test.ts` fails when a second colour is refused or when a key other than the listed ones rides beside the hex. `packages/intent-engine/src/color-rules.test.ts` and `color-palette.test.ts` pass unchanged, which holds decision 4. Then the recorded evaluation set and the `security` review.
