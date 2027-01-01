---
date: 2026-12-15
introduced-at: conception
detected-at: review
severity: low
related-pr: '#504'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/hooks/hook-runner.adapter.ts, .claude/skills/after-task-kaizen/SKILL.md, scripts/gates/migration-sql-dsql-compat.gate.test.ts]
time-to-detect: weeks
tags: [hooks, self-improvement-loop, agents]
zone: scripts/hooks
recurs: none (the PR #224 and #435 rows were fixed by a sentence, never by an entry)
---

# Proof runs kept landing in the friction log

## User impact

The PR #504 sweep's log holds two lines that are not friction. One is the
`validation-runs-as-its-agent` refusal its implementer fired on purpose to
prove the new check. The other says `agent-runs-in-worktree` refusals mixed
into that proof. The sweeps of PR #224 and PR #435 logged the same kind of
line. Each one cost the next sweep a row.

## Causal chain

- A proof refusal reached `docs/kaizen/<branch>.md`.
  - `logRefusals` in `scripts/hooks/hook-runner.adapter.ts` logged every
    refusal unless `KAIZEN_LOG_REFUSALS=0` was set.
    - The switch lived in a sentence of `/after-task-kaizen`. The implementer
      was a subagent whose brief did not quote it.
  - PR #224 moved the switch's name into the skill. A sentence an agent must
    have read is the same mechanism that failed.

## Root cause of occurrence

**Method.** The runner told a proof apart from a real call by an opt-out the
writer had to remember. The input already tells them apart. The harness
sends a `session_id` with every hook call, and a hand-fed proof has none.

## Detection failure causes

- The PR #224 and PR #435 sweeps recorded the earlier lines as fixed by a
  sentence.

## Countermeasure

None was needed beyond the eradication.

## Eradication

Level 1, structural impossibility. `logRefusals` logs only when the input
carries a `session_id`. The environment switch is gone, from the runner, the
skill and the one test that still set it. The property dropped is opting a
proof out when it copies a real payload with its `session_id`; delete that
field from the copy. Proved by feeding `scripts/hooks/hook.ts` the
`pkill -f vite` call: without a `session_id` it exits 2 and the branch log is
unchanged, with one it exits 2 and appends a `hook:no-broad-kill` line
(measured).
