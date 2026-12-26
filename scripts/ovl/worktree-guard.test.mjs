// ORV-138 rows 24, 25, 50, 51, 59 and 61: worktree-guard rule switch-1 (a main-session branch switch
// while an envelope is bound to that checkout, or its checkout is unknown, or the call is one that
// shell-1 cannot read), read by shell-1. Inputs come
// from hook stdin recorded in Claude Code 2.1.282 (docs/specs/ORV-93/samples.md); a test never
// feeds an invented shape.
//
// Branch switch forms covered (docs/specs/ORV-138/spec.md "Branch switch forms"): git switch
// <branch>, git switch -c <branch>, git checkout <branch>, git checkout -b <branch>,
// git -C <path> switch <branch>, gh pr checkout <n>; the probed forms (cd into the bound checkout,
// a group, `&`, `if`, `git --no-pager`, `env`, `command`, a variable prefix, `||` with `cd`); and
// the text shapes around them: every segment separator (; && || | newline), quotes, backslashes,
// upper case, git options -c and -C (also a quoted -C path with a space), and a checkout reached
// through a link. "Branch forms to keep" are row 50, "Unknown checkout forms" row 51, "Unknown
// call forms" row 59, and the records root (CLAUDE_PROJECT_DIR) row 61.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { fixture, heartbeatLines, makeRepo, seedTask, validEnvelope } from "./hook-test-kit.mjs";
import { describeCause } from "./shell-words.mjs";
import { judge } from "./worktree-guard.mjs";

const git = (cwd, ...args) =>
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], {
    cwd,
    stdio: "ignore",
  });

/** A repo with one commit and a worktree `.claude/worktrees/w`; both paths are real paths. */
function world() {
  const main = makeRepo();
  git(main, "add", "-A");
  git(main, "commit", "-q", "-m", "init");
  mkdirSync(join(main, ".claude", "worktrees"), { recursive: true });
  const wt = join(main, ".claude", "worktrees", "w");
  git(main, "worktree", "add", "-q", "-b", "feature/ORV-1-w", wt);
  return { main, wt: realpathSync(wt) };
}

/** Binds a builder envelope for `worktree`: an agent.json and neither a result nor a closed record. */
function bind(main, worktree, taskId = "ORV-1-a", extra = {}) {
  seedTask(main, "ORV-1", taskId, {
    envelope: validEnvelope(worktree, { task_id: taskId }),
    agent: {
      agent_id: `a-${taskId}`,
      agent_type: "builder",
      started_at: "2026-10-24T09:00:00.000Z",
    },
    ...extra,
  });
}

function bash(cwd, command, agentId) {
  const base = fixture(agentId ? "PreToolUse-Bash-subagent" : "PreToolUse-Bash-main");
  const input = { ...base, cwd, tool_input: { ...base.tool_input, command } };
  if (agentId) input.agent_id = agentId;
  else delete input.agent_id;
  return input;
}

/** Runs the check in-process with CLAUDE_PROJECT_DIR set to `projectDir`, or unset when it is undefined. */
function callWith(projectDir, input) {
  const before = process.env.CLAUDE_PROJECT_DIR;
  if (projectDir === undefined) delete process.env.CLAUDE_PROJECT_DIR;
  else process.env.CLAUDE_PROJECT_DIR = projectDir;
  try {
    return judge(JSON.stringify(input));
  } finally {
    if (before === undefined) delete process.env.CLAUDE_PROJECT_DIR;
    else process.env.CLAUDE_PROJECT_DIR = before;
  }
}

/** Runs the check in-process with CLAUDE_PROJECT_DIR set to `main`. */
const call = (main, input) => callWith(main, input);

const blocked = (r, ...patterns) => {
  assert.equal(r.code, 2, r.stderr);
  assert.match(r.stderr, /^worktree-guard blocked:/);
  for (const p of patterns) assert.match(r.stderr, p);
};
const allowed = (r) => assert.deepEqual(r, { code: 0, stderr: "" });

const FORMS = (wt) => [
  "git switch feature/x",
  "git switch -c feature/x",
  "git checkout feature/x",
  "git checkout -b feature/x",
  `git -C ${wt} switch feature/x`,
  "gh pr checkout 5",
];

test("ORV-138 row 24: each switch form is blocked in a checkout with a bound envelope and names its task id", () => {
  const { main, wt } = world();
  bind(main, wt, "ORV-1-bound");
  for (const command of FORMS(wt)) {
    blocked(call(main, bash(wt, command)), /ORV-1-bound/);
  }
  // A -C path reaches the bound checkout from another one.
  blocked(call(main, bash(main, `git -C ${wt} switch feature/x`)), /ORV-1-bound/);
});

