---
date: 2026-12-07
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#462'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/shell-command.core.ts, scripts/hooks/shell-command.core.test.ts]
time-to-detect: minutes
tags: [hooks, harness, tooling, pnpm]
zone: scripts/hooks/shell-command.core.ts
recurs: none (the earlier hook entries missed a tool or an event, this one missed a word inside one command)
---

# The hook that read timeout as the command

## User impact

A back-e2e run meant for one test file ran the whole pragma suite. The
`no-test-double-dash` hook exists to refuse that command, and it let it run.

| | Seen | Expected |
| --- | --- | --- |
| `timeout 590 pnpm --filter @borso-app/pragma run test:e2e -- <file>` on PR #462 | 60 files, 568 tests, 280 s (measured, Vitest summary) | a refusal before the run, then one file in about 9 s (measured on the rerun) |

## Causal chain

- The whole suite ran instead of one file.
  - `no-test-double-dash` passed the command.
    - The check looks for a simple command named `pnpm`, and `listShellCalls`
      named this one `timeout`, with `pnpm` as its fifth word.

## Root cause of occurrence

*Thought the first word of a simple command is the program that runs,
actually wrappers such as `timeout`, `env`, `nice` and `nohup` run the
program named later in their arguments.*

`scripts/hooks/shell-command.core.ts` before this fix pushed one call per
`Command` node, `name: node.name.value`, and nothing for the command a
wrapper runs.

## Detection failure causes

- **Unit tests:** every test of `listSimpleCommands` and of the checks built
  on it wrote the program first. None put a wrapper in front.
- **The knowledge trigger:** the entry on the same trap printed before the
  call, as context that does not stop a command.

## Countermeasure

`listShellCalls` lists the wrapper's call, then the call it runs, after its
options, its assignments and a duration. It recurses, so
`env A=1 nice -n 5 git push` yields `env`, `nice` and `git`.

## Eradication

**Type:** DevX check (level 2)

**Reference:** the commit adding this file.

```diff
-    calls.push({
-      name: node.name.value,
-      words: node.args.map(readWord),
-      stdin: readHereDocument(node),
-    });
+    calls.push(
+      ...withWrappedCalls({
+        name: node.name.value,
+        words: node.args.map(readWord),
+        stdin: readHereDocument(node),
+      }),
+    );
```

The fix lives in the parser every command check shares, so each check that
matches on a program name now sees it behind a wrapper too.

**Proof it can fail:** with the old `shell-command.core.ts` restored, the new
test "refuses it behind timeout too, as the PR #462 session ran it past this
hook" fails (`1 failed | 13 passed`). With the fix it passes, and
`shell-command.core.ts` keeps 100% coverage and a 100% Stryker score.

**Similar instances:** `grep -rln "shell-command.core" scripts/hooks --include=*.ts`
lists eight modules that read calls by name, among them `no-broad-kill`,
`no-discarding-reset`, `no-swallowed-push` and `pull-request-call`. All of
them now see a wrapped command. `xargs` and `sh -c` stay unread, since what
they run is data rather than words of the call. An option that takes a
word as its value, such as `timeout -s KILL`, still hides the command
behind it, because no session here wrote one and the table of options it
would need costs more code than the case.
