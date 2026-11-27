---
date: 2026-10-29
introduced-at: conception
detected-at: review
severity: low
related-pr: '#236'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/kaizen.sh, scripts/kaizen.test.ts]
time-to-detect: minutes (seen when the archive was read before committing)
tags: [meta, harness, kaizen, session-start]
zone: scripts
recurs: [the-friction-log-that-arrived-twice]
---

# The friction log that adopted another session's lines

## User impact

PR #236's session opened with `KAIZEN.md carries 7 entries logged earlier in
this task`. It had logged none. `scripts/kaizen.sh archive
meta/preview-environment-cleanup` then wrote nine lines into the branch:
seven hook refusals stamped 03:28 to 04:01, from a task that ended hours
before this one began, and the two this session wrote. They were removed by
hand before the commit. Expected: a new session starts with an empty log, and
its archive holds only its own lines.

## Causal chain

- The archive carried seven lines from another task.
  - `archive` copies every entry in `KAIZEN.md`, and the file still held
    them.
    - The earlier session never archived, so nothing drained the file. The
      file is gitignored at the checkout's root, so a new session on the same
      checkout opened the same file.
      - SessionStart reported the leftovers as this task's. Commit
        `848717821`, written by an agent, wrote the message:

        ```sh
        log "KAIZEN.md carries ${kaizen_entries:-0} entries logged earlier in this task"  # ← ❌ a checkout's file, read as a task's
        ```

        Its commit message says "Subsequent sessions report how many entries
        the task already carries."
        - The log's scope came from commit `9d698e854`, which gitignored it
          as a "Per-session kaizen scratch file ... Local-only by design". It
          was designed on hosted sessions, where each container starts with
          no file. Nobody decided whether the log belongs to the task, the
          session or the checkout, so each new use found a different leak.
          **Method.**

## Root cause of occurrence

*Thought each session starts with an empty log, actually a local checkout
keeps whatever the last unarchived session left.* Method: the log is one
gitignored file per checkout, and its scope was set by the hosted case and
never decided.

The same undecided scope produced
[`the-friction-log-that-arrived-twice`](./the-friction-log-that-arrived-twice.md)
and
[`the-friction-log-that-never-left-the-container`](./the-friction-log-that-never-left-the-container.md).

## Detection failure causes

- **SessionStart:** it checked only whether the file existed, and called any
  entries "logged earlier in this task". It compared nothing with the session
  reading them.
- **Review:** caught here, by reading the archived file before committing it.

## Countermeasure

The seven lines were removed from the archive before the commit in PR #236.

## Eradication

**Type:** code diff (level 1 — structural impossibility)

> **Superseded mechanism.** A log named after its branch holds no other branch's lines, so there is nothing for a new session to adopt and nothing to park. The test `appends what was seen and where to the branch's own log` in `scripts/kaizen.test.ts` holds it. The log is now `docs/kaizen/<branch>.md`, a tracked file the branch commits from its first line, written by `scripts/kaizen.sh log`. `archive`, the drain, the session id and parking, `sweep-input`, the `gh pr create` count and the gitignore lines are deleted.

**Reference:** this commit, on the kaizen branch for PR #236.

**The actual fix:** the log records the session that opened it, and
`kaizen.sh init`, which runs at every SessionStart, moves a log owned by
another session to `KAIZEN.<timestamp>.md` and says so. A resumed session
keeps its id and its log. `install-repo-deps.sh` no longer initialises the
file itself, because its call raced the settings entry over the same rename.

```diff
+SESSION="${CLAUDE_CODE_SESSION_ID:-}"
 ensure_file() {
-  [ -f "$KAIZEN_FILE" ] || printf '%s\n' "$HEADER" > "$KAIZEN_FILE"
+  [ -f "$KAIZEN_FILE" ] && return
+  printf '%s\n' "$HEADER" > "$KAIZEN_FILE"
+  [ -z "$SESSION" ] || printf 'Session: %s\n\n' "$SESSION" >> "$KAIZEN_FILE"
 }
   init)
+    park_another_sessions_log
     ensure_file
```

Proof on a scratch repository: session A logs a line and resumes with its log
intact; session B starts and gets
`[kaizen] 1 entries from session A were never archived; moved to KAIZEN.20261029160706.md`
and an empty log; a log with no `Session:` line is parked the same way; with
no session id in the environment, nothing moves, which is today's behaviour.

Not proven yet: that `CLAUDE_CODE_SESSION_ID` reaches a SessionStart hook's
environment. It is set in the Bash tool's environment. If the hook does not
see it, `init` keeps the old behaviour and loses nothing.

**Sibling defects swept:** `pretool-gh-pr-create.sh` logged every refusal as
"a body too thin for the template", including a missing `--body-file`, which
put a wrong line in this same log. It now logs the reason it refused with,
and names the unexpanded-variable case.
