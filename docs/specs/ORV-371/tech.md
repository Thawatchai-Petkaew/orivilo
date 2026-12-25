---
issue: ORV-371
version: 1
---

# ORV-371 tech notes: the scene code (PR 1)

Three files in `packages/intent-engine/src/business/`, exported from the package. Pure TypeScript: no canvas, no DOM, no I/O. Bytes are RGBA as `ImageData.data` holds them. Colours are `#rrggbb`.

## `scene-paint.ts`

| Export                               | Contract                                                                                                                                                                         |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SCENE_VIOLET`                       | `#7A22C7`, the violet the scenes were made with.                                                                                                                                 |
| `repaintScene(rgba, hex)`            | A new array of the same length. Only violet moves, alpha stays, the input is not changed. `RangeError` on a colour that is not `#rrggbb`.                                        |
| `faceShades(rgba, image, quad, hex)` | `{ lightest, darkest }` of the face after repainting, or `null`. `rgba` is the **blank** scene, `quad` is percent of the image. `RangeError` when the length is not `w * h * 4`. |

**The paint, in OKLab.** `v` is the scene violet, `t` the brand's colour, `share` the pixel's chroma over `v`'s (at most 1.2).

- Weight: whole within 35 degrees of the violet's hue, gone 20 degrees further; nothing up to chroma 0.012, whole from 0.04.
- Lightness: `L + weight * share * (tL - vL + lift * max(0, L - vL))`, `lift = max(0, (tL - vL) / (1 - vL))`.
- `a`, `b`: `a * (1 - weight) + weight * share * tA`, and the same for `b`.

Two changes from the trial (`recolour-scene.mjs` on `claude/project-thread-8zg9vo`):

- The trial also multiplied the lightness move by `L / vL`. That squares the shading: on black a shadow came out lighter than the face.
- `lift` keeps a glow above the face for a colour lighter than the violet. It starts at zero, so a greyed edge has no step.

**Face shades.** The quad is read 3% in from each corner, only pixels moved at least 0.25, with 1% left out at each end. `null` when such pixels are half the face or less (the white card).

**Choosing ink.** Measure the ink against both colours and take the one that passes on the worse of the two. The engine's `contrastRatio` takes hex **without** `#`; the design system's takes it with.

## `scene-place.ts`

`coverCrop`, `quadInTile`, `homography`, `placeOnQuad`, `phoneView` and the types `Size`, `Box`, `Pt`, `Quad`, `Device`, `PhoneCrop`, `PhoneView`, moved as they were from the prototype's data file, which now imports and re-exports them.

## `scenes.ts`

`SCENES` (in page order) and `SCENE_BY_ID`. The prototype's `IMAGES` reads its sizes, corners, displays and clip from here.

| id                 | page | what it has                                                             |
| ------------------ | ---- | ----------------------------------------------------------------------- |
| `scene-two-phones` | 41   | `devices`: the two displays                                             |
| `scene-poster`     | 43   | `quad`                                                                  |
| `scene-panel`      | 44   | `quad`                                                                  |
| `scene-card`       | 46   | `quad` (a white face: it keeps its white)                               |
| `scene-sign`       | 46   | `quad`                                                                  |
| `scene-badge`      | 48   | `quad`, `clip` (`path()` data in face px, the upright quad in image px) |

The image files stay in `packages/design-system/.storybook/static/orv-274/`; how the app serves them is PR 2.

## For PR 2

- One scene takes about 0.1 to 0.3 s in headless Chromium on the build Mac. Keep the result in the open page (spec row 10), and consider a worker for six at once.
- A near-black colour gives flat near-black faces: there is nothing darker to shade with, and the light on them is lost. On pure black the sign hardly stands off its wall.
- A scene lit brighter than the flat violet stays brighter: the panel shows `#BFDDF0` as about `#D0F1FF`. Read ink with `faceShades`, never from the brand's hex.

## Impact

`@orivilo/intent-engine` gains the exports above. `@orivilo/design-system`: `orivilo-canvas.data.ts` changes where its numbers and placement code come from, not what it draws. No schema, token or component API changes.

# Task B1: the record and the ink of the nine pages

Pure TypeScript in `packages/intent-engine/src/business/`, exported from the package.