test("ORV-138 row 24: the stderr names every bound task id of the checkout", () => {
  const { main, wt } = world();
  bind(main, wt, "ORV-1-one");
  bind(main, wt, "ORV-1-two");
  blocked(call(main, bash(wt, "git switch x")), /ORV-1-one/, /ORV-1-two/);
});

test("ORV-138 row 24: with no bound envelope every switch form is allowed", () => {
  const { main, wt } = world();
  for (const command of FORMS(wt)) allowed(call(main, bash(wt, command)));
});

test("ORV-138 row 24: an envelope with a result, a closed record, or no agent.json does not bind", () => {
  const { main, wt } = world();
  const report = {
    contract: "implementer.v1",
    recorded_at: "2026-10-24T10:00:00.000Z",
    report: {},
  };
  bind(main, wt, "ORV-1-done", { result: report });
  bind(main, wt, "ORV-1-closed", {
    closed: { reason: "no_report", closed_at: "2026-10-24T10:00:00Z" },
  });
  seedTask(main, "ORV-1", "ORV-1-unbound", {
    envelope: validEnvelope(wt, { task_id: "ORV-1-unbound" }),
  });
  for (const command of FORMS(wt)) allowed(call(main, bash(wt, command)));
});

test("ORV-138 row 24: an envelope bound to another checkout does not block, and -C picks the checkout", () => {
  const { main, wt } = world();
  bind(main, main, "ORV-1-main");
  allowed(call(main, bash(wt, "git switch x")));
  allowed(call(main, bash(wt, `git -C ${wt} switch x`)));
  blocked(call(main, bash(wt, `git -C ${main} switch x`)), /ORV-1-main/);
  blocked(call(main, bash(main, "git switch x")), /ORV-1-main/);
  // A bound envelope whose worktree is gone is no checkout a call can run in.
  bind(main, join(main, "gone"), "ORV-1-gone");
  allowed(call(main, bash(wt, "git switch x")));
});

test("ORV-138 row 24: a subagent's call is not judged by switch-1", () => {
  const { main, wt } = world();
  bind(main, wt);
  for (const command of FORMS(wt)) allowed(call(main, bash(wt, command, "asub1")));
});

test("ORV-138 row 24: a switch form is found in every segment, whatever the quotes, case or separator", () => {
  const { main, wt } = world();
  bind(main, wt);
  for (const command of [
    "ls; git switch x",
    "ls && git switch x",
    "false || git switch x",
    "ls | git switch x",
    "ls\ngit switch x",
    'git "switch" x',
    "git 'checkout' x",
    "git swi\\tch x",
    "GIT SWITCH x",
    "git -c core.editor=true switch x",
    `git -C ${wt} -c core.editor=true checkout x`,
    `git -c core.editor=true -C ${wt} checkout x`,
    "GH PR CHECKOUT 5",
    "echo hi; gh pr checkout 5",
  ]) {
    blocked(call(main, bash(wt, command)), /ORV-1-a/);
  }
});

test("ORV-138 row 24: a -C path with a space and a checkout reached through a link are found", () => {
  const { main, wt } = world();
  const spaced = join(realpathSync(mkdtempSync(join(tmpdir(), "ovl-sp-"))), "My Work");
  git(main, "worktree", "add", "-q", "-b", "feature/ORV-1-sp", spaced);
  bind(main, spaced, "ORV-1-space");
  blocked(call(main, bash(wt, `git -C "${spaced}" switch x`)), /ORV-1-space/);
  allowed(call(main, bash(spaced, `git -C ${wt} switch x`)));
  // A relative -C path is resolved against the call's cwd. Its space is quoted: shell-1 splits an
  // unquoted space into two words, as the shell does (the greedy -C read it replaces joined them).
  blocked(call(main, bash(wt, `git -C "${relative(wt, spaced)}" switch x`)), /ORV-1-space/);
  allowed(call(main, bash(main, "git -C .claude/worktrees/w switch x")));
  const link = join(realpathSync(mkdtempSync(join(tmpdir(), "ovl-ln-"))), "link");
  symlinkSync(spaced, link);
  blocked(call(main, bash(link, "git switch x")), /ORV-1-space/);
  blocked(call(main, bash(wt, `git -C ${link} switch x`)), /ORV-1-space/);
  // The envelope may name the checkout through a link too.
  bind(main, link, "ORV-1-link");
  blocked(call(main, bash(wt, `git -C "${spaced}" switch x`)), /ORV-1-link/);
  rmSync(link);
});

test("ORV-138 row 24: a blocked switch leaves a block heartbeat", () => {
  const { main, wt } = world();
  bind(main, wt);
  blocked(call(main, bash(wt, "git switch x")));
  assert.deepEqual(
    heartbeatLines(main)
      .filter((b) => b.hook === "worktree-guard")
      .map((b) => b.decision),
    ["block"],
  );
});

