# Technical validation — Every screen of an application checked by one command

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, by design)
- Branch: claude/check-every-screen-fits
- Base: 1af9bd86850df934a6e86faf85ce8f0e55024329
- Run at: 2026-12-27T11:42:12Z
- Round: 1
- Reviewed: 0037ca2e635c36adac0ed9790531aa4ac4edb4c5
- Touched workspaces: root tooling (`scripts/screens`), @borso-app/archipel

This is round 1 on the revision made since [the last report](technical-validation-2026-12-27-0939.md), which was a round 2. It reads commit `46f0ebc3a` and the nine files the merge `56b6dd74b` resolved by hand. Those hand edits hold new scope in the measure: a text drawn again over itself is accepted, and a cropped picture is read at its cropped size. The rest of what the merge brought from `main` (#616) was not reviewed, but the walks and tests it can affect were run. The other rows stand in the earlier reports. No commit since the last report dismisses a finding.

0 use cases routed to /visual-validation; out of scope for this report. "Old" below is `layout-scan.ts` at the base, run on the same page as the new one. All probes ran from the work folder, at 375 x 553.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 13, and A01 of the last report | "one that freezes, crashes or reloads in a loop is named, and the walk goes on" | scripts/screens/walk-screens.ts:267-270, :293-295, :311-312 | `const done = work.then(() => true, () => false)` makes a refusal a "no", and the last picture goes through `isDoneWithin` too. Run on `walkScreens`, with and without `--shots`: a reload while the page is parsed, a reload 0, 20, 100 or 300 ms after each load, a crash while it loads and a crash 400 ms later. All 14 runs ended and named the screen `stops answering`. | PASS |
| A02 | Behaviour 13 | "reloads in a loop is named", when the loop is slower than the measure | scripts/screens/walk-screens.ts:293-295 | `<script>setTimeout(() => location.reload(), 1000)</script>` gives no defect and 12 measures, in under a second. The same at 2000 ms. Every size was measured before the first reload, so no measure is lost, and any walk has to stop looking at some point. The sentence of the spec is wider than what the command can see. | FAIL (non-blocking) |
| A03 | Behaviour 13 | The name of the fault | scripts/screens/walk-screens.ts:158 | `if (/context was destroyed\|Target crashed/u.test(text)) return STOPS_ANSWERING;` A page that navigates once, `setTimeout(() => location.replace("/?done"), 100)`, printed `did not open: stops answering` in one run of two. The page answers. The text it replaces named a navigation, which is the cause. The screen is still named. | FAIL (non-blocking) |
| A04 | Behaviour 5 | "A text … stays covered by something drawn over it" | scripts/screens/layout-scan.ts:431-437 and :467 | `isDrawnAgain` accepts any cover whose `textContent` equals the text and whose centre is near. It never checks that the cover shows that text. **Case 1, run:** `<p>Alice</p>` under an opaque red 40 x 20 badge that holds "Alice" in a 1 px clipped span for screen readers. New `[]`, old `covered: text "Alice", 3 of 3 points`. The name cannot be read and the gate passes. **Case 2, run:** two transparent "Total 12", the second 5 px lower. New `[]`, old `covered, 3 of 3 points`. The two lines blur each other. | FAIL (blocking) |
| A05 | Behaviours 4, 5 and 8 | A control is cut, covered, or leaves the side | scripts/screens/layout-scan.ts:328 and :350-355 | `querySelectorAll('image,path,polygon,ellipse,circle,rect,text')` leaves out `use`, `line` and `polyline`. When a `<g role="button">` holds a nested `<svg>` drawn only with those, `boxes` is empty, `Math.min()` is `Infinity`, and the box has no size, so every rule skips the control in silence. **Run, `<use>` in the nested svg:** two thirds outside its frame, new `[]`, old `cut … 33 % of it shows`. 25 px past the screen, new `[]`, old `off the side`. Under an opaque fixed banner, new `[]`, old `covered, 3 of 3 points`. `line` with `polyline` loses the cut the same way. I found no such control on Archipel's board today, by reading `BoardDrawing.tsx` and what it imports, not by measuring. | FAIL (blocking) |
| A06 | Merge `56b6dd74b` | "reads a cropped picture at its cropped size" | scripts/screens/layout-scan.ts:337-347 | `return intersect(shape.getBoundingClientRect(), { left: corner.x, top: corner.y, right, bottom })`. A cropped `rect` two thirds outside its frame is named `33 % of it shows`, and one inside gives `[]`, also with a `clipPath` or a hidden shape beside it. | PASS |
| A07 | Behaviour 17, "an opened drawer may cover the page" | The link between a seat and its sheet moves to the new strip | apps/archipel/site/src/components/organisms/SeatStrip.tsx:118, molecules/SeatTile.tsx:196 | `<div id={detailId} …>` and `aria-controls={isExpanded === true ? detailId : undefined}` | PASS |
| A08 | Behaviour 14, "Every application has a walk" | The walk opens the build panel and the summary of an absence | apps/archipel/test/screens/screen-walk.ts:122, :226-233 | `const BUILD = opens('build', 'Construire');` and `gameScreen('taken over for many turns', STATES.takenOver, { shows: …, absence: ABSENCE_OF_MANY_TURNS })`, typed `AbsenceSummary` | PASS |
| A09 | Behaviour 14, "every walk is clean" | On the merged code | apps/*/test/screens/screen-walk.ts | `pnpm screens <app> --shard <n>/<count> --shots <folder>` on the nine applications, 14 runs with the shards of CI: each "no defect", exit 0, from 23 s to 139 s here, build included | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, on the files the revision changed by hand | `walk-screens.ts`, `layout-scan.ts` down to line 560, `SeatStrip.tsx` and `GameFloats.tsx` read. The other files of the merge, as diff hunks. | no finding | PASS |
| B02 | "a definition … still true", on docs/standards/10-testing.md | read, *Every screen fits* | Its list of the four attributes still matches the code. It does not name the two new acceptances, see Notes. | PASS |
| B03 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nw any`, `grep -nP '\bas (?!const\|unknown)'` on `walk-screens*.ts`, `layout-scan*.ts` and Archipel's walk folder | no match in code | PASS |
| B04 | Lint and types | `pnpm exec oxlint --type-aware scripts/screens apps/archipel/test apps/archipel/site`, `pnpm run typecheck` | both exit 0 | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh 1af9bd86850df934a6e86faf85ce8f0e55024329` printed no gate, so everything was run here. `<base>` is that SHA.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root, browser measure | `pnpm exec vitest run --config vitest.screens.config.ts --reporter=verbose` | 0, 3 files, 77 tests, `walk-screens.browser.test.ts` and `layout-scan.browser.test.ts` among them | PASS |
| C02 | root | `pnpm exec vitest run --changed <base> --coverage --reporter=verbose` | 0, "No test files found". Its config leaves out `*.browser.test.ts`, and C01 runs those. This run is no evidence by itself. | PASS, on C01 |
| C03 | @borso-app/archipel | `pnpm --filter <pkg> run test:core --changed <base> --coverage --reporter=verbose` | 0, `SeatStrip.test.tsx` and `whole-names.test.tsx` among the files run | PASS |
| C04 | @borso-app/archipel, whole core, because the merge brings a new `pnpm-lock.yaml` | `pnpm --filter <pkg> run test:core --coverage` | 0, 100 % on the four measures | PASS |
| C05 | @borso-app/archipel, e2e, for the `api/` files `main` brought | `pnpm --filter <pkg> run test:e2e --changed <base> --reporter=verbose` | 0, 12 files, 152 tests | PASS |
| C06 | the other applications, core and e2e | not run: the revision changes no file of theirs. Their walks ran (A09). | n/a | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 13: a page that freezes, crashes or reloads in a loop is named, and the walk goes on. D01 of the last report. | `names a page that %s under a step, and goes on to the next screen` at scripts/screens/walk-screens.browser.test.ts:161, for `freezes`, `reloads in a loop` and `crashes`. `toEqual(['stuck: stops answering'])` and `expect(measured).toHaveLength(12)` | PASS |
| D02 | 5: a text under an opaque cover that holds the same text without showing it is covered | (none found). `a number beside the same number` at layout-scan.browser.test.ts:98 moves the second text sideways only. No test hides the text of the cover, and none moves it down by a few pixels. | FAIL (blocking) |
| D03 | 4, 5, 8: a control of a nested svg is cut, covered or off the side, whatever shape draws it | `a cropped picture its frame cuts` at layout-scan.browser.test.ts:103 draws a `rect`. No test draws a `use`, a `line` or a `polyline`. | FAIL (blocking) |
| D04 | A tile drawn again over itself, and a control from a cropped sheet, give nothing | `a tile drawn again, larger, over itself` at :188 and `a control drawn from a cropped sheet of pictures` at :192, both reported as `says nothing for …` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the revision write to a database or keep server state? | `git log --first-parent --no-merges --name-only 1af9bd868..HEAD` lists only `scripts/screens` and `docs/`. The nine files the merge resolved by hand are site components, the walk and the measure. The `api/` files come from `main` as they are. | PASS |

## Blocking findings

- A04, D02 — a text hidden under an opaque block that holds the same words unseen, or blurred by its own copy a few pixels lower, now passes the gate, and no test holds it
- A05, D03 — a control drawn in a nested svg with `use`, `line` or `polyline` has no size for the measure, so it can be cut, covered or off the screen in silence, and no test holds it

## Non-blocking findings

- A02 — a page that reloads every second passes, where the spec says a reload loop is named
- A03 — a page that navigates once can be reported as one that stops answering

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The spec is incomplete. Behaviour 17 says "nothing else is forgiven", and the measure now also accepts a text drawn again over itself. Should the sentence, and `docs/standards/10-testing.md`, name it?
- The five minutes on a CI runner stay unread: the REST API gives no workflow run for this branch.

## Verdict: FAIL
