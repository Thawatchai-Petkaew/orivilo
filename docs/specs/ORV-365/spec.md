---
issue: ORV-365
lane: S
version: 1
---

# ORV-365: a home page that starts a brand, and a header link back to your brands

Slice E of `docs/specs/ORV-360/spec.md` v1 (PR 318), rows E1 to E4, copied here as rows 1 to 4 with rows 5 and 6 for the states the slice must keep.

## Acceptance criteria

| #   | Given                    | When                                       | User sees                                                                                                                                                                                                                                                                  | Data effect |
| --- | ------------------------ | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| 1   | Anyone at `/`            | The page opens                             | The headline and tagline of today, one primary button "เริ่มสร้างแบรนด์" / "Start your brand" to `/business/new`, a link "ธุรกิจของคุณ" / "Your businesses" to `/business`, and the link to the website report at `/read` with its label of today. No other link in `main` | None        |
| 2   | Anyone at `/`            | They read the page                         | No story number, no status list ("สิ่งที่มีจริงตอนนี้", "สิ่งที่ยังไม่มี"), no schema version, no Jira link                                                                                                                                                                | None        |
| 3   | Any page with the header | The person presses the link after the logo | "แบรนด์ของคุณ" / "Your brands", which replaces "สตูดิโอ" / "Studio", opens `/business`. The account link and the language switch stay as today                                                                                                                             | None        |
| 4   | A signed-out person      | They press the primary button              | The form page's sign-in line, as today                                                                                                                                                                                                                                     | None        |
| 5   | A 360 px wide screen     | `/` and the header are read                | Nothing is cut and nothing scrolls sideways, in Thai and in English                                                                                                                                                                                                        | None        |
| 6   | Keyboard only            | The person tabs through `/`                | Each link and the button shows the focus mark and opens with Enter; the button is a real link to its address                                                                                                                                                               | None        |

## Rows per PR

- PR 319: rows 1-6

## Rows that render nothing

None: every row is seen on screen.

## Bounds

- Words come from `apps/web/i18n/messages.ts`, Thai and English together. Keys that nothing reads after the change are removed.
- The home page reads no session and no data.
- The button uses the shared `Button` look; no new component and no raw style value.
- `/directions` and `/workspace` keep working at their addresses. They lose their links on the home page and in the header, because one is a design-profile tool and the other shows sample data that is never saved.

- At 360 px the Thai header takes two rows (84 px), as the English one already does. This replaces the one-row result of ORV-194 row 12, because "แบรนด์ของคุณ" is longer than "สตูดิโอ".

## Out of scope

The look of the home page (screen pass, ORV-347), a signed-in home page, and any change to `/business`, `/directions` or `/workspace`.

## Changelog

- v1 (2026-12-24): first version, from ORV-360 slice E.