test("ORV-138 row 25: other git commands stay allowed while an envelope is bound", () => {
  const { main, wt } = world();
  bind(main, wt);
  for (const command of [
    `git worktree add ${join(main, "other")}`,
    "git status",
    "git branch -a",
    "git log",
    "git log --oneline switch",
    "git -C /nowhere status",
    'git commit -m "fix: switch the form"',
    'git commit -m "git switch x"',
    "git push -u origin HEAD",
    "echo switch checkout",
    "gh pr view 5",
    "gh repo checkout 5",
    "gh pr create --title checkout",
  ]) {
    allowed(call(main, bash(wt, command)));
  }
});

test("ORV-138 row 25: a switch form is blocked when the records or the checkout cannot be read, and other calls keep their verdict", () => {
  const { main, wt } = world();
  const outside = realpathSync(mkdtempSync(join(tmpdir(), "ovl-plain-")));
  // The checkout cannot be read: the call's cwd is outside a repo, or -C names a non-repo. (A cwd
  // that is gone is no read failure since the records come from CLAUDE_PROJECT_DIR, RV2-5: see the
  // next test.)
  blocked(call(main, bash(outside, "git switch x")), /cannot be read/);
  allowed(call(main, bash(outside, "git status")));
  blocked(call(main, bash(wt, `git -C ${outside} switch x`)), /cannot be read/);
  allowed(call(main, bash(wt, `git -C ${outside} status`)));
  // The records cannot be read: an envelope.json that is not JSON.
  const dir = join(main, ".orivilo", "runs", "ORV-1", "ORV-1-bad");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "envelope.json"), "{ not json");
  blocked(call(main, bash(wt, "git switch x")), /cannot be read/);
  blocked(call(main, bash(wt, "gh pr checkout 5")), /cannot be read/);
  allowed(call(main, bash(wt, "git status")));
  // A subagent is still not judged by switch-1 there.
  allowed(call(main, bash(wt, "git switch x", "asub1")));
});

test("ORV-138 row 25: a call cwd that is gone is an unknown checkout, blocked only while an envelope is bound (RV2-5)", () => {
  const { main } = world();
  const gone = join(main, "gone");
  // The records are read from CLAUDE_PROJECT_DIR, so a cwd that is gone no longer fails the read:
  // the effective cwd is unknown (shell-1 (e)) and switch-1 (c) judges it like any unknown checkout.
  allowed(call(main, bash(gone, "git switch x")));
  allowed(call(main, bash(gone, "git status")));
  bind(main, main, "ORV-1-main");
  const result = call(main, bash(gone, "git switch x"));
  blocked(result, /checkout is unknown/, /ORV-1-main/);
  assert.doesNotMatch(result.stderr, /cannot be read/);
  allowed(call(main, bash(gone, "git status")));
  allowed(call(main, bash(gone, "git switch x", "asub1")));
});

/** `world()` and a second, unbound worktree `.claude/worktrees/u`. */
function worldWithOther() {
  const { main, wt } = world();
  const u = join(main, ".claude", "worktrees", "u");
  git(main, "worktree", "add", "-q", "-b", "feature/ORV-1-u", u);
  return { main, wt, u: realpathSync(u) };
}

test("ORV-138 row 24: the probed switch forms are blocked, each with an envelope bound to the checkout it reaches", () => {
  const { main, wt, u } = worldWithOther();
  bind(main, wt, "ORV-1-bound");
  // cd into the bound checkout, from a cwd in an unbound worktree (RV-4, sec-F2).
  blocked(call(main, bash(u, `cd ${wt} && git switch x`)), /ORV-1-bound/);
  for (const command of [
    // RV-7, sec-F2: a group, `&`, a reserved word.
    "(git switch x)",
    "git status & git switch x",
    "if true; then git switch x; fi",
    // RV-7, sec-F2: a global option with no value.
    "git --no-pager checkout x",
    // sec-F2: prefixes before git.
    "env git switch x",
    "command git switch x",
    "GIT_TRACE=0 git switch x",
    // shell-1 (e): the cd may be skipped, so the start folder counts too.
    `true || cd ${u} && git switch x`,
    `false && cd ${u}; git switch x`,
  ]) {
    blocked(call(main, bash(wt, command)), /ORV-1-bound/);
  }
});

