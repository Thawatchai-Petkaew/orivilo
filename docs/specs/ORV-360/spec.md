---
issue: ORV-360
lane: M
version: 1
---

# ORV-360: the shortest MVP and the ranked fix list

## Acceptance criteria

These rows cover this docs story only. Each slice has its own rows below, lettered A to F, and they move to that slice's card.

| #   | Given                          | When                                                       | User sees                                                                                             | Data effect |
| --- | ------------------------------ | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ----------- |
| 1   | This file                      | The owner reads "The shortest MVP"                         | One paragraph that says who, what they do, what they leave with, and what is not real                 | None        |
| 2   | `walk.md` with W1 to W23       | A reader looks up each number in "Where each finding goes" | Each of the 23 numbers once, with a slice, a later item, or both                                      | None        |
| 3   | "The ranked slices"            | A reader counts them                                       | Six slices, A to F, in build order                                                                    | None        |
| 4   | Any one slice                  | The main session turns it into a card                      | Findings, result for the person, rows, flags, lane, paid AI calls, dependency, files, card it extends | None        |
| 5   | "What can run in parallel"     | The main session plans worktrees                           | Which slices share no file, and the shared files that force the order of the others                   | None        |
| 6   | "After the MVP"                | The owner reads it                                         | Each waiting item with one reason                                                                     | None        |
| 7   | "Open questions for the owner" | The owner answers                                          | At most three questions, each with options, impact and a default                                      | None        |

## Rows that render nothing

- Rows: 1-7

## Why

The walk of 2026-12-23 (`walk.md`) showed that the path can be finished but does not give a usable brand. The person writes the creative parts alone, gets one colour that does not fit, and ends on a text page with no colour value and no way to take anything away. The owner wants the MVP as fast as possible, function before looks. This spec picks the shortest list of work that closes the gap and says what waits.

## The shortest MVP

A business owner with no design knowledge signs in, answers one form, and then mostly chooses: AI drafts the positioning, the personality, the core idea, the colours and the logo from their own words, and they pick or edit each one. They leave with a brand they can use the same day: a name, a positioning line, a core idea, a personality in plain words, a small colour palette with hex values, typefaces shown in their own letters, one logo picture in the brand's colour that they can download, and a guidebook of all of it that they can print or save as a PDF. Nobody helps them, and no step needs a colour code or a design word. The logo is an AI draft picture, not a vector file; nothing is checked for trademarks or tested with people; the typefaces are the same for every brand. The screen says each of these once, in plain words.

## Story

As a business owner with no design background, I want to answer a form and choose from drafts, so that I leave with a brand I can put on my shop, my page and my packaging.

## What the code says today

Read on this branch (`eaa805b`) on 2026-12-23. Nothing was run.

| Finding    | Result                                                                                                                                                                                                                          | Source                                                                                                   |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| W2, W3, W4 | Holds. Only positioning has a `draft` control; the core idea has `writeOwn` and `skip`, the name has `give`, the personality has `describe` and `skip`                                                                          | `packages/intent-engine/src/business/view.ts:117`, `:221`, `:235`, `:249`                                |
| W5         | Holds, and goes further. Boldness 3 of 5 is the value 50, and the deep band is "at most 54", so points 1 to 3 give magenta. Green and blue are also in the feedback families, so a green chosen by hand fails one of its checks | `packages/intent-engine/src/color-rules.ts:49`, `packages/intent-engine/src/color-palette.ts:481`        |
| W6         | **Corrected.** A hex code is not the only way: each row also has "อ่านสีจากภาพ", which measures a picture. The step still needs at least one competitor with a colour, has no skip, and the board stays on it                   | `packages/design-system/src/examples/color-view.tsx:884`, `next-step.ts:170`                             |
| W7         | **Corrected in part.** The next-step bar never offers the logo again after a pick. The logo step itself does say "ตอนนี้ตัดสินสีแล้ว วาดภาพร่างใหม่อีกสี่แบบเพื่อดูในสีของแบรนด์", but only to a person who reopens it          | `packages/design-system/src/examples/logo-mark-view.tsx:535`, `next-step.ts:144`                         |
| W9         | Holds. The view has `roles` with hex values; `colorItem` copies the decisions and not the roles                                                                                                                                 | `packages/intent-engine/src/business/guidebook.ts:454`                                                   |
| W10        | Holds. No print style, `window.print` or `download` exists in `apps/` or `packages/`. The picked draft already has a same-origin address behind the sign-in check                                                               | `apps/web/app/business/data.ts:41`                                                                       |
| W11        | Holds. A business step with an answer is `proposed`, and no control changes it. The guidebook copies the state only                                                                                                             | `packages/intent-engine/src/business/place.ts:144`, `guidebook.ts:522`                                   |
| W13        | Holds. `logo-vector` has a pinned model and no caller                                                                                                                                                                           | `packages/intent-engine/src/openrouter.ts:16`                                                            |
| W18        | Holds. `projectName` and `idea` are both required; the intro says only the first question is                                                                                                                                    | `packages/intent-engine/src/business/intake.ts:20`, `packages/design-system/src/i18n/messages/th.ts:678` |
| W20, W21   | Holds                                                                                                                                                                                                                           | `apps/web/app/page.tsx:63`, `apps/web/app/ShellHeader.tsx:19`                                            |
| W23        | Holds, and narrows. The board shows a notice when AI did **not** read. The walk saw none, so either the read worked and nothing says so, or its record was not saved. Which one is not known                                    | `packages/design-system/src/examples/business-board.tsx:253`                                             |

