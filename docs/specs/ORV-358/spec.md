---
issue: ORV-358 (https://tpetkaew.atlassian.net/browse/ORV-358)
lane: S (chore; auth dependency, so security reviews it)
mode: POC mode short spec
version: 1.0
---

# ORV-358: lift better-auth past GHSA-q747-mqgr-4gh7

## Why

A high advisory published 2026-12-22 makes `pnpm audit --prod --audit-level high` fail on develop, so the gate's audit step and CI are red for every PR (found by security ORV-284-pr2-security-1 on PR 314): better-auth 1.7.12, GHSA-q747-mqgr-4gh7 (phone numbers can be claimed before they are verified), path `apps__web>better-auth`, patched in 1.7.16 or later. The repo does not use the phoneNumber plugin.

## Acceptance criteria

| #   | Given                | When                                                                       | Then                                                                                      | Check                                  |
| --- | -------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------- |
| 1   | develop's lockfile   | better-auth is lifted to 1.7.16 or later in `apps/web` and `packages/auth` | `pnpm audit --prod --audit-level high` exits 0, with no new audit exception               | `pnpm audit --prod --audit-level high` |
| 2   | the lift             | the full gate runs                                                         | every gate step passes, the auth and db tests included                                    | `pnpm quality-gate`                    |
| 3   | the two package pins | they are read                                                              | both name the same exact better-auth version, and the lockfile resolves only that version | `grep -n better-auth pnpm-lock.yaml`   |

## Rows that render nothing

- Rows: 1-3

## Rows per PR

- PR 315: rows 1-3

## Out of scope

- The moderate advisories (the gate stops at high).
- Any upgrade beyond the patch release the advisory names, unless the patch needs it.

## Changelog

- v1.0 (2026-12-23): first version, written by the main session from the security finding SEC-284-2 of ORV-284-pr2-security-1.
