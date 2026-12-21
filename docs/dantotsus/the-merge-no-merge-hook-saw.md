---
date: 2026-12-20
introduced-at: conception
detected-at: operator-deploy
severity: low
related-pr: '#534'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/pull-request-call.core.ts]
time-to-detect: hours
tags: [meta, hooks, merge, kaizen]
zone: scripts/hooks/pull-request-call.core.ts
recurs: none (the PR #532 entry `a-sweep-handed-off-after-a-merge-no-hook-saw` is an operator merge on GitHub, outside every hook)
---

# The merge no merge hook saw

## User impact

The operator relies on two guards at every merge to `main`. `merge-deploys-prod` prints what the merge deploys and the two post-merge follow-ups. `merge-strands-no-work` refuses a merge while the container holds work no branch has. Neither ran on the first kaizen merge that went through `scripts/pr/merge-kaizen.sh`.

| | Seen | Expected |
| --- | --- | --- |
| PR #537, 2026-12-20 19:24 UTC | `[merge-kaizen] merged pull request 537 as 4a699d467`, and no hook output (the shipping session's transcript, measured) | the deploy notice with the shared-deploy and kaizen follow-ups, and the uncommitted-work check |

The session did both follow-ups from CLAUDE.md, so nothing was lost this time (measured, same transcript at 19:24:26).

## Causal chain

- The merge ran with no merge hook
  - Why? Both hooks act only when `readPullRequestCall` returns `kind: 'merge'`
    - Why? It recognises `gh api …/pulls/<n>/merge`, `gh pr merge` and the GitHub MCP merge tool, and nothing else
      - Why? PR #534 added a second way to merge, a script that calls `gh api` inside itself. The hooks read the command line the session sends, which names the script, never the `gh api` call it makes

## Root cause of occurrence

*Thought the merge hooks guard every merge, because they guard every merge command the session can type. Actually they guard command shapes, and a script that merges is a new shape the parser had never seen.* (Method)

## Detection failure causes

- **Review:** PR #534's tests covered the script's refusals, and no test asked whether the merge hooks fire on it.
- **Live run:** the first two runs were refused by auto mode before any merge, so the missing notice only showed on the third.

## Countermeasure

None was needed for PR #537. The session did both follow-ups from CLAUDE.md, and the container held no unpushed work.

## Eradication

**Type:** DevX check (level 2)

`readPullRequestCall` reads `scripts/pr/merge-kaizen.sh [<n>]` as a merge, with the number when one is given and the current branch otherwise. So every check keyed on a merge runs on it, the deploy notice and its follow-ups included.

**Proof it can fail:** with the `KAIZEN_MERGE` branch removed, the two new cases in `scripts/hooks/pull-request-call.core.test.ts` fail (measured in this sweep).

**Similar instances:** `grep -rln "pulls/.*merge\|merge_method" scripts --include=*.sh --include=*.ts | grep -v test` finds `scripts/pr/merge-kaizen.sh` and the hook `no-relayed-merge-clearance`, which reads merge calls and makes none. So the script is the only other way to merge.
