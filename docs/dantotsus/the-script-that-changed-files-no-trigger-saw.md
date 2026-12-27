---
date: 2026-12-27
introduced-at: implementation
detected-at: review
severity: medium
related-pr: '#181'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/knowledge-triggers.core.ts, scripts/hooks/hook-events.ts]
time-to-detect: hours
tags: [hooks, harness, knowledge-corpus, concurrency, mois-des-darons]
zone: scripts/hooks/checks/knowledge-triggers.core.ts
weak-point: prose-stands-in-for-a-check
recurs: [the-file-renamed-where-its-entry-could-not-see]
---

# The script that changed files no trigger saw

## User impact

None reached production. PR #604 added the deletion of a task, and its first commit let a member lose points at the instant a vote closed. The code review reproduced it on Postgres (`technical-validation-2026-12-26-2324.md`, E02).

| | Seen | Expected |
| --- | --- | --- |
| A declaration and a deletion of one task, together | 201 with 37 points, and 204. The success points to no task | one of the two is refused |
| `a-new-delete-turns-every-existence-check-into-a-race.md`, written after PR #473 for this race | read by the session at 23:30, after the review | printed at 23:16, when it wrote `votes.repository.ts` |

It cost a fix commit and a second review.

## Causal chain

- The first commit read the task without its lock in the declaration.
  - The session did not know the entry. It found it with `grep` while fixing the review's finding (transcript, 23:30:38).
    - The entry has a path trigger, `apps/*/api/src/**/*.repository.ts`, and the session had just written that kind of file.
      - It wrote every file of the change from one command, `cd apps/mois-des-darons` then `python3 - <<'EOF'`, with the paths built inside the script (`T='api/src/tasks/'`, then `T+'votes.repository.ts'`).
        - The hook matched a path trigger against the words of the command, with strings and heredocs removed.

          ```ts
          const tokens = kind === 'commands' ? splitPathTokens(subject) : []; // ❌ the words typed, not the files changed
          ```

## Root cause of occurrence

*Thought a command names the files it changes, actually a script names them inside itself, or from the folder it moved to.* (Method)

The entry of PR #118 saw it. It wrote « A script, a `find -exec` or a tool that writes files it never names on the command line still passes », then put the fix under **Proposed**: « match `paths` triggers on `PostToolUse(Bash)` against the files the call changed, read from `git status --porcelain` ». Nobody shipped the proposal.

## Detection failure causes

- **Hook tests:** they covered `git mv` with a full path, the case that had failed.
- **Self-validation:** the tests of the author played a vote against a deletion, the pair the spec named. The spec said « No success can point to the task », so nobody played that pair.
- **Code review:** it caught the race. It is the station after.

## Countermeasure

PR #604 locked the task row in the declaration, in `905ac7f2d`, with a held-lock test for each order.

## Eradication

**Type:** DevX check (level 2). After each Bash call, passed or failed, the hook matches path triggers against the files git says are not committed. How a file was changed no longer matters.

**Reference:** the commit adding this file.

```diff
-export function splitPathTokens(command: string): string[] {
+function listUncommittedFiles(world: HookWorld): string[] {
+  const { stdout } = world.run('git', ['status', '--porcelain', '--untracked-files=all']);
+  return stdout.split('\n').flatMap((line) => line.slice(STATUS_WIDTH).split(' -> '));
+}
```

The token matching is deleted. The property it had and this drops: an entry no longer prints when a command only names a path, to read it for example. During this sweep that rule had printed entries about specs for a `grep` that wrote nothing. A file written and committed inside one command stays unseen.

**Proof it can fail:** `prints the entry of a file rewritten by a script, which no command names` replays the heredoc. The check of `main` prints nothing for it. In this sweep the new check printed three entries right after a heredoc edit of `tasks.queries.ts`.

**Similar instances:** every entry with a path trigger gains from it, `grep -l 'paths:' docs/knowledge/*.md`. `git status` takes 30 ms here (measured).