test("ORV-138 row 24: the v1.4 probed forms (comments, here-documents, arithmetic, runners) are blocked while an envelope is bound", () => {
  const { main, wt } = world();
  bind(main, wt, "ORV-1-bound");
  for (const command of [
    // RV2-1, sec-F5 (1), shell-1 (a): a quote in a comment opens nothing, the next line is live.
    "git status # don't\ngit switch x",
    "# switch back, it's done\ngit switch x",
    // sec-F5 (4), shell-1 (f), H8: a `$'EOF'` delimiter is the plain word EOF.
    "cat <<$'EOF'\nx\nEOF\ngit switch x",
    // sec-F5 (3), shell-1 (f), H3: a line inside the substitution that the operator opens is live.
    "cat <<'EOF' $(\ngit switch x\n)\nx\nEOF",
    // RV2-2, shell-1 (a), H17: `<<` in arithmetic is a shift, not a here-document.
    "(( n = 1 << 2 ))\ngit switch x",
    // RV2-4, sec-F6, shell-1 (d): the runner is skipped, git is the command.
    "nice git switch x",
    "stdbuf -o0 git switch x",
    "/usr/bin/time git switch x",
  ]) {
    blocked(call(main, bash(wt, command)), /ORV-1-bound/);
  }
});

test("ORV-138 row 24: a switch form inside a substitution is found and one inside a quoted word is not", () => {
  const { main, wt } = world();
  bind(main, wt, "ORV-1-bound");
  blocked(call(main, bash(wt, "echo $(git switch x)")), /ORV-1-bound/);
  blocked(call(main, bash(wt, "echo `git checkout x`")), /ORV-1-bound/);
  allowed(call(main, bash(wt, "echo 'git switch x'")));
  allowed(call(main, bash(wt, 'git commit -m "x; git switch y"')));
});

test("ORV-138 row 50: the branch forms to keep are allowed while an envelope is bound to the main checkout", () => {
  const { main, wt, u } = worldWithOther();
  bind(main, main, "ORV-1-main");
  // The forms of "Branch forms to keep", from a cwd in the main checkout.
  allowed(call(main, bash(main, `cd ${u} && git switch x`)));
  allowed(call(main, bash(main, `git -C ${u} switch x`)));
  allowed(call(main, bash(main, `git -C ${u} add checkout`)));
  // v1.4, shell-1 (a): the switch is inside a comment and does not run; without the comment it is blocked.
  allowed(call(main, bash(main, "git status # ; git switch x")));
  blocked(call(main, bash(main, "git status ; git switch x")), /ORV-1-main/);
  // A relative -C path is resolved against the cwd.
  allowed(call(main, bash(main, "git -C .claude/worktrees/u switch x")));
  // switch-1 (b): each -C is applied in order, against the folder before it.
  allowed(call(main, bash(u, `git -C ${main} -C .claude/worktrees/w switch x`)));
  blocked(call(main, bash(main, `git -C ${wt} -C ${main} switch x`)), /ORV-1-main/);
  // `-C ""` changes nothing.
  allowed(call(main, bash(u, 'git -C "" switch x')));
  blocked(call(main, bash(main, 'git -C "" switch x')), /ORV-1-main/);
  allowed(call(main, bash(main, `git -C ${u} -C "" switch x`)));
  // The same cwd and forms with no bound envelope stay allowed.
  const free = worldWithOther();
  allowed(call(free.main, bash(free.main, "git switch x")));
});

test("ORV-138 row 50: git's global options before the subcommand do not hide the subcommand", () => {
  const { main, wt } = world();
  bind(main, wt, "ORV-1-bound");
  // `-C`, `-c` and `--git-dir`/`--work-tree` without `=` take the next word as their value.
  allowed(call(main, bash(wt, `git -C ${wt} add checkout`)));
  allowed(call(main, bash(wt, "git -c core.editor=true add switch")));
  allowed(call(main, bash(wt, "git add switch")));
  blocked(call(main, bash(wt, "git -c core.editor=true -c user.name=x switch x")), /ORV-1-bound/);
});

test("ORV-138 row 51: each unknown checkout form is blocked while any envelope is bound and says so", () => {
  const { main, u } = worldWithOther();
  bind(main, main, "ORV-1-main");
  for (const command of [
    "cd - && git switch x",
    'cd "$W" && git switch x',
    'git -C "$W" switch x',
    `git --git-dir=${u}/.git switch x`,
    `git --work-tree ${u} checkout x`,
    `git --git-dir ${u}/.git switch x`,
    `git --work-tree=${u} switch x`,
    `GIT_DIR=${u}/.git git switch x`,
    `GIT_WORK_TREE=${u} git switch x`,
    `env -C ${u} git switch x`,
    `env GIT_DIR=${u}/.git git switch x`,
    `env -C ${u} gh pr checkout 5`,
    "cd && git switch x",
    "popd && git switch x",
  ]) {
    const result = call(main, bash(u, command));
    blocked(result, /checkout is unknown/, /ORV-1-main/);
    // The unknown checkout is the rule's own verdict, not a read failure.
    assert.doesNotMatch(result.stderr, /cannot be read/, command);
  }
  // A known switch in the same call is still judged on its own.
  allowed(call(main, bash(u, "git switch x")));
  // A subagent's call is not judged.
  allowed(call(main, bash(u, "cd - && git switch x", "asub1")));
});

