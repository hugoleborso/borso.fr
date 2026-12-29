---
date: 2026-12-29
introduced-at: implementation
detected-at: review
severity: medium
related-pr: '#545'
fix-commits: [self]
eradication-kind: detection
eradication-paths: [scripts/hooks/worked-checkout.core.ts, scripts/hooks/shell-command.core.ts, scripts/hooks/pull-request-call.core.ts, scripts/hooks/checks/gh-pr-create.core.ts, scripts/hooks/checks/knowledge-triggers.core.ts, scripts/hooks/checks/agent-after-route.core.ts, scripts/hooks/checks/api-change-needs-validation.core.ts, scripts/hooks/checks/merge-deploys-prod.core.ts, scripts/hooks/checks/merge-strands-no-work.core.ts]
time-to-detect: 8 days
tags: [hooks, harness, git, agents, worktree]
zone: scripts/hooks/checks/gh-pr-create.core.ts
recurs: [the-pull-request-hooks-read-the-checkout]
---

# Claude hooks: a clean pull request refused for 1 file of another checkout instead of 0

## User impact

The operator waits for a pull request that a hook refuses for no reason, or
gets one opened over work nobody committed. Each row was measured with the real
`hook.ts`, on a repository with one main checkout and two worktrees. The call
starts in the main checkout.

| | Seen | Expected |
| --- | --- | --- |
| Main has 1 file not committed, `cd <clean worktree> && gh pr create` | Refused, naming the file of main | Not refused for that file |
| Main is clean, `cd <worktree with 1 file not committed> && gh pr create` | The file is not reported | Refused, naming the file |
| Main has 1 app file changed, `cd <clean worktree> && python3 a.py` | The agent is told to run `/route` for the file of main | Nothing |
| Main is clean, `cd <worktree with 1 app file changed> && python3 a.py` | Nothing | The agent is told to run `/route` |

## Causal chain

- `gh pr create` from a clean worktree is refused for a file of the main checkout
  - `git status --porcelain` answers for main. ACTUAL ` M apps/a/INVARIANTS.md`, EXPECTED nothing
    - The runner runs each `git` of a check in the folder of `input.cwd`. ACTUAL main, EXPECTED the worktree
      - ❌ `gh-pr-create.core.ts` reads `git status` and names no folder

        ```ts
        const status = world.run('git', ['status', '--porcelain']);
        ```

        - `input.cwd` is the folder before the command runs. The `cd` is inside the command, and the parser that follows it, `readPullRequestCall`, kept the folder to itself

- Trigger: `cd <clean worktree> && gh pr create`, with one file changed in main.

## Root cause of occurrence

*Thought a command works in the folder its call starts in, actually a `cd` inside the command moves it, and `cwd` still names the folder before.* (Machine)

