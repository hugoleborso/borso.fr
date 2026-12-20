---
date: 2026-12-20
introduced-at: conception
detected-at: operator-deploy
severity: medium
related-pr: '#530'
fix-commits: [self]
eradication-level: 5
eradication-paths: [.claude/skills/after-task-kaizen/SKILL.md]
time-to-detect: hours
tags: [meta, kaizen, auto-mode, operator]
zone: .claude/skills/after-task-kaizen/SKILL.md
recurs: none (the PR #510 and #518 entries covered approving validators, not changing when he is asked)
---

# A question about removing a question

## User impact

Auto mode refused the self-merge of a kaizen pull request three times in two days. Each time the operator had to approve it by hand. When the session finally proposed the fix, it asked him first.

| | Seen | Expected |
| --- | --- | --- |
| 2026-12-19 17:13 UTC | "Should I add a kaizen-only merge script and a permission rule for it?" (shipping session transcript, measured) | the script built, and a pull request opened |
| 2026-12-20 09:08 UTC | « Oui, je l'avais déjà demandé », 16 h later (`operator-messages.md` of this sweep) | no wait, because he had already said he does not want to be asked |

He had said so on PR #518: « Je ne veux pas que tu aies besoin de me demander, tu comprends ça ou pas ? » (`lessons-from-pr-518/operator-messages.md`).

## Causal chain

- The operator waited 16 h, then repeated an old request
  - Why? The session asked before it built the merge script
    - Why? `/after-task-kaizen` said: « A mechanism that changes when the operator is asked, when CI or a preview runs, or what a session waits for is his call. Ask one closed question »
      - Why? The rule was written to stop a sweep from adding a gate or a wait he never chose. Its wording covered any change in either direction
  - Why did the cause last three merges? The PR #527 and PR #528 sweeps filed the refusal as a `knowledge:` row, a note in `the-auto-mode-classifier-refuses-guard-probes.md`. A note leaves the cause in place

## Root cause of occurrence

*Thought every change to when the operator is asked is his call, because the skill said "changes". Actually what he reserved is adding a question, a wait or a run. Removing a question he already refused, toward a rule CLAUDE.md already holds, is the fix of a defect.* (Method)

CLAUDE.md, *Principles*: « Removing, narrowing or adding anything a user sees beyond the ask is a product call […] A defect the work finds is not one. Fix it in the same pull request. » The repeated refusal was a defect, and CLAUDE.md's *Hard rules* already allowed the merge.

## Detection failure causes

- **Review:** PR #530 was a skill-only sweep, and nobody read the rule against CLAUDE.md's definition of a product call.
- **Earlier sweeps:** PR #527 row 07 and PR #528 row 11 chose `knowledge:`. The skill allows that for a vendor surprise, and the refusal looked like one, although the repository could remove its cause.

## Countermeasure

PR #534 built `scripts/pr/merge-kaizen.sh` and its allow rule after his answer. Its first live run, this sweep's merge, was still refused by auto mode (measured 2026-12-20 19:02 UTC), so the question it removed came back as an approval prompt.

## Eradication

**Type:** knowledge (level 5)

**Reference:** the commit adding this file.

```diff
-- A mechanism that changes when the operator is asked, when CI or a preview runs, or what a session waits for is his call. Ask one closed question and build only his pick. No option hands him a task per pull request.
+- A mechanism that adds a question, a wait or a CI or preview run is his call. Ask one closed question and build only his pick, never a task per pull request. Removing a question toward a rule CLAUDE.md already holds is a fix.
```

No gate can tell a question that adds a wait from one that removes it, so the skill holds the rule. It stays inside the skill's 5,000-character limit by three cuts elsewhere in the same file.

**Proof it can fail:** none. A level 5 entry has no check to plant a defect against.

**Similar instances:** `grep -rn "his call" .claude/skills CLAUDE.md` finds only this skill line (and one unrelated code comment in `impeccable`).
