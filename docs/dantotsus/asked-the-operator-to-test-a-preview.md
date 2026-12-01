---
date: 2026-12-01
introduced-at: conception
detected-at: review
severity: medium
related-pr: '#451'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/pr/pr-body.core.ts]
time-to-detect: minutes
tags: [meta, process, skill, agents, gates]
zone: .claude/skills/open-pr/SKILL.md
weak-point: prose-stands-in-for-a-check
recurs: none (the entries tagged meta and gates fix other gates, none of them a request handed to the operator)
---

# Asked the operator to test a preview

## User impact

PR #451's body opened by asking the operator to test the preview on two iPhones. He never tests, and he had to say so again.

| | Seen | Expected |
| --- | --- | --- |
| First line of PR #451's body | "Test on the preview with both iPhones." | The result, since he had no action to take |
| *Before merge* of PR #451 | "What the operator does first", a walk-through on two iPhones and no command | No *Before merge* section. What only a device can confirm stays a gap under *Validation* |
| His reply | "merge, je ne teste jamais rappelle toi => kaizen" ("merge, I never test, remember => kaizen") | Nothing to correct |

## Causal chain

- The body handed the operator a manual test.
  - Why? The session believed the preview is where he validates.
    - Why? CLAUDE.md said "The preview it deploys is how the operator validates."
    - Why else? Its brief, written by the parent session, ended "say plainly in the pull request what only a device can confirm, so the operator can test it on the preview." The parent's later lead said "say exactly what they should try there".
  - Why did a test fit in *Before merge*? `/open-pr` defined the block as "what the operator does before merging", and `check-pr-body.ts` accepted a block with no command.
- Why did "remember" not stop it? The rule lived in one place, `/after-task-kaizen`: "No option hands the operator a task per pull request". That skill runs after the merge, so it never reaches the session that writes the body.

## Root cause of occurrence

*Thought the preview exists for the operator to test. Actually he never tests, and the preview is evidence for a merge that validators already earned.*

Material: CLAUDE.md, the brief, and `/open-pr` each said or allowed the opposite. Method: the one place that held the right rule runs too late.

## Detection failure causes

- **Gate:** `checkBeforeMerge` refused a second command block, not a missing one, so a block of prose passed.
- **Review:** nothing reads the body against the operator's working rules before he does.

## Countermeasure

PR #451 merged as it was. The two device checks stay gaps. `ScreenPlacementBreach` in Sentry reports the bar from real phones, and the black-screen gap is closed by [`a-black-screen-on-safari-16-from-a-colour-function.md`](./a-black-screen-on-safari-16-from-a-colour-function.md).

## Eradication

**Type:** DevX check (level 2), plus the instruction that seeded it, rewritten.

`checkBeforeMerge` in `scripts/pr/pr-body.core.ts` now requires exactly one command block. A walk-through has no command, so it cannot be written there. `/open-pr` already runs the checker before it posts.

```ts
if (isFenced.length !== 1) {
  violations.push({
    where: 'Before merge',
    problem: `${String(isFenced.length)} command blocks, expected the 1 command the operator runs; he never tests a preview, so a check only a device can make goes under Validation as a gap`,
  });
}
```

Tried on PR #451's own body. With the old `> 1` condition, its *Before merge* passed. With the new one, the checker printed:

```
[pr-body] Before merge: 0 command blocks, expected the 1 command the operator runs; he never tests a preview, so a check only a device can make goes under Validation as a gap
```

The sources of the belief now say the opposite. CLAUDE.md says the operator never tests a preview. `/open-pr` and its template limit *Before merge* to the one command he runs for lack of rights. [`../knowledge/agentic-device-testing.md`](../knowledge/agentic-device-testing.md) says a device-only check is a gap that a self-check reports from real phones.

What stays open: the body's first line is prose, and no gate reads its intent. With no *Before merge* to point at, the first line has no task to name.
