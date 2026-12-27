# Technical validation — A crowded Archipel table never draws two parts over each other

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/lessons-from-pr-616
- Base: 03219f45136c1a83944637fa40733a9efcc02352
- Run at: 2026-12-27T12:25:00Z
- Round: 2
- Reviewed: 89e52ef155beb0168a83e4886ad1b6fc256b0d61
- Touched workspaces: @borso-app/archipel (browser tests only), root `scripts/`

Round 2 of the review of 11:50. It reads `git diff 35815bac22246ccd2eb9d1f4ddc7e0c9863ca363..HEAD` only, which touches behaviour 4 and one line of the script of behaviour 5. The other rows stand in the reports of 11:14, 11:33 and 11:50. 0 use cases routed to /visual-validation; out of scope for this report. Probes and red runs ran in this worktree. The probe files were deleted, `tokens.css` was restored, and `git status --short` printed nothing after them.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 4 | Every state fails when a part leaves the window | apps/archipel/browser/contacts.test-utils.ts:186 | `? areaOf(page)` replaces the window by the box of `<main>`, and nothing compares that box with the window. Failing case: `startMain('cities', 0)` at 375 x 553 with `main { bottom: -60px !important }`. The hand is drawn from 549 to 605 px, 52 px under the window, and `<main>` has no scroll to reach it → `listContacts` returns `[]`, expected "data-card span leaves the window". The version at `35815bac2` returns that line on the same page. Same result at 412 x 720. `main` moved 30 px left or right also returns `[]` at 320, 375, 667 and 1280 px. Introduced by the fix of A04. See Notes for the tests that still refuse it | FAIL (blocking) |
| A02 | 5 | The script prints the same gates | scripts/pre-push-passed.sh:34 | `reached=HEAD passed=''`, two assignments on one line, same values as before | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A04 | `89e52ef15` apps/archipel/browser/contacts.test-utils.ts:67. Probe at 667 x 375, scrolled to the top and to the end: the received offer 20 px down → five contacts, "rush-offer touches build-button" first. Seat 0 moved 30 or 200 px up → "data-seat leaves the window". The three untouched states return `[]` in both positions, at 320, 375, 667 and 1280 px | PASS |
| R02 | D03 | `89e52ef15` apps/archipel/browser/contacts.browser.test.ts:58. Red run with the 20 px in `tokens.css` under `@media (max-height: 400px)`: the two tests of `crowded-table.smallest-phones` at 667 x 375 fail | PASS |
| R03 | Note on the 1 px label, dismissed in `89e52ef15`: "a name that narrow has its letters outside its tile and in contact" | The letters are outside, but the check does not report them. contacts.test-utils.ts:121 drops any element 1 px wide before its letters are measured. Failing case: `startMain('cities', 0)` at 375 x 553 with `[data-seat-name]` held to 1 px. Its letters cover 12 x 77 px → `listContacts` returns `[]`. At 2 px it returns four lines, "data-seat-name «i» touches barbarian-track" first | FAIL (blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | the diff of this round | It changes no source file under `apps/*/site`, `api`, `domain` or `infra/`, no `VOCABULARY.md` and no `INVARIANTS.md`. Only browser tests, their helpers, one shell script and documents | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the changed test files | No `any`, no assertion added | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel, core, and tooling | `scripts/pre-push-passed.sh 35815bac22246ccd2eb9d1f4ddc7e0c9863ca363` printed `typecheck-archipel knip architecture-externals oxlint tests-archipel commitlint tooling` | 0 | PASS |
| C02 | @borso-app/archipel, e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C03 | @borso-app/archipel, browser | `pnpm run test:browser contacts crowded-table seat-row board-size table-content short-table scrolled-phone --reporter=verbose`: 21 files, 263 tests, `contacts.browser.test.ts` among them | 0 | PASS |
| C04 | root | `pnpm exec vitest run scripts/pre-push-passed.test.ts --reporter=verbose`: 7 tests | 0 | PASS |
| C05 | @borso-app/archipel, scripts | Each `*.utils.ts` under `apps/archipel` and `scripts` has a sibling `*.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 4: two parts in contact under the fold are named, wherever the table is scrolled | `'names $defect on a phone held sideways, wherever it is scrolled'` with `'an offer over the buttons under the fold'` at apps/archipel/browser/contacts.browser.test.ts:60; `toContainEqual(expect.stringMatching(named))` at :75 | PASS |
| D02 | 4: a part above the top of a table that scrolls is named | The same test with `'a seat above the top of the table'` at contacts.browser.test.ts:65; same assertion at :75 | PASS |
| D03 | 4: a part under the window that no scroll reaches is named | None. `'a hand that pushes the table past the window'` (contacts.browser.test.ts:38) makes `<main>` scroll and expects `/scrolls$/`. No planted defect puts a part under the window without a scroll, so the case of A01 passes all of `contacts.browser.test.ts` | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | The diff of this round holds no service, repository, controller, `api/` or `domain/` file | PASS |

## Blocking findings

- A01 — a table that itself reaches past the window is no longer reported, though the previous version reported it.
- D03 — no test plants a part under the window that no scroll reaches.
- R03 — the reason given for keeping the 1 px mark is false: a visible name 1 px wide is dropped, and nothing is reported.

## Non-blocking findings

- none

## Notes

- A01 and D03 share one cause. `<main>` is `fixed inset-0` today (`ScreenView.tsx:36`), so its box is the window and no current screen shows the defect.
- Other tests refuse most of A01. Red run with `main[data-surface="table"] { bottom: -60px }` on every window, over `contacts`, `crowded-table`, `seat-row`, `short-table` and `table-content`: 32 tests of `short-table` and `table-content` fail, while every test of `contacts`, `crowded-table` and `seat-row` passes. With the offset only under 400 px high and from 380 to 420 px wide, over the whole browser suite, 9 tests fail, in `short-table`, `scrolled-phone` and `board-size.sideways-phone`. `crowded-table` passes.
- R03 was a question of the 11:50 report and not a row. It has a row here because the commit message answers it and that answer ships in the history. No current state draws a visible name 1 px wide.
- Question: is it wanted that `board-size` no longer refuses a sheet of pieces that scrolls (`isScrolled` removed at board-size.test-utils.ts:122)? The check reads the scroll of `<main>` only. Red run with 600 px added to that sheet from 380 px wide: the phone and sideways files of `board-size` all pass, and only windows of 1024 px and more fail. `short-table` still refuses a sheet that scrolls at 375 x 540, the tightest phone that must fit. The spec asks for no scroll of the table and does not name sheets.
- `short-table` no longer asserts that the seats share one `top`, though its title still says "on one row" (short-table.browser.test.ts:74). `seat-row` compares the top of each closed seat's face (`layout.face`, browser-table.test-utils.ts:314).

## Verdict: FAIL
