---
name: quality-gate
description: Run the full automated gate with one command and quote its report. Use before raising G3, before any handoff that claims work is complete, and when GitHub Actions cannot run the checks.
---

# Quality gate

Run from the repo root:

```bash
pnpm quality-gate
```

When the run needs variables (the test database URL), export them first:
`export TEST_DATABASE_URL=<url> REQUIRE_DB_TESTS=1; pnpm quality-gate`. The gate record hook does not
count `VAR=... pnpm quality-gate` (L-0047).

It runs what CI runs, all but `pnpm check:knowledge`: `format`, `commits`, `scripts` (`pnpm test:scripts`), `lint`, `secrets`, `codescan`, `typecheck`, `contrast`, `test` (forced past the turbo cache and `--continue` so every package reports, with `REQUIRE_DB_TESTS=1` so a missing test database fails instead of skipping), `build`, `audit`. A failure does not stop the run; every step reports.

Quote the report, never a summary of it:

- `.quality-gate/report.md`: the table to paste into a gate packet.
- `.quality-gate/report.json` (schemaVersion 1): per step status, exit code, time, key lines; the branch and full sha; `partial`; `problems`; and `env` (`TEST_DATABASE_URL` set or unset, never its value).

Options:

- `--bail` stops at the first failure; the remaining steps report "not run".
- `--only lint,test` runs those steps only. Every other step still appears as "not run", `ok` is false and `partial` is true. **A partial run never grounds G3**; use it to iterate, then run the full gate.
- An unknown flag, an unknown step name or a missing `--only` value prints usage and exits 2 without running anything.

`ok` is true only when every step passed, at least one step ran, and git was readable with the same HEAD at start and end. Exit code is 0 for ok, 1 otherwise.

As new checks land (resolver determinism, export/import round-trip, portal scope, visual fixtures), add them to `STEPS` in `scripts/quality-gate.mjs` and to CI in the same PR.

A check you could not run is "not run" with the reason. Never summarize a failure as a pass.

Tests only: `QUALITY_GATE_STEPS_FILE` (a JSON list of steps) replaces the gate so the script's own tests can run it. A stub run reports `stepsSource: "stub"` and is always `ok: false` (exit 1), so it can never pass as evidence.

## When GitHub cannot run the checks

Source (ORV-97 comment 11544): the owner's one sentence of 2026-12-25, in Thai, was to use the same solution as Campvibe. The details here are Campvibe's solution as another chat reported it, not the owner's own rule.

GitHub Actions runs this set on every PR, and its `check` is the one that decides a merge. The repo is public (ORV-97 comment 10179), so these runs are free: they use none of the account's monthly minutes and go on when a private repo of the same account has spent them. If this repo goes private, it shares that quota and, on the free plan, loses its rulesets.

Read the failed run before you blame the quota. A job that worked for minutes and failed in a step is a real failure: fix it. A job GitHub refused to start has no steps, and its annotation names the payment or the spending limit; in an outage the job stays queued.

A PR with no run at all is most often one that conflicts with its base: GitHub starts none for it. Read `gh pr view <n> --json mergeable` first. `CONFLICTING` means merge `develop` into the branch, and the next push starts the run.

Only when GitHub cannot run them:

1. Run the whole set once, on the PR's final head, in a Claude cloud session: `cloud-run.md`, beside this file, has the script and what differs there. Never buy minutes, and never run the set on the owner's Mac in place of GitHub's run. The one `pnpm quality-gate` a code PR always needs there for its gate record stays (the `ovl` skill, section 6); a docs-only PR needs none.
2. Post the result as a comment on the PR: `.quality-gate/report.md`, the `check:knowledge` line, the full head SHA (`git.sha` in `.quality-gate/report.json`, the commit the gate really ran on) and why GitHub did not run.
3. The merge waits. Both rulesets require GitHub Actions' `check`, and `merge-check` requires every check on the PR to pass, so the cloud report is evidence, not a pass. Only the owner may change that.
4. When GitHub is back, let it run `check` on the PR, then merge: `gh run rerun <run id>` for a run it refused, or close and reopen the PR when there is none. Both keep the head and its approvals. Do not run the cloud set again after the merge. Nothing reaches `main` before GitHub's own `check` is green, and a release with a migration needs GitHub as well (`migrate.yml`).
