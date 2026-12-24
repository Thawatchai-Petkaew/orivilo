# The full gate in a Claude cloud session

For the case in `SKILL.md`, "When GitHub cannot run the checks". Run it once in a fresh session, in the background and as one script, because a cloud session keeps no variables between two calls. Put the PR number in for `<n>`.

```bash
set -e
# The PR's head, with the full history CI checks out
git fetch -q --unshallow origin
git fetch -q origin "pull/<n>/head" && git checkout -q -B "pr-<n>" FETCH_HEAD
pnpm install --frozen-lockfile

# Postgres 17, as in CI
(dockerd > /tmp/dockerd.log 2>&1 &)
timeout 60 sh -c 'until docker info > /dev/null 2>&1; do sleep 1; done'
docker run -d --name gate-pg -e POSTGRES_PASSWORD=postgres -p 127.0.0.1:5432:5432 postgres:17
export TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres REQUIRE_DB_TESTS=1

# The pinned Chromium: the network blocks Playwright's host, Google's serves the same version
read -r REV VER < <(node -p 'const b = require(require("fs").realpathSync("node_modules/.pnpm/node_modules/playwright-core/browsers.json")).browsers.find((b) => b.name === "chromium-headless-shell"); b.revision + " " + b.browserVersion')
export PLAYWRIGHT_BROWSERS_PATH=$HOME/gate-browsers
D=$PLAYWRIGHT_BROWSERS_PATH/chromium_headless_shell-$REV; mkdir -p "$D"
curl -fsSo /tmp/shell.zip "https://storage.googleapis.com/chrome-for-testing-public/$VER/linux64/chrome-headless-shell-linux64.zip"
unzip -q /tmp/shell.zip -d "$D" && mv "$D/chrome-headless-shell-linux64" "$D/chrome-linux"
ln -s chrome-headless-shell "$D/chrome-linux/headless_shell" && touch "$D/INSTALLATION_COMPLETE"

# git 2.50 or later: the machine has 2.43, where two merge guard tests fail
nix --extra-experimental-features nix-command build -f https://channels.nixos.org/nixos-unstable/nixexprs.tar.xz gitMinimal --out-link "$HOME/gate-git"
export PATH=$HOME/gate-git/bin:$PATH

set +e
pnpm check:knowledge # in CI, not in the gate
pnpm quality-gate
docker rm -f gate-pg
```

## What differs from GitHub's run

Measured on 2026-12-25 on `develop` at `cb757b2`, 4 CPUs and 15 GB: about half an hour in all, against 19 minutes on GitHub (run 51532675672). The test counts were the same on both: 1,271 script tests and 15,482 package tests passed.

- **One failure that says nothing about the PR.** The cloud machine has no IPv6. `apps/web/server/read-ports.test.ts`, test P2, then leaves an uncaught `connect EAFNOSUPPORT ::1`, so the `@orivilo/web` run ends with an error although all its tests pass, and the gate's `test` step fails. Quote it as it is and never call that run a pass. Delete this point when `read-ports.ts` handles the error (ORV-386).
- **No gate record for `merge-check`.** It reads the records under the git-ignored `.orivilo/` on the owner's Mac, and nothing from the cloud machine reaches them.