| File              | Contract                                                                                                                                                                                                                                                                                                             |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scene-ink.ts`    | `sceneColoursOf(theme, whole?)`, `sceneLinesOf`, `sceneQuietOf`, `sceneShadeOverOf`; `sceneShadeOf(ink, over, pixels)` is `scene-ink-1` in hundredths: the least share that reads 4.5 to 1, plus 2 for the JPEG, else 0; `scenePlacesOf(theme)` the nine places; `sceneExtremesOf` reads an area of a painted scene. |
| `scene-place.ts`  | `slantOf(face, quad, canvas)`: `c`, `f` and the matrix of the CSS of design section 2; `SLANT_PERSPECTIVE`.                                                                                                                                                                                                          |
| `website-line.ts` | `websiteLineOf(website)`: `website-line-1`, or null. A path counts with its first slash, as in the mock.                                                                                                                                                                                                             |
| `book-fit.ts`     | `BOOK_THING_BOXES`, `BOOK_THING_NAME`, `BOOK_THING_MIN`; `bookWholeOf(text, box, name?)`: a `BookText`, or null where it does not fit whole.                                                                                                                                                                         |
| `book-pages.ts`   | Chapter `inUse`, nine records before `notTested` (34 pages); `BOOK_PICTURES`, `BOOK_TILES`, `bookPictureLineOf(messages, idea)` (`book-line-1`; the record passes no message until ORV-376). The contents has four columns, the last ending with page 51.                                                            |

For B2:

- Each page's `value` holds `colours` and `whole` (the colours for a logo that could not be cut), `lines`, `pictures` with their windows, and in `set` the brand's words, null where they are left out. `Alone` is the form with no symbol; the screen takes it when the cut finds none, too.
- Shades are worked out after painting: `faceShades` for a face, `sceneExtremesOf` for an area, then `sceneShadeOf`.
- Page 47 rests on the name only for a name over 24 letters, since the record cannot tell how small the cut's letters stand. The screen may still set the name in type from `set.name`.

Impact: `BookSection` gains `inUse`, `BookSheetId` nine ids, `BookGround` `photo` and `table`, `BookSheetValue` nine arms, `BookColumn` no longer has a column with a null section. `@orivilo/design-system` does not typecheck until B2 gives the new section and pages their words and screens. No schema, database, route or token changes.

# Task B2: the pictures and the pages

In `packages/design-system/src/examples/`, not exported from the package beyond the Brand Book itself.

| File                      | What it holds                                                                                                                                                                                                        |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `in-use-paint.ts`         | `paintScene(rgba, image, ask)`: the painted bytes and the shade of each place of words. Pure                                                                                                                         |
| `in-use-scenes.worker.ts` | Reads the file, paints it and answers with a JPEG (.96) or with nothing                                                                                                                                              |
| `in-use-scenes.ts`        | `sceneQueue(paint)`: one at a time, the nearest to the screen first, kept by scene and colour. `useScene(ask, ref)` asks once a picture is within a screen of the window. `scenesPainted(wait)` paints all for paper |
| `in-use-art.ts`           | Which arrangement of the logo stands in a box, and the logo as a picture for a slanted face                                                                                                                          |
| `in-use-picture.tsx`      | `Picture` (a scene with its thing through a window), `InUseSheet` (the six pictures and the symbol, also for the node of B3), `Canvas`                                                                               |
| `brand-book-in-use.tsx`   | `InUsePage`: the nine pages                                                                                                                                                                                          |
| `recipes/book-in-use.css` | Their stylesheet, under the guard of `book.css` in `recipes.test.ts`                                                                                                                                                 |

- `BrandBookPage` and `BrandBookScreen` take `scenes`, the address of the folder of the six blank scenes. Without it every thing stays flat. The app passes it in B4.
- What a window does not show is not drawn: a phone or a paper out of the window would still be read out and searched.
- The JPEG is .96 and not less: at .92 three near-black pixels by the strap of the badge passed the bar of "no violet of ours" on an orange brand.
- The lit rim of a phone stands a pixel outside its hole in `scenePlacesOf`, and gave the backdrop of page 41 a heavy shade. `in-use-picture.tsx` widens the holes by 4 units.
- Not here: the node and the viewer (B3), the scene files of the app and ADR 0018 (B4), the mood board picture (ORV-370) and the key messages (ORV-376).

Impact: `BrandBookPage` and `BrandBookScreen` gain one optional prop. The book has 34 pages. No schema, token or migration changes.
