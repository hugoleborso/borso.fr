# Technical validation — Every Archipel screen fits, with no unnecessary text

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (passed as `none`)
- Branch: claude/serene-ptolemy-trx06m
- Base: 2111f7c1349eb784c3d4e7d249734a3be4d8d4aa
- Run at: 2026-12-23T07:21:00+00:00
- Round: 2
- Reviewed: f9dfb63eb9ece88aa5532360f4019f3d079429ab
- Touched workspaces: @borso-app/archipel (site only)

This report reads only `git diff f8ada45b..f9dfb63e -- apps/archipel` and the spec, after the [round-1 report](./technical-validation-2026-12-23-0512.md). The spec now says that a long name wraps and is never cut, on more screens than before. Those screens are new scope, so they have rows in A and D. No commit message dismisses a round-1 finding. 2 browser claims routed to /visual-validation; out of scope for this report: the dim of the whole screen, the width of a sheet on a desktop (only its class is checked here).

Paths are relative to `apps/archipel/site/src/components/`. "Probe" means the class was put back to a cut, the named tests were run, and the file was restored. "Measured" means the component was rendered in Chromium at 375 x 667 with the app's own styles, in a box of 351 px, or 327 px for the lobby and the account. The names were « Maximilien Vandenberghen », « Marie-Charlotte Beaumont », the same in capitals, and 24 « W ».

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Out of scope, cut names | « Journal » writes the whole name and keeps what happened whole | molecules/LogLine.tsx:70 | `isCompact ? 'shrink-0 whitespace-nowrap' : 'min-w-0 flex-wrap'`. Measured: nothing passes the right edge with the four names, for one gain of four kinds and for a roll with three such gains | PASS |
| A02 | Same | The lobby, the card of a seat, the members of a group and the account wrap the name | molecules/LobbySeatRow.tsx, molecules/SeatDetail.tsx, organisms/groups/GroupMembersPanel.tsx, molecules/account/PlayerBadge.tsx | `min-w-0 flex-1 wrap-anywhere`, `flex min-h-9` with `wrap-anywhere`, `min-w-0 wrap-anywhere`, `font-display text-lg wrap-anywhere`. Measured on the lobby and the account: 24 « W » take two lines inside the row | PASS |
| A03 | Same | The ranking, the summary, the invitation, the log of the replay, « Voler une carte » never cut a name | molecules/groups/LeaderboardItem.tsx:34, molecules/history/KeyMomentRow.tsx, organisms/history/GameSummaryScreen.tsx:128, organisms/JoinScreen.tsx:62, molecules/replay/RecordLogLine.tsx:42, organisms/StealSheet.tsx:52 | `line-clamp-2` is removed from each and `wrap-anywhere` stays | PASS |
| A04 | Same | A name stays inside its row at the end of a game and in the ranking | molecules/ScoreRow.tsx:36, molecules/groups/LeaderboardItem.tsx:20 | The rows keep `h-[54px]` and `h-[50px]`, and the names have no line limit any more. Failing case: « MARIE-CHARLOTTE BEAUMONT », with both awards and 12 points, takes three lines, 60 px in a row of 54, and its letters touch both edges. 24 « W » on the line « (toi) » of the ranking take 60 px in a row of 50, and the first line is drawn slightly above the row. Every letter is readable. Introduced: this branch. Fix size: two files, `min-h` for `h` | FAIL (non-blocking) |
| A05 | Same | The strip of opponents and the one-line log keep ten letters | molecules/LogLine.tsx:40 | `bar: shortenNickname, 'bar-gain': shortenNickname`; molecules/OpponentPanel.tsx:46 `truncate">{shortenNickname(name)}` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01 | `62cab2861` molecules/LogLine.tsx:70. Measured: « Maximilien Vandenberghen » with +1 of four kinds is 351 px wide in 351, on two lines, with no sideways scroll. It was 390 | PASS |
| R02 | D02 | `62cab2861` organisms/GameSheets.test.tsx:131, `it('lets the gains and the reason of a refusal go under a whole name')`; `expect(drawnGain?.className).toContain('flex-wrap')`. Probe: `shrink-0 whitespace-nowrap` put back, 1 of 909 red | PASS |
| R03 | A03 | `62cab2861` molecules/LogLine.tsx:121, `isCompact ? 'min-w-0' : 'min-w-1/2'`. Measured: « Le Voleur amical protège ce joueur. » goes under « Marie-Charlotte Beaumont » on one line, 58 px for the row against 92. Probe: `min-w-0` put back, 1 of 909 red | PASS |
| R04 | B04 | `62cab2861` molecules/LogLine.tsx:28, `SEAT_CLASS_BY_PLACE`, `NAME_CLASS_BY_PLACE` and `NAME_WRITER_BY_PLACE` are lookup records | PASS |
| R05 | D05 | `62cab2861` organisms/GameScreen.test.tsx:179, `toContain('[--sheet-width:var(--container-lg)]')`. Probe: class removed, 1 of 909 red. The spec now names the width | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the changed files of `apps/archipel` | exit 0 | PASS |
| B02 | No `any`, no type assertion | `grep -nP` on the same files | Only the word "as" in test titles | PASS |
| B03 | Types | `pnpm --filter @borso-app/archipel run typecheck` | exit 0 | PASS |
| B04 | Standards checklist: "a title can match while the test checks something else", read for the changed assertions | Read in full | `expect(wordsOf('Léa')).not.toContain('line-clamp')` at molecules/replay/bot-names.test.tsx:65 reads a class list, so it looks for a class named exactly `line-clamp`, which does not exist. Failing case: `line-clamp-2` put back on the name in molecules/replay/RecordLogLine.tsx, 58 of 58 stay green. Introduced: this branch; Fix size: one line, `className` and a pattern as in organisms/JoinScreen.test.tsx:129 | FAIL (non-blocking) |
| B05 | Standards checklist, the other bullets that apply to a site | Each changed source file read in full | No finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel exec vitest run --project core --changed f8ada45b26cb86e93859202026b30f73f1054bb7 --coverage --reporter=verbose --maxWorkers=2` | 0. 21 files, 195 tests. Ran: whole-names, GameSheets, GameScreen, JoinScreen, VictoryScreen, GroupScreen, GameSummaryScreen, bot-names | PASS |
| C02 | @borso-app/archipel | `test:e2e` | not run: no `api/` or `domain/` file changed | PASS |
| C03 | @borso-app/archipel | `scripts/mutate-changed.sh` | not run: no `.core`, `.utils` or `.adapter` file changed | PASS |
| C04 | @borso-app/archipel | Each `*.utils.ts` has a sibling test | none missing (`find`) | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | « Journal »: the name wraps and the gains stay whole | R02 | PASS |
| D02 | The lobby and the account wrap the name | `it.each(…)('wraps and is never cut %s')` at molecules/whole-names.test.tsx:30; `expect(name?.className).not.toMatch(/truncate\|line-clamp/)`. Probe: `truncate` put back on each, 1 of 909 red each time | PASS |
| D03 | The invitation wraps the name | `it('claims a seat with the typed nickname and a free colour')` at organisms/JoinScreen.test.tsx:116; `expect(host?.className).not.toMatch(/truncate\|line-clamp/)`. Probe: 1 of 2 red | PASS |
| D04 | The summary wraps the name of the winner and of each moment | organisms/history/GameSummaryScreen.test.tsx:149 and :163; `expect(name?.className).not.toMatch(/truncate\|line-clamp/)`. Probe: 1 of 92 red for each | PASS |
| D05 | The card of a seat, the members of a group, « Voler une carte », the card that aims at a player, the end of a game, the ranking and the log of the replay never cut a name | none. Failing case: `truncate` put back in molecules/SeatDetail.tsx or organisms/groups/GroupMembersPanel.tsx, or `line-clamp-2` in organisms/StealSheet.tsx, organisms/cities/ProgressPicker.tsx or molecules/ScoreRow.tsx, 909 of 909 stay green each time. The same holds in molecules/groups/LeaderboardItem.tsx (65 of 65) and molecules/replay/RecordLogLine.tsx (58 of 58). organisms/VictoryScreen.test.tsx:72 and organisms/groups/GroupScreen.test.tsx:202 look for `wrap-anywhere`, which the cut version also had. The code is right today. Fix size: one file, more rows in whole-names.test.tsx | FAIL (non-blocking) |
| D06 | The strip of opponents and the one-line log keep ten letters | `it('keeps every gain of a roll whole, with three gaining seats of long names, by wrapping the line')` at organisms/GameDock.test.tsx:239 for the log, and `expect(shortenNickname('Bartholomew the Great')).toBe('Bartholome…')` at `site/src/lib/nickname.utils.test.ts:14` for the length. Unchanged by this diff | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in this diff | Does it write to a database or keep shared state? | `git diff --stat` lists no file under `apps/archipel/api` or `apps/archipel/domain`. The three module constants of molecules/LogLine.tsx are read only | PASS |

## Blocking findings

- none

## Non-blocking findings

- A04 — A name of three lines is taller than its row at the end of a game and in the ranking.
- B04 — The check against a cut name in the log of the replay can never fail.
- D05 — No test fails when a name is cut again on seven of the screens the spec lists.

## Notes

- The height of the log of the replay was not measured here. The [visual report](./visual-validation-2026-12-23-0600.md), row 60, measured all its moves and found one kind where 24 « M » take 48 px in a line of 44, inside the border.
- Question: a received offer (organisms/GameDock.tsx:124, organisms/rush/RushOfferBar.tsx:68) and the answers to an offer (molecules/OfferAnswerButton.tsx:46) also keep ten letters. The spec names only the strip of opponents and the one-line log as exceptions. Should it name these too?

## Verdict: PASS
