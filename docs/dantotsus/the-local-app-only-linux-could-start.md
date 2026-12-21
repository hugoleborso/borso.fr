---
date: 2026-12-17
introduced-at: implementation
detected-at: local
severity: medium
related-pr: '#509'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/dev-server.sh, scripts/local-postgres.sh, scripts/install-repo-deps.sh, scripts/kaizen.sh]
time-to-detect: months
tags: [shell, harness, tooling, sandbox, visual-validation]
zone: scripts/local-postgres.sh
recurs: none (the first time the local app itself could not start; PR #199 and PR #243 met macOS in a single check)
---

# The local app only Linux could start

## User impact

The session shipping PR #509 ran on the operator's Mac and could not start the app. It wrote a stand-in API in memory, so the first visual validation left 5 of 39 rows unverified (`visual-validation-2026-12-16-0120.md`, measured).

| | Seen | Expected |
| --- | --- | --- |
| `scripts/dev-server.sh start pragma` on macOS | stopped on `setsid`, `flock` and `/usr/lib/postgresql/16/bin` (friction log, 2026-12-15 13:32) | the site, its API and a seeded Postgres |
| the first commit on macOS | four checks stopped on `declare -A` (friction log, 2026-12-16 01:13) | the checks run |

## Causal chain

- Five rows of the spec had no endpoint to run against.
  - The API behind the screen was a stand-in, started by hand with the site.
    - A hand-started site has no `stop`. The session reached for `pkill -f`, and `no-broad-kill` refused it at 01:16.
  - `dev-server.sh` and `local-postgres.sh` stopped on commands macOS does not ship.

    ```bash
    setsid bash -c 'echo $$ >"$1"; cd "$2" && exec pnpm dev' _ … # ❌ no setsid on macOS
    flock 9                                                      # ❌ no flock on macOS
    PG_BIN="/usr/lib/postgresql/${PG_VERSION}/bin"               # ❌ Debian's path
    ```

    - `flock` came with `73e3dbcdc` (2026-05-12) and `setsid` with `b48ce3675` (2026-11-16).

## Root cause of occurrence

*Thought every session runs in the claude.ai/code sandbox, which is Debian. Actually the operator also starts sessions from the desktop app, and those run on his Mac.* (Machine)

The header of `local-postgres.sh` said it: "Boot a sandbox-owned Postgres". Every gate that could answer for another system, CI included, runs on Linux too.

## Detection failure causes

- **CI:** every job runs on Ubuntu, so a command only Linux ships always passes.
- **Session start:** `install-repo-deps.sh` checked `jq`, `pnpm` and the browser, and never the version of bash.

## Countermeasure

The session installed Homebrew's bash, then ran the API against a `postgres:17-alpine` container. The second visual validation read 20 PASS and nothing unverified.

## Eradication

**Type:** DevX check (level 2).

**Reference:** the commit adding this file (`fix-commits: [self]`).

- `dev-server.sh` starts the server with bash's own job control, which gives it its process group on both systems.
- `local-postgres.sh` locks through perl, which both systems ship, and reads Homebrew's path on macOS.
- `install-repo-deps.sh` refuses a bash older than 4 at session start, with the command that fixes it.
- `kaizen.sh balance` uses a pattern that macOS's awk reads.

```diff
-      setsid bash -c 'echo $$ >"$1"; cd "$2" && exec pnpm dev' _ "$GROUP_FILE" "$REPO_ROOT/apps/$APP" \
+      set -m
+      bash -c 'cd "$1" && exec pnpm dev' _ "$REPO_ROOT/apps/$APP" >"$LOG_FILE" 2>&1 </dev/null &
```

**Proof it can fail:** `/bin/bash scripts/install-repo-deps.sh`, which is bash 3.2 on the Mac, stopped with "bash 3.2.57(1)-release is too old for the scripts here. Run: brew install bash".

`dev-server.sh` started, found again and stopped `borso-fr` on the Mac. `local-postgres.sh` started, stopped and wiped a cluster in a Debian container, two starts at once included.

**The gap:** no check refuses a new Linux-only command, because no CI job runs on macOS. A real cluster on the Mac is unproven until Postgres is installed there, which is [`postgres-on-the-operators-mac`](../operator-backlog/postgres-on-the-operators-mac.md).

**Similar instances:** `grep -rnE '\b(setsid|flock)\b|date -d|readlink -f|grep -P' scripts .husky` leaves two. `.husky/pre-push` asks `command -v flock` first. `check-negative-claims-are-dated.sh` falls back when `date -d` fails.
