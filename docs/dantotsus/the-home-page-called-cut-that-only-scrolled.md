---
date: 2027-01-02
introduced-at: self-validation
detected-at: review
severity: low
related-pr: '#635'
fix-commits: [self]
eradication-level: 4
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
  - It wrote « the code row is cut at the bottom: the page needs 372 px and Safari sideways shows about 339 », at 01:41. ACTUAL a page taller than its window is a defect, EXPECTED it may scroll on a phone held sideways **← line of defect**
    - It had the two numbers and compared them with « never any scroll »
- Trigger: home at `dc86b268c`, in Chromium at 750 x 339. The page is 372 px high in 339. Nothing locks it, and after a scroll the code ends at 339, whole

Below the line:

- Why that rule? CLAUDE.md, which every session reads first, says « Never any scroll » on every screen. The table of `docs/standards/05-frontend-architecture.md` lets a phone held sideways scroll. The rule is from 2026-12-24 and the exception from the day after, and CLAUDE.md never followed.
  - Why did the session not find the exception? It looked at 01:42:30, once the fix was built, for `667x375`. The standard writes `667 x 375`. The same search also asked for « sideways », and the row it then got says only « the same ».
    - The tool that showed the page gave a picture and no verdict. `check-feature-success` said « Look at each picture, and take a defect back ».

## Root cause of occurrence

*Thought no screen may ever scroll, actually a phone held sideways may.* (Material: two texts give two rules, and the one read first is the older)

The session's reasoning is not in its transcript. Its friction line, its search of 01:42:30 and the option it refused in the spec, « keep the two rows and let the page scroll », are.

## Detection failure causes

- **The simulator:** it gave a picture, which cannot tell a part that is lost from a part one scroll away.
- **Code review:** it checked that the fix worked, and not that the page broke a rule.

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

**Type:** detection (level 4). Each `shot` of the simulator now comes with the verdict of `pnpm screens`, which knows the exception. A session that still believes no page may scroll reads « may scroll » beside its picture.

The cause itself is the second copy of the rule. Removing it means changing a product rule of CLAUDE.md, which the operator wrote, so it is his to accept. The proposal: CLAUDE.md keeps « never any scroll » and adds « except where the table of `05` allows it ».

**Reference:** the commit adding this file.

```diff
     case 'shot':
-      return shoot(step.argument);
+      return shootAndMeasure(step.argument);
```

**Proof it can fail:** Safari on an iPhone 17 simulator, [run 53237029708](https://github.com/hugoleborso/borso.fr/actions/runs/53237029708). Home was given its 372 px back, then locked so that it could no longer scroll. Same page, same size:

```
home-sideways-as-before-the-fix, 874x220: not judged, a window under 375x553 may scroll
home-sideways-locked, 874x220: not judged, a window under 375x553 may scroll
  cut: input "CODE", 22 px past the bottom of the screen
  cut: button "Rejoindre", 22 px past the bottom of the screen
```

The locked page names five more parts. The keyboard was up in both. One step of that run failed, an `open` sent while the keyboard showed, which Appium could not calibrate. It concerns the steps of this proof and no measure.

**What it lets through:** the pictures of a failed step and of a launch carry no measure. What the keyboard covers is counted in pixels and not named.

**Similar instances:** `grep -rn "LAYOUT_SCAN" scripts` lists who measures: the walk, `screens.ts`, and now the simulator.
