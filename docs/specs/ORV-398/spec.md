# ORV-398: round 1 joined on develop

Lane L. Card: ORV-398. G1 and G2 pass under the owner's delegation (ADR 0012 decision 4).

## Why

ORV-368 (the run), ORV-373 (the draft screens) and ORV-374 (the run on the board) are each approved by
review, look check and qa, with a green gate and green CI on their own heads. They change the same
files. ORV-374's head 0367a777 was built on the other two and holds their final content, settled.
Merged one by one they conflict with develop again, and each new head would need its own review, qa and
gate. So they enter develop once, as one joined head.

## Acceptance criteria

| #   | Given                                                                            | When                                                   | User sees                                                                                                                                 | Data effect            |
| --- | -------------------------------------------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| 1   | The heads c97b6f50 (ORV-373), ec3c77e4 (ORV-368), 0367a777 (ORV-374) and develop | They are joined                                        | Nothing of the four is lost: every merge is clean, and the tree differs from 0367a777 only by what develop alone brought and by this file | None                   |
| 2   | A form sent with the run agreed to                                               | The run goes from positioning to the logo on the board | Each node says what it is doing, then shows its draft; the panel opens beside the board; the person can stop                              | Each step claimed once |
| 3   | Everything ORV-367, 368, 373, 374 and 386 promised                               | Their own tests run                                    | They pass unchanged                                                                                                                       | None                   |
| 4   | Thai and English, dark and light, 1280 and 360 px                                | Row 2 is walked                                        | The same                                                                                                                                  | None                   |

## Rows that render nothing

- Rows: 1, 3

## Bounds

- No new feature and no new word. A fault that one of the three had already goes to a follow-up card.
- The join holds the run's server code, migration 0028 and prompts, so security looks at the joined
  head too.
- Pull requests 323, 324 and 325 close with this one.
