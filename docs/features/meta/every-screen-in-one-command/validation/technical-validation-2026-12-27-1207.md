# Technical validation — Every screen of an application checked by one command

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, by design)
- Branch: claude/check-every-screen-fits
- Base: 1af9bd86850df934a6e86faf85ce8f0e55024329
- Run at: 2026-12-27T12:34:08Z
- Round: 2
- Reviewed: 4a92f1ed8ecf53641540aeaa7038570b936525d2
- Touched workspaces: root tooling (`scripts/screens`), @borso-app/archipel

This is round 2 of [the last report](technical-validation-2026-12-27-1109.md). It reads only `0037ca2e6..4a92f1ed8`, which holds the fix `a4d2a9aef` and a log commit, and no merge. The other rows stand in the earlier reports. No finding was dismissed. The fix also answers the two non-blocking findings, so they have rows here.

0 use cases routed to /visual-validation; out of scope for this report. "Old" below is `layout-scan.ts` at `0037ca2e6`, run on the same page as the new one. All probes ran at 375 x 553.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 17 | The lifted tile of Archipel is a layer drawn over the board, and says so | apps/archipel/site/src/components/atoms/LiftedTile.tsx:20 | `<g data-floats-over data-tile-mark="chosen">`. `docs/standards/10-testing.md` allows the attribute for "a layer a spec floats over the board of a game". | PASS |
| A02 | Behaviour 5 | A covered control is named, when its cropped picture has a shape beside it that is not displayed | scripts/screens/layout-scan.ts:323-328 | `readDrawnBox` keeps shapes in `display:none`, whose box is 0, 0, 0, 0, so the box of the control starts at the corner of the window. **Run:** a `<g role="button">` holding `<line style="display:none" x2="9">` and a nested `<svg>` 200 px from the left, under an opaque fixed block. New `[]`, old `covered, 3 of 3 points`. Moved 200 px down with no cover, the same control gives a false `cut … 20 % of it shows`, old `[]`. A hidden `rect` did both before the fix. The fix extends it to `use`, `line` and `polyline`. Non-blocking because nothing on the branch meets it: a grep of the sites found one such control, `TargetButton.tsx` of Archipel, and no undisplayed shape in a drawing, and every walk is clean. Fix size: one line, leave out the shapes `checkVisibility()` refuses. | FAIL (non-blocking) |
| A03 | Behaviour 14, "every walk is clean" | On the new measure | apps/*/test/screens/screen-walk.ts | `pnpm screens <app> --shard <n>/<count> --shots <folder>` on the nine applications, 14 runs with the shards of CI: each "no defect", exit 0, from 21 s to 131 s here, build included | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A04, a text under a cover that holds the same words | `a4d2a9aef` removes `isDrawnAgain`; scripts/screens/layout-scan.ts:457-460. Both cases of the finding run again: "Alice" under the red badge and "Total 12" under its copy 5 px lower each give `covered, 3 of 3 points`. | PASS |
| R02 | D02, no test held it | `a text over its own copy` at scripts/screens/layout-scan.browser.test.ts:98. Its page gives `[]` on the old measure, so the test fails without the fix. | PASS |
| R03 | A05, a control drawn with `use`, `line` or `polyline` in a nested svg | `a4d2a9aef` scripts/screens/layout-scan.ts:323-330 takes every `SVGGraphicsElement`. Run for the three shapes, and for a `use` of a `symbol`, a `foreignObject` and a `line` in nested groups: each is named `cut … 33 %`, `off the side … 25 px` and `covered, 3 of 3 points`, and gives `[]` when it fits. | PASS |
| R04 | D03, no test held it | `a cropped use its frame cuts`, `a cropped line …`, `a cropped polyline …` at scripts/screens/layout-scan.browser.test.ts:108, :113 and :118. Each page gives `[]` on the old measure. | PASS |
| R05 | A02 (non-blocking), a page that reloads every second passes | `a4d2a9aef` narrows Behaviour 13 to "reloads while it is measured". Run: a reload while parsing, or after 0, 20, 100 or 300 ms, is named. One after 1000 ms is not, and its 12 measures are complete, as the new sentence says. | PASS |
| R06 | A03 (non-blocking), a page that navigates once "stops answering" | `a4d2a9aef` scripts/screens/walk-screens.ts:17, `const LEAVES = 'freezes, crashes or reloads on its own'`. A page that runs `location.replace("/?done")` once prints the new name, and no longer claims that the page does not answer. | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, on the files the fix changed | `layout-scan.ts`, `walk-screens.ts` and `LiftedTile.tsx` read in full | no finding | PASS |
| B02 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nw any`, `grep -nP '\bas (?!const\|unknown)'` on the changed code files | no match | PASS |
| B03 | Lint, types and format | `pnpm exec oxlint --type-aware scripts/screens apps/archipel/site`, `pnpm run typecheck`, `pnpm exec oxfmt --check` on the changed code | all exit 0 | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh 0037ca2e635c36adac0ed9790531aa4ac4edb4c5` printed no gate, so everything was run here. `<base>` is that SHA.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root, browser measure | `pnpm exec vitest run --config vitest.screens.config.ts --reporter=verbose` | 0, 3 files, 79 tests, `layout-scan.browser.test.ts` and `walk-screens.browser.test.ts` among them | PASS |
| C02 | root | `pnpm exec vitest run --changed <base> --coverage --reporter=verbose` | 0, no test file selected. Its config leaves out `*.browser.test.ts`, and C01 runs those. This run is no evidence by itself. | PASS, on C01 |
| C03 | @borso-app/archipel | `pnpm --filter <pkg> run test:core --changed <base> --coverage --reporter=verbose` | 0, `Board.test.tsx`, which draws the lifted tile, among the files run | PASS |
| C04 | @borso-app/archipel, e2e | not run: no api/ or domain/ file changed | n/a | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 13: a page that freezes, crashes or reloads while it is measured is named, and the walk goes on | `names a page that %s under a step, and goes on to the next screen` at scripts/screens/walk-screens.browser.test.ts:161, `toEqual(['stuck: freezes, crashes or reloads on its own'])` and `expect(measured).toHaveLength(12)` | PASS |

The tests of Behaviours 4, 5 and 8 that the fix adds are R02 and R04.

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the fix write to a database or keep server state? | `git log --first-parent --no-merges --name-only 0037ca2e6..HEAD` lists `scripts/screens`, one site component and `docs/` | PASS |

## Blocking findings

None.

## Non-blocking findings

- A02 — a shape that is not displayed, beside the cropped picture of a control, moves the measured box to the corner of the window, so a cover can be missed or a cut invented

## Notes

- The five minutes on a CI runner were not measured in this round. The times in A03 are from this machine.

## Verdict: PASS
