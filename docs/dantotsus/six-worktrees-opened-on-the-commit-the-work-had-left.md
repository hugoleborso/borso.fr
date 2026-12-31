---
date: 2026-12-10
introduced-at: implementation
detected-at: local
severity: medium
related-pr: '#478'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/worktree-agent-starts-on-branch.core.ts, scripts/hooks/hook-events.ts]
time-to-detect: minutes
tags: [agents, harness, git, hooks, self-improvement-loop]
zone: CLAUDE.md
recurs: none (parallel-agents-share-one-index-and-every-generator is agents sharing one checkout, and a-worktree-agent-logged-its-friction-where-no-one-reads is a log written to the wrong file; here each agent had its own worktree, opened on the wrong commit)
---

# Six worktrees opened on the commit the work had left

## User impact

On PR #478 the main session sent six agents, each with `isolation: "worktree"`, to bring back the rules the branch had dropped. Each was told to compare its `INVARIANTS.md` files with `main`.

| | Seen | Expected |
| --- | --- | --- |
| Each worktree's first commit | `b68846335`, the tip of `main` (5 of 6 agents logged it, the sixth said so in its report) | `7c036f5c6`, the tip of `claude/serene-cray-yi7599` |
| What an agent compared | `main` against `main`, until it noticed and reset | the branch against `main` |
| Friction the six agents logged | 13 lines in six worktree files, none of them on any branch the PR merged (measured with `git -C .claude/worktrees/<agent> status -- docs/kaizen`) | in the sweep's input |

One agent detached its checkout to move it, and `scripts/kaizen.sh` then refused to log. Another created a branch of its own so that it could.

## Causal chain

- Six agents first found that their files equalled `main`, and each spent its opening steps moving its worktree.
  - Claude Code created each worktree at `main`, whatever branch the main checkout was on.
    - The briefs said "compare with `main`" and named no base commit, because the main session expected a worktree to start from its own branch.
      - Nothing between the `Agent` call and the agent's first command reads the main checkout's branch.
- The agents' friction never reached the sweep.
  - An agent that reset with `git checkout <sha>` sat on no branch, and `scripts/kaizen.sh` refuses to log there (`log_path` in `scripts/kaizen.sh`).
  - The others logged to `docs/kaizen/<worktree branch>.md` inside their worktree. The main session set the worktrees aside, so no merge carried those files.

## Root cause of occurrence

*Thought a worktree-isolated agent starts from the branch the session is on, like a copy of the session's checkout. Actually Claude Code opened every one of the six at `main`, so a brief that does not name its base commit hands the agent the wrong tree.*

Measured this session: `git -C .claude/worktrees/agent-a4f7a0c89475c51b9 log` and the five agents' own lines, for example `restore-talos.md`: "The isolated worktree started on b68846335 (main), not on claude/serene-cray-yi7599, so its INVARIANTS.md files were main's (where: git worktree list)".

## Detection failure causes

- **Typing, linter:** an `Agent` call's input is free text.
- **Local validation:** no hook read an `Agent` call's isolation. `agent-work-folder` reads its prompt only to create scratch folders.
- **Review:** the agents caught it themselves, each one, which is why it cost steps and not wrong files.
- **The sweep:** `/after-task-kaizen` reads the friction a merge adds. Lines in a worktree nobody merges are not in that diff.

## Countermeasure

None was needed on PR #478. Each agent reset its own worktree, and its report said so. The 13 unmerged lines are rows of this sweep's inventory.

## Eradication

**Type:** DevX check (level 2)

**Reference:** the commit adding this file. `worktree-agent-starts-on-branch`, a `PreToolUse` check on `Agent` and `Task`, rewrites a worktree brief when the main checkout is on a branch other than `main`. It appends the reset to that branch's commit:

```ts
if (input.tool_input?.['isolation'] !== 'worktree' || typeof prompt !== 'string') return PASS;
const branch = git('symbolic-ref', '--short', '-q', 'HEAD').stdout.trim();
const commit = git('rev-parse', 'HEAD').stdout.trim();
if (['', 'main'].includes(branch) || commit === '' || prompt.includes(commit)) return PASS;
return { kind: 'rewrite', updatedInput: { ...input.tool_input, prompt: `${prompt}\n${describeBase(branch, commit)}` }, text };
```

A reset keeps the worktree's own branch, so `scripts/kaizen.sh log` works there. `/after-task-kaizen` now also reads the friction files of the worktrees under `.claude/worktrees/`, merged or not.

**Proof it can fail:** fed `{"tool_name":"Agent","tool_input":{"prompt":"Restore.","isolation":"worktree"}}` through `scripts/hooks/hook.ts` on `claude/lessons-from-pr-478`, the hook printed an `updatedInput` whose prompt carries "run `git reset --hard daf734aa8de3b499bf895e4e2e472ca4c2a800e2` in it". `worktree-agent-starts-on-branch.core.test.ts` holds the rewrite, the brief that already names the commit, and a session on `main` or on no branch.

**Not proven here:** that Claude Code applies an `updatedInput` to an `Agent` call (inferred from the hook contract, which `no-swallowed-push` already uses on `Bash`). This sweep ran as a subagent with no `Agent` tool. The next session that sends a worktree agent sees the line in the agent's brief, or not.

**The other half:** two rounds of PR #478, 13 agents, wrote one shared checkout at the same time, without isolation. Six of the six first-round agents logged that another agent's deleted file broke their gate, and one agent's planted `BOGUS` test title showed in another's report. CLAUDE.md's *Parallel agents* asks for a worktree for "agents that write code". The session read `INVARIANTS.md` edits as not code. That sentence is the operator's file to change, so it is proposed in the sweep's report, not edited here.

**Similar instances:** `grep -rn 'worktree' docs/dantotsus/*.md | grep -i 'main'` finds no earlier report of a worktree's base.

| Way | Run | Result |
| --- | --- | --- |
| An agent sent without the reset, or that ignores it, in [the entry on `worktree.baseRef`](./the-isolated-agent-read-main-instead-of-its-session-branch.md) | an `Agent` call with `isolation: "worktree"`, replayed on Claude Code 2.1.358 | passes |
