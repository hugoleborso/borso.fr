---
date: 2026-12-14
introduced-at: implementation
detected-at: review
severity: low
related-pr: '#501'
fix-commits: none (the eradication ships in an earlier commit of the PR #501 kaizen, which the squash renames)
eradication-level: 5
eradication-paths: [.claude/skills/implementation/SKILL.md, .claude/skills/route/SKILL.md]
time-to-detect: minutes
tags: [agents, hooks, process, talos]
zone: .claude/skills/implementation/SKILL.md
weak-point: prose-stands-in-for-a-check
recurs: [the-brief-that-rewrote-the-spec-in-class-names]
---

# The hook pointed to a skill that refused the tier

## User impact

The operator waited through a second technical validation round before
PR #501 could merge. Round 1 failed on two missing tests, not on the code
(measured, `docs/features/talos/rail-borders/validation/technical-validation-2026-12-14-1645.md`).

| | Seen | Expected |
| --- | --- | --- |
| Round 1, rows D04 and D05 | No test read where the line ends in « Par sujet », so breaking B7 left 11 of 11 tests green | Each behaviour of the spec held by a test that fails when it is false |

## Causal chain

- Round 1 failed because B7 had no test.
  - The implementing agent wrote tests for the behaviours it walked, and B7 was not one of them.
    - It had no list to walk. It logged at 16:29: "the skill says not to run without plan.md; docs/features/talos/rail-borders has only spec/ and the brief said run /implementation on the spec" (measured, `docs/kaizen/claude/talos-rail-borders.md`).
      - The brief named `/implementation` because the `spec-brief-runs-a-skill` hook refuses a brief that names a spec and no skill. It refused the first brief at 16:22 (measured, same log).
        - `/implementation` said "Do not invoke when the plan is missing", and Tier 1 of `/route` writes no plan. **Method.**

## Root cause of occurrence

**The PR #421 kaizen, Method.** *Thought a hook that makes the brief name
`/implementation` was enough to hand the spec to the agent. Actually
`/implementation` refused every Tier 1 change, which is exactly where that
hook fires.* The entry that shipped the hook wrote this down itself, under
*What it does not hold*, and proposed the fix under *Proposed* (measured,
[`the-brief-that-rewrote-the-spec-in-class-names`](./the-brief-that-rewrote-the-spec-in-class-names.md)).
The proposal stayed prose. The next Tier 1 change met the same gap.

## Detection failure causes

- **Hook:** it checks that a skill is named, not that the skill accepts the input.
- **Local validation:** the implementer ran the tests it wrote. They passed.
- **Review:** the technical validator probed B7 by breaking the code and found the tests still green. That layer worked, at the price of one round.

## Countermeasure

Two tests in `App.todo.test.tsx` pin the stretch of each row in « Par sujet »
(PR #501, `6861a09ba`). Round 2 passed.

## Eradication

**Type:** knowledge (level 5), in the two skills the hook routes to.

- `/implementation` now runs on a Tier 1 spec with no plan. Its *Behaviours*
  become the rows it walks, each with a test that fails when it is false.
- Tier 1 step 3 of `/route` names `/implementation <spec path>`.

Narrowing the hook's skill list, which the PR #421 entry also proposed, was
rejected. A `/dantotsu` or `/after-task-kaizen` brief cites a spec as
evidence, and refusing it would block analysis to guard implementation.

**What it does not hold:** nothing checks that the implementer wrote one
test per behaviour. The technical validator's category D still does that, one
round late.

**Similar instances:** `grep -n "Do not invoke\|Do \*\*not\*\* invoke" .claude/skills/*/SKILL.md`
lists one other skill with a refusal rule, `/technical-conception`. The hook
accepts it, and it refuses only a missing or flagged spec, which a brief that
names a spec path does not carry.
