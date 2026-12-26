---
date: 2026-12-26
introduced-at: implementation
detected-at: review
severity: low
related-pr: '#589'
fix-commits: [self]
eradication-level: 5
eradication-paths: [.claude/skills/visual-validation/SKILL.md, .claude/agents/visual-validator.md]
time-to-detect: hours
tags: [visual-validation, agents, workflow, frontend, meta]
zone: .claude/skills/visual-validation/SKILL.md
recurs: [one-hundred-and-twenty-three-reports-for-one-rule]
---

# Four fixes that each moved the squeeze

## User impact

The operator waited for eight visual reports on *grade-my-moves*. The last five all checked one screen, the coach on short phones.

| Report | Fixed | Found on the same screen |
| --- | --- | --- |
| 08:34 | the coach shrunk to a speck | a second band stuck to the panel (D17) |
| 08:52 | D17 | the last mission 2 px from the button (D18) |
| 09:12 | D18 | the speech bubble over the panel (D19) |
| 09:20 | D19 | a link 3 px from the edge of the bubble (D20) |
| 09:28 | D20 | nothing |

## Causal chain

- Each fix opened a defect beside the one it closed.
  - Why? It took its room from a neighbour. The report of 08:52 says « The space that freed the second band was taken from inside the panel », and the report of 09:20 says the same of the bubble.
    - Why was that not seen before the hand-back? The fix agent looked at the row it was given, in the state that showed it. D19 shows with no game added, and D18 with two bands.
      - Why only that row? The scripts that measure every state sat in the validator's `work_dir`, and the skill gave them to the next validator, never to the agent that fixes.

## Root cause of occurrence

*Thought a fix on a full screen changes the part it names, actually on a screen that may not scroll each pixel given comes from another part.* (Method)

## Detection failure causes

- **Local validation:** the skill said « On FAIL, stop and fix », with no measure to run.
- **First visual run:** it swept the sizes with insets, but not the coach with two bands at once.
- **Unit tests:** jsdom lays nothing out.

## Countermeasure

The five defects are fixed in PR #589, and its last report passes.

## Eradication

**Type:** knowledge (level 5). A gate would need each application to declare its states, and no application does.

**Reference:** the commit adding this file.

```diff
-On FAIL, stop and fix.
+On FAIL, stop and fix. The fix agent gets the run's `work_dir` and measures the whole changed screen with its scripts, in every state of the *Test data*, before it hands back.
```

The validator's scripts now take the URL, the session name and the evidence folder as arguments. Three validators of this task rewrote them by hand, because they held the previous worktree's path and port.

**Proof it can fail:** none, an instruction refuses nothing.

**Similar instances:** PR #582 took 14 rounds on sizes nobody had named, which its sweep closed.
