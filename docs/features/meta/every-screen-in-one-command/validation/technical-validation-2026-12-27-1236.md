# Technical validation — Every screen of an application checked by one command

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, by design)
- Branch: claude/check-every-screen-fits
- Base: 4a92f1ed8ecf53641540aeaa7038570b936525d2
- Run at: 2026-12-27T12:58:09Z
- Round: 1
- Reviewed: 20522b28c500fa9e417656d93ebc9f8e485aa986
- Touched workspaces: root tooling (`scripts/screens`)

This is round 1 on the revision made since [the last report](technical-validation-2026-12-27-1207.md), a round 2 that passed. It reads one commit, `20522b28c`, which adds one line to the measure and one test, and holds no merge. The commit answers the non-blocking A02 of that report. The other rows stand in the earlier reports. No finding was dismissed.

0 use cases routed to /visual-validation; out of scope for this report. "Old" below is `layout-scan.ts` without the added line, which is the file at the base, run on the same page as the new one. All probes ran at 375 x 553 in Chromium 159.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviours 4, 5 and 8, and A02 of the last report | A shape that is itself not displayed, beside the cropped picture of a control, no longer moves the measured box | scripts/screens/layout-scan.ts:327 | `shape.checkVisibility() &&`. **Run** with a hidden `line`, `rect` and `use`, the unused branch of a `switch`, and `display:contents`: old gives a false `cut … 4 % of it shows` for a control that fits. New gives `[]` when it fits, `covered: 3 of 3 points` under an opaque block, and `off the side: 35 px` past the screen. | PASS |
| A02 | Behaviours 4 and 5 | The same, when the hidden thing is the group around the shape | scripts/screens/layout-scan.ts:327 | Chromium answers `checkVisibility() === true` for a shape inside a `<g>` that is `display:none`, while its box is 0, 0, 0, 0 and `getClientRects()` is empty (both read in the probe). **Failing case, run:** `<g role="button"><g style="display:none"><line x2="9"/></g><svg width="60" height="40"><rect …/></svg></g>`, drawn 200 px from the left and the top. It fits, and both old and new report `cut: 4 % of it shows`. Under an opaque block, both report that false cut and never name the cover. `display="none"` on the group does the same. The commit message, "leave out the shapes a picture does not display", is therefore true for a shape and not for a group. Non-blocking for the reason of the last report: nothing on the branch meets it. `TargetButton.tsx` of Archipel is the only `<g>` control of the sites, a grep of Archipel's site found no hidden group in the board, and its walk is clean. Introduced: this branch. Fix size: one line. `shape.getClientRects().length > 0` in place of `checkVisibility()` gave the right answer on this case and on every other shape probed. | FAIL (non-blocking) |
| A03 | Behaviours 4, 5 and 8 | The added line drops no shape it should keep | scripts/screens/layout-scan.ts:322-331 | **Run:** a `rect` with `opacity:0` or `visibility:hidden`, an empty `path`, `text` or `use`, a zero `rect`, and a hidden shape inside the crop: old and new agree, `[]` when it fits, `covered` and `off the side` when it does not. When every shape is hidden, `isCropped` is false and the box of the element is used, so `Math.min()` never runs on an empty list. | PASS |
| A04 | Behaviour 14, "every walk is clean" | On the new measure | apps/*/test/screens/screen-walk.ts | `pnpm screens archipel --shard 1/2` and `2/2`: "no defect", exit 0, 249 screens and sheets. Pragma's three shards also print "no defect". The other seven applications were not walked again. The added line can only change the box of a control that is an `SVGGElement` (`layout-scan.ts:331` returns the plain box for any other), and Archipel's `TargetButton` is the only one, by grep. Their clean walks are A03 of the last report. | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | `layout-scan.ts` and its test read in full. No file under `apps/` or `infra/`, no `VOCABULARY.md` and no `INVARIANTS.md` changed. | no finding | PASS |
| B02 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nw any`, `grep -nP '\bas (?!const\|unknown)'` on `scripts/screens/layout-scan*.ts` | no match | PASS |
| B03 | Lint, types and format | `pnpm exec oxlint --type-aware scripts/screens`, `pnpm run typecheck:tooling`, `pnpm exec oxfmt --check` on the two changed files | all exit 0 | PASS |

## C. Tests pass

`<base>` is `4a92f1ed8ecf53641540aeaa7038570b936525d2`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root, browser measure | `pnpm exec vitest run --config vitest.screens.config.ts --reporter=verbose` | 0, 3 files, 80 tests, `layout-scan.browser.test.ts` among them | PASS |
| C02 | root | `scripts/pre-push-passed.sh <base>` printed `knip oxlint commitlint tooling`. `pnpm exec vitest run --changed <base> --coverage --reporter=verbose` was run too. | 0, no test file selected. Its config leaves out `*.browser.test.ts`, and C01 runs those. | PASS, on C01 and pre-push |
| C03 | e2e | not run: no api/ or domain/ file changed | n/a | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 4: a control that fits is not named when a shape beside its cropped picture is not displayed | `says nothing for a control of a cropped picture beside a shape that is not displayed` at scripts/screens/layout-scan.browser.test.ts:207, `expect(await scan(html)).toEqual([])` at :267. The same markup gives `cut: 4 % of it shows` on the old measure, so the test fails without the line. | PASS |
| D02 | 4 and 5: the same when a group hides the shape | (none found). It would fail today, see A02. | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the revision write to a database or keep server state? | `git diff --name-status <base>..HEAD` lists `scripts/screens/layout-scan.ts`, its test and `docs/` | PASS |

## Blocking findings

None.

## Non-blocking findings

- A02, D02 — a shape inside a group that is not displayed still moves the measured box to the corner of the window, so a cut is invented and a cover is not named, and no test holds it

## Notes

- The exit code of Pragma's third shard was not captured, because I stopped the loop of walks during it. Its log ends on "no defect on 130 screens and sheets".
- The five minutes on a CI runner were not measured in this round. `gh run list` printed no run for the branch.

## Verdict: PASS
