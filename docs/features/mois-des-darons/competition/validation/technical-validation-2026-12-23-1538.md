# Technical validation — A group of friends scores its January 2027 "mois des darons"

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/mois-du-daron-ab72e8-eiombm
- Base: a4751597a99781248c427dc5ffb70139b451c3fe
- Run at: 2026-12-23T15:47:16Z
- Round: 2
- Reviewed: 9e597c5dad86c3d629b6ae45852f027920894b85
- Previous round: [`technical-validation-2026-12-23-1427.md`](./technical-validation-2026-12-23-1427.md), reviewed 41565d9f0dafad5959dfdcc96c4fc5f55863bb39
- Touched workspaces: `@borso-app/mois-des-darons`, `docs/`

This round reads `git diff 41565d9f0dafad5959dfdcc96c4fc5f55863bb39..HEAD`, which is two commits. The fix commit adds one piece of scope, the `waiting` list of `GET /api/standings` and the two places that show it. Layout claims of the fix (row heights, scroll shadows, sizes at 320 px and with a notch) are routed to `/visual-validation`; out of scope for this report. File paths are relative to `apps/mois-des-darons/` unless they start with `docs/`.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A05, each member's goal is visible to all | `9e597c5da` api/src/standings/standings.service.ts:38 `waiting: listWaitingMembers(entrants, ranking)`. The round-1 case is now a test, with the same 7531: `expect((await readStandings(cousin.browser)).waiting).toEqual([papaWaiting])` at standings.controller.test.ts:144, read by a member who is not an admin | PASS |
| R02 | A28, dismissed: "the mockup the operator chose names members and points on a phone, and adds the task on a desktop only" | `1b00e83d2`. Checked on the session's local copy of the mockup, page "E, retenue" (made at 13:37, before round 1). « Jours, téléphone » holds `<span style="flex: 1; display: none; ...">Rendez-vous chez le dentiste</span>` and its render shows « Moustache 40 ». « Classement, ordinateur » holds the same span without `display: none`. The claim holds, and the spec now says "and on a desktop for which task" | PASS |
| R03 | C03, the mutation script stops at its dry run | `9e597c5da` vitest.mutation.config.ts:20 `environment: 'jsdom'`. The script now runs to its end, see C03 | PASS |
| R04 | C04, 21 surviving mutants | `9e597c5da`. No survivor in the files of this round, which include all those the 21 sat in. The two observability files round 1 set aside as artefacts are also at 100, see C04 | PASS |
| R05 | D03, no test for the goal of a member without a success | `9e597c5da` standings.controller.test.ts:130 and site/src/routes/RootPage.test.tsx:148 and :155 | PASS |
| R06 | D31, signing out removes the device | `9e597c5da` site/src/routes/MePage.test.tsx:143, `expect(removal).toBeLessThan(calls.indexOf('POST /api/accounts/sign-out'))`. **Checked:** with `await forgetDevice()` deleted, this test fails and the 11 others pass | PASS |
| R07 | A29, a daily task opens again at midnight | `9e597c5da` site/src/routes/DeclarePage.tsx:24 and FeedPage.tsx:22, `useCompetitionNow(competition.now)`; test at DeclarePage.test.tsx:72 | PASS |
| R08 | A38, the README image does not show the app | `9e597c5da` docs/assets/readme/hero.jpg, opened: the ninth phone shows the ranking of Mois des darons | PASS |
| R09 | B03, `dvh` in the flow | `9e597c5da` DeclareSuccessForm.tsx:90 `lg:h-[calc(100svh-8.5rem)]` | PASS |
| R10 | B04, the race chart writes on `pointerdown` | `9e597c5da` RaceChart.tsx:85 `onPointerDown={press}` only records the spot. The write is on `pointerup`, or on the first move that goes further across than down, as standard 05 asks. Tests at RaceChart.test.tsx:29. The fix brings B03 below | PASS |
| R11 | B05, the definition of an assistant grant leaves out two ends | `9e597c5da` VOCABULARY.md:302 names the 90 days and the used refresh token. One word of it is inexact, see B04 | PASS |
| R12 | B06, weekday initials outside i18n | `9e597c5da` DayCalendar.tsx:87 `formatWeekdayInitial(day)`, from `Intl.DateTimeFormat` | PASS |

## A. Correctness vs spec