test("ORV-138 row 51: with no bound envelope each unknown checkout form is allowed", () => {
  const { main, u } = worldWithOther();
  for (const command of [
    "cd - && git switch x",
    'cd "$W" && git switch x',
    'git -C "$W" switch x',
    `git --git-dir=${u}/.git switch x`,
    `git --work-tree ${u} checkout x`,
    `GIT_DIR=${u}/.git git switch x`,
    `env -C ${u} git switch x`,
  ]) {
    allowed(call(main, bash(u, command)));
  }
  // An envelope that is closed, finished or not bound does not count as bound.
  seedTask(main, "ORV-1", "ORV-1-unbound", {
    envelope: validEnvelope(main, { task_id: "ORV-1-unbound" }),
  });
  allowed(call(main, bash(u, "cd - && git switch x")));
});

/** Each form of "Unknown call forms" (unknown-1) with the cause shell-1 gives; NL is a newline. */
const UNKNOWN_CALLS = [
  ["C6", "x=`echo a # `\necho b`"],
  ["C7", "histchars='!^%'\necho % it's\ngit status"],
  ["H4", "x=$(cat <<'EOF')\ngit status\nEOF"],
  ["H5", "x=`cat <<'EOF'`\ngit status\nEOF"],
  ["H8", "cat <<$'E\\x4fF'\nx\nEOF"],
  ["H9", 'cat <<$"EOF"\nx\nEOF'],
  ["H11", "cat <<`EOF`\nx\n`EOF`"],
  ["H12", "cat <<E\\\nOF\nx\nEOF"],
  ["H13", "cat <<EOF\nEO\\\nF\ngit status"],
  ["S2", 'echo `echo "a` b"'],
  ["S3", "echo $((cd /tmp; git status) )"],
  ["S4", "((git status) )"],
  ["S11", "ls a(b|c)"],
  ["S11", "print *(e:'git status':)"],
  ["runner:env", "env -S 'git status'"],
  ["runner:flock", "flock /tmp/orv.lock -c 'git status'"],
  ["runner:sudo", "sudo -s git status"],
  ["runner:sudo", "sudo -i git status"],
  ["runner:sudo", "sudo -h git status"],
  ["runner:script", "script -c 'git status' /tmp/t"],
  ["runner:script", "script -t /tmp/t"],
  ["runner:watch", "watch git status"],
  ["runner:watch", "watch -x git status"],
  ["runner:parallel", "parallel git status ::: a"],
  ["runner:pnpm exec", "pnpm exec -c 'git status'"],
  ["runner:npx", "npx -c 'git status'"],
  ["runner:chrt", "chrt git status"],
  ["runner:prlimit", "prlimit -n 5 git status"],
  ["runner:prlimit", "prlimit --nofile git status"],
  ["runner:nice", "nice -z git status"],
  ["runner:nice", "nice $N git status"],
  ["length", `echo ${"a".repeat(199996)}`],
];

test("ORV-138 row 59: switch-1 (d) blocks each unknown call form while an envelope is bound to any checkout, says the call could not be read and names the task ids", () => {
  const { main, u } = worldWithOther();
  bind(main, main, "ORV-1-main");
  for (const [cause, form] of UNKNOWN_CALLS) {
    // From a cwd in the checkout the envelope is bound to, and from one in another checkout.
    for (const cwd of [main, u]) {
      const result = call(main, bash(cwd, form));
      blocked(result, /the call could not be read/, /ORV-1-main/);
      assert.ok(result.stderr.includes(describeCause(cause)), `${cause}: ${result.stderr}`);
    }
  }
});

test("ORV-138 row 59: switch-1 (d) names every bound task id, and judges a call that holds no switch", () => {
  const { main, wt } = world();
  bind(main, wt, "ORV-1-one");
  bind(main, main, "ORV-1-two");
  blocked(call(main, bash(main, "watch git status")), /ORV-1-one/, /ORV-1-two/);
});

test("ORV-138 row 59: with no bound envelope each unknown call form is allowed", () => {
  const { main, u } = worldWithOther();
  for (const [, form] of UNKNOWN_CALLS) allowed(call(main, bash(u, form)));
  // An envelope that is closed, finished or not bound does not count as bound.
  const report = {
    contract: "implementer.v1",
    recorded_at: "2026-10-24T10:00:00.000Z",
    report: {},
  };
  bind(main, main, "ORV-1-done", { result: report });
  bind(main, main, "ORV-1-closed", {
    closed: { reason: "no_report", closed_at: "2026-10-24T10:00:00Z" },
  });
  seedTask(main, "ORV-1", "ORV-1-unbound", {
    envelope: validEnvelope(main, { task_id: "ORV-1-unbound" }),
  });
  for (const [, form] of UNKNOWN_CALLS) allowed(call(main, bash(u, form)));
});

