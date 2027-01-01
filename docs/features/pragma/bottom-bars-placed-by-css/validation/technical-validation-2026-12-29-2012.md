# Technical validation — Pragma's bottom bars are placed by CSS

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, passed as `none`)
- Branch: claude/quirky-darwin-wbesov
- Base: 58dec01fcf8205155ccf5836c61ff30b431e70f3
- Run at: 2026-12-29T20:16:04+00:00
- Round: 1
- Reviewed: 4ea5ca4fc2f40a0d3e0918384de1032ed9f1c628
- Touched workspaces: @borso-app/pragma (site and browser tests)

The branch carries other specs, reviewed elsewhere. This report covers the files under `apps/pragma/site` and `apps/pragma/browser`, all from `ec6bb55bd`. The spec is in the short form, so the rows come from its *Behaviours*, its alarm table and its *Success* tag. 0 use cases routed to /visual-validation: a Chromium test on the built site covers each layout claim. The iPhone run of *Before the merge* is a step on the preview, not a claim about the diff. It is in Notes.

Short paths below start at `apps/pragma/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | The tab bar is at the bottom of the layout viewport whatever `visualViewport` reports | site/src/components/organisms/BottomTabBar.tsx:25 | `lg:hidden fixed bottom-0 inset-x-0 z-40`. No script figure is left in the class | PASS |
| A02 | Behaviour 2 | The strip of page actions stays directly above the tab bar | site/src/components/atoms/BottomActions.tsx:8 | `fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))]`, the bar's `min-h-14` plus its safe-area padding | PASS |
| A03 | Behaviour 3 | Both bars are hidden while a field is typed in, as before | BottomTabBar.tsx:25, BottomActions.tsx:10 | `while-typing:hidden` is on both and unchanged. `tokens.css:4` limits it to `(pointer: coarse)` and a focused field | PASS |
| A04 | Behaviour 4 | A sheet pads its content only while a field is typed in | site/src/components/molecules/sheet.variants.ts:6 | `'while-typing:pb-(--visual-viewport-bottom-gap) ' +` | PASS |
| A05 | Behaviour 5 | The alarm reports a bar more than 2 px off the layout bottom, from its rectangle and `innerHeight` alone | site/src/lib/screen-placement.core.ts:37 | `isRendered(bar) && Math.abs(bar.bottom - layoutHeight) > PINNED_EDGE_TOLERANCE_PX`, with the constant at 2 | PASS |
| A06 | Behaviour 5 | An impossible visible height does not hide a report | site/src/lib/screen-placement.adapter.ts:53 | The early `if (visible === null) return` is gone. `const screen = { visible: visibleSpanOf(area, layoutHeight), layoutHeight }` | PASS |
| A07 | Behaviour 6 | The alarm on a hidden field is unchanged | site/src/lib/screen-placement.core.ts:71 | `focusedField !== null && visible !== null && isFieldOffScreen(focusedField, visible)`. `isFieldOffScreen` is untouched, and a null area still reports no field | PASS |
| A08 | The alarm | The visible area is still recorded in the event | site/src/lib/screen-placement.adapter.ts:49 | `const measuredArea = { top: area.offsetTop, bottom: area.offsetTop + area.height }`, sent raw as `visible` | PASS |
| A09 | Success | The Sentry tag is `screen.breach:tab-bar-off-layout-bottom` | site/src/lib/screen-placement.core.ts:69, site/src/observability/error-reporting.adapter.ts | `breach: 'tab-bar-off-layout-bottom'`, sent as `tags: { 'screen.breach': breach }` | PASS |

## B. Code cleanliness

Read in full against every `reviewer` bullet: `BottomActions.tsx`, `sheet.variants.ts`, `BottomTabBar.tsx`, `screen-placement.adapter.ts`, `screen-placement.core.ts`, `visual-viewport.adapter.ts`, `main.tsx`. No `VOCABULARY.md` or `INVARIANTS.md` of Pragma changed.

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | Seven files read in full, with the blueprints `injected-browser-api`, `core-decision` and `atom-variant` | No finding. The rename to `liftSheetsAboveKeyboard` says what the function still serves, and no caller of the old names is left in the code | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` and `grep ' as '` on the changed files | Only `as const`, in `bottom-bars.browser.test.ts` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `scripts/pre-push-passed.sh 58dec01fcf8205155ccf5836c61ff30b431e70f3` prints `tests-pragma`, `typecheck-pragma`, `oxlint` and `knip` | 0 | PASS |
| C02 | @borso-app/pragma | `pnpm exec vitest run --project core --reporter=verbose` on `screen-placement`, `visual-viewport`, `Sheet.test.tsx` and `error-reporting.adapter.test.ts`: 4 files, 79 tests | 0 | PASS |
| C03 | @borso-app/pragma | `pnpm run test:browser bottom-bars --reporter=verbose`: `browser/bottom-bars.browser.test.ts`, 10 tests, Chromium | 0 | PASS |
| C04 | @borso-app/pragma | e2e not run: no `api/` or `domain/` file changed for this spec. The branch's `api/` changes belong to the logging spec | - | PASS |
| C05 | @borso-app/pragma | Every `*.utils.ts` has a sibling test (`find`, no file listed) | 0 | PASS |

The lockfile moves no entry of Pragma's own importer.

## D. Test coverage of spec

