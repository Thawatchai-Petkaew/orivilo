---
issue: ORV-390
lane: S
version: 1
---

# ORV-390: a team command never closes programs by a name or a pattern

On 2026-12-25 at 06:34 a subagent ran `pkill -f "cat"` to end a command of its own that hung. The pattern matched far more than that, and it closed the owner's Terminal and Notes. The owner said yes to a guard the same day (ORV-360 comment 11590).

## Acceptance criteria

| #   | Given                                                                                                                                                                                                                                                              | When                                   | Then                                                                                                                                                         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | A command that ends programs by a name or a pattern: `pkill` or `killall`, with any option, also by its path, after `sudo`, `nice`, `timeout` and the other runners the reader knows, in a loop, a group, a substitution, after `&&`, `;` or `\|`                  | The main session or a subagent runs it | It is refused before it runs. The message names the command, and says what to do in its place: stop your own process by its id, or let its time limit end it |
| 2   | A `kill` of processes that the same call has looked up: with `pgrep`, `pidof`, `ps`, `lsof` or `fuser` anywhere in the call (`kill $(pgrep -f vite)`, `lsof -ti :3000 \| xargs kill -9`, `P=$(pgrep x); kill $P`). Any `kill` handed to `xargs`. `fuser` with `-k` | The same                               | Refused, with the same message                                                                                                                               |
| 3   | A `kill` of everything: process `-1` or `0`                                                                                                                                                                                                                        | The same                               | Refused                                                                                                                                                      |
| 4   | An app closed by its name through `osascript` (`quit app "Notes"`, `tell application "Terminal" to quit`)                                                                                                                                                          | The same                               | Refused                                                                                                                                                      |
| 5   | One process by its own number or job: `kill 12345`, `kill -9 12345`, `kill -TERM 12345 12346`, `kill $!`, `kill "$PID"`, `kill %1`, `kill -- -12345`, with nothing looked up in the call                                                                           | The same                               | Allowed                                                                                                                                                      |
| 6   | A call that only names them: `grep -rn pkill docs`, a commit message, an `echo`, a quoted here-document; `pgrep` alone, and the wait line of the envelopes, `while pgrep -f "^node scripts/quality-gate.mjs" >/dev/null; do sleep 15; done`                        | The same                               | Allowed                                                                                                                                                      |
| 7   | One of the refused forms as the literal text after `-c` of `sh`, `bash` or `zsh`                                                                                                                                                                                   | The same                               | Refused: the text is read the same way, one level deep                                                                                                       |
| 8   | Every call the guard judged before                                                                                                                                                                                                                                 | It runs                                | The same verdict as before, for the main session and for a subagent                                                                                          |

## Rules

- **Rule `stop-1`** stands in `scripts/ovl/worktree-guard.mjs`, which already runs on every Bash call of the main session and of a subagent and reads it with `scripts/ovl/shell-words.mjs`. So no hook is added and `.claude/settings.json` does not change.
- It judges the command word of each segment the reader gives, never a word inside an argument, so a text about these commands passes.
- It holds whatever envelope is open, and it asks for no record.
- A call the reader cannot read keeps the verdict it has today.

## Honest limits

A guard rail for agents that follow the rules, not a boundary. It does not see: an interpreter or a script that ends processes itself (`node -e "process.kill(...)"`, `python3 -c`, a script file a session wrote), an alias or a function, a command the shell builds (`$K x`), an encoded command, a process number looked up in an earlier call, and apps closed through the screen. Nor does it see `-c` text that holds an expansion or a second shell inside it, a program that runs another one (`find -exec`, `ssh`), AppleScript from a file, a pipe or an unquoted here-document, or a script in another language (`osascript -l JavaScript`). An agent uses none of them to get round it.

## Out of scope

Other ways to disturb the owner's machine, and a list of the owner's programs.

## Rows per PR

- PR 338: rows 1-8

## Rows that render nothing

- Rows: 1-8

## Changelog

- v1 (2026-12-25): first version, from the card.
