# Technical validation — Banana Rush says nothing twice

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, by design
- Branch: claude/serene-ptolemy-trx06m
- Base: 701e02038f70faed14ac8db416128dc507685c61
- Run at: 2026-12-23T04:45:00+00:00
- Round: 1 of a new review
- Reviewed: 87036bd76698db0b8043ac468d864c34342f53fd
- Touched workspaces: @borso-app/banana-rush, `site/` and `domain/` only

Follows [`technical-validation-2026-12-23-0124.md`](technical-validation-2026-12-23-0124.md). This report reads `git diff 701e02038..HEAD -- apps/banana-rush/site apps/banana-rush/domain`: 11 files, all under `site/`. The wide events under `api/` have their own report. Behaviours 3 to 6 were added to the spec since the earlier report. 2 use cases routed to /visual-validation; out of scope for this report. Paths are relative to `apps/banana-rush/site/src/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 3 | The « Banana Rush » link and each language button are at least 44 px | components/organisms/AppShell.tsx:19, :35 | `flex min-h-11 items-center` around the logo and name; `min-h-11 min-w-11` on the languages | PASS |
| A02 | Behaviour 3 | The six quick bids are at least 44 px | components/atoms/ChunkyButton.tsx:17 | `small: 'min-h-11 px-3 text-sm'`, read by `size="small"` in BidPad.tsx:106 | PASS |
| A03 | Behaviour 4 | No « Rejouer » without a seat, « Récap » and « Accueil » stay | components/organisms/FinalScoreboard.tsx:72 | `{areYouSeated ? ( <ChunkyButton tone="leaf"` … `) : null}`, between the two other buttons | PASS |
| A04 | Behaviour 5 | No bid pad without a seat | components/organisms/GameBoard.tsx:33, :54 | `const isBidExpected = areYouSeated && !isYouHaveBid;` | PASS |
| A05 | Behaviour 5 | A spectator sees the players and the round, the crate and the timer | components/organisms/GameBoard.tsx | `<CrateCard … roundNumber={game.currentRound} … secondsRemaining=…/>`, then `RoundReveal` or the list of `PlayerCard` | PASS |
| A06 | Behaviour 5 | A spectator sees "the state of the round", if that includes who has bid | lib/game-phase.core.ts, `isLastRoundShowing` | `if (!hasLastRound) return false; return !hasViewerBid;`. A spectator never has a bid, so from round 2 on `RoundReveal` always takes the place of the list that shows who has bid | UNVERIFIABLE |
| A07 | Behaviour 6 | A full table shows the refusal in place of the form, with the way home | routes/GamePage.tsx:137 | `{isTableClosed ? ( <> <ErrorNote code="game-full" />`, then `{t('common.home')}`; the same code the submit is refused with | PASS |
| A08 | Behaviour 6 | The reader who takes the last seat is not turned away | lib/game-phase.core.ts:18 | `if (isJoining) return false;` | PASS |

## Earlier FAIL rows

| # | Earlier row | Fixed or dismissed by | Verdict |
|---|---|---|---|
| R01 | D04, B07 | Fixed in `714a4bfbb`: `expect(panel?.querySelectorAll('[role="img"]')).toHaveLength(1)` in components/organisms/FinalScoreboard.test.tsx. Red probe: without the monkeys, the test fails | PASS |
| R02 | B05 | Dismissed in `714a4bfbb`. The claim holds: routes/HomePage.tsx draws the code field, with a placeholder, in the same row as « Rejoindre » | PASS |
| R03 | B06 | Dismissed in `714a4bfbb`. The claim holds: against `95a0b8cc7`, HomePage.tsx lost only the tagline and `aria-expanded`, so its layout predates the branch | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the changed `.ts` and `.tsx` files | exit 0, nothing printed | PASS |
| B02 | No `any`, no assertion beyond `as const` and `as unknown` | `grep -nP` on `site/src` | One hit, `import * as Sentry`, which is no assertion | PASS |
| B03 | Types | `pnpm --filter @borso-app/banana-rush run typecheck` | exit 0 | PASS |
| B04 | No changed text over 80 characters | `pnpm exec tsx scripts/pr/check-copy-length.ts 701e02038f70faed14ac8db416128dc507685c61` | exit 0 | PASS |
| B05 | Standards checklist, every `reviewer` bullet | The changed source files read in full | No new finding. `final.home` moves to `common.home`, now that two screens read it | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/banana-rush | `pnpm --filter @borso-app/banana-rush exec vitest run --project core --changed 701e02038f70faed14ac8db416128dc507685c61 --coverage --reporter=verbose --maxWorkers=2` | 0 | PASS, 11 files and 112 tests, coverage 100 %, with `GamePage.test.tsx`, `FinalScoreboard.test.tsx`, `AppShell.test.tsx` and `game-phase.core.test.ts` |
| C02 | @borso-app/banana-rush | e2e | - | not run: no domain/ file changed, and the api/ changes belong to the report on the wide events |
| C03 | @borso-app/banana-rush | `scripts/mutate-changed.sh 701e02038f70faed14ac8db416128dc507685c61 apps/banana-rush/site` | 0 | PASS, 30 mutants killed, 0 survived |
| C04 | @borso-app/banana-rush | Each `*.utils.ts` has a sibling test (`find`) | 0 missing | PASS |

## D. Test coverage of spec

Rows marked "probe" were checked by breaking the code: the named test failed, and the file was restored.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 3. The header link and the languages are 44 px | components/organisms/AppShell.test.tsx:14, :18; `toContain('min-h-11')`, `arrayContaining(['min-h-11', 'min-w-11'])` | PASS |
| D02 | 3. The six quick bids measure 44 px | routed to /visual-validation | routed |
| D03 | 3. The page does not scroll at either size | routed to /visual-validation | routed |
| D04 | 4. A spectator gets « Récap » and « Accueil » only (probe) | "offers the recap and the way home, and no rematch, to a spectator at the end" at routes/GamePage.test.tsx:69; `toEqual(['Récap', 'Accueil'])` | PASS |
| D05 | 4. A player keeps « Rejouer » | "offers the rematch to a player at the end" at routes/GamePage.test.tsx:73; `toEqual(['Récap', 'Rejouer', 'Accueil'])` | PASS |
| D06 | 5. A spectator gets no bid pad (probe) | "shows a spectator the players and the round, with nothing to bid with" at routes/GamePage.test.tsx:78; `querySelectorAll('form, input, button')).toHaveLength(0)` | PASS |
| D07 | 5. A spectator sees the players, from round 2 on | The same test sets `currentRound: 4` with `lastRound: null`, so it draws the list of round 1, not the result a spectator sees from round 2. Failing case: with `RoundReveal` drawn only for a seated reader, a spectator of round 2 sees no player, and all 188 tests of `site/src` pass. The code is right today | FAIL (non-blocking) |
| D08 | 6. The refusal takes the place of the form, with the way home (probe) | "says a full table is full in place of the form, with the way home" at routes/GamePage.test.tsx:91; `querySelector('form')).toBeNull()`, `toEqual(['Accueil'])` | PASS |
| D09 | 6. The form stays while a seat is free | "gives a newcomer the form while a seat is free" at routes/GamePage.test.tsx:98 | PASS |
| D10 | 6. The last seat being taken by the reader | "is false while the reader is taking what may be the last seat" in lib/game-phase.core.test.ts; `expect(isTurnedAway(0, true)).toBe(false)` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in scope | Does the diff write to a database or keep state? | The 11 files are `site/src` components, a route, a pure module, catalogues and tests. No module-level `let`, `Map` or `Set`. The seat limit stays held by the API, which this scope does not change | PASS |

## Blocking findings

None.

## Non-blocking findings

- D07 — no test draws a spectator's screen from round 2 on.

## Notes

- A06: the spec does not say whether "the state of the round" includes who has bid. In round 1 a spectator sees it. From round 2 on, the result of the previous round stays on screen for the whole round. The visual report of 03:10 left the same row open, and the spec has not answered since. If it includes who has bid, A06 is a FAIL.

## Verdict: PASS_EXCEPT_UNVERIFIABLE
