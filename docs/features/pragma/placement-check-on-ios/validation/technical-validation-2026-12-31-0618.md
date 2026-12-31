# Technical validation — The placement check reports only what a member cannot see

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/pensive-keller-9o74fn
- Base: ce3f7fb9bc014889feb85b8b472db20166ccfd4d
- Run at: 2026-12-31T06:19:47Z
- Round: 1
- Reviewed: fcff487b721bd1e2cacc38cafe62d05d3b366ca4
- Touched workspaces: @borso-app/pragma (site only), scripts/browser, docs

This is a round 1 on the revision made since [`technical-validation-2026-12-31-0610.md`](technical-validation-2026-12-31-0610.md), which passed. It reads only `ce3f7fb9b..fcff487b7`. Behaviours 2, 3 and 4 stand in that report and have no row here. The spec is in the short form, so the files come from the diff. 1 use case routed to /visual-validation (behaviour 6). Paths are relative to `apps/pragma/site/src/lib/` unless they start at the root.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1, amended | An iPhone offset by the keyboard: a bar at the visible bottom is not reported, and the new guard does not switch the check off there | screen-placement.core.ts, `visibleSpanOf` and `isVisibleAreaBouncing` | `Math.min(Math.max(area.offsetTop, 0), furthestOffset)` leaves a keyboard offset unchanged. For the measured `inner` 714 and `height` 377 the limit is 337, above both measured offsets, 62 and 212 | PASS |
| A02 | Behaviour 5 | Past the top or the bottom by more than 2 px, the check reports nothing | screen-placement.adapter.ts, `checkPlacement`; screen-placement.core.ts, `isVisibleAreaBouncing` | `if (visible === null \|\| isVisibleAreaBouncing(area, visible)) return;` and `return Math.abs(area.offsetTop - visible.top) > PINNED_EDGE_TOLERANCE_PX;` | PASS |
| A03 | Behaviour 5 | The scroll that ends the bounce starts the check again, and a bar still out of place is reported then | screen-placement.adapter.ts, end of `watchScreenPlacement` | `area.addEventListener('scroll', checkOnceSettled);` and the early return records nothing in `reported`. A temporary test (offset 38, then 0, bar 100 px too high) got no report, then one. That iOS sends this scroll event is inferred, see Notes | PASS |
| A04 | Behaviour 6 | The driver no longer subtracts `offsetTop` | scripts/browser/iphone-run.ts:23 | `const middle = box.top + box.height / 2;`. With the measured field (30 to 74, `offsetTop` 212, height 377), a temporary test running the script on stubs got in sight. The old line got out of sight | PASS |
| A05 | Behaviour 7 | No screen changes, and `visual-viewport.adapter.ts` is untouched | `git diff --name-status` | The only source files changed are `screen-placement.adapter.ts`, `screen-placement.core.ts` and `scripts/browser/iphone-run.ts` | PASS |

## Findings of the previous report

| # | Earlier row | Answered by | Verdict |
|---|---|---|---|
| R01 | D02, non-blocking: no test sets iPhone coordinates in a bounce | `fcff487b7`. Its message says "What iOS measures boxes from during a bounce was never measured, so the check reports nothing until the page rests". The spec now says so, and the test at screen-placement.adapter.test.ts:130 sets the document at -38 with an offset of 38 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, every `reviewer` bullet | Both changed pragma source files read in full, against blueprints `injected-browser-api` and `core-decision` | The decision is pure and sits in `.core.ts`. The name is a positive boolean. No finding | PASS |
| B02 | `reviewer` checks that a test name states the behaviour and the condition | New tests read | `accepts a visible screen past an edge by no more than the tolerance` at screen-placement.core.test.ts:50 | PASS |
| B03 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the four pragma files and `iphone-run.ts` | Two matches, both the word "as" in a test title | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma, scripts | `scripts/pre-push-passed.sh ce3f7fb9bc014889feb85b8b472db20166ccfd4d` | 0. Prints `typecheck-pragma knip architecture-externals oxlint tests-pragma commitlint tooling`, so the matching core and tooling runs were skipped | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run probe-bounce screen-placement --reporter=verbose` | 0. 45 tests, 2 of them temporary. Both `screen-placement` test files are named | PASS |
| C03 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C04 | @borso-app/pragma | Each `*.utils.ts` has a sibling `*.utils.test.ts` (`find`) | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: bar at rest, iPhone offset by the keyboard | `reports nothing for a tab bar resting above the keyboard of an iPhone` at screen-placement.adapter.test.ts:117. Assertion :127 `expect(report).not.toHaveBeenCalled()` | PASS |
| D02 | 5: nothing is reported during a bounce | `reports nothing while an iPhone bounces, whatever its boxes are measured from` at screen-placement.adapter.test.ts:130. Assertion :140 `expect(report).not.toHaveBeenCalled()`. It turned red when the guard was removed | PASS |
| D03 | 5: past the top or the bottom, by more than 2 px | `flags a visible screen past the %s of the layout viewport` at screen-placement.core.test.ts:44, assertion :47 `toBe(true)` at 3 px. `accepts a visible screen past an edge by no more than the tolerance` at :50, assertion :53 `toBe(false)` at 2 px | PASS |
| D04 | 5: a bar still out of place is reported once the bounce ends | None found. `checks again after the visible screen scrolls` (:84) never starts from a bounce. Failing case: a version that stays silent for good after its first bounce passes the whole suite (tried, only the temporary test turned red). Missing input: `innerHeight` 800, height 800, bar 644 to 700, a scroll at offset 38, then one at offset 0, expected one report after the second. The branch behaves correctly today, so nothing breaks on shipping. Introduced: this branch. Fix size: one test | FAIL (non-blocking) |
| D05 | 6: the driver finds a target in sight, keyboard open and page scrolled | Only Safari on the simulator shows it. No repository test runs this script | routed to /visual-validation |
| D06 | 7: no screen changes | **structural:** the diff touches no component, style or `visual-viewport.adapter.ts` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `grep -nE "insert\(\|update\(\|delete\(\|onConflict\|transaction\(\|^let \|new (Map\|Set)"` on the three source files finds only `const reported = new Set<ScreenPlacementBreach>()` at screen-placement.adapter.ts:50. It is local to one page load and unchanged | PASS |

## Blocking findings

None.

## Non-blocking findings

- D04 — No test holds that a bar still out of place is reported after a bounce ends.

## Notes

- Was `ad97d626` really a moving bounce? The check runs only after 400 ms with no scroll, resize or focus event, so that phone kept an `offsetTop` of 38 for at least that long. A finger holding the page would explain it. So would an offset iOS left behind with no keyboard. In the second case no scroll follows, and the check now stays silent on that phone until the next one, even for a bar really out of place. Neither was measured.
- Behaviour 6 has no result from a simulator yet. Run [52914768415](https://github.com/hugoleborso/borso.fr/actions/runs/52914768415) was dispatched on the reviewed commit and was still queued at 06:19 UTC. Its steps were not read. Does it tap a field with the keyboard open and the page scrolled?

## Verdict: PASS
