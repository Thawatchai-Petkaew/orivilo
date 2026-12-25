# ADR 0029: a name, a personality and a written core idea can be saved again

- Status: accepted. Decision 2 reads with ADR 0030 decision 6: the kind `own` can be saved again.
- Date: 2026-12-24
- Decided by: Claude (main session) under the owner's delegation for the POC (ADR 0012 decision 4), from the owner's direction of 2026-12-24 (ORV-360 comments 11487 and 11489) and ORV-368 comment 11488; the design is `docs/specs/ORV-362/tech.md` section 5
- Amends: ADR 0023 decision 1 (the unique index of the foundation entries leaves out `lineup` only) and its statement that the personality and the name are given once

## Context

The owner's picture of the MVP is a canvas where a person opens any node and changes it. Today a saved name, personality or written core idea can never be changed: the engine allows each entry once, and the index `business_foundation_entry_one_per_kind` refuses a second row of the same kind.

## Decision

1. A `name` `given`, an `identity-frame` `given` and a `core-idea` `written` entry can be saved more than once. Each save is a new row; the newest row of a node is its value. Earlier rows stay.
2. The index's predicate becomes `kind not in ('lineup', 'given', 'written')`. Every other kind stays at one row.
3. A skip never replaces an answer.
4. What rests on a changed answer is worked out again when a rule makes it, and is marked out of date when a person or an AI made it. Nothing is drawn or drafted again by itself.

## Consequences

- One migration drops and creates the index. It widens what is allowed, so every stored row passes. Going back to one row per kind needs a data step first.
- The readers already take the newest row, so no reader changes for this.
- The "Edit" control is ORV-367 row 11; the out-of-date mark is ORV-368.

Confirmation: not confirmed yet; follow-up: the integration tests named in `docs/specs/ORV-362/tech.md` section 11, row "Again".
