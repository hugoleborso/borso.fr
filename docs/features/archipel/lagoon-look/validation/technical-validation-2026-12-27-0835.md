# Technical validation — Archipel looks like its own icon, and every screen says what is happening

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/wonderful-ride-qsvrhg
- Base: 72a3d7c2c3339ac636d0ed984c3309c1190c34f2
- Run at: 2026-12-27T08:48:13Z
- Round: 1
- Reviewed: 8c41ee4db2931b5bfdac0468054165f4a4f3f0d0
- Touched workspaces: `@borso-app/archipel`

This is round 1 of the revision made since [the report of 07:16](./technical-validation-2026-12-27-0716.md), which passed. It reads the resolution of the merge `1a1ed16ac` and the commit `8c41ee4db`. What `main` brought by itself was reviewed on `main`. The other rows of the spec stand in the earlier reports and are left out. No commit since dismisses a finding.

0 use cases of this diff routed to /visual-validation; out of scope for this report.

`M` is `apps/archipel/site/src/components/molecules`, `O` is `apps/archipel/site/src/components/organisms`, `B` is `apps/archipel/browser` and `T` is `apps/archipel/api/src/bots`.

A probe file, removed before this report, drew two things. It drew four offers with their answers at 8 window sizes from 320 x 568 to 1440 x 900. It drew the open seat with six names, for a person and for a bot, among 4 to 6 seats at 9 window sizes.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 12, edge of 24 characters | The face of the open seat stays clear of the name under it | M/SeatTile.tsx, `DISC_SIZES`, `ROBOT_MARGINS` and `TILE_CLASS` | `'open-over-name': 25`, `gap-y-[3px]`, `[--name-most:12px]`. In the probe at least 1.75 px stays under the face for every name but the one of A02, and 1.55 px over it | PASS |
| A02 | Behaviour 12 | The same, for a name with two accents on one capital | M/SeatTile.tsx, `TILE_CLASS`, `gap-y-[3px]` | Nickname `Ệ Ẫ Ổ` on the open seat among 6 at 375 x 667, or among 4 at 320 x 568: the ink of the name starts 0.31 px above the bottom of the face, where 1.5 px is the least room the new test asks. The name stays readable. Introduced: not compared with the code before | FAIL (non-blocking) |
| A03 | Edge, « A column of counts is aligned »; Decided, « Faces and counts stay aligned » | On the wide table the points and the cards share one baseline, at mid-height | M/SeatTile.tsx, `POINTS_CLASS` and `COUNTS_CLASS` | `line: 'min-w-6 text-right text-[1.4375rem] [text-box:trim-both_cap_alphabetic]'`, `line: 'flex-row-reverse items-baseline gap-3'`. In the probe no baseline differs at 1024, 1280 and 1440 px, and the points are 0.18 px off centre at most | PASS |
| A04 | Behaviour 17, the own offer stays reachable | The answers of one row share the height of their colour band, and none is cut or too small to press | M/OfferAnswerButton.tsx, O/OwnOfferTray.tsx | `row-span-2 mb-1 grid min-w-0 grid-rows-subgrid`, `'-mb-1 grid gap-x-1'`. In the probe the step between bands is 0 px, no name is cut, and the lowest answer is 56 px high | PASS |
| A05 | Decided after the go, row 4 | The reason of the decision on a reloaded roll no longer names use case 16 (A06 of the report of 07:16) | spec.md:101 | « The page works the gains out from the change it saw, as before this feature », changed in `e14fe95a5` | PASS |

### The merge, side by side