Two notes on the walk: the brand evidence report is at `/read`, not `/reports`; and one business uses up to 6 model requests today (one read, one positioning draft, four logo pictures).

## The ranked slices

The order is the build order. Rank follows two things: how much of "a brand they can use" the slice delivers, and what it unblocks.

### A. A guidebook you can take away

- **Closes:** W9, W10 (print and logo download), W11, W12, W13 (as a picture, question 1), W8 (type shown in its own letters), W16 (guidebook part).
- **After it the person can:** see the colours with values, read a sample in each typeface, download the logo picture, and print the guidebook or save it as a PDF.
- **Why first:** the data already exists, it adds no AI call, and it helps brands already on staging.
- **Lane and flags:** L. Asset licensing: a logo picture leaves the product. Needs an addition to ADR 0018, whose decision says a chosen draft is never the delivered logo file.
- **Paid AI calls per brand:** none.
- **Depends on:** question 1 for the download row only. Default lets it start now.
- **Card:** extends ORV-311 (guidebook visual specimens). Check ORV-305 (guidebook follow-ups) for overlap before the card is written.
- **Simulated or limited:** the guidebook is put together by rules. The PDF is the browser's own print, not a file we make.

| Row | Given                           | When                                                                  | User sees                                                                                                                                                                                       | Data effect                                                          |
| --- | ------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| A1  | A brand with a decided colour   | The guidebook opens                                                   | A swatch and its hex value, light and dark, for the signature, the text colour on it, and the page background                                                                                   | None; read from the view's roles                                     |
| A2  | Decided typefaces               | The guidebook opens                                                   | Each name set in its own typeface, with "กขค อักษรของแบรนด์ Aa 123" as the sample                                                                                                               | None                                                                 |
| A3  | A picked logo draft             | The person presses "ดาวน์โหลดภาพโลโก้" / "Download the logo picture"  | A picture file is saved. Beside the button: "ภาพร่างจาก AI ยังไม่ใช่ไฟล์เวกเตอร์ และยังไม่ได้ตรวจเครื่องหมายการค้า" / "An AI draft picture, not a vector file, and not checked for trademarks." | One read through the existing draft route, which checks access again |
| A4  | Any opened guidebook            | The person presses "พิมพ์หรือบันทึกเป็น PDF" / "Print or save as PDF" | The browser's print window, with swatches and logo on the pages and no header, button or link                                                                                                   | None                                                                 |
| A5  | Business answers were given     | The guidebook opens                                                   | The person's own words under each business step, not "ยังไม่ได้ยืนยัน". A step with no answer reads "ยังไม่มีข้อมูล" / "Nothing given yet"                                                      | Only the person's answers go to the page; no AI reading does         |
| A6  | Any guidebook                   | The person reads to the end                                           | One line in place of the eight entries: "ฉบับร่างนี้ยังไม่ได้ตรวจเครื่องหมายการค้า และยังไม่ได้ทดสอบกับผู้คน" / "This draft is not checked for trademarks and not tested with people."          | None                                                                 |
| A7  | Any guidebook                   | The person looks for internal text                                    | Labels follow `plain-label-1`                                                                                                                                                                   | None                                                                 |
| A8  | No colour, typeface or logo yet | The guidebook opens                                                   | The open item keeps its question; no empty swatch, no download button                                                                                                                           | None                                                                 |