test("ORV-138 row 59: a subagent's unknown call is not judged by switch-1", () => {
  const { main, u } = worldWithOther();
  bind(main, main);
  for (const [, form] of UNKNOWN_CALLS) allowed(call(main, bash(u, form, "asub1")));
});

test("ORV-138 row 59: when the records cannot be read an unknown call is blocked as a switch form is, and a call that can be read keeps its verdict", () => {
  const { main, wt } = world();
  const dir = join(main, ".orivilo", "runs", "ORV-1", "ORV-1-bad");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "envelope.json"), "{ not json");
  for (const [, form] of UNKNOWN_CALLS) {
    blocked(call(main, bash(wt, form)), /the call could not be read/, /cannot be read/);
  }
  allowed(call(main, bash(wt, "git status")));
});

test("ORV-138 row 61: switch-1 reads the records of CLAUDE_PROJECT_DIR, so a cwd left in a second repository hides no bound envelope (RV2-5)", () => {
  const { main } = world();
  bind(main, main, "ORV-1-main");
  const other = makeRepo();
  blocked(call(main, bash(other, `cd ${main} && git switch x`)), /ORV-1-main/);
  // A switch in the second repository's own checkout is none of the bound envelope's.
  allowed(call(main, bash(other, "git switch x")));
});

test("ORV-138 row 61: with CLAUDE_PROJECT_DIR unset the records come from the call's cwd", () => {
  const { main, wt } = world();
  bind(main, wt, "ORV-1-bound");
  // Each form of "Branch switch forms" (the row 24 list) is blocked with the variable unset too.
  for (const command of FORMS(wt)) {
    blocked(callWith(undefined, bash(wt, command)), /ORV-1-bound/);
  }
  blocked(callWith(undefined, bash(main, `git -C ${wt} switch x`)), /ORV-1-bound/);
  // From a cwd in a second repository the records are that repository's own.
  const other = makeRepo();
  allowed(callWith(undefined, bash(other, `cd ${wt} && git switch x`)));
  bind(other, other, "ORV-1-other");
  blocked(callWith(undefined, bash(other, "git switch x")), /ORV-1-other/);
});

test("ORV-138 row 61: a CLAUDE_PROJECT_DIR that is no repository leaves the records unreadable: a switch form is blocked and other calls keep their verdict", () => {
  const { wt } = world();
  const plain = realpathSync(mkdtempSync(join(tmpdir(), "ovl-plain-")));
  blocked(callWith(plain, bash(wt, "git switch x")), /cannot be read/);
  allowed(callWith(plain, bash(wt, "git status")));
});

// ORV-390 rule stop-1 (docs/specs/ORV-390/spec.md rows 1 to 8). Every command below is text handed to
// judge(): nothing here runs it.

let stopWorld;

/** The verdicts of one command for the main session and for a subagent, with no envelope anywhere. */
function verdicts(command) {
  stopWorld ??= world();
  const { main } = stopWorld;
  return [undefined, "asub1"].map((agent) => call(main, bash(main, command, agent)));
}

/** Each command is refused for both, and the message names `named` and says what to do in its place. */
function refuses(named, commands) {
  for (const command of commands) {
    for (const result of verdicts(command)) {
      assert.equal(result.code, 2, `not refused: ${command}`);
      blocked(result, /rule stop-1/, /stop your own process by its id/, /time limit end it/);
      assert.ok(result.stderr.includes(`\`${named}\``), `${command}: ${result.stderr}`);
    }
  }
}

/** Each command is allowed for both. */
function passes(commands) {
  for (const command of commands) {
    for (const result of verdicts(command)) {
      assert.deepEqual(result, { code: 0, stderr: "" }, command);
    }
  }
}

test("ORV-390 row 1: pkill and killall are refused with any option, by path, after runners and in every construct", () => {
  for (const name of ["pkill", "killall"]) {
    refuses(name, [
      `${name} cat`,
      `${name} -f "cat"`,
      `${name} -9 -u me node`,
      `/usr/bin/${name} node`,
      `"${name}" node`,
      `${name.toUpperCase()} node`,
      `sudo ${name} node`,
      `nice -n 5 ${name} node`,
      `timeout 5 ${name} node`,
      `nohup env A=1 ${name} node`,
      `command ${name} node`,
      `for p in a b; do ${name} $p; done`,
      `while true; do ${name} node; sleep 1; done`,
      `(${name} node)`,
      `{ ${name} node; }`,
      `echo $(${name} node)`,
      `echo \`${name} node\``,
      `cd /tmp && ${name} node`,
      `ls; ${name} node`,
      `false || ${name} node`,
      `ls | ${name} node`,
      `ls\n${name} node`,
    ]);
  }
});