Rows cover only what the spec and the code gained since round 1.

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Routes, `GET /api/standings` | `waiting` holds "one `{ memberId, pseudo, photoVersion, goalPoints }` per member who picked a goal and has no valid success, sorted by pseudo" | api/src/standings/ranking.core.ts:50 | `goalPoints === null \|\| rankedIds.has(id) ? [] : [{ memberId: id, pseudo, photoVersion: selectPhotoVersion(photoKey), goalPoints }]`, then `.toSorted(... compareInFrenchOrder(left.pseudo, right.pseudo))` | PASS |
| A02 | Screens, Classement, before | "and the members with their goals" | site/src/components/organisms/CountdownPanel.tsx | `<GoalList members={waiting} ownMemberId={member.id} />`. No success exists before 1 January, so every member with a goal is in the list | PASS |
| A03 | Screens, Classement, during | "the members without a success follow, unranked, with their goal" | site/src/components/organisms/RankingList.tsx | `<ul className="contents">{waiting.map(renderRow)}</ul>` after the ranking, and `const ranked = 'rank' in member ? member : null` in RankedMemberRow.tsx leaves out rank and points | PASS |
| A04 | MCP, `get_standings` | "members waiting with a goal and no success" | api/src/standings/standings-tool.core.ts:13 | `waiting: standings.waiting.map(({ pseudo, goalPoints }) => ({ pseudo, goalPoints }))` | PASS |
| A05 | Routes, `DELETE /api/notifications/subscription` | "any member, for their own device" | spec only | The spec now says what the code did in round 1, and no code of this route moved | PASS |
| A06 | Zero-defect strategy | "every new password an admin asks for is refused" while the first-admin parameter is unreadable | spec only | Same: the rule was read in round 1 at admin-change.core.ts:20 and has not moved | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed .ts and .tsx files>` | Exit 0, no output | PASS |
| B02 | Type assertions, `any` | grep over the changed files | No `any` type and no assertion other than `as const`. The matches are words in test titles, and `expect.any` | PASS |
| B03 | Behaviour of the fix to the race chart | read in full, then run | `onPointerUp={follow}` at site/src/components/organisms/RaceChart.tsx:88 only hears a release inside the plot, so `pressedAt` outlives a release outside. **Failing case, run:** mouse pressed at (0, 200), released outside the plot, back hovering at (100, 390). The chart stays on « Dimanche 3 » instead of « Samedi 2 », until the pointer is further across than down from the old press, or clicks. View state only, mouse only; Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B04 | Standards checklist (01): "a definition in a `VOCABULARY.md` ... still true" | read in full | "and at once when a refresh token already used comes back" at VOCABULARY.md:304. **Failing case:** an assistant that sends the same refresh token twice within two seconds keeps its grant (`REUSE_SECONDS_COVERING_PARALLEL_REFRESHES_OF_ONE_ASSISTANT = 2`, api/src/oauth/oauth-server.core.ts:14, and "more than two seconds after its renewal" in api/src/oauth/INVARIANTS.md); Introduced: this branch; Fix size: one line | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed 41565d9f0dafad5959dfdcc96c4fc5f55863bb39 --coverage --reporter=verbose` | 0. 271 tests passed, coverage 100%. It names `ranking.core.test.ts`, `RaceChart.test.tsx`, `DeclarePage.test.tsx`, `MePage.test.tsx` and `RootPage.test.tsx` among others | PASS |
| C02 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:e2e --changed 41565d9f0dafad5959dfdcc96c4fc5f55863bb39 --reporter=verbose` | 0. 172 tests passed on the local Postgres, `standings.controller.test.ts` included | PASS |
| C03 | @borso-app/mois-des-darons | `scripts/mutate-changed.sh 41565d9f0dafad5959dfdcc96c4fc5f55863bb39 apps/mois-des-darons` | 0. 738 mutants, 737 killed, 1 timed out, no survivor | PASS |
| C04 | @borso-app/mois-des-darons | `scripts/mutate-changed.sh a4751597a99781248c427dc5ffb70139b451c3fe apps/mois-des-darons/api/src/helpers/observability` | 0. 216 mutants, all killed, `database-span.core.ts` and `error-reporting.adapter.ts` included | PASS |
| C05 | @borso-app/mois-des-darons | Every changed `*.utils.ts` has a sibling test the runner picks up | `race-chart.utils.test.ts` and `day-label.utils.test.ts` both ran in C01 | PASS |

## D. Test coverage of spec

Rows cover only what the spec gained since round 1.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Everyone reads the goal of a member without a success, before the month | `shows everyone the goal of each member still without a success, before the month and during it`, api/src/standings/standings.controller.test.ts:130; `expect((await readStandings(cousin.browser)).waiting).toEqual([papaWaiting])` at :144 | PASS |
| D02 | During the month, a member leaves the list with a success and is back once it is refused | Same test; `expect(ranked.waiting).toEqual([])` at :149 and `expect(refused.waiting).toEqual([papaWaiting])` at :155 | PASS |
| D03 | A member without a goal is not in the list, and the list is sorted by pseudo | `leaves out who is ranked, and who picked no goal`, ranking.core.test.ts:65; `lists the goals of the members with no rank yet, in French alphabetical order`, :54, with `Élan` before `Zébulon` in `toStrictEqual` at :59 | PASS |
| D04 | The countdown names the members and their goals | `names the goal of each member before the month`, site/src/routes/RootPage.test.tsx:148; `toEqual(['TTondeuse350', 'PPantoufle250'])` | PASS |
| D05 | Under the ranking, a waiting member shows a goal and no rank or points | `puts the members still without a success under the ranking, with their goal alone`, RootPage.test.tsx:155; `expect(waiting.textContent).toBe('Tondeuseobjectif350')` at :158 | PASS |
| D06 | `get_standings` gives the waiting members, without identifiers | `names the members and the holders, without identifiers, photos nor calendar`, standings-tool.core.test.ts; `waiting: [{ pseudo: 'Tonton Bricole', goalPoints: 150 }]` at :53 | PASS |
| D07 | A changed portrait shows on every screen that draws it | `has %s read again, so they show the new portrait`, site/src/components/organisms/PortraitPicker.test.tsx:59; `expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true)` at :66, for the standings, the team and the feed | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None added or touched since round 1 | Write path, per-process state | `git diff 41565d9f..HEAD -G "insert\(\|update\(\|delete\(\|onConflict\|transaction\(\|new Map\|new Set\|^let " -- api` names two files. One is a test. The other is ranking.core.ts, for `const rankedIds = new Set(...)`, local to a function. The only new query is a read, `listEntrantRows` at standings.repository.ts:23 | PASS |

## Blocking findings

None.

## Non-blocking findings

- B03 — After a mouse press released outside the race chart, the chart stops following the hover until the pointer moves far enough across, or clicks.
- B04 — The definition of an assistant grant says a used refresh token ends it "at once", and the code leaves two seconds.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- R02 rests on the session's local copy of the mockup. The published artifact was not opened, so a later edit of it would not show here.
- The round-1 note on Aurora DSQL still stands: ADR-2026-12-19T1234 records as unverified that it enforces an inline `UNIQUE` from the first row, and only local Postgres was run here.

## Verdict: PASS