### B. AI drafts the personality, the name start and the core idea

- **Closes:** W1, W2, W3, W4, W23.
- **After it the person can:** go from positioning to core idea by choosing and editing, with no blank page.
- **Lane and flags:** L. Data access (new stored draft and entry kinds, a migration) and a new AI job (an addition to ADR 0009, an evaluation set, a security review).
- **Paid AI calls per brand:** one more text call (`brand-draft-1`).
- **Depends on:** nothing in the product. Built after A because both change `guidebook.ts`. Its evaluation run waits on question 3.
- **Card:** a new one. No listed backlog card covers it.
- **Size:** more than one small PR. Split down the path, not by layer: first the core idea from call to screen, then personality and name on the same stored draft.

| Row | Given                                       | When                                                                    | User sees                                                                                                             | Data effect                                            |
| --- | ------------------------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| B1  | Positioning is agreed                       | The person presses "ให้ AI ช่วยร่าง" / "Draft it for me" on personality | Three words, one feeling to avoid, and the five scales already set, all editable                                      | One `brand-draft` call, one stored draft               |
| B2  | The scales are set, by AI or by hand        | The person looks at them                                                | Plain words by `axis-words-1`, not "ระดับ 3 จาก 5"                                                                    | The stored values stay 0 to 100, as today              |
| B3  | A stored draft                              | The core idea step opens                                                | Three core ideas to pick or edit, each with the person's words it rests on, and "เขียนเอง" / "Write my own"           | The pick is copied on the server from the stored draft |
| B4  | No name yet                                 | The name step opens                                                     | The field already holds a name by `name-start-1`, with "ใช้ชื่อนี้" ready to press                                    | Nothing is stored until the press                      |
| B5  | A core idea from a draft was picked         | The board and guidebook show it                                         | "AI ร่าง คุณเป็นคนเลือก" / "Drafted by AI, chosen by you"                                                             | The entry records that it came from the draft          |
| B6  | The call fails, times out, or meets a limit | The person waits for a draft                                            | "ร่างให้ไม่ได้ในตอนนี้ เขียนเองได้เลย" / "We could not draft this now. You can write your own." The fields still work | No draft stored, no second model tried                 |
| B7  | The AI read of the form worked              | The board opens                                                         | "AI อ่านคำตอบของคุณแล้ว ดูสิ่งที่อ่านได้ในแต่ละการ์ด" / "AI has read your answers. Open a card to see what it read."  | None; read from the saved record                       |
| B8  | An answer holds text that gives AI an order | A draft is made                                                         | A normal draft or the B6 line, never the order carried out                                                            | The evaluation set holds such cases                    |

### C. Colours that fit the brand, with a choice

- **Closes:** W5, W6.
- **After it the person can:** choose one of three colours with reasons taken from their own brand, and know no colour code.
- **Lane and flags:** L. Resolver logic and data access. ADR 0022 says a change that reads more than personality needs its own ADR, so one is written first.
- **Paid AI calls per brand:** one more text call.
- **Depends on:** question 2, and question 3 for its evaluation run. Uses the core idea when there is one, so it reads best after B, and it shares files with B.
- **Card:** a new one, linked to ORV-316 (palette by formula). C gives a small brand palette; the full palette for product screens stays in ORV-316.

| Row | Given                               | When                                                   | User sees                                                                                                                                | Data effect                                                         |
| --- | ----------------------------------- | ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| C1  | Personality is given                | The person presses "ให้ AI เสนอสี" / "Suggest colours" | Three large swatches, each with a name, a hex value and one reason that quotes the person's words. Each offer meets `colour-offer-1`     | One `color-draft` call, one stored draft                            |
| C2  | Three offers                        | The person presses "ใช้สีนี้" / "Use this colour"      | The small palette: signature, text on it, greys and background                                                                           | The picked hex is stored with its draft                             |
| C3  | No competitor colour was given      | The step opens and is finished                         | Nothing blocks. "เทียบกับสีคู่แข่ง (ไม่บังคับ)" / "Compare with competitors' colours (optional)" opens the editor of today               | The crowding check reads "not run", as it does today with no lineup |
| C4  | The person has a colour already     | They give their own                                    | It takes the same place as a picked offer                                                                                                | Stored as the brand's signature                                     |
| C5  | A green or blue is offered or given | The person looks at it                                 | "สีนี้ใกล้กับสีแจ้งสถานะในแอป ถ้าจะทำแอปควรแยกให้ต่างกัน" / "This is close to status colours in apps. Keep them apart if you build one." | A caution, not a refusal                                            |
| C6  | The call fails or meets a limit     | The person waits                                       | The B6 line, and the own-colour field still works                                                                                        | No draft stored                                                     |
| C7  | A brand saved before this slice     | It opens                                               | The colour it had                                                                                                                        | No row is changed                                                   |

