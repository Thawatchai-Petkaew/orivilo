---
issue: ORV-357 (https://tpetkaew.atlassian.net/browse/ORV-357)
lane: S (chore, no risk flag)
mode: POC mode short spec
version: 1.1
---

# ORV-357: lift vite and parse5 past new advisories

## Why

`pnpm audit --prod --audit-level high` fails on develop's lockfile (7c8cba6), so the quality gate's audit step and CI are red for every PR. Found by qa ORV-355-qa-2 on PR 311 and in CI run 50986051427:

- vite 8.3.5, critical, GHSA-p4f5-76q4-ffq7, path `apps__web>better-auth>vitest>vite`, patched in 8.3.7 or later.
- parse5 8.0.1, high, GHSA-wp8c-jm64-5g84, path `packages__intent-engine>parse5`, patched in 8.1.1 or later.

## Acceptance criteria

| #   | Given                              | When                        | Then                                                                                                                                                                                                                                         | Check                                                         |
| --- | ---------------------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| 1   | develop's lockfile                 | the two deps are lifted     | `pnpm audit --prod --audit-level high` exits 0, with no new audit exception                                                                                                                                                                  | `pnpm audit --prod --audit-level high`                        |
| 2   | the lifted deps                    | the full gate runs          | every gate step passes                                                                                                                                                                                                                       | `pnpm quality-gate`                                           |
| 3   | a dep reached only through a chain | it is lifted                | the lift is a `pnpm-workspace.yaml` override in the form of `override-1`, with its reason, advisory and removal condition; a direct dependency is lifted in its own `package.json` instead of an override                                    | `grep -n "override-" pnpm-workspace.yaml`                     |
| 4   | the parse5 lift                    | `page-text.ts` reads a page | its copy of `Parser.parse` follows parse5 8.1.1, every bound it holds (list steps, nesting) still holds, K-0082 names 8.1.1, and a page holding two consecutive low surrogates (U+DC00 U+DC00, the advisory's input) is read without a throw | `pnpm --filter @orivilo/intent-engine test`, `pnpm typecheck` |

## Rows that render nothing

- Rows: 1-4

## Out of scope

- The moderate advisories `pnpm audit` also lists (the gate stops at high).
- Any upgrade beyond the patched versions the advisories name.

## Changelog

- 1.0 (2026-12-22): first version.
- 1.1 (2026-12-22): row 4 from finding ORV-357-R1-1 of review ORV-357-review-1: parse5 8.1.1 removed the `activeFormattingElements.entries` that `page-text.ts` reads, so the parser copy and K-0082 move to 8.1.1, and the advisory's input becomes a test.
