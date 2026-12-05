---
issue: ORV-333 (https://tpetkaew.atlassian.net/browse/ORV-333)
lane: S
mode: POC short spec (`.claude/skills/ovl/SKILL.md`, section "POC mode")
version: 1.0
---

# ORV-333: the CI job's time limit is raised so that a slow runner ends the job by itself (step 1)

## Why

On 2026-12-05 three CI runs were cancelled at the `check` job's 25 minute limit (run 47514258659
attempt 1, run 47519178911 attempts 1 and 2), while a passing run of the same commits took 17 to
18.5 minutes (ORV-333 comment 11017). In the passing run 47519109210 the design-system tests took
821.5 s and the test step 14m04s; in a cancelled run the other four packages ran 1.4 to 1.6 times
slower, so the design-system tests needed about 21 minutes and the job about 28, and nothing
stalled. Under the owner's POC delegation the main session raised the limit to 45 minutes, about
2.4 times a normal job and 1.6 times the slow job seen (see "Worked examples"), so that a slow
runner finishes the job instead of being cut.

A run that truly stalls is still cut at the limit: this step makes a slow run finish, it does not
make CI impossible to cancel.

## Acceptance criteria

No row shows UI text, so no row names Thai or English copy.

<!-- prettier-ignore -->
| # | Given | When | User sees | Data effect | Check |
| --- | --- | --- | --- | --- | --- |
| 1 | `.github/workflows/ci.yml` on the PR head | Reading the `check` job | Not a screen | The `check` job's limit reads `timeout-minutes: 45`. A comment directly above that line states the measured times so the number can be re-judged: a normal job 17 to 18.5 minutes (run 47519109210), a slow job about 28 minutes (runs 47514258659 and 47519178911, cancelled at the old 25 minute limit) | `grep -n "timeout-minutes" .github/workflows/ci.yml` prints one line, `timeout-minutes: 45`; `grep -n -e 47519109210 -e 47514258659 -e 47519178911 .github/workflows/ci.yml` prints the comment lines just above it |
| 2 | The PR head against `develop` | Reading the diff | Not a screen | The PR changes two files, `.github/workflows/ci.yml` and `docs/specs/ORV-333/spec.md`. In `ci.yml` the only removed line is `timeout-minutes: 25`, and the added lines are `timeout-minutes: 45` and its comment lines; no trigger, step, service, env or other line changes, and no test or assert changes anywhere | `git diff --stat origin/develop...HEAD` lists exactly those two files; `git diff origin/develop...HEAD -- .github/workflows/ci.yml` shows one `-` line (`timeout-minutes: 25`) and `+` lines that are `timeout-minutes: 45` or start with `#` |
| 3 | This PR's head | CI runs the `check` job; the quality gate runs | Not a screen | The `check` job ends by itself, not cancelled, and is green; the quality gate passes | `gh pr checks <PR number>` shows `check` as pass; `pnpm quality-gate` output on the head |

## Rows that render nothing

- Rows: 1-3

## Worked examples

Not run here (no shell in the spec task); the expected output is stated with its rounding.

- The two ratios of the Why, the limit over the normal job's upper time and over the slow job's
  estimated time, each rounded to one decimal place:
  `node -e "console.log((45/18.5).toFixed(1), (45/28).toFixed(1))"` prints `2.4 1.6`.

## Out of scope

- Shortening the test suite and bringing the limit back down: the later step of ORV-333, which
  re-judges 45 against the times the comment of row 1 records.
- Any change to a test, an assert, a step, the triggers, the services, `concurrency` or any other
  workflow file, among them `.github/workflows/migrate.yml` (row 2).
- Making a stalled run impossible to cancel (see "Why").

## Open question

- None. The limit of 45 minutes is the main session's decision under the owner's POC delegation,
  recorded on ORV-333.

## Changelog

- v1.0 (2026-12-05): first version, task ORV-333-spec, step 1 of ORV-333: the `check` job's limit
  goes from 25 to 45 minutes with a comment holding the measured times and run ids; rows 1 to 3,
  none renders. Review downstream: the builder and qa envelopes of ORV-333's first PR.
