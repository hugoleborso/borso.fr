# Technical validation — A crowded Archipel table never draws two parts over each other

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/lessons-from-pr-616
- Base: e76e73d56e0e82024544d2f87ef91925e802954e
- Run at: 2026-12-27T16:00:03Z
- Round: 1, on the revision made since the review that passed
- Reviewed: 5d80245ed97ed66c544cf57af1ba0b3d899d3dba
- Touched workspaces: @borso-app/archipel (browser tests only)

This report reads `git diff e76e73d56 5d80245ed` only, one commit: fewer states drawn by the browser tests, and each picture decoded once. The other rows of the spec stand in the earlier reports. No product code changed. The visual behaviours stay with /visual-validation.

"Both versions" below means the browser tests of `e76e73d56` and of `5d80245ed`, run here on the same site with the same defect planted: the three `crowded-table` files, the four `seat-row` files, and `board-size` for the phone, the smallest phone and the short phone. That is 101 tests before and 89 after. The site and the test folder were restored before this report was written.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | The ask | The browser job gets faster | run 52130142505, job `archipel-table` | 15:27:48 to 15:33:12 is 324 s and it passed. The same job took 398 s on `e76e73d56` (run 52127906485) | PASS |
| A02 | 4 | Every state a test opens or shows is still checked | apps/archipel/browser/browser-table.test-utils.ts | `waitUntilApart` is unchanged: `expect(await listContacts(page)).toEqual([])`, called by `openTable`, `show` and `close` | PASS |
| A03 | 4 | The wait does not finish earlier | browser-table.test-utils.ts, `waitUntilStill` | `const drawn = [...pictures].map((src) => Object.assign(new Image(), { src }).decode());`. By reading: the old code decoded a new `Image` per `<image>`, never the `<image>` itself, so copies of one address proved nothing more. A picture that fails still rejects, and the fonts and the animations are awaited as before | PASS |
| A04 | inventory | "in the base, large and cities games, and no longer in the two sea games" | apps/archipel/browser/board-parts.test-utils.ts | `it.each(['base', 'cities', 'large'] as const)`. The fixtures were `base`, `large`, `base-sea`, `large-sea`, `cities` | PASS |
| A05 | inventory | "drawn once, with the two widest names on alternate seats" | apps/archipel/browser/crowded-table.test-utils.ts | `nickname: WIDEST_NAMES[seat % WIDEST_NAMES.length]` | PASS |
| A06 | inventory | "The old tray put back still fails it at 320 x 568 and 375 x 553" | crowded-table.test-utils.ts | Measured with `OwnOfferTray`, `TradeTray` and `OfferAnswerButton` of `7b00ef8f7`: both fail. So do 390 x 650 and 667 x 375, in both versions | PASS |
| A07 | inventory | "beside the narrowest and the widest counts of the open seat, and no longer beside the two sets between them" | apps/archipel/browser/seat-row.test-utils.ts | The open seat is seat 1. `MIXED_COUNTS` gives it `[10, 9]`, `[10, 9]`, `[7, 5]`, `[20, 45]`, and `slice(2)` keeps the last two | PASS |
| A08 | inventory row 06 | "The first version still took 398 s in CI (run of `e76e73d56`)" | run 52127906485 | 15:11:18 to 15:17:56 is 398 s | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | No source file under `apps/` or `infra/` outside the tests changed. The four test files were read against the bullets on names and tests | No finding | PASS |
| B02 | Lint, and no `any` | `pnpm exec oxlint apps/archipel/browser`, `grep -nw any` on the four files | Both print nothing. The only assertion added is `as const` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel, core | `scripts/pre-push-passed.sh e76e73d5` printed `typecheck-archipel knip architecture-externals oxlint tests-archipel commitlint` | 0 | PASS |
| C02 | @borso-app/archipel, e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C03 | @borso-app/archipel, browser | `crowded-table seat-row.smallest`: 12 tests pass. `contacts table-content.phone table-content.desktop blocker-move.phone short-table board-size.desktop board-size.tablet board-size.sideways board-size.wider`: 116 tests pass | 0 | PASS |
| C04 | @borso-app/archipel, browser, whole suite | CI job `archipel-table` of run 52130142505 on `5d80245ed` | success | PASS |

## D. Test coverage of spec

Each row is one defect planted in the site, and the number of tests that fail in both versions.

| # | Defect planted | Before | After | Verdict |
|---|---|---|---|---|
| D01 | The tray of production, `crowded-table` only | 8 | 4, on the same four windows | PASS |
| D02 | An emoji counted 1 em wide, not 1.25 (`text-room.utils.ts`) | 2: `crowded-table` at 320 x 568 and `seat-row` at 320 | 1: `seat-row.smallest-phone`, "hold each hard name on two lines at most, cut at its hyphen, among 6" | PASS |
| D03 | The readable size of a broken name raised from 12 to 15 px | 17 | 13 | PASS |
| D04 | The seats packed from 13, not from 10 (`seat-strip.core.ts`) | 4 | 2: "draw 5 players" and "draw 6 players" at 320 | PASS |
| D05 | The name of the open seat at 16 px, not 12 | 26 | 26 | PASS |
| D06 | The digits of a count left out of the width of the log line | 3, all in the base game | 3, the same | PASS |
| D07 | The faces left out of the width of the log line | 31 | 20 | PASS |
| D08 | The name in the log line no longer cut | 15 | 10 | PASS |
| D09 | The smallest name of an answer at 14 px, not 11 | 0 | 0 | PASS, nothing lost |
| D10 | A long name of the own seat kept beside its counts | 0 | 0 | PASS, nothing lost |

For the sea games, the rolls were also played outside the browser. The five totals give the same shapes of line in the games kept: no gain, one to three players, two kinds for one player, and three cards or more of one kind. The tables of the sea games are still drawn by `table-content` and `blocker-move`.

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff --stat` lists four browser test helpers and three documents | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- D02 shows the cost of the mixed names. In the crowded table, an open seat of another player is now always called W, and the emoji name is open on the own seat only. That defect is now held by one test in place of two. The inventory says the names alternate, and does not say this consequence. Should it?
- The counter offer, the received offer and the line of the log in the crowded table come from seats 3 and 1, so those are drawn with W only. No planted defect passed because of it.
- `NARROWEST_AND_WIDEST_FOR_SEAT_ONE` is `MIXED_COUNTS.slice(2)`. It is right today, and nothing holds it if a set is added or moved.
- 324 s is one run. It is under the limit of 336 s by 12 s, and over the budget of 280 s of `scripts/quality/ci-job-times.core.test.ts`. Is that margin enough for a slower runner?
- D09 and D10 pass in both versions, so they are gaps from before this commit, or changes that break nothing. This review did not look further.

## Verdict: PASS
