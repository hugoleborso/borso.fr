# Technical validation — The placement check reports only what a member cannot see

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/pensive-keller-9o74fn
- Base: 58dec01fcf8205155ccf5836c61ff30b431e70f3
- Run at: 2026-12-31T06:12:28Z
- Round: 1
- Reviewed: ce3f7fb9bc014889feb85b8b472db20166ccfd4d
- Touched workspaces: @borso-app/pragma (site only), docs

The spec is in the short form. Category A follows its *Behaviours* and the files come from the diff. 0 use cases routed to /visual-validation; behaviour 5 is proved by the diff. Paths below are relative to `apps/pragma/site/src/lib/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | On an iPhone offset by the keyboard, a bar resting on the visible bottom is not reported | screen-placement.core.ts:40-41; screen-placement.adapter.ts:62-68 | `const layoutTop = origin.documentTop + origin.pageTop - origin.offsetTop;` then `return { top: box.top - layoutTop, bottom: box.bottom - layoutTop };`. The Sentry reading (bar 373 to 430, offset 79) becomes 452 to 509, against a visible bottom of 509 | PASS |
| A02 | Behaviour 1 | Same, offset by a bounce | screen-placement.core.ts:40; `visibleSpanOf` at :26 | The conversion uses the raw `offsetTop`. A bar at layout bottom 802 reads 866 for an offset of -64 and 764 for 38, and both convert to 802. A temporary test with these two readings passed. The readings are inferred from the keyboard measurement (`fixedBottom` = `inner` - `offsetTop`), see Notes | PASS |
| A03 | Behaviour 2 | A focused field in sight is not reported in the same state | screen-placement.adapter.ts:69 | `focusedField: isFieldTyped ? layoutSpanOf(spanOf(field), origin) : null,` | PASS |
| A04 | Behaviour 3 | A bar left under the keyboard is still reported, in one set of coordinates | screen-placement.adapter.ts:68, :71-73 | The converted span goes to `listScreenPlacementBreaches(placed, visible)` and that `element` to `reportOnce(breach, element)`, beside `visible: measuredArea, layoutHeight: host.innerHeight` | PASS |
| A05 | Behaviour 4 | A browser that measures from the layout viewport answers as before | screen-placement.core.ts:40 | There `documentTop` = -(`pageTop` - `offsetTop`), so `layoutTop` is 0 and the box is unchanged | PASS |
| A06 | Behaviour 5 | No screen changes, and `visual-viewport.adapter.ts` is untouched | `git diff --name-status` | The only source files changed are `screen-placement.adapter.ts` and `screen-placement.core.ts`, with their tests | PASS |
| A07 | Evidence | The simulator measurement supports the formula | run 52910691577, log read | `offsetTop 62, pageTop 62, fixedTop -62, html -62`, then 212 for all in absolute value. A last reading, which the spec does not cite, also fits: `offsetTop 0, pageTop 242, fixedTop 0, html -242` gives `layoutTop` 0 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, every `reviewer` bullet | Both changed source files read in full, against blueprints `injected-browser-api` and `core-decision` | The arithmetic is pure and sits in `.core.ts`. The browser reads stay in the adapter, through the injected `host`. No finding | PASS |
| B02 | `reviewer` checks that a test name states the behaviour and the condition | Both changed test files read | `still reports a tab bar left under the keyboard of an iPhone` at screen-placement.adapter.test.ts:142 | PASS |
| B03 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the four changed files | Two matches, both the word "as" in a test title | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `scripts/pre-push-passed.sh 58dec01fcf8205155ccf5836c61ff30b431e70f3` | prints `typecheck-pragma knip architecture-externals oxlint tests-pragma commitlint` | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 58dec01fcf8205155ccf5836c61ff30b431e70f3 --coverage --reporter=verbose` | 0. 7 files, 224 tests, both `screen-placement` files named, coverage 100 % | PASS |
| C03 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C04 | @borso-app/pragma | Each `*.utils.ts` has a sibling `*.utils.test.ts` (`find`) | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: bar at rest, iPhone offset by the keyboard | `reports nothing for a tab bar resting above the keyboard of an iPhone` at screen-placement.adapter.test.ts:117. Assertion :127 `expect(report).not.toHaveBeenCalled()`, on the values of the Sentry event | PASS |
| D02 | 1: bar at rest, iPhone offset by a bounce | No test sets iPhone coordinates in a bounce. `reports nothing from a page bouncing past its bottom` and `… past its top` (:101) leave the document at 0, which is the coordinate system of behaviour 4. Missing input: `innerHeight` 802, height 802, `offsetTop` and `pageTop` -64, document at 64, bar bottom at 866, expected no report. The branch passes it today (probe), so nothing breaks on shipping. Fix size: one test | FAIL (non-blocking) |
| D03 | 2: focused field in sight | `reports nothing for a field in sight on an iPhone scrolled over its keyboard` at :130. Assertion :139 `expect(report).not.toHaveBeenCalled()`. Unconverted, the field at 181 to 221 is above the visible top of 255 and would be reported | PASS |
| D04 | 3: bar under the keyboard still reported | `still reports a tab bar left under the keyboard of an iPhone` at :142. Assertion :152 `toHaveBeenCalledExactlyOnceWith('tab-bar-off-visible-bottom', …)` | PASS |
| D05 | 3: place, visible area and layout height in the same coordinates | Same test, :153-155: `element: { top: 625, bottom: 682 }`, `visible: { top: 79, bottom: 509 }`, `layoutHeight: 682` | PASS |
| D06 | 4: Chromium answers as before | `keeps a box already measured from the layout viewport, as in Chromium` at screen-placement.core.test.ts:46. Assertion :49 `expect(layoutSpanOf(box, android)).toEqual(box)`, on a scrolled page | PASS |
| D07 | 5: no screen changes | **structural:** the diff touches no component, style or `visual-viewport.adapter.ts` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `grep -nE "insert\(\|update\(\|delete\(\|onConflict\|transaction\(\|^let \|new (Map\|Set)"` on both source files finds only the existing `const reported = new Set<ScreenPlacementBreach>()` at screen-placement.adapter.ts:49. It is local to one page load and unchanged | PASS |

## Blocking findings

None.

## Non-blocking findings

- D02 — Behaviour 1 names a bounce on an iPhone, and no test sets iPhone coordinates in one.

## Notes

- A bounce was never measured on iOS. In one, does a fixed bar read its layout place (866 for an offset of -64), as it does with the keyboard, or its place on the glass (802)? With 802, the new code converts it to 738 and reports a bar in place, where the old code stayed quiet (both computed with a probe). The keyboard measurement favours 866. The success check after 14 days would show the other case.
- `scripts/browser/iphone-run.ts:23`, outside this diff, still computes `box.top + box.height / 2 - visualViewport.offsetTop`. By the measurement this branch records, iOS boxes already count from the visible screen, so the offset is subtracted twice. For the measured field at 30 to 74 with `offsetTop` 212 it gives -160, so a field in sight is judged out of sight. Should this pull request fix it, since it writes the knowledge entry that contradicts it?

## Verdict: PASS