### D. The logo in the brand's colour

- **Closes:** W7, W14.
- **After it the person can:** decide colour first, get four logo drafts in that colour in the first round, and look at each one large.
- **Lane and flags:** L. Asset licensing, and the image prompt changes. The prompt has fixed lines for three colour families, so a free colour needs prompt version `logo-image-2` and a new evaluation run.
- **Paid AI calls per brand:** none added. It removes the reason for a second round of four pictures.
- **Depends on:** C, for the picked colour. Question 3 for the run.
- **Card:** a new one. ORV-343 (logo craft) improves the drawing later and is not needed here.

| Row | Given                                                | When                           | User sees                                                                                                                                    | Data effect                                                      |
| --- | ---------------------------------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| D1  | Logo type is answered, colour is not                 | The next-step bar moves on     | Colour, then typography, then the logo                                                                                                       | The path order changes; nothing is stored                        |
| D2  | Colour is picked                                     | The person draws four drafts   | Drafts in the brand's colour, and the line "ใช้สีเดียว คือดำบนขาว" does not appear                                                           | The round records the hex it was drawn with                      |
| D3  | Drafts on screen                                     | The person presses one picture | It opens at the largest size that fits the screen; Escape closes it and focus returns                                                        | None                                                             |
| D4  | A black and white draft was picked before the colour | The board opens                | The bar offers "วาดโลโก้ในสีของแบรนด์" / "Draw the logo in your colour". It can be dismissed, and the old pick stays until a new one is made | None until the person draws; the cost line shows first, as today |

### E. A front door that leads to the brand

- **Closes:** W20, W21.
- **After it the person can:** start a brand from the first screen, and come back to it from the header.
- **Lane and flags:** S, none. No session or data is read on the home page; the form page already checks sign-in.
- **Paid AI calls per brand:** none.
- **Depends on:** nothing.
- **Card:** a new one. The look of the home page stays with the screen pass (ORV-347).

| Row | Given                    | When                                                                        | User sees                                                                                                                                                                   | Data effect |
| --- | ------------------------ | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| E1  | Anyone at `/`            | The page opens                                                              | One primary button "เริ่มสร้างแบรนด์" / "Start your brand" to `/business/new`, a link "ธุรกิจของคุณ" / "Your businesses" to `/business`, and the link to the website report | None        |
| E2  | Anyone at `/`            | They read the page                                                          | No story number, no status list, no Jira link                                                                                                                               | None        |
| E3  | Any page with the header | The person presses "แบรนด์ของคุณ" / "Your brands", which replaces "สตูดิโอ" | The list at `/business`                                                                                                                                                     | None        |
| E4  | A signed-out person      | They press the primary button                                               | The form page's sign-in line, as today                                                                                                                                      | None        |

### F. Plain words and a clear wait

- **Closes:** W15, W16 (the board part), W18.
- **After it the person can:** read every step without internal text, know how long a wait takes, and answer the form from examples.
- **Lane and flags:** M, none.
- **Paid AI calls per brand:** none.
- **Depends on:** A to D, because it edits the views they change.
- **Card:** a new one. ORV-356 (board polish) keeps the looks.

