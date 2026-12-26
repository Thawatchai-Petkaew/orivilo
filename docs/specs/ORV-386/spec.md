---
issue: ORV-386
lane: S
version: 1
---

# ORV-386: reading a page from a URL survives a network that refuses at once

## Acceptance criteria

| #   | Given                                                                                | When             | User sees                                                | Data effect                                                                                                    |
| --- | ------------------------------------------------------------------------------------ | ---------------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| 1   | A page address this machine has no route to, so the connect error comes back at once | The page is read | The answer for a page that cannot be reached, as today's | The port answers `network`; the process goes on and no error is left uncaught                                  |
| 2   | An address with a route                                                              | The page is read | As today                                                 | The checked address is used, whether Node asks the lookup in the `all: true` form or in the plain form         |
| 3   | A machine with no IPv6                                                               | The tests run    | Nothing                                                  | `apps/web/server/read-ports.test.ts` ends green there too, so the full gate can pass on a Claude cloud machine |

## Why

Found on 2026-12-25 by a full test run on a cloud machine with no IPv6. The pinned `lookup` in `apps/web/server/read-ports.ts` answers its callback in the same tick. A connect error that comes back at once (`EAFNOSUPPORT`, `ENETUNREACH`) then fires before Node has its error listener on the socket, and ends the process instead of giving the `network` answer that `docs/specs/ORV-266/tech.md` section 3 promises. Only people on the read allow list can reach it.

## Bounds

- The lookup answers in the next tick, in both forms (`process.nextTick`). Nothing else of the pinning changes: still only the address the engine checked, never a second lookup.
- The test for row 1 fails on today's code on every machine, for example with a stubbed connect that throws or errors at once, and does not depend on IPv6 being absent.

## Rows that render nothing

- Rows: 1-3

## Out of scope

Retries, another address of the same host, and any change of the engine's checks.

## Changelog

- v1 (2026-12-25): first version, from the card.