[The hooks reference](https://code.claude.com/docs/en/hooks) describes `cwd` as « Current working directory when the hook is invoked ». Before a call, that is before its `cd`.

`b7a88f99c` made the runner run each check in the checkout of `input.cwd`. A call that starts in a worktree has been judged right since, which made the belief look true. `HookWorld.run` takes no folder, so a check that needs another one gets no sign of it.

## Detection failure causes

- **Typing:** `world.run('git', args)` compiles with no folder.
- **Tests:** their world answered `git status` the same way whatever the folder, so no test could tell two checkouts apart.
- **Review:** [the-pull-request-hooks-read-the-checkout](./the-pull-request-hooks-read-the-checkout.md) named the class as open and proposed one resolver. Nobody built it.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| The shell parser gives each command its folder, and a check reads git there | ours | Right on the four rows above. A subshell gives its folder back when it closes |
| `git -C <folder>` typed in each check | [git](https://git-scm.com/docs/git), « Run as if git was started in &lt;path&gt; instead of the current working directory » | It needs the folder first. `merge-strands-no-work.core.ts` typed it with `input.cwd`, and missed the `cd` all the same. The shared world adds it for every check |
| Refuse a `cd` to another checkout | ours | Not built. Worktree agents are told to work that way |
| The runner moves `world` for every check | ours | Not built. One call can work in two checkouts, and only the check knows which one it judges |
| Leave as is | | The four rows above |

## Countermeasure

`listShellCalls` says in which folder each command runs. `worked-checkout.core.ts` turns that folder into a `world` whose `git` reads that checkout. The three copies of the `cd` tracking are now one, in the parser.

## Eradication

The checks on a pull request read the checkout where `gh` runs. The checks after a call read each checkout the call worked in. Each has a test whose two checkouts answer differently.

**Reference:** the commit adding this file.

```diff
-    const status = world.run('git', ['status', '--porcelain']);
+    const status = readGitIn(directory, input, world).run('git', ['status', '--porcelain']);
```

The same command on the real `hook.ts`, with main clean and the worktree not:

```
[open-pr] Commit and push these first, in a call of their own:
[open-pr]  M apps/a/INVARIANTS.md
```

| Way | Run | Result |
| --- | --- | --- |
| is judged on the checkout the command moves to, whatever the one it starts in holds | `scripts/hooks/checks/gh-pr-create.core.test.ts`, planted in `scripts/hooks/checks/gh-pr-create.core.ts`. Before, `cd <worktree> && gh pr create` is judged on the files of main | refused |
| prints the files of the checkout the call works in, and none of the one it starts in | `scripts/hooks/checks/knowledge-triggers.core.test.ts`, planted in `scripts/hooks/checks/knowledge-triggers.core.ts`. Before, a call in a worktree is answered with the files of main | refused |
| reads the checkout the call works in, and not the one it starts in | `scripts/hooks/checks/agent-after-route.core.test.ts`, planted in `scripts/hooks/checks/agent-after-route.core.ts`. Before, an app file of main asks for `/route` in a clean worktree | refused |
| reads the records of the checkout the command moves to | `scripts/hooks/checks/api-change-needs-validation.core.test.ts`, planted in `scripts/hooks/checks/api-change-needs-validation.core.ts`. Before, the validation records are read on the branch of main | refused |
| compares the HEAD of the worktree the command moves to | `scripts/hooks/checks/merge-deploys-prod.core.test.ts`, planted in `scripts/hooks/checks/merge-deploys-prod.core.ts`. Before, the notice of a merge lists what the branch of main deploys | refused |
| refuses a merge from the worktree the command moves to, when that one holds the work | `scripts/hooks/checks/merge-strands-no-work.core.test.ts`, planted in `scripts/hooks/checks/merge-strands-no-work.core.ts`. Before, the work left in the worktree is not seen | refused |
| refuses a merge launched after cd %s, when the checkout the session runs in holds the work | `scripts/hooks/checks/merge-strands-no-work.core.test.ts`, planted in `scripts/hooks/checks/merge-strands-no-work.core.ts`. The first version of this fix let `cd /tmp && gh pr merge` lose uncommitted work, and the review found it | refused |
| stays where it was after a move in %s | `scripts/hooks/shell-command.core.test.ts`, planted in `scripts/hooks/shell-command.core.ts`. Before, a `cd` inside a pipe moved the rest of the command | refused |
| `bash run.sh`, where the script moves to a worktree | `node scripts/hooks/hook.ts`, on a worktree with 1 app file changed. It reads the folder the call starts in | passes |
| A folder the parser does not read, as `cd $HOME/<worktree>`, `cd ~/<worktree>`, `pushd <worktree>` or `cd` inside `bash -c` | `node scripts/hooks/hook.ts`, once for each, on the same worktree | passes |
| Two commands in one pipe, `cd <worktree> \| pwd`, or a move after `!` or `time` | `scripts/hooks/shell-command.core.ts`, read by the review with each | passes |
| A file written by its full path, from another checkout | `node scripts/hooks/hook.ts`, after a Python command that writes to an absolute path | passes |
| A new check calls `world.run('git', ...)` and names no folder | read in `scripts/hooks/check.core.ts`, where the type allows it | passes |