| Row | Given                      | When                           | User sees                                                                                                                                                                                               | Data effect                                  |
| --- | -------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| F1  | Any step on the board      | It opens                       | Labels follow `plain-label-1`                                                                                                                                                                           | None                                         |
| F2  | Logos are being drawn      | The person waits               | "กำลังวาดโลโก้สี่แบบ ปกติราวครึ่งนาที" / "Drawing four logos. This usually takes about half a minute." where the drafts will appear                                                                     | None                                         |
| F3  | A text draft is being made | The person waits               | "กำลังร่างจากคำตอบของคุณ ปกติราวสิบวินาที" / "Drafting from your answers. This usually takes about ten seconds."                                                                                        | None                                         |
| F4  | The form is being saved    | The person waits               | "กำลังบันทึก และให้ AI อ่านคำตอบ" / "Saving, and AI is reading your answers" beside the button                                                                                                          | None                                         |
| F5  | The form is open           | The person reads the intro     | "ตอบแค่สองข้อก็เริ่มได้: ชื่อโปรเจกต์ และสิ่งที่คุณขาย ยิ่งตอบมาก ร่างที่ได้ยิ่งตรง" / "Two answers are enough to start: a project name and what you sell. The more you answer, the closer the drafts." | None                                         |
| F6  | The form is open           | The person looks at a question | One example under each question in the table below                                                                                                                                                      | None; an example is never saved as an answer |

| Question                 | Thai example                                     | English example                                                          |
| ------------------------ | ------------------------------------------------ | ------------------------------------------------------------------------ |
| What you sell            | เช่น กาแฟคั่วเองส่งถึงบ้าน สำหรับคนทำงานที่ชงเอง | For example: home-roasted coffee, delivered to people who brew their own |
| Kind of business         | เช่น ร้านอาหาร คลินิก ร้านออนไลน์                | For example: restaurant, clinic, online shop                             |
| One customer             | เช่น คุณแม่ลูกเล็กที่สั่งทุกสัปดาห์              | For example: a mother of young children who orders each week             |
| Their problem            | เช่น ไม่มีเวลาไปซื้อเอง                          | For example: no time to go and buy it                                    |
| What they choose instead | เช่น ร้านในห้าง หรือทำเอง                        | For example: a shop in the mall, or doing it themselves                  |
| What only you give       | เช่น คั่วใหม่ทุกวันจันทร์                        | For example: roasted fresh every Monday                                  |

## Where each finding goes

| Finding | Slice | Part left for later            |
| ------- | ----- | ------------------------------ |
| W1      | B     |                                |
| W2      | B     |                                |
| W3      | B     | AI name ideas                  |
| W4      | B     |                                |
| W5      | C     |                                |
| W6      | C     |                                |
| W7      | D     |                                |
| W8      | A     | Typefaces that differ by brand |
| W9      | A     |                                |
| W10     | A     | Share link                     |
| W11     | A     |                                |
| W12     | A     |                                |
| W13     | A     | Vector logo file               |
| W14     | D     |                                |
| W15     | F     |                                |
| W16     | A, F  |                                |
| W17     |       | All of it                      |
| W18     | F     |                                |
| W19     |       | All of it                      |
| W20     | E     |                                |
| W21     | E     |                                |
| W22     |       | All of it                      |
| W23     | B     |                                |

## What can run in parallel

- **E runs beside any other slice.** Its files are `apps/web/app/page.tsx`, `apps/web/app/ShellHeader.tsx`, `apps/web/i18n/messages.ts` and their tests. No other slice needs them.
- **A, B, C, D and F run one after another, in that order.** Each edits the two string files `packages/design-system/src/i18n/messages/th.ts` and `en.ts`, so no two of them are free of shared files. B and C also share `openrouter.ts`, `foundation.ts`, `view.ts` and the database schema; A, B and C share `guidebook.ts`; C and D share `next-step.ts`; D and F share `logo-mark-view.tsx`.
- **What can overlap without a file clash:** the ADRs, the made-up evaluation cases and the design of B, C and D can be written while A is built.

| Slice | Paid text calls added | Pictures added | Waits for      |
| ----- | --------------------- | -------------- | -------------- |
| A     | 0                     | 0              | Nothing        |
| E     | 0                     | 0              | Nothing        |
| B     | 1                     | 0              | A (files)      |
| C     | 1                     | 0              | B (files)      |
| D     | 0                     | 0              | C (the colour) |
| F     | 0                     | 0              | D (files)      |

After the MVP one brand uses up to 8 model requests: four text calls and four pictures. The cost estimate is example X1 below. The new calls count in the `ai-read` limit and in the one spend cap, both unchanged.

## Rules and bounds

### plain-label-1

