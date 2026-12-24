---
issue: ORV-371
lane: L
version: 1
---

# ORV-371: the brand in use, on a card, a sign, a phone and a poster

The node before the Brand Book, and the book's last chapter. It shows the person's own logo and colour on real things, as chapter 04 of the Storybook prototype does for ORIVILO.

## Acceptance criteria

| #   | Given                                                               | When                         | User sees                                                                                                                                                                              | Data effect                     |
| --- | ------------------------------------------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| 1   | A logo, picked or carried forward, and a colour, settled or drafted | The board opens              | A node "แบรนด์ในการใช้งาน" / "The brand in use" that holds one sheet of four pictures: a business card, a shop sign, a phone and a poster, each with this brand's logo and colour      | None; put together on each read |
| 2   | The node                                                            | The person opens it          | The four pictures large, one after the other, by button, arrow key and swipe. Each has its name and the line "ภาพจำลอง ไม่ใช่ภาพถ่ายของจริง" / "A mockup, not a photo of a real thing" | None                            |
| 3   | A picture with the logo on it                                       | The person looks at it       | The whole logo, in its own colours, readable, inside the thing's face and following its angle. No white box around the logo on a coloured face                                         | None                            |
| 4   | A colour that is very light, very dark or very bright               | The four pictures are drawn  | Every word and every logo on them can still be read, by the same checks the Brand Book uses                                                                                            | None                            |
| 5   | No logo or no colour yet                                            | The board opens              | The node says what it waits for. No empty scene, and never ORIVILO's violet in its place                                                                                               | None                            |
| 6   | The logo or the colour is still a draft, or out of date             | The node or the viewer shows | The same mark as on the node it rests on. Nothing reads as decided                                                                                                                     | None                            |
| 7   | Another logo or colour is chosen                                    | The board opens again        | The new one in all four pictures. Nothing is paid for                                                                                                                                  | None                            |
| 8   | The Brand Book is open                                              | The person reads to its end  | A last chapter "การใช้งาน" / "In use" with the same four pictures; its pages print and count like the others                                                                           | None                            |
| 9   | A person who uses a screen reader                                   | They reach a picture         | Its words: what the thing is and which name stands on it                                                                                                                               | None                            |

## Why

The owner's picture of the MVP ends at a Brand Book that shows the brand alive, as in the prototype. A logo on a white square and a colour as a swatch do not say what the brand will look like on a street or on a phone.

## Rules

- **Code places the logo, no model draws it.** The logo's stored picture is laid on a blank scene by its four measured corners (`homography`, today in `packages/design-system/src/examples/orivilo-canvas.data.ts`). No AI call, no cost per brand.
- **The scene takes the brand's colour, never ORIVILO's.** Several of the prototype's scenes stand in violet. A scene is used only when its face can be covered whole and what stands around the face is neutral.
- **The logo is a square picture on white** until a vector file exists. The design settles how it sits on a white face, on the brand's colour and on a dark ground, once for this card and the Brand Book (ORV-361).
- **Words on a picture** are the brand's name and, on the poster, the core idea, both from the board. No invented address, price, phone number or slogan.

## Bounds

- New blank scenes may be made once for the product, at most four, with the tool and the record the prototype's scenes have (prompt, tool, date, terms, checked by). Their number is told to the owner before they are made.
- Asset licensing: our own AI-made blank scenes enter the product, so ADR 0018 needs a short addition.
- Text in Thai and English together, from the string files. No middle dot and no long dash.
- The four pictures come from one list, so a fifth thing later is one entry.

## Rows that render nothing

None: every row is seen on screen.

## Out of scope

Downloading a picture, choosing which things to show, a person's own photo as a scene, and anything that needs a vector logo.

## Depends on

ORV-361 (the Brand Book's viewer, pages and the rule for a logo on a ground) and ORV-364 (the logo in the brand's colour).

## Changelog

- v1 (2026-12-24): first version, from the card.