`browser` is `browser/bottom-bars.browser.test.ts`, `adapter` is `site/src/lib/screen-placement.adapter.test.ts`, `core` is `site/src/lib/screen-placement.core.test.ts`.

I put the three old classes back together and ran the browser file. 7 of its 10 tests failed. The negative height and the two bounces passed, because today's script already writes 0 for them.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: a short area left from a return to the app | `stay at the bottom of the screen under a short area left from a return to the app` at browser:120. `expect(await readBars(page)).toEqual(BARS_IN_PLACE)` at :131. Old classes: 509 instead of 682. Also `stay at the bottom after a return to the app that announces no true figure` at :148 | PASS |
| D02 | 1: an area taller than the layout | Same `it.each`, `an area taller than the layout`, assertion at browser:131. Old classes: 873 | PASS |
| D03 | 1: a bounce past either edge | Same `it.each`, `a bounce past the top` and `a bounce past the bottom`, assertion at browser:131 | PASS |
| D04 | 1: a negative height | Same `it.each`, `a negative height`, assertion at browser:131 | PASS |
| D05 | 1: a pinch zoom | Same `it.each`, `a pinch zoom to twice the size`, assertion at browser:131. Old classes: 341 | PASS |
| D06 | 1: a rotation | `follow a rotation before and after the visible area is announced` at browser:159. `toEqual(sideways)` at :166, :168 and :171. Old classes: 682 instead of 375 | PASS |
| D07 | 2: the strip stays directly above the bar in the same states | The tests of D01 to D06. `BARS_IN_PLACE` and `sideways` both hold `actionsBottom`, 56 px above the bar's bottom | PASS |
| D08 | 3: both bars are hidden while a member types | `are hidden while a field is typed in, then come back at the bottom` at browser:134. `expect(await bars.count()).toBe(0)` at :140, after 2 at :136 | PASS |
| D09 | 3: they come back at the same place | Same test, under a false area of 430 px. `toBe(2)` at :144 and `toEqual(BARS_IN_PLACE)` at :145. Old classes: 430 | PASS |
| D10 | 4: a sheet pads its content above the keyboard while a field is typed in | `leave a sheet its whole height unless a field is typed in` at browser:174. `toBe(`${KEYBOARD_HEIGHT}px`)` at :186. The figure itself: `writes the height the keyboard takes` at site/src/lib/visual-viewport.adapter.test.ts:49 | PASS |
| D11 | 4: a false figure with no field typed in leaves no blank | Same test, figures of `01d35a63`. `toBe('0px')` at browser:182 and :189. Old class: 173px | PASS |
| D12 | 5: a bar more than 2 px off is reported, 2 px is not | `flags a tab bar %i px off, past the tolerance` at core:52, `toBe(true)` for -3 and 3. `accepts a tab bar %i px off, within the tolerance` at core:41, `toBe(false)` for -2 and 2 | PASS |
| D13 | 5: a bounce or an impossible height starts no report | `reports nothing for a bar at the layout bottom under %s` at adapter:93, five areas. `expect(report).not.toHaveBeenCalled()` | PASS |
| D14 | 5: an impossible height hides no report | `reports the bar lost in event f382d355`, height -136.5, at adapter:76. `toHaveBeenCalledExactlyOnceWith('tab-bar-off-layout-bottom', …)` at :90 | PASS |
| D15 | The alarm: the 5 real losses are reported | `reports the bar lost in event %s` at adapter:76, one case per event, assertion at :90 | PASS |
| D16 | The alarm: the visible area is recorded | `reports a tab bar off the layout bottom once the screen settles` at adapter:59, whose assertion holds `visible: { top: 0, bottom: SCREEN_HEIGHT }` | PASS |
| D17 | 6: a focused field the keyboard hides is reported as before | `reports a focused text area left under the keyboard` at adapter:135 and `reports a focused input left under the keyboard` at :149. Neither changed | PASS |
| D18 | Success: the Sentry tag | `describe('screen placement')` at site/src/observability/error-reporting.adapter.test.ts, `tags: { 'screen.breach': 'tab-bar-off-layout-bottom' }` at :278 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Database write or per-process state | The spec's diff holds no `*.service.ts`, `*.repository.ts` or `*.controller.ts`. `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on `screen-placement.*.ts` and `visual-viewport.adapter.ts` finds nothing | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- **Open before the merge.** The spec merges nothing until "type, close the keyboard, scroll" has run with `scripts/iphone.sh` on iOS 27.2 and 18. The branch holds no trace of that run. Chromium cannot show the iOS drift, so no row here stands in for it.
- The browser tests ran in Chromium only, because this machine has no WebKit. The `pragma-band` job of `ci.yml` runs the same file in both engines.
- I made a real pinch at 2x in Chromium, on a bare page with Pragma's viewport tag. `innerHeight` and the bar's bottom both stayed at 682, so the alarm stays silent there. Does `innerHeight` also hold still under a pinch on an iPhone? If it shrinks, the new rule reports a bar that is in place.
- `docs/dantotsus/the-tab-bar-moved-by-the-script-that-placed-it.md` marks the way "a negative height" as `refused` by the browser test. With the old classes back and today's script, that case passes (measured). Was it tried with the calculation from before #582? The row does not say.
- The spec says the alarm also reports `a00ed6f7` and `dd4a0688` and not `a6ec09b3`. It gives no figures for them, so I did not recompute those three.

## Verdict: PASS