| # | Side | Checks compared | Evidence | Verdict |
|---|---|---|---|---|
| A06 | This branch, `board-size.browser.test.ts` | The board, the draft, the log line, the widest log line and the strip, at each window size | Same assertions, now in B/board-size.test-utils.ts and B/board-parts.test-utils.ts. Board on 4 windows, draft on 6, log line on 5, widest line on 4, strip on 6, as before | PASS |
| A07 | This branch, `table-content.browser.test.ts` | The table on 4 windows and the row of seats on 4 phones | Same assertions, now in B/table-content.test-utils.ts and B/seat-row.test-utils.ts. The three groups counted 285 tests before the merge. They count 141 + 60 + 120 now, and 36 of the 120 are the three names `8c41ee4db` adds, so 285 stay | PASS |
| A08 | This branch, `blocker-choice.browser.test.ts` | The move of the robber or the pirate, 4 games on 4 windows | B/blocker-move.test-utils.ts holds the same bounds, `isApart`, the empty `sent` and the final `move-blocker`. The tile now counts its outline, which is stricter | PASS |
| A09 | Both, the bubble of every spot | Whole inside the board, and closed by Escape | B/board-size.test-utils.ts, `for (const { board, box, isClosed } of choices)` with the four bounds and `expect(isClosed).toBe(true)` | PASS |
| A10 | This branch, `whole-bot-games` and `bot-game-moments` | 22 whole games, 5 pairings, 2 rare moments, 2 rates of an Amateur | `T` is identical to `main` after the merge. Each label, setting and seed of this branch is in one `bot-policy.*.core.test.ts`, with the same assertions, and `INVARIANTS.md` names the new files | PASS |
| A11 | Both, `opened-boards` | 4 sets of expansions, 2 to 6 seats, 4 maps | O/opened-boards.test-utils.ts keeps `main`'s split and its `listFaultsOnce`, over this branch's `listOutlinesOver`, `traceSign` and `reopenWith`. 150 tests run, which is every seat count and piece of this branch. The kept faults are keyed by scene, frames and question, so no answer serves another question | PASS |
| A12 | `main`, tests of the old screen | The panels, their awards and the icons of the bottom row | Not kept. They read `[data-own-tile]`, `[data-turn-mark]` and `[data-testid=bottom-row]`, which this feature replaced, and the seats and `[data-build]` have their own checks | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint and types | `pnpm exec oxlint --type-aware` on `B`, `M` and O/OwnOfferTray.tsx, and `pnpm --filter @borso-app/archipel run typecheck` | Both exit 0 | PASS |
| B02 | Type assertions and `any` | `grep -nwE 'any\|as'` on the changed sources and the merged test files | Only `as const`, `expect.any` and words of messages | PASS |
| B03 | Standards checklist, every `reviewer` bullet | `SeatTile.tsx`, `OfferAnswerButton.tsx` and `OwnOfferTray.tsx` read in full against each bullet and the blueprints they name | No finding. `ROBOT_MARGINS` is a lookup record, as the bullet on variants asks. The entry *Row of seats* of `VOCABULARY.md` is still true | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed 72a3d7c2c3339ac636d0ed984c3309c1190c34f2 --coverage --reporter=verbose` (365 files, 3831 tests; the coverage table is empty, 0 of 0 statements) | 0 | PASS |
| C02 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:e2e --changed 72a3d7c2c3339ac636d0ed984c3309c1190c34f2 --reporter=verbose` (17 files, 164 tests), run because the merge touches `api/` and the databases of the tests | 0 | PASS |
| C03 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:browser seat-row short-table table-content --reporter=verbose`, alone (9 files, 203 tests) | 0 | PASS |
| C04 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:browser board-size blocker-move --reporter=verbose`, alone, for the merge (11 files, 157 tests) | 0 | PASS |
| C05 | @borso-app/archipel | Every `*.utils.ts` has its sibling test: 0 missing | 0 | PASS |

`scripts/pre-push-passed.sh 72a3d7c2c3339ac636d0ed984c3309c1190c34f2` printed no gate and exited 1, so every run above is this agent's own.

## D. Test coverage of spec

One red probe put back the `SeatTile.tsx` of before `8c41ee4db` and the old flex layout of the answers, and ran the files of C03. 75 of 203 tests failed: 60 of the row of seats, 6 of the answers and 9 of the wide table. The sources were put back after it.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 12. The face clear of the name | B/seat-row.test-utils.ts « hold the face and the badge of the open one clear of $name, on two lines at most and cut at its hyphen, among $seatCount », `expect(roomUnderFace).toBeGreaterThanOrEqual(LEAST_ROOM_UNDER_FACE)` at :207 and `expect(open?.roomOverFace).toBeGreaterThanOrEqual(LEAST_ROOM_OVER_FACE)` at :208 | PASS |
| D02 | Edge of 24 characters, two lines at most | The same test, `expect(open?.nameLines.join('\|')).toMatch(lines)` at :209, now with a composed name, accents and emoji | PASS |
| D03 | Counts aligned on the wide table | B/table-content.test-utils.ts « keeps the face, the name and two-digit counts of each seat apart and whole, whoever plays, with %s seats », `expect(isInColumn ? points[1] : cards[1]).toBe(cards[1])` at :191 and `toBeLessThanOrEqual(MOST_OFF_CENTRE)` at :192 | PASS |
| D04 | 17. The answers to an own offer in line, whole | B/short-table.browser.test.ts « covers no button with an own offer and its answers, in $game », `expect(findWidestStep(answers)).toBeLessThanOrEqual(LARGEST_STEP)` at :68 and `toMatchObject({ isShaved: false, isCut: false })` at :70 | PASS |
| D05 | 17. Each answer of 44 px or more | The same test, `expect(Math.min(...conclusions.flatMap(([, size]) => size))).toBeGreaterThanOrEqual(SMALLEST_TAP)` at :79 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the revision write to a database or keep state on the server? | `git diff --stat 2ba347316 1a1ed16ac` and `git show --stat 8c41ee4db` list no service, repository or controller of archipel. Under `apps/archipel/api/` only tests, their helpers and `INVARIANTS.md` change | PASS |

## Blocking findings

None.

## Non-blocking findings

- A02 — a nickname whose first line carries two accents on one capital, such as `Ệ Ẫ Ổ`, touches the face above it by 0.31 px.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The spec is incomplete on the answers to an own offer. No line says that their colour bands share one height, so A04 and D04 rest on use case 17.
- Two documents still name `board-size.browser.test.ts`, which the merge removed: the front matter and the text of `docs/dantotsus/the-board-that-shrank-at-every-offer.md`, and the inventory of `lessons-from-pr-580`. `main` had already removed the file. Should the `eradication-paths` of the dantotsu follow the split?
- `pnpm run test:mutation` was not run, as the session runs it.
- The probe file was removed and the altered sources put back. `git status` was empty before this report.

## Verdict: PASS
