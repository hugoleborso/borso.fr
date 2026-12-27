---
date: 2026-12-27
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#550'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/no-discarding-reset.core.ts, scripts/hooks/checks/no-discarding-reset.core.test.ts]
time-to-detect: days
tags: [hooks, harness, git, agents, validators]
zone: scripts/hooks/checks/no-discarding-reset.core.ts
recurs: [the-guard-that-refused-every-discard-it-saw, the-reset-guard-read-the-wrong-checkout]
---

# The reset refused for naming its checkout

## User impact

The operator saw nothing. Each validator of PR #609 and of the sweep it carried lost its first call, the one its brief orders.

| Moment, 26 and 27 December | Seen | Expected |
| --- | --- | --- |
| 17:17, 18:06, 18:25, 18:58, 02:17, a validator resets its new worktree onto the branch | « discarded uncommitted work without saving it first » | the reset runs, since `git status` printed nothing |
| the same call, the form the hook offers | `{ mkdir -p … && git -C <worktree> diff … && git -C <worktree> reset --hard <branch>; }`, which the worktree guard refuses for an agent | a command the agent can send |

The five times and the form of each command are the `hook:no-discarding-reset` lines of the two friction logs. Four validators wrote the same wall in their own words (17:25, 18:18, 19:06, 02:21).

## Causal chain

- A validator's reset was refused on a tree with no change.
  - Why? It wrote `git -C <its worktree> reset --hard <branch>`.
    - The hook reads the tree before it refuses, and lets a discard through when `git status` prints nothing. It did so only for a command that named no checkout.

      ```ts
      const [lone, ...others] = spans.map(({ words }) => readDiscard(words));
      if (lone?.gitOptions.length !== 0 || others.length > 0) return false; // ❌ any -C is unread
      ```

      - The tree was read from the hook's own folder, so a command that named another folder was left unread and refused as if it held work.
  - Why did the agent not send the offered form? Claude Code's worktree guard refuses a call that holds git beside anything else, and the brief says so.
- The sweeps of PR #582 and PR #593 saw these lines.
  - They counted them with the discards over real changes, 14 and 3, and closed the row as « the hook saves the work ».

A plain `git reset --hard <branch>` passed in two probes of this sweep, one in a `general-purpose` worktree and one in a `technical-validator` worktree. So the brief and the hook's folder were not the cause, which the sweep had first believed.

## Root cause of occurrence

*Thought a command that names its checkout cannot be read, actually git reads it with the same option.* (Method)

`git -C <path> status` reads the tree `git -C <path> reset` would change. Measured through the live hook: `git -C <scratch repository> reset --hard` passed on a clean tree and was refused once a tracked file of that repository was changed, while this checkout held changes of its own both times. The earlier entry `the-reset-guard-read-the-wrong-checkout` had taught the hook that its own folder is not the command's. The pass on a clean tree, added in the sweep of PR #549, kept that lesson by refusing to read at all.

## Detection failure causes

- **Unit tests:** `'git -C ../other reset --hard'` was a case of « still refuses, whose tree it has not read ». The test held the refusal as the wanted behaviour.
- **Sweeps of PR #582 and PR #593:** one row for every refusal of the hook, so a refusal on a clean tree had the decision of a refusal on a dirty one.
- **The validators' reports:** each said the reset was refused and went on, and no report is read for its tooling.

## Countermeasure

None in an application. The validators reset in a second call, in the plain form.

## Eradication

**Type:** DevX check (level 2)

**Reference:** the commit adding this file.

```diff
-  if (lone?.gitOptions.length !== 0 || others.length > 0) return false;
-  const { paths } = lone;
-  if (!paths.every((path) => LITERAL_PATH.test(path))) return false;
+  if (![...gitOptions, ...paths].every((word) => LITERAL_PATH.test(word))) return false;
+  const tracked = world.run('git', ['-C', folder, ...gitOptions, ...TRACKED_CHANGES, ...paths]);
```

`folder` is the folder the command runs in, and the options of the command follow it as they are, so the tree read is the tree the command changes. The review of this sweep found the hook had read a path from the top of the checkout whatever folder the command ran in, so a discard sent from a subfolder was read at the wrong place. A test now sends both forms from a subfolder of a real repository. An option the hook cannot read as plain text, such as `"$W"` or `core.x=1`, is still refused.

**Proof it can fail:** the three tests of a clean checkout run on the hook as it was, and the mutation run of the changed hooks leaves no survivor (222 killed, 1 timed out).

```
× passes "git -C /w/agent-1 reset --hard claude/x", after reading the checkout it names
× passes "git -C ../other checkout -- a.ts", after reading the checkout it names
```

Through the live hook, `git -C <scratch repository> reset --hard` ran on a clean tree and was refused once a tracked file was changed.

**What stays possible:** a reset in a command that holds a second step, such as `cd <path> && git reset --hard`, is still refused unread. The first step may be what writes the work.

**Similar instances:** `grep -n "'-C'" scripts/hooks/checks/*.core.ts`. `merge-strands-no-work`, `subagent-no-staging` and `worktree-agent-starts-on-branch` pass the folder they mean to git themselves.
