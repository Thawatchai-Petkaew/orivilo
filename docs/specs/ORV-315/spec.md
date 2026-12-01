---
issue: ORV-315 (https://tpetkaew.atlassian.net/browse/ORV-315), read by ORV-316 and ORV-317
lane: L (asset licensing: the card records which colour values may be copied into the repo, and under which licence)
version: 1.2
---

# ORV-315: colour knowledge base, the research questions for open scales, seed palettes and category colour data

## Why

The owner approved this card on 2026-12-01 in the working thread; his words, what he approved and the bounds that hold are recorded on the issue (ORV-315 comment 10881). It is lane L for asset licensing, and G1 and G2 pass under his POC delegation ([ADR 0012](../../adr/0012-jira-states-by-environment.md) decision 4).

Two cards read its result. ORV-316 derives a palette by formula from one seed colour, and its design chooses the formula from the principles this card records. ORV-317 builds Storybook pages that show the palettes and the knowledge entries. Neither should rest on a principle with no source, or show a colour value whose licence does not allow the copy.

The card collects three bodies of knowledge as research entries, each with a source, a retrieval date, a confidence and a licence ([ADR 0005](../../adr/0005-knowledge-entry-shape.md), [knowledge README](../../knowledge/README.md)):

1. Open colour scales, and what their licences allow.
2. Principles for building a palette from one seed colour.
3. Category colour data: which colours brands use per category and what colours signal, from published studies and datasets only.

What is real: nothing runs. The card is research written as docs, with no code, no palette and no generator. Until ORV-316 ships, nothing may say ORIVILO derives a palette from a seed; the colour node still hands out curated sets (ORV-125 spec v3, on its own branch, not merged yet).

## Story

As the designer of ORV-316 and the builder of ORV-317, I want the colour knowledge written as sourced entries, each principle labelled by the kind of source behind it and each source of colour values marked by what its licence lets us copy, so that I choose a formula from evidence I can name and show only values we may show.

## What the knowledge base already holds

The research starts from these entries and asks no question one of them already answers at 0.7 or more.

- **K-0021 (0.8), Material Color Utilities.** Answers: it derives a whole scheme from one seed colour in HCT, with no model, under Apache-2.0. Leaves open: how each tonal palette is built from the seed (tone steps, chroma per palette, hue shifts); the entry read the README only.
- **K-0022 (0.8), Adobe Leonardo.** Answers: it solves colours from target contrast ratios by interpolating key colours in a chosen colour space, under Apache-2.0. Leaves open: how its lightness and saturation settings interact with the ratios, and what a seed alone drives.
- **K-0023 (0.8), Radix Colors.** Answers: twelve steps with fixed roles, an APCA guarantee on steps 11 and 12, the repo under MIT and the docs site with no stated licence. Leaves open: the file and notation that hold the values, what attribution the licence text asks, and the custom palette tool's method, which the entry found unpublished.
- **K-0024 (0.8), Huemint.** Answers: palettes come from its own models, contrast is a loose target, the service is proprietary. Leaves nothing open for this card: it is model-made, not a formula, and has no licence to copy, so no question returns to it.
- **K-0027 (0.8), synthesis.** Answers: the colour people ship in the projects surveyed is rule-made, except Huemint's. Leaves nothing open; it frames B1.
- **K-0088 (0.8), Material Color Utilities 0.4.0.** Answers: the package facts and the quantiser's behaviour. Leaves open: the scheme and tonal palette code, which the entry did not read.
- **K-0038 (0.7), colour meaning.** Answers: hue, saturation and value shift perceived brand personality, and meanings are culture-bound. Leaves open: the hue-to-trait mappings, effect sizes and samples, which the entry did not read.
- **K-0039 (0.75), distinctive assets.** Answers: an asset is judged by fame and uniqueness, and is chosen for contrast against its category. Leaves open: colour data per category, and any threshold.
- **K-0040 (0.7), Thai colour culture.** Answers: day colours, royal yellow, political red and yellow. Leaves open: a marketing study with Thai consumers, which the entry did not find.
- **K-0386 (0.8) and K-0393 (0.8), Untitled UI React and shadcn/ui.** Answer: each library is MIT. Leave open: whether the colour values they ship fall under that licence or come from another source.

## Research questions

Six questions, one research envelope each, because the research role answers one external question per envelope ([research.md](../../../.claude/agents/research.md)). A body splits into more than one question only where the thing to find or the kind of source that counts differs: body 1 has one question (A1), body 2 has three (B1 practice, B2 standards, B3 studies), body 3 has two (C1 what brands use, C2 what colours signal). The six do not depend on each other and may run in parallel.

Each answer is written under `knowledge-home-1`, labelled under `strength-label-1`, and names its question in its "Why it matters for ORIVILO" section with the line `Answers ORV-315 question <id>.` (for example `Answers ORV-315 question B1.`).

Every design system, standard, colour space, study or dataset named in this section is a candidate for research to check. Naming it is not a pick and not a ranking; ORV-316's design chooses after the research.

### A1. Open colour scales and what their licences allow

- **Find:** for each scale in the set, the licence that covers its colour values, quoted by its text; whether that text allows copying the values into our repo as data; the attribution it asks; and the scale's shape: its hues, its steps per hue, the role the maintainer gives each step, the notation and colour space of the values, any contrast guarantee it states, and the file or package path that holds the values.
- **The set:** a scale counts when a maintainer publishes fixed colour values for named hues and steps in a public repository or package with a licence file. The research checks first the four the knowledge base already touches: Radix Colors (K-0023), the colour values shipped in shadcn/ui (K-0393) and in Untitled UI React (K-0386), and the fixed palettes Material publishes, if any (K-0021 records the generator, not fixed values). Then it checks these candidates, named here only for research to check: the Tailwind CSS default palette, Open Color, IBM Carbon, GitHub Primer and Adobe Spectrum. Any other scale the search finds that meets the rule is listed by name and URL only, so the envelope stays one question.
- **Not asked again:** Radix's step roles and its repo licence (K-0023).
- **Sources that count:** the licence file of the repository or package that ships the values, and the maintainer's own documentation or source for the shape. A blog post or a third-party copy of a scale does not count.
- **Answer form:** one entry per scale. Its `claim` ends with `may copy as data under <licence>, attribution: <what the licence text asks>` or with `principles only` (`scale-licence-1`).

### B1. How maintained generators build a palette from one seed (practice)

- **Find:** for each generator, the steps from one seed colour to a palette: the colour space it works in; how it sets lightness or tone steps; how chroma changes across lightness; whether hue shifts across steps or between related palettes (secondary, tertiary, accent); how neutrals are derived from the seed; how an out-of-gamut value is handled; and whether contrast is an input or a check.
- **The set:** the seed-to-scheme path of Material Color Utilities (K-0021 and K-0088 read its README and its quantiser only), Adobe Leonardo (K-0022), and the Radix custom palette tool if its method is published (K-0023 found none). Other open generators the search finds are listed by name and URL; one is read in depth only when its documentation or code is public.
- **Sources that count:** the maintainer's documentation, or the source code at a pinned version or commit, cited with file and line. A third-party reimplementation does not count (K-0023 names one and sets it aside).
- **Answer form:** one entry per generator, each principle in our own words, labelled Practice.

### B2. What the standards define for the colour spaces and the gamut those methods use (standard)

- **Find:** the definitions and conversions of the colour spaces the B1 generators work in; how a standard says an out-of-gamut colour is brought back into sRGB; and whether a standard's text supports the engine's own claim that high chroma at high lightness exists in sRGB only from yellow to cyan (engine entry `color.light-chroma-gamut` in `packages/intent-engine/src/color-knowledge.ts`, confidence 0.6, which cites CSS Color Module Level 4 as a link).
- **Candidates to check:** CSS Color Module Level 4 (for OKLab, OKLCH and gamut mapping), the CIE definitions of CIELAB and CAM16, and the sRGB definition (IEC 61966-2-1). Each is named only for research to check.
- **Not asked again:** the WCAG 2.2 contrast floors, which the engine entry `color.contrast-computed` already holds at 0.85 and `pnpm contrast` checks.
- **Sources that count:** the standard's own text, cited with its section number and its status (W3C Recommendation, Candidate Recommendation or draft; CIE or IEC publication). A page that summarises a standard is recorded as a summary and is not labelled Standard. A standard whose text is not public is recorded with what its public pages show, and the entry says the text was not read.
- **Answer form:** one entry per colour space or procedure, labelled Standard.

### B3. Whether studies support building related colours by hue relations (research)

- **Find:** published studies with a stated method that test whether colour combinations built by a hue relation (the same hue at other lightness, neighbouring hues, opposite hues, evenly spaced hues) are judged more harmonious or are preferred, and which variables they measure (hue difference, lightness difference, chroma).
- **Sources that count:** a published study or a dataset with its method, under `study-source-1`. A colour wheel guide or harmony chart with no measurement does not count, for the reason K-0038 sets popular colour charts aside.
- **Answer form:** one entry per study or dataset, labelled Research.

### C1. Which colours brands use per category (data)

- **Find:** published studies or datasets with a stated method that record the colours of brands (logos, packaging or identities) by product or service category: the category scheme they use and whether it maps to ISIC Rev.4, which TSIC 2009 follows (K-0048); the colour classes they count in; the counts or shares; and the licence of the data under `scale-licence-1`.
- **Sources that count:** under `study-source-1` and `brand-page-closed-1`.
- **Answer form:** one entry per study or dataset, labelled Research.

### C2. What colours signal for a brand, per category or per trait (research)

- **Find:** published studies with a stated method that measure what a brand colour signals (personality traits, quality, fit with a category, purchase intent), per category or per trait, with the countries sampled; the hue-to-trait mappings and effect sizes Labrecque and Milne report, which K-0038 did not read; and any study with a Thai or Southeast Asian sample, which K-0040 did not find.
- **Sources that count:** under `study-source-1` and `brand-page-closed-1`.
- **Answer form:** one entry per study, labelled Research.

## What the research found (v1.1)

The six research envelopes ran on 2026-12-01 and wrote forty entries under `docs/knowledge/color/`, each with its answer line (row 1). The counts come from the files. Each sentence in the last column is taken from the entries' `claim` lines and states nothing they do not; no sentence draws a conclusion across studies. An entry under 0.7 is named by the words of its file name, not by its id, because this spec cites no id below 0.7 (row 2). Version 1.2 brings the B2, C1 and C2 cells in line with the claim lines as the first review round left them (commit 54dbe6e); no count changed, because no confidence changed.

<!-- prettier-ignore -->
| Question | Entries | Count | At 0.7 or more | What the entries say |
| --- | --- | --- | --- | --- |
| A1 | K-0414 to K-0423; the one under 0.7 is untitled-ui-react-brand-scale-and-licence-scope | 10 | 9 | Six `claim` lines end "may copy as data under MIT" (Radix Colors, shadcn/ui, the Material hue palette in material-components-web, the Tailwind default palette, Open Color, GitHub Primer's base scales), and four end "principles only" (the Material 3 reference palette, IBM Carbon and Adobe Spectrum, all three under Apache-2.0, and the Untitled UI React brand scale, whose licence scope the pages read do not settle). |
| B1 | K-0424 to K-0426 | 3 | 3 | Material Color Utilities builds each palette at one hue and one chroma across tones 0 to 100 in HCT, with contrast as an input; Leonardo places key colours at their CAM02 lightness, interpolates a scale and searches it for target contrast ratios, with no neutral derived from the seed and no gamut step in the code read; Radix's custom palette tool blends the two Radix scales nearest the accent in OKLCH rather than computing steps by formula. |
| B2 | K-0427 to K-0435 | 9 | 9 | CSS Color Module Level 4 (Candidate Recommendation Draft, 23 November 2026) defines sRGB, Oklab and OkLCh and uses CIELAB and LCH, CIELAB being the space of ISO/CIE 11664-4, whose text was not read; it lets an implementation choose among three gamut-mapping algorithms that keep OkLCh lightness and hue and reduce chroma; no text read states the engine's claim that light high chroma exists in sRGB only from yellow to cyan; CIECAM02 and CIECAM16 are recorded from the CIE's catalogue with their text not read; HCT, HSLuv and APCA are recorded as practice, not standards. |
| B3 | K-0436 to K-0439; the one under 0.7 is ngammaneewat-2009-thai-observers-lightness-chroma-harmony | 5 | 4 | Schloss and Palmer (2011, 48 observers) found pair harmony and pair preference highest when the two colours shared a hue and falling as hue difference grew; three preprints report palettes judged against random ones by hue template (Tan and colleagues, 2018), pleasantness by OKLCH hue difference in 10 countries (Lee and colleagues, 2025), and preference that changes with the reference hue (Forni and colleagues, 2025); the Thai thesis, read at abstract level, tests lightness and chroma and says nothing about hue relations. |
| C1 | K-0442; the four under 0.7 are labrecque-milne-2013-category-colour-norms-281-brands, trehan-kalro-2024-top-500-logos-cool-and-neutral-colours, chula-2007-thai-bank-logos-mostly-two-colours and no-thai-or-southeast-asian-hue-data-by-category-found | 5 | 1 | The entry at 0.7 records a semi-automatic program method for measuring logo colours, applied to the logos of 20 leading financial institutions, and an eight-colour model whose ranking (black first, then dark blue, red and green) the pages read do not settle as the result for those 20 logos or for all logos; its data is under a Creative Commons NonCommercial licence, so principles only. Three studies read at abstract level report colour homogeneity scores for 15 categories from 281 brands, 42.6 percent cool and 31 percent neutral colours across the logos of the top 500 global brands, and mostly two-colour logos at 21 Thai banks. The fifth entry, labelled Hypothesis, records as our inference from this task's searches that they found no hue data by category for Thailand or Southeast Asia. |
| C2 | K-0447, K-0449 and K-0450; the five under 0.7 are labrecque-milne-2012-hue-to-personality-mappings-not-read, celhay-luffarelli-2024-background-shifts-logo-hue-meaning, chula-2006-thai-packaging-colour-type-and-ruggedness, chula-2008-corporate-colour-and-corporate-image and kasetsart-2022-thai-property-logo-elements-and-personality | 8 | 3 | At 0.7 or more: logos at saturation 100 rated more energetic than at 50 (Crowdworks panel, country not stated), colour samples closer in hue to one furniture brand's colour matching its imagery words better (Chinese subjects; as the fetch tool read the text, with the per-hue statistics in a table image that was not read), and monochromatic and analogous packaging harmony raising purchase intention for bagged tea in China while contrast harmony lowered it; the five under 0.7 are read at abstract level, among them Labrecque and Milne (2012), whose hue-to-trait mappings stay unread, two Chulalongkorn theses and a Kasetsart paper. |
| All | | 40 | 29 | |

**Stays unread.** The research reports name these sources as not read. A rule that needs one of them needs a readable copy first.

- **A1:** the Material 2 colour system page (m2.material.io), which returned only its title, and Radix's "choosing a palette" docs page (HTTP 404).
- **B1:** three fetches returned nothing (two radix-ui/website paths, HTTP 404, and the GitHub code search, HTTP 401); the entries cite the paths that were read.
- **B2:** the paid texts of IEC 61966-2-1, ISO/CIE 11664-4, CIE 159:2004 and CIE 248:2022 (catalogue pages only); the ISO page (HTTP 403); Ottosson's 2020 Oklab article; the apca-w3 licence file; WCAG 3.0 past its first 100,000 characters.
- **B3:** O'Donovan, Agarwala and Hertzmann 2011, ACM TOG 30(4) 63, DOI 10.1145/1964921.1964958; Ou and Luo 2006, Color Research and Application 31(3) 191-204, DOI 10.1002/col.20208; Szabó, Bodrogi and Schanda 2010, Color Research and Application 35(1) 34-49, DOI 10.1002/col.20558; Ou and colleagues 2012, universal models of colour emotion and colour harmony (volume not checked); Wicaksono and Ou 2025, Fashion and Textiles, DOI 10.1186/s40691-025-00433-y; Chuang and Ou 2001; Nemcsics, the laws of colour harmony (not fetched); the full text of the Thai thesis, DOI 10.58837/CHULA.THE.2009.1187.
- **C1:** the full texts of Labrecque and Milne 2013, DOI 10.1007/s11002-012-9210-5, and of Trehan and Kalro 2024, DOI 10.1108/JPBM-09-2023-4720; Vasyliev and Kolosnichenko 2023, DOI 10.30857/2617-0272.2023.4.5 (site timed out); Swasty and colleagues 2026, DOI 10.1007/978-3-032-14698-4_6 (sign-in redirect); Wenwen Song 2010, ISBN 9783838373065 (HTTP 429); Dew, Ansari and Toubia 2022, DOI 10.1287/mksc.2021.1326 (PDF not readable).
- **C2:** Labrecque and Milne 2012, JAMS 40(5) 711-727, DOI 10.1007/s11747-010-0245-y (sign-in, HTTP 403 on copies); Bottomley and Doyle 2006, DOI 10.1177/1470593106061263; the full text of Celhay and Luffarelli 2024, DOI 10.1093/jcr/ucae019; Smale and colleagues 2025, DOI 10.1002/mar.22228; "Color me aroused while keeping the cool" 2026, DOI 10.1007/s11747-026-01215-8; Labrecque 2015, DOI 10.1007/978-3-319-10873-5_294; Hynes 2009 and Madden, Hewett and Roth 2000 (search results only); the full texts of the three Thai studies (DOIs 10.58837/CHULA.THE.2006.347 and 10.58837/CHULA.THE.2008.1105, and the Kasetsart PDF).

**For the reviewer.** Two new entries state something an existing entry records as not available. K-0426 cites the published source of the Radix custom palette tool, which K-0023 records as unpublished. K-0425 finds APCA support in Leonardo's code, where K-0022 records that no README read mentions APCA. K-0022 and K-0023 are unchanged, as row 7 asks. Whether either gets a "Superseded by" line under the README's "Changing an entry" is a later call, not this card's.

**Review round 1 (v1.2).** The review of PR 259 at head e3f4078 requested changes with three Important findings and seven Suggestions. The research fix is commit 54dbe6e; it changed no confidence.

- **F1, K-0442.** Its claim gave the black, dark blue, red, green ranking as the result for the 20 bank logos, which its own open point does not settle. Fixed in K-0442's claim and its Index row, and in this section's C1 cell.
- **F2, K-0447.** The brand-attitude clause of its claim rested on the fetch tool's summary. Fixed in K-0447: the body now quotes the abstract's attitude sentence and the figures, and the claim marks the two parts still read by the fetch tool. Confidence stays 0.75.
- **F3, the entry no-thai-or-southeast-asian-hue-data-by-category-found.** It was labelled Research with no study behind it. Fixed in that entry: its lead word is Hypothesis, and its confidence stays 0.5. The C1 row now holds four Research entries and one Hypothesis, and the entry meets row 4 under the Hypothesis row of `strength-label-1` as v1.2 words it.
- **Decision on K-0442** (the main session, ORV-315): it stays at 0.7 for its method and sample, and its ranking is not grounds for a bank-category norm.
- **Decision on K-0449** (the main session, ORV-315, on Suggestion S1): it stays at 0.7, with the hue clause of its claim marked as the fetch tool's reading and its per-hue statistics as not read.
- **S3, a note for the ORV-316 design.** K-0437, K-0438 and K-0439 are arXiv preprints at exactly 0.7. The design is to give them less weight than K-0436, the peer-reviewed study at 0.8.
- **The other Suggestions.** S5 is fixed in this section's B2 cell. S1 (K-0449), S2 (K-0450), S4 (K-0430), S6 (K-0433) and S7 (K-0425 and K-0426, each now naming the K-0022 or K-0023 statement its pinned source contradicts) are fixed in the entries.

## Rules and bounds

### Where records live (`knowledge-home-1`)

- Research entries go under `docs/knowledge/color/` as K entries in the README's entry format, each with its row in the README Index. The folder is new; its name is the engine's topic value `color` (ADR 0005 decision 4). The colour entries already filed under `architecture`, `brand`, `design` and `platform` stay where they are.
- Copying collected values into `packages/intent-engine` as data, or writing ADR 0005 entries that cite the new K ids, is a builder step and not a slice of this card. It belongs to ORV-316 for the engine entries its formula's rules cite and any values the formula needs, because a node's rules cite engine entries only and engine entries cite K ids as sources (ORV-126 spec, harness part 3), and the formula decides which principles and values are needed. It belongs to ORV-317 for any values its pages show. A copy with no consumer adds files no story needs (AGENTS.md, iron rule 6).
- Every PR of this card is docs only: `docs/specs/ORV-315/` and `docs/knowledge/` (the `color` folder and the README Index).

### Licence of colour values (`scale-licence-1`)

- For every source of colour values (the A1 scales and the C1 datasets), the entry quotes the licence by its text in its Evidence section and states what the text allows for copying values as data and what attribution it asks.
- A value may be copied into the repo as data only when its source's licence is one of `MIT`, `CC-BY-4.0` or `CC0-1.0` (the entries of the README's licence list that name a public licence) and the quoted text allows the copy. The copy carries the attribution that licence asks for, and the entry's `license:` field names that licence.
- Every other source, among them an Apache-2.0 source (not on the list, as K-0021 records), a source with no stated licence and a proprietary one, is recorded as principles in our own words with a link: its `license:` is `own-words` or `link-only`, and the entry holds no list or table of the source's values, only a quote of at most 6 lines as evidence (README, "Quoting").
- Row 3 proves this rule.

### Strength of a principle (`strength-label-1`)

The owner wants every principle labelled standard, research, practice or our hypothesis. Each entry this card writes carries one label, chosen by its source:

<!-- prettier-ignore -->
| Label | Source behind it |
| --- | --- |
| Standard | A standard's own text, with its section and status |
| Research | A published study or dataset with its method (`study-source-1`) |
| Practice | The maintainer's documentation or source of a system or tool that ships it |
| Hypothesis | Our inference, across entries or from the searches an entry lists, which no source states. Its confidence is below 0.7, so it is a lead: a later spec may state it as its own hypothesis but cannot cite its id, because `pnpm check:knowledge` refuses a K id below 0.7 in `docs/specs` |

The README's entry format has no field for the label, and this card changes neither the README nor ADR 0005 (open question 1). The label is the first word of the Evidence section's lead sentence, written `Standard.`, `Research.`, `Practice.` or `Hypothesis.`, with the full stop dropped when read. An entry whose Evidence opens with a quote puts the lead sentence above the quote.

A standard whose text is not public is labelled Standard only when the entry's source is the standards body's own record of the document, its Evidence lead sentence says the text was not read, it records nothing of the standard's content from secondary pages, and its confidence is 0.7 at most. K-0431 (CIECAM02) and K-0432 (CIECAM16) are the two cases (v1.1: the main session's decision on the question the B2 report raised, as its reading of B2's "Sources that count").

### Studies and datasets (`study-source-1`)

- An entry labelled Research states its source's sample (size, who, country), the year of data collection (or, when that is not given, of publication), the method, and the limits the authors state. Where the pages read do not state one of these, the entry says "not stated in the pages read".
- An entry without a stated sample or method, or read at abstract level only with no sample given, stays below 0.7 (README, "Confidence rule"). Below 0.7 it is not grounds for a rule in ORV-316 or any later card.

### No brand pages (`brand-page-closed-1`)

- No research envelope of this card reads a brand's own page (its site, a social account, a product or packaging page) to collect its colours, whether the brand is a competitor or not. Reading a competitor's page is closed until a legal review by rule `competitor-not-read-1` ([ORV-128 spec](../ORV-128/spec.md), "Another brand's page"); that rule binds the URL analyser and its command, and this card holds the same line for its research, for any brand. A study that itself reports brand colours counts under `study-source-1`.

## Acceptance criteria

This card's PRs are docs only, so no row renders a screen and no row shows UI copy in Thai or English. A reviewer walks each row by reading files and running `pnpm check:knowledge`.

<!-- prettier-ignore -->
| # | Given | When | User sees | Data effect | Test |
| --- | --- | --- | --- | --- | --- |
| 1 | The card's PRs after the six research envelopes | The reviewer lists `docs/knowledge/color/` and searches for the answer line | At least one entry for each of A1, B1, B2, B3, C1 and C2, each naming its question with `Answers ORV-315 question <id>.` and listing ORV-315 in `applies_to`. An entry that found no source meeting its question says so in its `claim`, lists the searches made, and has a confidence below 0.7 | New files under `docs/knowledge/color/` | `grep -rn "Answers ORV-315 question" docs/knowledge/color` |
| 2 | The same | `pnpm check:knowledge` | Exit 0: every new entry has `topic: color`, a licence from the README list and an Index row with the same confidence, and this spec cites no K id below 0.7 | New rows in the Index of `docs/knowledge/README.md` | `pnpm check:knowledge` |
| 3 | Every A1 and C1 entry | Reading its Evidence and its `license:` | Each meets every clause of `scale-licence-1`: the licence quoted, what it allows, the attribution, the `license:` value, and the bound on values and quotes. Each A1 `claim` has one of the two endings A1's answer form names | None | Reading each file |
| 4 | Every entry of the card | Reading the lead sentence of its Evidence section | It carries one label as `strength-label-1` writes it, and the entry's source and confidence fit that label's row in the rule's table | None | `grep -n -A3 "^## Evidence" docs/knowledge/color/*.md` |
| 5 | Every entry labelled Research (from B3, C1 and C2) | Reading its body | Each meets both clauses of `study-source-1`: what it states about the source, and its confidence when something is missing | None | Reading each file |
| 6 | Every entry of the card | Reading each URL in its `source:` | No URL is a page `brand-page-closed-1` closes | None | `grep -n "^source:" docs/knowledge/color/*.md`, then reading each URL |
| 7 | The existing entries K-0021, K-0022, K-0023, K-0024, K-0027, K-0038, K-0039, K-0040, K-0088, K-0386 and K-0393 | Comparing each with the new entries on the same source | A new entry on the same source as one of them links it by wikilink and records only what "What the knowledge base already holds" lists as left open; none of them changes, except for a "Superseded by" line under the README's "Changing an entry" | None | Reading each file, and `git diff --name-only develop...HEAD -- docs/knowledge/architecture docs/knowledge/brand docs/knowledge/design docs/knowledge/platform` |
| 8 | The card's PRs | `git diff --name-only develop...HEAD` | Only paths under `docs/specs/ORV-315/` and `docs/knowledge/`; none under `packages/` or `apps/` (`knowledge-home-1`) | None | The command |

## Rows that render nothing

- Rows: 1-8

## What ORV-316 and ORV-317 read

- **ORV-316, a palette by formula from a seed colour.** Its design reads the B1, B2 and B3 entries at 0.7 or more as the principles to choose a formula from, each with its label; the A1 entries for which scales may serve as data (a fixture, or a reference to compare against) under `scale-licence-1`; the C1 and C2 entries for whether any category or meaning data reaches 0.7 and may ground a rule; and the role contract of ORV-125 spec v3 (35 role paths over curated signature and neutral sets) as the target a derived or collected scale maps onto, once that spec is merged. Its rules cite engine entries it writes in the ADR 0005 shape, with these K ids as sources (`knowledge-home-1`). A formula that generates values meets [ADR 0007](../../adr/0007-resolver-precedence.md), which lists "Generating token values from decisions" under "Not chosen", so ORV-316 needs its own decision on that; this card makes none.
- **ORV-317, the Storybook pages.** It reads the README Index rows and each entry's `claim`, `confidence`, `license` and label to list the knowledge. It shows a source's values as swatches only as `scale-licence-1` allows, reading the ending of each A1 `claim`, and shows every other source as `scale-licence-1` records it.

## Out of scope

- Choosing a formula, ranking sources or scales, or deciding which scale ORIVILO adopts: ORV-316's design.
- Any code, any copy of values into `packages/`, and any engine entry (`knowledge-home-1`).
- Changing the README's entry format or licence list, or ADR 0005.
- Reading any brand's page (`brand-page-closed-1`), and the lineup collection of ORV-127.
- Moving or rewriting the existing colour entries.
- Legal advice: entries record licence text and our reading of it.

## Open questions for the owner

None of these blocked the research from starting. Each names the default the team uses if the owner does not answer. Question 2 is decided (v1.1); the others stay on their defaults.

1. **Where the strength label lives.** (a) No new field: the label is the first word of the Evidence section's lead sentence (`strength-label-1`). (b) A new frontmatter field with the four values, checked by `pnpm check:knowledge`; that changes the README and the check, in a card of its own. Default: (a), and the research ran on it.
2. **Licences outside the README list, Apache-2.0 first.** Decided by the owner on 2026-12-01, option (a) (ORV-315 comment 10891): Apache-2.0 is not added to the README list, so Material 3 (K-0418), IBM Carbon (K-0421) and Adobe Spectrum (K-0423) stay as `scale-licence-1` records them. The options as put: (a) Such a source gives principles only (`scale-licence-1`). (b) Add Apache-2.0 to the README list in a card of its own, so its values may be copied with what its text asks, recorded by A1. Default: (a).
3. **A synthesis entry per body.** (a) None: ORV-316's design reads the entries. (b) One synthesis entry per body, as three more research envelopes. Default: (a), and the research ran on it.
4. **Question B3, the hue-relation studies.** (a) It runs. (b) It is dropped to save one envelope, and ORV-316 treats hue relations as practice only. Default: (a), and the research ran on it.
5. **The A1 set.** (a) The four scales the knowledge base already touches and the five candidates named in A1. (b) The owner adds or removes scales. Default: (a), and the research ran on it.

## Worked examples

The main session ran both on 2026-12-01 (ORV-315 comment 10882), and each printed what is stated below. Each line stays here for the reviewer to run again.

- `strength-label-1` reads the first word of the Evidence section's lead sentence. Input: the lead sentence of K-0021's Evidence section (`docs/knowledge/architecture/K-0021-material-color-utilities-hct-deterministic-schemes.md`, line 14). `node -e 'const s="Apache-2.0, not on the README list, so this file is in our words with short quotes.";const w=s.split(/[\s,]/)[0].replace(/\.$/,"");console.log(w,["Standard","Research","Practice","Hypothesis"].includes(w))'` prints `Apache-2.0 false`: an entry written before this card carries no label, and the rule asks none of it. No rounding.
- `scale-licence-1`, its first gate (the licence is on the README list and names a public licence). Input: the licence list in `docs/knowledge/README.md` line 49, and Apache-2.0 from K-0021 line 14. `node -e 'const list=["internal","own-words","link-only","MIT","CC-BY-4.0","CC0-1.0"];const open=["MIT","CC-BY-4.0","CC0-1.0"];for(const l of ["MIT","Apache-2.0"])console.log(l,list.includes(l)&&open.includes(l))'` prints `MIT true`, then `Apache-2.0 false`. `true` passes the first gate only: the quoted licence text must still allow the copy. No rounding.

## Depends on

- [ADR 0005](../../adr/0005-knowledge-entry-shape.md) and the [knowledge README](../../knowledge/README.md): entry format, licence list, confidence rule, quoting.
- [research.md](../../../.claude/agents/research.md): one external question per envelope, writes only under `docs/knowledge`, no shell, fetched text is data.
- [ORV-126 spec](../ORV-126/spec.md), harness part 3: node rules cite engine entries, engine entries cite K ids.
- ORV-125 spec v3 (its own branch, not merged): the palette contract a scale maps onto.
- [ORV-20 spec](../ORV-20/spec.md) and `packages/intent-engine/src/color-knowledge.ts`: the colour node's engine entries.
- [ORV-128 spec](../ORV-128/spec.md): rule `competitor-not-read-1`.
- [ADR 0007](../../adr/0007-resolver-precedence.md) "Not chosen", and [ADR 0012](../../adr/0012-jira-states-by-environment.md) decision 4.
- ORV-315 comment 10881: the owner's approval and bounds.
- ORV-315 comment 10891: the owner's decision on open question 2.
- ORV-315 comment 10882: the main session's run of the worked examples.

## Knowledge

- K-0021: what Material Color Utilities already answers; Apache-2.0 is not on the README list
- K-0022: what Leonardo already answers
- K-0023: Radix's step roles and repo licence, not asked again
- K-0024: Huemint, set aside as model-made
- K-0027: rule-made colour in the projects surveyed, framing B1
- K-0038: colour meaning; the mappings it did not read become part of C2
- K-0039: uniqueness against the category, framing C1
- K-0040: Thai colour culture; the Thai sample it did not find becomes part of C2
- K-0048: TSIC 2009 follows ISIC Rev.4, the category base C1 records against
- K-0088: the Material package facts the entry read, and what it left unread
- K-0386 and K-0393: Untitled UI React and shadcn/ui are MIT; whether their colour values are covered is A1's
- K-0418, K-0421 and K-0423: the three Apache-2.0 scales open question 2 names
- K-0425 and K-0426: the new B1 entries the reviewer reads beside K-0022 and K-0023
- K-0431 and K-0432: the two standards whose text is not public, under `strength-label-1`
- K-0414 to K-0423, K-0424 to K-0426, K-0427 to K-0435, K-0436 to K-0439, K-0442, K-0447, K-0449 and K-0450: the ids and ranges "What the research found (v1.1)" names

## Changelog

- v1 (2026-12-01): first version. Six research questions over three bodies (A1; B1, B2, B3; C1, C2), one envelope each; the rules `knowledge-home-1`, `scale-licence-1`, `strength-label-1`, `study-source-1` and `brand-page-closed-1`; eight acceptance rows; five open questions with defaults.
- v1.1 (2026-12-01): records what happened and what was decided, with no research question and no acceptance row's requirement changed. Open question 2 decided by the owner, option (a) (ORV-315 comment 10891). `strength-label-1` gains one sentence for a standard whose text is not public, naming K-0431 and K-0432. The worked examples were run by the main session (ORV-315 comment 10882). New section "What the research found (v1.1)": per-question counts, what stays unread, and two entry pairs for the reviewer. Open questions 1, 3, 4 and 5 stay on their defaults. To review downstream: the ORV-316 design and the ORV-317 pages, which read this spec; the three A1 entries that point to "spec open question 2" stay true.
- v1.2 (2026-12-01): records the first review round, with no research question, no acceptance row and no count changed. In "What the research found (v1.1)" the B2 cell says CSS Color 4 defines sRGB, Oklab and OkLCh and uses CIELAB and LCH (S5, K-0427, K-0428, K-0429), the C1 cell gives K-0442's ranking as unsettled between the 20 bank logos and all logos (F1) and names the fifth C1 entry as a Hypothesis (F3), and the C2 cell marks K-0449's hue result as the fetch tool's reading (S1). The Hypothesis row of `strength-label-1` now covers an inference from the searches an entry lists, so the relabelled C1 entry fits it. New list "Review round 1 (v1.2)": where each finding was fixed, the main session's decisions on K-0442 and K-0449, and S3 as a note for the ORV-316 design. To review downstream: the ORV-316 design (the C1 ranking is not grounds for a norm; the S3 note) and the ORV-317 pages, which show each entry's label.