test("ORV-390 row 2: a kill in a call that looks processes up is refused, whichever tool looks", () => {
  refuses("kill", [
    "kill $(pgrep -f vite)",
    "kill -9 `pidof node`",
    "P=$(pgrep x); kill $P",
    "ps aux | grep vite; kill 123",
    "kill $(lsof -ti :3000)",
    "fuser 3000/tcp; kill 123",
    "/bin/kill $(/usr/bin/pgrep x)",
    "for p in $(pgrep x); do sudo kill $p; done",
  ]);
});

test("ORV-390 row 2: a kill handed to xargs is refused, whatever xargs options stand before it", () => {
  refuses("kill", [
    "lsof -ti :3000 | xargs kill -9",
    "cat pids | xargs kill",
    "cat pids | /usr/bin/xargs /bin/kill",
    "cat pids | sudo xargs kill",
    "cat pids | xargs sudo kill",
    "cat pids | xargs -0 -r kill",
    "cat pids | xargs -rn1 kill",
    "cat pids | xargs -n 1 kill",
    "cat pids | xargs -rn 1 kill",
    "cat pids | xargs -I {} kill {}",
    "cat pids | xargs -I{} sh -c 'kill {}'",
    "cat pids | xargs -a list kill",
    "cat pids | xargs -d x kill",
    "cat pids | xargs -E EOF kill",
    "cat pids | xargs -Ipid kill pid",
    "cat pids | xargs -J % kill %",
    "cat pids | xargs -L 1 kill",
    "cat pids | xargs -P 2 kill",
    "cat pids | xargs -R 2 kill",
    "cat pids | xargs -S 255 kill",
    "cat pids | xargs -s 100 kill",
    "cat pids | xargs -t -- kill",
    "cat pids | xargs --arg-file list kill",
    "cat pids | xargs --delimiter x kill",
    "cat pids | xargs --max-args 1 kill",
    "cat pids | xargs --max-procs 2 kill",
    "cat pids | xargs --max-chars 100 kill",
    "cat pids | xargs --process-slot-var V kill",
    "cat pids | xargs --no-run-if-empty kill",
  ]);
  refuses("pkill", ["cat names | xargs -n 1 pkill"]);
  passes([
    "cat files | xargs grep -n kill",
    "cat files | xargs -I kill echo kill",
    "cat files | xargs -n 1 echo pkill",
    "ls | xargs",
  ]);
});

test("ORV-390 row 2: fuser with -k is refused, and without it is allowed", () => {
  refuses("fuser -k", [
    "fuser -k 3000/tcp",
    "fuser -mk /mnt",
    "fuser -ki 3000/tcp",
    "fuser -n tcp -k 3000",
    "fuser --kill 3000/tcp",
    "sudo fuser -k 3000/tcp",
  ]);
  passes(["fuser 3000/tcp", "fuser -v 3000/tcp", "fuser -SIGKILL 3000/tcp", "fuser ./-k"]);
});

test("ORV-390 row 3: a kill of everything, process -1 or 0, is refused", () => {
  for (const [named, command] of [
    ["kill -1", "kill -9 -1"],
    ["kill -1", "kill -- -1"],
    ["kill -1", "kill -TERM -1"],
    ["kill -1", "kill -s KILL -1"],
    ["kill -1", "kill -9 -- -1"],
    ["kill -1", 'kill -9 "-1"'],
    ["kill 0", "kill 0"],
    ["kill 0", "kill -9 0"],
    ["kill 0", "kill -- 0"],
    ["kill 0", "kill 12345 0"],
    ["kill 0", "kill -n 9 0"],
    ["kill 0", "sudo /bin/kill --signal KILL 0"],
  ]) {
    refuses(named, [command]);
  }
});

