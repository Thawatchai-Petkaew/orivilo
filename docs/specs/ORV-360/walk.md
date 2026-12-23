# ORV-360: walk of staging as a new business owner

- Date: 2026-12-23, 23:44 to 23:50 (+07), staging (`main`), Thai, dark, viewport 2560 x 1318, the owner's Chrome.
- Business: made up, "ทดสอบ ชาหมอกเช้า" (whole-leaf tea from one farm, for Bangkok office workers who want to drop the second coffee). Test data stays on staging.
- AI used: one positioning draft (3 options) and one logo round (4 images, about US$0.21 as the screen states). No other AI step was offered on the path.
- Read from the code after the walk, not seen on screen: saving the form also runs an AI read of the answers (`business-read`, `apps/web/server/business-read.ts:90`). Its readings show only inside a card's viewer. The walk saw no reading and no "AI did not read" notice, and did not open those cards to check, so the walk itself could not tell whether the read ran. A later look at the business core card showed that it did, with its result only inside the dialog (W23).
- Not walked: English, a phone width, a second person's account, `/read` (the brand evidence report from a URL), a returning visit that changes an early answer.

## Result

Every step could be finished and the guidebook opened. Nothing crashed. The path took 9 board steps after the form. What the person holds at the end is a text page with one black and white logo draft on it.

## Findings

Severity: **A** stops the MVP promise (the person does not get a usable brand), **B** makes the person doubt or work hard, **C** polish.

| #   | Where                  | What happened                                                                                                                                                                                                                                             | Severity |
| --- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| W1  | Whole path             | AI drafts at two of nine steps only (positioning, logo mark). Personality, name and core idea are bare fields. The person does the creative work.                                                                                                         | A        |
| W2  | Core idea              | The most creative step offers only "เขียนเอง" and "ข้ามไปก่อน". No draft from the positioning just approved.                                                                                                                                              | A        |
| W3  | Name                   | No ideas, although the form was answered in full. A bare field after an extra empty screen.                                                                                                                                                               | B        |
| W4  | Personality            | 25 radio buttons in one column ("ระดับ n จาก 5"), no suggestion from the answers. The result reads "ระดับ 3 จาก 5", which says nothing to the person.                                                                                                     | B        |
| W5  | Colour                 | A calm Thai mountain tea brand got magenta `#B0247E` as its signature. The reason shown: boldness 2 of 5 and warmth 5 of 5. The business, the core idea and the words "สงบ จริงใจ สดชื่น" were not read. One answer only, no alternatives to choose from. | A        |
| W6  | Colour                 | The step blocks until the person types a competitor's colour as a hex code. Most owners do not know one.                                                                                                                                                  | A        |
| W7  | Order                  | The "next step" bar goes to the logo mark before colour, so logos are drawn black on white "เพราะยังไม่ได้ตัดสินสีของแบรนด์". After colour is decided nothing offers the logo in colour.                                                                  | A        |
| W8  | Typography             | Every brand gets the same fonts (Sarabun, Anuphan, Inter), and the screen says so. The names are not shown in their own typeface.                                                                                                                         | B        |
| W9  | Guidebook              | No colour swatch and no hex value: colour is the word "บานเย็น". No type sample. One small logo draft. 5,686 px of text. (Existing card: ORV-311.)                                                                                                        | A        |
| W10 | Guidebook              | No way out: no PDF, no print layout, no share link, no logo download. The only button is "กลับไปที่กระดาน".                                                                                                                                               | A        |
| W11 | Guidebook              | The four business sections say only "ยังไม่ได้ยืนยัน", although the person answered them; no control on the path confirms them.                                                                                                                           | B        |
| W12 | Guidebook              | Ends with eight "ยังไม่มีในเวอร์ชันนี้" entries, and each section carries disclaimers. The page reads as a list of what is missing.                                                                                                                       | B        |
| W13 | Logo mark              | The picked draft is a picture. The page says the vector logo "ยังไม่ได้สร้าง". The person has no logo file to use.                                                                                                                                        | A        |
| W14 | Logo mark              | Drafts show at about 120 px with no way to enlarge, each under the same legal text and a model id.                                                                                                                                                        | B        |
| W15 | Waiting                | Positioning (about 10 s) and logos (about 34 s) show only a spinner in the button. Saving the form (5 to 13 s) shows one small line.                                                                                                                      | B        |
| W16 | Copy, all steps        | Internal text reaches the person: "กฎ: color.signature.magenta-warm", "กฎ: logo-type-1", model ids, "ยังไม่ใช่วิธีที่ผ่านการทดสอบ".                                                                                                                       | B        |
| W17 | All step viewers       | Full-screen dialog with the content in the first 400 to 590 px on the left; the rest of a wide screen is empty.                                                                                                                                           | B        |
| W18 | Business form          | Eight empty questions on one long page, no examples. The intro says only the first is required, but two are.                                                                                                                                              | B        |
| W19 | Positioning            | The options mostly rearrange the person's own words and are long.                                                                                                                                                                                         | B        |
| W20 | Home page              | `/` for a signed-in person is a developer status list ("E2-1 Token ชั้น primitive ..."), with "กระดาน Studio ยังไม่อยู่ในแอป", which is no longer true. No button to start a brand.                                                                       | A        |
| W21 | Navigation             | "สตูดิโอ" in the header opens the two-directions tool for design profiles, not the person's brand work. The brand work is behind "ธุรกิจของคุณ" on the home page.                                                                                         | A        |
| W22 | Board                  | Opens scrolled past its header the first time, with a large empty area before stage 01.                                                                                                                                                                   | C        |
| W23 | Business form to board | The AI read of the answers, if it ran, is invisible: nothing on the board says it happened, and nothing carries its readings into the next steps' fields. A later look at the business core card: it did run, its result is only in the dialog.           | A        |

## Causes read from the code (develop `6bd7350`)

- W5: three colour families exist (lime, cyan, magenta, `packages/intent-engine/src/rules.ts:48`). Boldness 1 to 3 gives magenta whatever the warmth, unless the competitors crowd it (`packages/intent-engine/src/color-rules.ts:39-82`). The industry is passed as null and the core idea is not passed (`packages/intent-engine/src/business/expression.ts:352-355`). So every calm brand gets magenta.
- W7: only list position puts the logo mark before colour (`packages/design-system/src/examples/next-step.ts:16-26`). Neither step depends on the other.
- W9: the palette with its hex values is already in the board's data, and the guidebook drops it (`packages/intent-engine/src/business/guidebook.ts:446-463`).
- W13: `logo-vector` is a pinned model with no caller. Brand voice and mood board have no code in the web app.

## What already works and should stay

- The "ขั้นต่อไป" bar carries the person from each step to the next without going back to the board.
- The finished board shows the brand at a glance: logo, colour strip, name, core idea.
- Logo drafts were usable: draft 4 (sun, mist and hills in a circle, with the Thai name set correctly) is a credible direction.
- AI drafts and rule results are labelled as such. The label has to stay; its wording and size can change.
