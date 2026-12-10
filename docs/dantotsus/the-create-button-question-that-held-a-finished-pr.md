---
date: 2026-12-09
introduced-at: self-validation
detected-at: operator-deploy
severity: medium
related-pr: '#473'
fix-commits: [self]
eradication-level: 5
eradication-paths: [.claude/agents/visual-validator.md, .claude/skills/visual-validation/standard.md]
time-to-detect: 3 hours
tags: [visual-validation, agents, process, talos]
zone: .claude/agents/visual-validator.md
recurs: none (earlier visual-validation entries are about rows that passed wrongly; this one failed a row the product had already answered)
---

# The create-button question that held a finished PR

## User impact

| | Seen | Expected |
| --- | --- | --- |
| PR #473, commitment deletion, 18:47 UTC | Visual run 1 failed one row of 24, « Engagements » has no create path. The session asked the operator at 18:56 and waited | A PASS naming the agents as the creator, the pull request opened, and the question, if any, carried in its body |
| Same, 22:13 UTC | The operator answered "No, agents only (Recommended)", 3 h 17 min later (measured from the shipping session's events) | No wait. Nothing in the deletion depended on the answer |

## Causal chain

- The session waited 3 h 17 min on a product answer before it fixed or reran anything.
  - Visual validation run 1 returned FAIL, and a FAIL stops the pipeline until it is fixed or decided.
    - Row 24 checked that the « Engagements » screen offers a path to create a commitment. It has none, so the row FAILed (`visual-validation-2026-12-08-1847.md`, row 24).
      - The validator's step 5 said: "For each screen that lists a kind of record, check the screen itself offers a path to create one … A FAIL names the surface and the record it cannot create." (`.claude/agents/visual-validator.md:64` before this fix.)
      - Talos's agents write commitments: "Scheduled agent runs keep a private Git repository of notes, tasks, commitments and proposals up to date" (`apps/talos/PRODUCT.md:20`). The validator's own note said so, then kept the FAIL because "the validator standard still checks every listing screen".

## Root cause of occurrence

*Thought a record is unreachable when the screen that lists it has no create button, actually a record is unreachable only when nothing creates it, and the screen is one creator among several.*

The rule came from pragma's setlists index, where "a band whose every concert had one could create no other anywhere" (`.claude/skills/visual-validation/standard.md`). The word that mattered was *anywhere*. The agent definition kept only the screen.

## Detection failure causes

- **Review:** the validator saw the contradiction and wrote it in its notes, but its instructions had no outcome for "created elsewhere" other than FAIL.
- **Main session:** a FAIL row reads as a blocker, and the only way to clear one that is a product call is to ask. The session had nothing else left to do, so the question became a wait.

## Countermeasure

Step 5 of the visual validator now looks for the creator the app names (the spec's *Out of scope*, `PRODUCT.md`, the API) when the screen has none. A record something creates PASSes, naming that creator. Whether the screen should also create it goes in Notes as a question, never as a FAIL.

## Eradication

**Type:** knowledge (level 5). The check is a judgement an agent makes in a browser, so no type or lint rule can hold it. The rule lives where that agent reads it.

**Reference:** the commit adding this file.

```diff
- check the screen itself offers a path to create one … A FAIL names the surface and the record it cannot create.
+ … When the screen has none, look for the creator the app names … If one creates the record, the row PASSes and names it.
+ Only a record nothing creates FAILs … Whether a screen should also create it is a product question: write it in Notes, never as a FAIL
```

**Proof it can fail:** not applicable to a level 5 rule. Re-reading PR #473's run 1 against the new step: `PRODUCT.md:20` names the agents, so row 24 PASSes and the run's verdict is PASS.

**Similar instances:** `grep -l Reachability docs/features/*/*/validation/visual-validation-*.md | xargs grep -n 'Reachability.*| FAIL'` finds one, this row. No other committed report failed a reachability row.