test("ORV-390 row 4: an app closed by its name through osascript is refused", () => {
  refuses("osascript", [
    `osascript -e 'quit app "Notes"'`,
    `osascript -e 'quit application "Notes"'`,
    `osascript -e 'tell application "Terminal" to quit'`,
    `osascript -e 'tell app "Terminal" to quit'`,
    `osascript -e "tell application \\"Terminal\\" to quit"`,
    `osascript -e "tell application \\"$APP\\" to quit"`,
    `osascript -e 'Tell Application "Notes"' -e 'Quit' -e 'end tell'`,
    `/usr/bin/osascript -e 'quit app "Notes"'`,
    `osascript <<'EOF'\ntell application "Notes"\n  quit\nend tell\nEOF`,
    `osascript <<-"EOF"\n\tquit app "Notes"\n\tEOF`,
    `osascript <<< 'quit app "Notes"'`,
  ]);
  passes([
    `osascript -e 'tell application "Notes" to activate'`,
    `osascript -e 'display notification "quit"'`,
    "osascript script.scpt",
    `cat <<'EOF'\nquit app "Notes"\nEOF`,
    `cat <<'EOF'\nquit app "Notes"\nEOF\nosascript script.scpt`,
  ]);
});

test("ORV-390 row 5: one process by its own number or job is allowed", () => {
  passes([
    "kill 12345",
    "kill -9 12345",
    "kill -TERM 12345 12346",
    "kill $!",
    'kill "$PID"',
    "kill %1",
    "kill -- -12345",
    "kill -1 12345",
    "kill -0 12345",
    "kill -s 0 12345",
    "kill -n 0 12345",
    "kill --signal 0 12345",
    'kill "$(cat server.pid)"',
    'kill "0$N"',
  ]);
});

test("ORV-390 row 6: a call that only names them is allowed", () => {
  passes([
    "grep -rn pkill docs",
    'git commit -m "docs: never pkill; killall -9 or kill -9 -1"',
    "echo pkill -f cat",
    "echo 'kill $(pgrep x)'",
    "man killall",
    "command -v pkill",
    "which killall",
    "cat <<'EOF'\npkill -f cat\nkill 0\nEOF",
    "git status # pkill node",
    "pgrep -f vite",
    "ps aux; lsof -i :3000",
    'while pgrep -f "^node scripts/quality-gate.mjs" >/dev/null; do sleep 15; done',
  ]);
});

test("ORV-390 row 7: a refused form as the literal text after -c of sh, bash or zsh is refused", () => {
  for (const shell of ["sh", "bash", "zsh"]) {
    refuses("pkill", [
      `${shell} -c 'pkill node'`,
      `/bin/${shell} -c "pkill node"`,
      `${shell} -lc 'pkill node'`,
      `${shell} -c -x 'pkill node'`,
      `${shell} -e -c -- 'pkill node'`,
      `sudo ${shell} -c 'ls && pkill node'`,
    ]);
  }
  refuses("pkill", [
    "bash -o pipefail -c 'pkill node'",
    "bash -eo pipefail -c 'pkill node'",
    "bash +O extglob -c 'pkill node'",
    "bash --rcfile rc -c 'pkill node'",
    "bash --init-file rc -c 'pkill node'",
    "bash --norc -c 'pkill node'",
  ]);
  refuses("kill", [
    "bash -c 'kill $(pgrep x)'",
    'bash -c "kill \\$(pgrep x)"',
    "P=$(pgrep x) sh -c 'kill $P'",
    "kill $(sh -c 'pgrep x')",
    "sh -c 'cat pids | xargs kill'",
  ]);
  passes([
    "sh -c 'echo pkill'",
    "sh -c 'kill 12345'",
    "sh script.sh -c 'pkill node'",
    "sh -- -c 'pkill node'",
    "python3 -c 'pkill'",
    'sh -c "$CMD; pkill node"',
    'sh -c "pkill $NAME"',
    "sh -c",
    "bash 'pkill node'",
    "bash --norc 'pkill node'",
    // one level deep, no further
    `sh -c "sh -c 'pkill node'"`,
  ]);
});

test("ORV-390 row 8: a call the reader cannot read keeps the verdict it had", () => {
  passes(["watch pkill node", "ls a(b|c); pkill node", "sh -c 'watch pkill node'"]);
  // So deep that the reader throws. A subagent's call was never read before stop-1, so it stays
  // allowed. (A main-session call of this kind already threw in switch-1.)
  const { main } = stopWorld;
  allowed(call(main, bash(main, "$(".repeat(50000), "asub1")));
});

test("ORV-390 row 8: the earlier rules keep their verdict and their reason, beside stop-1", () => {
  const { main, wt } = world();
  bind(main, wt, "ORV-1-bound");
  const both = call(main, bash(wt, "git switch x; pkill node"));
  blocked(both, /ORV-1-bound/, /rule stop-1/);
  const sub = call(main, bash(wt, "git worktree remove x; pkill node", "asub1"));
  blocked(sub, /must not remove or prune a worktree/, /rule stop-1/);
  blocked(call(main, bash(wt, "pkill node")), /rule stop-1/);
  assert.deepEqual(
    heartbeatLines(main)
      .filter((b) => b.hook === "worktree-guard")
      .map((b) => b.decision),
    ["block", "block", "block"],
  );
});