Each AI draft and each rule result keeps one short label that says who made it: "AI ร่าง คุณเป็นคนเลือก" / "Drafted by AI, chosen by you", "AI ร่าง" / "Drafted by AI" before a choice, or "คำนวณด้วยกฎ ไม่ได้ใช้ AI" / "Worked out by rules, not by AI". Rule ids, model ids and "not a tested method" notes move into one closed part named "ที่มา" / "Where this came from", per card on the board and once at the end of the guidebook. They are moved, not deleted: ADR 0009 asks that a logo be labelled with the model that made it. The full trademark and ownership text for logo drafts shows once above the drafts, not under each.

### axis-words-1

A personality point reads as words from the scale's two ends. Points 1 and 5 give the end's own word. Points 2 and 4 put "ค่อนไปทาง" / "Leans towards" before it. Point 3 reads "อยู่กลางระหว่าง {low} กับ {high}" / "Between {low} and {high}".

### name-start-1

The name field opens with the project name from the form when it fits the working name's bound (`WORKING_NAME_MAX`), and empty when it does not. It is the person's own text, so it carries no AI label.

### brand-draft-1

One text call makes the personality, and the three core ideas, from the form answers and the agreed positioning, and stores them once for that set of answers. It follows `positioning-draft`: an Anthropic model through OpenRouter with zero data retention, a strict answer form, quotes checked against the person's words, no retry and no other model. A draft is a proposal and never a value until the person picks or edits it.

### colour-offer-1

AI proposes; code decides what may be shown. An offer shows only when it passes the `text` check and the light `page` check of `own-colour-checks-1` (ORV-314), and no two offers are in the same colour family. A failed offer is dropped, not repaired. With fewer than two left, the person sees the B6 line. The `feedback` check becomes a caution here, because this palette is for a brand and not for the status colours of an app. Greys and background still come from the rules of today. The full set of 35 product roles is not built from the picked colour, and the screen does not claim it is.

### Bounds that hold for each slice

- Text in Thai and English together, from the string files. No middle dot and no long dash.
- Nothing claims a trademark check, a vector file, a test with people or a chosen-for-you typeface.
- The person can always write their own or go on when AI fails.
- Evaluation runs cost money. The owner confirms the count and the cost before each one (question 3).

## After the MVP

| Item                                 | From | Why it waits                                                                                                              |
| ------------------------------------ | ---- | ------------------------------------------------------------------------------------------------------------------------- |
| A vector logo file                   | W13  | Needs a new AI job, a safe SVG cleaner and an evaluation set; a picture serves a page, a sign mock and a print test first |
| A share link                         | W10  | Opens private data to people with no account, so it needs its own security design; a PDF can be sent today                |
| Typefaces that differ by brand       | W8   | Needs licensed families and a rule we can defend; one readable set works for each brand now                               |
| AI name ideas                        | W3   | The person usually has a name, and a suggested name with no trademark check can mislead                                   |
| Shorter positioning options          | W19  | They can be edited today; a prompt change needs its evaluation set recorded again                                         |
| Wide-screen step layout              | W17  | Looks only; belongs to the screen pass                                                                                    |
| Where the board opens                | W22  | Severity C; belongs to ORV-356                                                                                            |
| The full palette for product screens | W5   | Serves an app, not a first brand; ORV-316                                                                                 |
| Better logo drawing                  | none | The walk found a usable draft already; ORV-343                                                                            |
| The mood answer in Thai              | none | It is not on the path that was walked; ORV-310                                                                            |
| Brand voice and mood board           | none | No code exists, and a first brand is usable without them                                                                  |

## Open questions for the owner

1. **What logo does the MVP hand over?**
   - (a) The picked AI picture, downloadable and labelled as a draft. Fastest. It does not scale to a large sign and has a white background.
   - (b) Wait for a vector file. A real logo file, but it adds a slice and a paid evaluation before anyone gets a logo.
   - (c) No download. Nothing to decide, but W13 stays open.
   - **Default: (a).** It changes one line of ADR 0018 by an addition.
2. **How does a brand get its colour?**
   - (a) AI proposes three colours from the person's own words, and code checks them. Fits each brand; adds one text call and one ADR. Green and blue are allowed, with a caution.
   - (b) Rules pick three from a fixed list we choose. No AI cost, but we have no tested rule that ties a business to a colour.
   - (c) Keep today's three families and let the person pick one. Smallest, but a calm tea brand still cannot have a soft green.
   - **Default: (a).**
