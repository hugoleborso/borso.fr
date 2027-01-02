---
date: 2027-01-02
introduced-at: self-validation
detected-at: review
severity: low
related-pr: '#635'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/browser/iphone-run.ts, scripts/screens/layout-scan-script.ts]
time-to-detect: hours
tags: [skull-king, safari, iphone-simulator, validators, layout]
zone: scripts/browser/iphone-run.ts
recurs: none (the inventory of PR #623, row 19, saw it once and left it: a board held sideways called cut from a picture, when it scrolls)
---

# iPhone check: a home page that scrolls by 33 px was called cut instead of « may scroll »

## User impact

Skull King's players lost nothing. The operator waited for work the rule does not ask for.

| | Seen | Expected |
| --- | --- | --- |
| The report on home held sideways | « cut at the bottom » | « may scroll », as `docs/standards/05-frontend-architecture.md` says of a phone held sideways |
| What followed | one fix, three code reviews of which two failed, two complete CI runs, a second simulator run | nothing |

The fix is kept. Home now holds on one screen sideways, which is better than the rule.

## Causal chain

- The session fixed a page that broke no rule
  - It wrote « the code row is cut at the bottom » at 01:41
    - The simulator gave it a picture. ACTUAL a picture where the code stops at the edge, EXPECTED the measure « may scroll, nothing lost » **← line of defect**
      - `case 'shot': return shoot(step.argument)` in `iphone-run.ts` saves a picture and measures nothing
- Trigger: home at `dc86b268c`, in Chromium at 750 x 339. The page is 372 px high in 339. Nothing locks it, and after a scroll the code ends at 339, whole

Below the line:

- Why no measure? `pnpm screens` and `screens.ts` both print one. The simulator came first, on 2026-12-25, and the shared measure two days after. Nobody joined them, and `check-feature-success` went on saying « Look at each picture, and take a defect back ».

## Root cause of occurrence

*Thought a part missing from a picture is lost, actually a picture cannot tell what is cut from what is one scroll away.* (Machine)

Demonstration: the two last pictures of the run under *Proof* are the same page at the same size, one that scrolls and one that is locked.

## Detection failure causes

- **Code review:** it checked that the fix worked, and not that the page broke a rule.
- **The rule itself:** CLAUDE.md says « never any scroll » and the standard allows it sideways. The session had read the first.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Measure in Safari with the measure `pnpm screens` uses | ours | Says « may scroll » for the page that scrolls, and names the code for the page that is locked |
| Add 750 x 339 to the six sizes | ours | Home at `dc86b268c` passes it, because a sideways page may scroll. It changes nothing |
| Compare the picture with a stored one, as [Playwright's snapshots](https://playwright.dev/docs/test-snapshots) do | not run | It tells that a page changed, and not whether a part is lost |
| Leave it | `dc86b268c` | A picture, and the same guess twice in a week |

## Countermeasure

None on the screen. The fix of PR #635 stays.

## Eradication

**Type:** structural impossibility (level 1). No picture of the simulator comes without its verdict.

**Reference:** the commit adding this file.

```diff
     case 'shot':
-      return shoot(step.argument);
+      return shootAndMeasure(step.argument);
```

**Proof it can fail:** PROOF_PENDING

**Similar instances:** `grep -rn "LAYOUT_SCAN" scripts` lists who measures: the walk, `screens.ts`, and now the simulator.
