# Technical validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen, by design)
- Branch: claude/lessons-from-pr-622
- Base: 0df5ac81fb0860b9e733c5e4debd3de2f0a846ae
- Run at: 2026-12-28T21:19:22Z
- Round: 1
- Reviewed: 92747ce288e18cff4b554ed6d5a137266a08638f
- Touched workspaces: @borso/shared, the nine applications, the root scripts

This is round 1 of the revision made since [`technical-validation-2026-12-28-1015.md`](technical-validation-2026-12-28-1015.md), which passed. It reads only `0df5ac81fb0860b9e733c5e4debd3de2f0a846ae..HEAD`. The other rows stand in the earlier reports. The review started on `d04f5a5b6` and moved to `92747ce28` on the coordinator's word. I read the two later commits and ran every probe and test below again on `92747ce28`, except the walks and their timings, which are from `d04f5a5b6`. The commits dismiss no finding. 1 use case routed to /visual-validation (the look of the shrunk figures on the six sizes); out of scope for category D.

The probes load the real `fitted-text.core.ts` and `fitted-text.setup.ts` in Chromium, as `fitted-text.browser.test.ts` does. "Over" is how far the ink passes the box.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 15 | "each `main.tsx` calls" it | apps/*/site/src/main.tsx | `keepLargeTextInItsBox();` in the nine files, found by `grep` | PASS |
| A02 | 15 | It "shrinks the one that sticks out, down to half of its size" | packages/shared/fitted-text/fitted-text.core.ts, `shrink` | `Math.max(LEAST_SHARE, already * share)`. « 1234567 » of 36 px in 90 px goes to 23.11 px, over 0 | PASS |
| A03 | 15 | A large text never leaves "the row that holds it" | fitted-text.setup.ts:119 and :130 | `boxesOf.keys()].filter((text) => root.contains(text))`. Only the texts inside the changed node are measured. In a row of 180 px holding « 1234567 » at 36 px, a 14 px badge « nouveau » inserted before it leaves the size at 36 px, over by 13.9 px. In a row of 200 px, a 14 px neighbour that grows from « Al » to « Alexandre-Maximilien G. » pushes « 1234 » out by 32.6 px. The box and the row keep their size, so `ResizeObserver` says nothing. A resize event then brings it to 21.34 px, over 0 | FAIL (blocking) |
| A04 | 15 | "It measures again when the text … changes" | fitted-text.setup.ts:131 | Same cause, inside one text. `<p>1234<small> points</small></p>` of 36 px in 150 px, on one line: the `<small>` text grows to « points gagnés », and the title stays at 36 px, over by 21.2 px. The changed node is the `<small>`, which does not contain the `<p>` | FAIL (blocking) |
| A05 | 15 | It "gives the size back when there is room" | fitted-text.setup.ts:130 | `changes.flatMap(({ addedNodes }) => …)` reads no `removedNodes`. When the badge of A03 leaves, « 1234567 » stays at 32.43 px where 36 fits. When the `<small>` of A04 leaves, the title stays at 28.15 px, and only a resize brings back 36 | FAIL (blocking) |
| A06 | 15 | A text of 17 px or more never leaves its box, when it arrives inside a text the script has shrunk | fitted-text.setup.ts:19 and :72 | `[style*=font-size]` with `closest` is meant for a size the code computes. It also matches the size the script wrote. A title shrunk to 53.98 px in a box of 200 px then receives a 40 px text: that text stays at 40 px, over by 44.7 px, and a resize does not help. The same page opened with both texts at once gives 32.69 px, over 0 | FAIL (blocking) |
| A07 | 15 | It "leaves alone a text that … has a size the code computes", also when that size comes later | fitted-text.setup.ts:99 | `['', written.get(element)?.fontSize].includes(element.style.fontSize)`. On `d04f5a5b6` a 20 px written by the page became 26.96 px. On `92747ce28` it stays 20 px, and a 30 px written on a text that fitted stays 30 px | PASS |
| A08 | 15 | It leaves alone a text that scrolls sideways, ends in dots or is hidden for the eye | fitted-text.setup.ts:19 and :86, fitted-text.core.ts `computeShare` | `[data-scrolls-sideways] *`, `isCutWithDots`, `boxes.some(isHidden) ? 1` | PASS |
| A09 | 15 | No loop between the observer and the size written | fitted-text.setup.ts:98-105 | The size is taken back and written again in one frame, so the observer sees the same box. 0 writes in 1.5 s at rest on a shrunk text in a flex row | PASS |
| A10 | 15 | `check-stylesheet-contents` "refuses an application that never calls it" | scripts/check-stylesheet-contents.sh | `grep -L 'keepLargeTextInItsBox()' apps/*/site/src/main.tsx` sets `failed=1` | PASS |
| A11 | 4 | The figures of Borsouvertures stay inside their columns | apps/borsouvertures/site/src/components/atoms/TrainingFigure.tsx:13 | `text-4xl`, with the script. `pnpm screens borsouvertures --only 'perfect summary'` prints no defect on 18 measures | PASS |
| A12 | 7 | `pnpm screens` names a text wider than its box or a row around it | scripts/screens/layout-scan.ts, `judgeBox` | It climbs `box = box.parentElement` up to the first that cuts, and names the texts of A03 and A06 | PASS |
| A13 | 7 | It names no text that is inside its box | layout-scan.ts, `judgeBox` | `style.transform !== 'none'` stops the climb, but `translate` and `scale` do not, where the script stops on the three. A right-aligned « Score », 94 px wide in its own 200 px, moved 20 px by `translate:20px` in a row of 200 px, is named « 94 px in a box of 200 px ». With `transform:translateX(20px)` nothing is named. Tailwind 4 writes `translate`. No current walk shows it | FAIL (non-blocking) |
| A14 | 7, brief | The condensed walks lose no screen | apps/*/test/screens/screen-walk.ts | `planVisits` before and after, on `d04f5a5b6`, with every field and every answer called: archipel 264, borsouvertures 197, last-loop-lepin 318, pragma 391, skull-king 103, talos 249. 0 lost, 0 added, 0 different. The coordinator compared the later edit of Borsouvertures and Pragma | PASS |
| A15 | commit `92747ce28` | A long city no longer covers the status in Pragma's bars | apps/pragma/site/src/components/organisms/BarsList.tsx:78 | `max-w-full`, on every size in place of `low-phone:max-w-full`. My walk of `d04f5a5b6` named the defect at 667x375 | PASS |
| A16 | inventory row 30 | `check-dantotsu-front-matter` asks for compared options | scripts/quality/dantotsu-schema.core.ts, `checkOptions` | `options.length >= LEAST_OPTIONS && linked.length > 0` | PASS |
| A17 | dantotsu against the code | "structural impossibility (level 1) for the width of a text of 17 px or more, in any application" | docs/dantotsus/the-score-wider-than-its-column.md, *Eradication* | A03, A04 and A06 are three ways out that its list of limits does not hold. Fix the code, or add them to the limits and lower the level | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: "hand-written code for a solved problem has an ADR that names the libraries read and the need each one fails" | `grep -rln 'fitty\|fitted-text' docs` | No file under `docs/adr/`. Only the dantotsu names `fitty` and CSS `text-fit`. Introduced: this branch. Fix size: one file | FAIL (non-blocking) |
| B02 | A marker claims to copy its blueprint | `scripts/blueprint.sh show helper-module` | `// @FollowsBlueprint helper-module` at fitted-text.setup.ts:75. That blueprint is a pure rule under `helpers/<topic>/`. This function writes on the page and installs observers. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |
| B03 | Leaks | Read in full, then 100 openings of a panel measured after garbage collection | fitted-text.setup.ts:111 deletes a gone text from `boxesOf` and never from `written`, which keeps it and its detached parents. 100 panels with a shrunk text leave 5,400 nodes in memory. 100 panels with a text that fits leave none. The same text put back in the page keeps its 23.11 px in a box of 400 px. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |
| B04 | A text with a transition on its size | Probe with `transition: all .15s` | The three passes read a size that has not moved yet, so the text stays at 36 px, over by 50.2 px, for good. There is no loop. `grep transition-all` finds two uses in the sites, neither on the element that holds a large text. Introduced: this branch. Fix size: one file | FAIL (non-blocking) |
| B05 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nw any` and `grep ' as '` on the changed sources | One match, in a test title | PASS |
| B06 | The rest of the checklist | Changed sources read in full | No other finding | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh 0df5ac81fb0860b9e733c5e4debd3de2f0a846ae` printed nothing and exited 1, so I ran the tests on `92747ce28`. `<base>` is the full `Base:` SHA.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root, browser | `pnpm exec vitest run --config vitest.screens.config.ts fitted-text layout-scan --reporter=verbose` | 0, 93 tests | PASS |
| C02 | root, tooling | `pnpm exec vitest run scripts/check-stylesheet-contents.test.ts scripts/quality/dantotsu-schema.core.test.ts --reporter=verbose` | 0, 78 tests | PASS |
| C03 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed <base> --reporter=verbose` | 0, 39 tests | PASS |
| C04 | archipel, borso-fr, borsouvertures, last-loop-lepin, pragma, skull-king | `pnpm --filter ./apps/<app> run test:core --changed <base> --coverage --reporter=verbose` | 0 each: 11, 14, 157, 102, 436 and 35 tests | PASS |
| C05 | banana-rush, mois-des-darons, talos | The same command | 0, and it selects no test: no test imports the changed `main.tsx` or walk | PASS |
| C06 | the nine applications | e2e | not run: no api/ or domain/ file changed | PASS |
| C07 | the checks on the tree | `scripts/check-stylesheet-contents.sh`, `check-dantotsu-front-matter.ts` | 0 and 0 | PASS |
| C08 | walks, on `d04f5a5b6` | `pnpm screens`: borsouvertures and archipel whole, a sixth of last-loop-lepin, talos and skull-king | 0 each, no defect | PASS |
| C09 | walk of pragma, on `d04f5a5b6` | `pnpm screens pragma` | 1. Two defects are the bars that `92747ce28` fixes. Two screens did not open, `/sessions/:sessionId/gear` and `/improvements`, on a loaded machine. I did not walk again. The coordinator reports CI green on `92747ce28`, which I did not check | PASS |
| C10 | changed workspaces | Each `*.utils.ts` has its test | The diff adds none | PASS |

## D. Test coverage of spec

The tests below are in `scripts/screens/fitted-text.browser.test.ts`, except where named.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Shrinks for a longer text, a narrower box and another look, then gives the size back | `shrinks it for %s, and gives its size back`: `expect(tight.over).toBe(0)`, then `toEqual({ size: 36, over: 0 })` | PASS |
| D02 | A font that arrives late | `shrinks it when its font arrives late`: `toMatchObject({ over: 0 })` | PASS |
| D03 | The row that holds the box, when the row narrows | `follows the row that holds a box as wide as its text`: `toMatchObject({ over: 0 })` | PASS |
| D04 | The row, when a small neighbour grows, arrives or leaves | (none found), see A03 and A05 | FAIL (blocking) |
| D05 | A small text nested in a large one changes or leaves | (none found), see A04 and A05 | FAIL (blocking) |
| D06 | A large text arrives inside a shrunk one | (none found), see A06 | FAIL (blocking) |
| D07 | Down to half of its size | `never goes under half of the size`: `toBe(18)` | PASS |
| D08 | Leaves alone what scrolls sideways, ends in dots, is hidden or has a computed size | `leaves %s alone`: `expect((await measure()).size).toBe(size)` | PASS |
| D09 | Leaves a size the page writes later | `never takes back a size the page writes later`: `toBe(20)` | PASS |
| D10 | The check refuses an application without the call | scripts/check-stylesheet-contents.test.ts, `refuses an application that lets its large texts leave their box`: `toContain('main.tsx never calls keepLargeTextInItsBox')` | PASS |
| D11 | The options of a dantotsu | scripts/quality/dantotsu-schema.core.test.ts, `wants three options from the day the rule began, one read where it ships` | PASS |
| D12 | The figures of behaviour 4, seen on the six sizes | | routed to `/visual-validation` |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database and API state | Does this diff write any? | `git diff --name-only` on `apps/*/api`, `apps/*/domain` and `infra` prints nothing | PASS |

## Blocking findings

- A03, D04 — a small neighbour that grows or arrives pushes a large text out of its row, and nothing measures it again.
- A04, D05 — a small text nested in a large one grows, and the large one is not measured again.
- A05, D04, D05 — a neighbour or a nested text that leaves does not give the size back.
- A06, D06 — a large text that arrives inside a text the script shrank is never fitted.

A03, A04 and A05 share one cause: a change measures only the texts inside the changed node. Measuring every known text whose boxes hold that node, removals included, would cover the three.

## Non-blocking findings

- A13 — `pnpm screens` names a text moved by `translate`, and not one moved by `transform`.
- A17 — the dantotsu claims level 1 while A03, A04 and A06 stand.
- B01 — no ADR names the libraries read for the hand-written fit.
- B02 — the blueprint marker names a pure helper.
- B03 — `written` keeps each shrunk text that left the page, and a text put back stays small.
- B04 — a text with a transition on its size is never fitted.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- How likely are the blocking cases today? I dispatched a resize once per opened page and condition, before its sizes were measured, and compared the sizes: whole walks of borsouvertures, archipel and pragma, and part of last-loop-lepin, talos, skull-king and mois-des-darons, on `d04f5a5b6`. No size was stale. I found no screen that shows A03 to A06 now. They fail behaviour 15 as it is written, for any author.
- Cost, on the same openings: handling that resize, every listener of the page included, took a median of 1 ms on Archipel and 47 ms at most, with 533 elements at most. The highest was 109 ms, on Pragma. The machine was loaded, and a phone is slower.
- Safari 16.4: I found no API newer than that in the script, by reading. I ran nothing in Safari.
- React: it writes only the style properties that changed, so it keeps the size the script wrote. This is from knowledge of React, not a run.
- The spec says "never leaves its box", and `92747ce28` accepts 1 px. Should behaviour 15 say so? It also omits limits that the dantotsu lists: the height, a text placed apart and a tilted text.
- A text pulled out on purpose by `position: relative; left: -6px` or a negative indent goes from 36 to 27.9 px and still sticks out by 6 px. No site does this to a large text today. Should it be left alone, as a negative margin is?
- The three shrunk texts and the 657 285 texts read, in *Similar instances* of the dantotsu, are its author's numbers. I did not measure them again.

## Verdict: FAIL