3. **May we run the paid evaluations for B, C and D?** Two text sets of 18 calls and one set of 16 pictures, about US$1.21 in all and about US$2.65 at the worst text price (example X3 below, an estimate).
   - (a) Yes, all three now, up to US$3.
   - (b) Ask before each one. Same cost, up to three more waits for you.
   - (c) Ship with no set. Breaks ADR 0009, which asks for a set before a job ships.
   - **Default: (a).** Until you answer, A and E go ahead, and B and C are built up to the run.

## Worked examples

Not run: this task had no shell. Each line states the output the spec expects.

X1. One logo round in millionths of a US dollar, then the brands one workspace can make in a month under the US$5 cap, typical and worst. Inputs: 4 requests, 1,780 tokens, price 30 (`openrouter.ts:30`); a read 11,000 and a draft 10,000, or 50,000 each at worst (ADR 0009, inferred there, not measured; the two new calls are assumed equal to `positioning-draft`). Rounded down. Expected `213600 19 12`.

```bash
node -e 'const l=4*1780*30;console.log(l,Math.floor(5e6/(l+11000+3*10000)),Math.floor(5e6/(l+4*50000)))'
```

X2. Contrast as `colour-offer-1` reads it: the green `#5E7A0C` against white and against the warm background `#F6F3EE` (`color-palette.ts:92`, `:108`), two decimals. Expected `4.92 4.45`.

```bash
node -e 'const L=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(c=>c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4).reduce((s,c,i)=>s+c*[0.2126,0.7152,0.0722][i],0);const r=(a,b)=>{const [x,y]=[L(a),L(b)].sort((p,q)=>q-p);return((x+0.05)/(y+0.05)).toFixed(2)};console.log(r("#5E7A0C","#FFFFFF"),r("#5E7A0C","#F6F3EE"))'
```

X3. The evaluation runs of question 3 in US dollars, typical and worst: 36 text calls and 16 pictures at 53,378 each, the highest cost of one picture in the last run (`openrouter.ts:38`). Two decimals. Expected `1.21 2.65`.

```bash
node -e 'const p=16*53378;console.log(((36*10000+p)/1e6).toFixed(2),((36*50000+p)/1e6).toFixed(2))'
```

X4. `axis-words-1` on the scale from "เรียบนิ่ง" to "โดดเด่น" (`th.ts:775`), points 1 to 5. Expected `เรียบนิ่ง | ค่อนไปทาง เรียบนิ่ง | อยู่กลางระหว่าง เรียบนิ่ง กับ โดดเด่น | ค่อนไปทาง โดดเด่น | โดดเด่น`.

```bash
node -e 'const w=(p,l,h)=>p===3?`อยู่กลางระหว่าง ${l} กับ ${h}`:(p===2||p===4?"ค่อนไปทาง ":"")+(p<3?l:h);console.log([1,2,3,4,5].map(p=>w(p,"เรียบนิ่ง","โดดเด่น")).join(" | "))'
```

X5. `name-start-1` on the walk's project name: its length, and whether it fits the bound of 60 (`foundation.ts:17`). Expected `16 true`.

```bash
node -e 'const n="ทดสอบ ชาหมอกเช้า";console.log(n.length,n.length<=60)'
```

## Out of scope

Code, Jira cards, any AI call, English and phone-width walks, the brand evidence report, and a returning visit that changes an early answer. The walk did not cover the last four either, so problems there are not known.

## Depends on

- `docs/specs/ORV-360/walk.md`, the findings.
- ADR 0009 (AI jobs), ADR 0018 (logo pictures), ADR 0022 (signature colours), ADR 0015 (limits and the spend cap).
- ORV-284 for the model policy; ORV-292 as the pattern for a stored AI draft; ORV-302, ORV-314, ORV-339 and ORV-346 for the rules these slices change.

## Downstream review when a slice starts

- A: the ORV-302 spec (`guidebook-sections-1`, `guidebook-not-held-1`, `guidebook-honest-1`) and ADR 0018.
- B: the ORV-291 spec (`core-idea-gate-1`, whose statement is the person's own words today) and ADR 0009.
- C: the ORV-298 and ORV-314 specs (`color-node-1`, `own-colour-1`) and a new ADR beside 0022.
- D: the ORV-339 spec (`logo-prompt-1`, `logo-frame-1`), the ORV-346 spec (`next-step-1`) and ADR 0018.
- After the owner answers: the master plan artifact and `docs/plans/master-plan.md`.

## Changelog

- v1 (2026-12-23): first version, from the walk of the same day.
