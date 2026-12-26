---
date: 2026-12-26
introduced-at: conception
detected-at: local
severity: low
related-pr: '#588'
fix-commits: [self]
eradication-level: 1
eradication-paths: [.claude/workflows/feature-pipeline.js, scripts/feature-pipeline-workflow.test.ts]
time-to-detect: 2 minutes
tags: [feature-pipeline, workflow, hooks, pull-request, run-record]
zone: .claude/workflows/feature-pipeline.js
recurs: none (the-pull-request-that-asked-what-a-commit-had-answered is what the same brief printed; this one is a file the brief made the agent write before a call that refuses written files)
---

# The run record that kept its own pull request closed

## User impact

| | Seen | Expected |
| --- | --- | --- |
| The pipeline's last step on PR #588, 04:32 UTC | The create call refused, `opened a pull request over uncommitted changes`, and the agent handed back with no pull request (friction log, lines of 04:32 and 04:34) | The pull request opened by the agent sent to open it |
| The main session | Committed the run journal, pushed, and made the create call itself | Nothing to do |

## Causal chain

- The ship agent could not open the pull request.
  - `gh-pr-create` refuses a create call while the checkout holds an uncommitted change.
    - The agent had just appended its dispatch line to `runs/<stamp>/journal.md.jsonl`.
      - The ship brief ended with the same `record()` block as every other step, which says to append that line first.
      - The same brief said "You cannot commit in the shared checkout. Leave the run record changed in the working tree".

## Root cause of occurrence

*Thought every step can write the run record the same way, actually the last step is the one whose call refuses a written file, and the one agent that cannot commit.*

Two rules met in one brief. The run record is written by each agent and
committed with its work. The ship agent has no work to commit.

## Detection failure causes

- **Workflow test:** it replays the briefs and no hook, so the refusal never ran there.
- **Hook test:** `gh-pr-create.core.test.ts` holds the refusal over a friction line on purpose. It was right, and the brief asked for what it refuses.

## Countermeasure

The ship agent writes no run record. The record of the last validation already
sets `stage: ship`, the pull request's URL is the pipeline's return value, and a
resumed run now tells a merged run from an open one by `git diff --quiet
origin/main -- <state.json>` in place of an `outcome` field. The brief says to
write no tracked file before the create call, a friction line included.

Dropped with it: `state.json` no longer ends on `outcome: pr-opened` and the
URL, and the journal no longer holds the ship agent's two lines.

## Eradication

**Type:** structural impossibility (level 1). The brief holds no instruction to
write a file, so the agent has nothing uncommitted of its own making.

**Reference:** the commit adding this file.

```diff
- record(shipLabel, 'open-pr', { stage: 'ship', outcome: 'pr-opened', url: '<the URL>' }),
- 'You cannot commit in the shared checkout. Leave the run record changed in the working tree: the main session commits it.',
+ 'Open it ready for review. Write no tracked file before the create call, a friction line included: …',
```

**Proof it can fail:** with `record(shipLabel, 'open-pr', …)` planted back in
the ship brief, the test "drives a spec from plan to a pull request that is
ready, whatever a validator could not verify" fails on `not to contain
'journal.md.jsonl'`, 1 failed and 25 passed (measured). Restored, 26 pass.

**Similar instances:** `grep -n "record(" .claude/workflows/feature-pipeline.js`
lists the other callers. Each runs in a worktree of its own and commits what it
writes.
