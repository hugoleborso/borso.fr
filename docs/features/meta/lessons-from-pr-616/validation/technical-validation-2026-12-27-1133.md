# Technical validation — A crowded Archipel table never draws two parts over each other

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/lessons-from-pr-616
- Base: 7b00ef8f7c096d8473af9f6679101a285896ee50
- Run at: 2026-12-27T11:42:00Z
- Round: 2
- Reviewed: 03219f45136c1a83944637fa40733a9efcc02352
- Touched workspaces: @borso-app/archipel, repository tooling (`scripts/`, `.claude/`)

This round reads `git diff fb24e1ebbeeb951de46a919fd5b6fcb5384eacb0..HEAD` only. The other rows stand in `technical-validation-2026-12-27-1114.md`. Behaviours 4 and 5 of the spec were amended by the fix commit, and the rows below follow the amended text. No new use case is routed to /visual-validation. Probes ran in this worktree, and each file they changed was restored.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 4, amended | The check fails when the table scrolls on a window of 375 x 540 or more | apps/archipel/browser/contacts.test-utils.ts:178, :181 | `shouldFit ? scrolled.map((page) => …scrolls…) : []`. Probe at 375 x 553: hand 30 px down → "data-surface scrolls" | PASS |
| A02 | 4, amended | What is drawn over on purpose is listed at the top of the file | apps/archipel/browser/contacts.test-utils.ts:5 | `const ONE_DRAWING = ['[data-card]', '[data-seat-face]'];`, then `BADGE`, `UNDER_A_BADGE`, `LEFT_OUT` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A06, a part that leaves the window | `03219f451`, incomplete. A part that is partly outside is now named (`isOut(whole, screen)`, contacts.test-utils.ts:189): at 320 x 568, the hand 30 px left, the action row 40 px right, seat 0 30 px left, and the sheet 30 px left or 40 px down are all reported. A part **wholly** outside is still dropped before that comparison, by `.filter(({ box }) => isSeen(box))` at contacts.test-utils.ts:141, because `box` is still cut to `<main>`. Failing case: `startMain('cities', 0)` at 375 x 553 with `button[data-seat="0"] { translate: -400px 0 }` (seat from -392 to -231) → `listContacts` returns `[]`, expected "data-seat leaves the window". Same `[]` for seat 0 200 px up and seat 3 900 px right, at 320 x 568 and 667 x 375 too | FAIL (blocking) |
| R02 | A07, a part that leaves the surface it is painted on | `03219f451`, incomplete, by the same line 141. Names 8 px up are now named. Names cut away entirely by their tile are not. Failing case: `startCounteredOffer('cities', 6)` at 375 x 553 with `[data-answer-name] { translate: 0 -100px }`, so that no name can be read → `[]`, expected "data-answer-name leaves its surface" | FAIL (blocking) |
| R03 | D07, no test holds a part that leaves the window | `03219f451` apps/archipel/browser/contacts.browser.test.ts:19: `'a seat that starts left of the window'`, `named: /^data-seat leaves the window$/`, `toContainEqual(expect.stringMatching(named))`. The seat 30 px outside is refused. The wholly outside case is R01 | PASS |
| R04 | A08, states left before `close` | `03219f451` board-size.test-utils.ts:44 and short-table.browser.test.ts:54: `await waitUntilApart(…)`. The confirmation bar goes through `measureOnce` (:109), and the own offers are checked on each of the three windows. The `waitUntilStill` calls left are the helper itself, the check's own test and `short-phone`, which opens screens other than the table | PASS |
| R05 | A10, `main` merged between two pushes | `03219f451` scripts/pre-push-passed.sh:40: `is_same_code "$base" "$reached" \|\| is_older_main "$reached"`. Test at scripts/pre-push-passed.test.ts:104: `expect(ask(merged)).toEqual(PASSED)` | PASS |
| R06 | Dismissed in `03219f451`: "The tests of the merged code are CI's, as pre-push-range.sh says" | The claim holds. scripts/pre-push-range.sh says "main as merged (main_merged, which full-suite.yml gated when it landed)", `.github/workflows/full-suite.yml` runs on `push: branches: [main]`, and the script keeps in the push's range each file both sides changed | PASS |
| R07 | B03, the sentence of `technical-validator.md` | `03219f451` .claude/agents/technical-validator.md:91: "each gate pre-push passed over the pushes between that base and HEAD" | PASS |
| R08 | B04, the blueprint marker of `listContacts` | `03219f451` removed it from contacts.test-utils.ts | PASS |
| R09 | D10, no test holds the friction sentence | `03219f451` scripts/feature-pipeline-workflow.test.ts:224: `expect(recorder).toContain('git status --porcelain -- docs/kaizen')` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | `git diff --stat <reviewed-sha>..HEAD` | The fix changes no source file under `apps/` or `infra/`, only browser tests and their helpers | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | read of the fix diff, `grep -nw any` on `contacts*.ts` | No `any`, no assertion added | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel, core | `scripts/pre-push-passed.sh fb24e1ebbeeb951de46a919fd5b6fcb5384eacb0` printed `typecheck-archipel knip architecture-externals oxlint tests-archipel commitlint tooling` | 0 | PASS |
| C02 | @borso-app/archipel, e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C03 | @borso-app/archipel, browser | `pnpm run test:browser contacts crowded-table short-table seat-row board-size table-content --reporter=verbose`: 20 files, 241 tests, `contacts.browser.test.ts` and the three `crowded-table.*` files among them | 0 | PASS |
| C04 | tooling | `tooling` printed by C01. Also run: `pnpm exec vitest run scripts/feature-pipeline-workflow.test.ts scripts/pre-push-passed.test.ts scripts/pre-push-range.test.ts --reporter=verbose`, 3 files, 46 tests | 0 | PASS |
| C05 | both | Each `*.utils.ts` under `apps/archipel` and `scripts` has a sibling `*.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 4: two parts in contact are named | `'names $defect, and nothing before'` with `'two rows of buttons in contact'`, `named: /board-top-strip.* touches\|touches board-top-strip/` at apps/archipel/browser/contacts.browser.test.ts:13 | PASS |
| D02 | 4: a table that scrolls is named | same test with `'a hand that pushes the table past the window'`, `named: /scrolls$/` at contacts.browser.test.ts:25 | PASS |
| D03 | 4: a part cut by its surface is named | same test with `'a name cut by the tile it is written on'`, `named: /^data-answer-name .* leaves its surface$/` at contacts.browser.test.ts:31 | PASS |
| D04 | 4: a part wholly outside the window fails its test | None. Red run with `button[data-seat="0"] { translate: -400px 0 }` in the site: all 24 `seat-row` tests, `board-size.phone`, `board-size.smallest-phone` and `crowded-table` on its five phone windows pass with a player missing from the screen. `short-table` refuses it through `measureFit`, `table-content.phone` through a screenshot, and `crowded-table` at 1280 px only because the seat lands on the dice. The branch removed `isInside: frame.left >= 0 && frame.right <= innerWidth` from `measureSeats`, which refused it in `seat-row` | FAIL (blocking) |
| D05 | 5: `main` merged between two pushes, and no commit of the branch taken for `main` | `'reaches the main merged between two pushes, and no commit of the branch'` at scripts/pre-push-passed.test.ts:104: `expect(ask(merged)).toEqual(PASSED)`, then `expect(ask(narrower)).toEqual(NOTHING_PASSED)` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the fix write to a database or keep state? | `git diff --stat <reviewed-sha>..HEAD` lists no service, repository, controller, `api/` or `domain/` file | PASS |

## Blocking findings

- R01 — a part wholly outside the window is dropped at contacts.test-utils.ts:141 before it is compared with the window.
- R02 — a name its tile hides entirely is dropped by the same line.
- D04 — a seat wholly off a phone's screen passes the seat row, the phone board sizes and the crowded table on phones, and the branch removed the assertion that refused it.

## Non-blocking findings

- none

## Notes

- R01, R02 and D04 are one defect, one line. Probe: with `.filter(({ box, whole }) => isSeen(box) || (isSeen(whole) && isOut(whole, box)))` at line 141, the wholly outside seat and the hidden names are named at 375 x 553 and 667 x 375. On `contacts`, `crowded-table`, `seat-row`, `board-size.smallest` and `table-content.phone`, today's table then gives one false report, "build-button span «Construire» leaves its surface" at 320 px. That label is hidden on purpose by `@max-[21rem]:sr-only` (BuildButton.tsx:41), a container variant the `.sr-only` of `LEFT_OUT` does not match. The filter needs to leave such a label out.
- Question: at 320 x 568 the hand moved 30 px down is still not reported, because the table then scrolls and the amended behaviour 4 asks for no scroll only from 375 x 540. The hand ends at 560 of 568 px there today (round 1), so should that window be held too?
- Question: the removed test `'fills a window that never scrolls'` read the document, and the check reads `<main>` only. No state was found where the document scrolls and `<main>` does not. Is one possible, through a part drawn outside `<main>`?

## Verdict: FAIL
