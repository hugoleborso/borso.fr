# Technical validation — A table playing with the expansion counts its cards

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/focused-thompson-del30v (name read from its friction log; the brief gave only the SHA)
- Base: 977b49c949e8a018df9de8acc5d606a76846d1a2
- Run at: 2027-01-01T23:59:32+00:00
- Round: 1 (on the revision made since [`technical-validation-2027-01-01-2339.md`](technical-validation-2027-01-01-2339.md), which passed)
- Reviewed: c4230da56da427a329e34524c40f76d2425c0e77
- Touched workspaces: @borso-app/skull-king

This report covers only the revision: the line above `Jouer`, and the value seen on a bid, tricks, a missed mark and an ability. Every other row of the spec stands in the previous report and is left out here. 1 use case routed to /visual-validation (the room and look of the line above `Jouer`, at each size); out of scope for this report. The screen walk was read, not run. Paths are relative to `apps/skull-king/`.

`D10`, `D11` and `D12` are the three rows the revision added to *Decided after the go*, in order.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | Decided after the go | spec amended after the plan; files taken from the diff | plan.md:75 | The plan's risk row now says "Fixed in the fix round of the technical validation" | PASS |
| A01 | D10 | A line says why `Jouer` is disabled, « 3 joueurs minimum » or « 70 joueurs maximum », and leaves once the table can play | site/src/components/organisms/HomeScreen.tsx:197-212, site/src/lib/roster.core.ts:112 | `{tableGap === null ? null : t(TABLE_GAP_KEYS[tableGap.kind], { limit: tableGap.limit })}` and `disabled={tableGap !== null \|\| createGame.isPending}`; the limits come from `MINIMUM_PLAYERS` and `selectMaximumPlayers` | PASS |
| A02 | D11 | Each of the five cells is written with the value its author saw, and a write without one is refused | api/src/games/game-write.core.ts:122, site/src/lib/game-edits.core.ts:39 | `if (written.some((cell) => seen[cell] === undefined)) return 'value-out-of-range';`; the site type `BonusEdit \| SeenCellEdit` lets no cell be written without `seen` | PASS |
| A03 | D11 | Another value stored meanwhile in the written cell answers 409 `bid-changed`, `tricks-changed` or `ability-changed` | api/src/games/game-write.core.ts:34-40, 123-126, api/src/helpers/errors/game-error.types.ts:11-13 | `(cell) => stored[cell] !== seen[cell] && stored[cell] !== changes[cell]` | PASS |
| A04 | D11, and *Two changes to one thing* in `docs/standards/04-backend-architecture.md` | A change never wins in silence, when one phone corrects the bid and another the tricks of one player | api/src/games/game-write.core.ts:121-126, site/src/lib/round-results.core.ts:49-51 | The site stores "tricks equal to the bid" as `{ isMissed: false, tricks: null }`, whose count is read from the stored bid. The API compares only the cells written, so it ignores the bid in `seen`. **Failing case, run on Postgres with the site's own edit functions:** round 5, a player with bid 2 and 3 tricks. Phone A corrects the bid to 3 and sends `{bid: 3, seen: {bid: 2}}`. Phone B, still showing bid 2, corrects the tricks to 2 and sends `{isMissed: false, tricks: null, seen: {bid: 2, isMissed: true, tricks: 3, …}}`. Both answer 200. The entry reads bid 3 and 3 tricks, for +60. What the two authors entered, bid 3 and 2 tricks, scores -10. B is told nothing. The order B then A gives the same result | FAIL (blocking) |
| A05 | D12 | Two phones writing the same bid or tricks both land | api/src/games/game-write.core.ts:124 | `&& stored[cell] !== changes[cell]` | PASS |
| A06 | D11 | The refusal shows in the same footer as `bonus-changed`, in both languages | site/src/components/organisms/BiddingScreen.tsx (footer), site/src/i18n/fr.json:117-119, en.json:117-119 | `<ErrorNote code={readRejectionCode(refusal.failure ?? moveFailure)} />`; `"bid-changed": "Un autre téléphone a changé cette annonce."` | PASS |

## Previous report's findings and dismissals

| # | Previous row | Checked | Verdict |
|---|---|---|---|
| R01 | B01, `Jouer` greys with no reason | Fixed by `e362f6e68`, HomeScreen.tsx:197; both the too-few and the too-many cases have their line | PASS |
| R02 | Notes, blueprint of `apps/banana-rush`. Dismissed by `e362f6e68`: "Both keep the closed flag in the close listener and one cleanup. The check banana-rush repeats in open only matters if its cleared timer fired, which it cannot" | True. In both hooks the cleanup sets `isClosed = true` and calls `clearTimeout`, and the close listener returns on `isClosed` before it schedules. `open` is otherwise called once, synchronously, before any cleanup | PASS |
| R03 | Notes, two phones changing one player's bid or tricks | Fixed by `e362f6e68` for two writes of the same cell. Not for a bid and a trick count that depends on it | FAIL (blocking), same defect as A04 |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | `docs/standards/04-backend-architecture.md`, *Two changes to one thing*, 2: the later one "is refused and its author is told, with the name of the thing and what they had typed" | read in full | `"bid-changed": "Un autre téléphone a changé cette annonce."` at site/src/i18n/fr.json:117, and lines 118 and 119. With eight players listed, a refused tap on Hugo's bid names neither Hugo nor the value tapped. Introduced: this branch, on the model of the `bonus-changed` text the spec sets. Fix size: N call sites. Non-blocking, because the author is told and the spec fixes the form | FAIL (non-blocking) |
| B02 | Standards checklist, every other `reviewer` bullet | changed source files, `VOCABULARY.md` and `api/src/games/INVARIANTS.md` read against it | No other finding. The disabled `Jouer` has its line (`06-data-fetching.md`). The site's limits come from `domain/`. Each new `Held by` title exists and asserts its rule. No new wide-event field, dependency or disable comment | PASS |
| B03 | Type assertions limited to `as const` and `as unknown`, no `any` | grep over the changed files | `any` appears only in test titles and one comment; no assertion to a type | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/skull-king, core | `scripts/pre-push-passed.sh 977b49c949e8a018df9de8acc5d606a76846d1a2` printed `typecheck-skull-king knip architecture-externals oxlint tests-skull-king commitlint`, so the core run was skipped | 0 | PASS |
| C02 | @borso-app/skull-king, e2e | `pnpm --filter @borso-app/skull-king run test:e2e --changed 977b49c949e8a018df9de8acc5d606a76846d1a2 --reporter=verbose`: 7 files, 108 tests, `games.controller.test.ts` among them | 0 | PASS |
| C03 | @borso-app/skull-king | Each of the three `*.utils.ts` (`session-cookie`, `join-code`, `sw-cache`) has its sibling `*.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | D10: too few players, then enough | `says how many players Jouer waits for, until they are seated` at site/src/components/organisms/HomeScreen.test.tsx:72; `expect(readTableGap()).toBe('3 joueurs minimum')` line 77, then `''` | PASS |
| D02 | D10: too many players for the base deck | `keeps every player seated over the base deck, and stops Jouer and the naming`, same file; `expect(readTableGap()).toBe('70 joueurs maximum')` line 243 | PASS |
| D03 | D11: a cell written without the value seen is refused | `refuses $cell written without the value seen` at api/src/games/game-write.core.test.ts:268, the five cells; end to end at games.controller.test.ts:204 | PASS |
| D04 | D11: a cell changed meanwhile is refused with its code | `lets $cell change from the value its author saw, and refuses it with $code from another` at game-write.core.test.ts:260; `toBe(code)` line 264 | PASS |
| D05 | D11: two phones at the same instant, both orders | `refuses the second of two changes of one cell at the same instant, $first first` at games.controller.test.ts:879; `toEqual([200, 409])` line 891 and the first value kept line 893, for the bid, the tricks and both abilities | PASS |
| D06 | D11: the site sends the latest value it holds | `writes each bid with the latest one this phone holds` at site/src/components/organisms/BiddingScreen.test.tsx:39; `{ bid: 2, seen: { bid: 1 } }` line 47 | PASS |
| D07 | D11: the three codes have their sentence | `carry a French sentence for every error the API can answer` at site/src/i18n/i18n-parity.test.ts:19, and the same keys in English line 15 | PASS |
| D08 | D11: a bid and tricks that depend on it, corrected at once | No test. `keeps the bid and the tricks of one player written at the same instant` (games.controller.test.ts:852) sends an explicit count, `{ tricks: 1, isMissed: true }`, never the `{ isMissed: false, tricks: null }` the sheet sends when the tricks equal the bid. Failing case: A04 | FAIL (blocking) |
| D09 | D12: the same value written twice lands | `takes a value another phone already wrote, since both want the same one` at game-write.core.test.ts:274; `toBeNull()` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `writeEntry` → `upsertRoundEntry` (api/src/games/games.service.ts), one cell | Check-then-write: the cell seen against the cell stored | Every write first runs `bumpGameRevision`, one `UPDATE … RETURNING` on the game row in the same transaction, before it reads the entries. The second writer waits for the first, or is aborted and run again whole. Concurrent test at games.controller.test.ts:879, both orders | PASS |
| E02 | `writeEntry`, the bid and the tricks of one entry | Lost update across two cells | `set: { ...changes, updatedAt: now }` (games.repository.ts:149) keeps both cells, but a trick count stored as `null` takes its meaning from the bid, so the count entered is lost. Failing case: A04 | FAIL (blocking) |
| E03 | Per-process state | Module-level state | The grep for module-level `let`, `Map` and `Set` in the changed API files printed nothing | PASS |

## Blocking findings

- A04 (also R03, D08, E02, one defect) — One phone corrects a player's bid while another corrects the tricks to the bid it still shows. Both are accepted and the trick count entered is lost in silence, for +60 instead of -10.

## Non-blocking findings

- B01 — The three new refusal texts name neither the player nor the value refused, which the backend standard asks for.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- A04 needs both orders closed. When the tricks come second, the API already receives the bid seen and ignores it. When the bid comes second, `selectBidStepEdit` sends only `seen: { bid }`, so the API cannot tell that the tricks changed. The final bid is the bid plus Harry the Giant's adjustment, so the same case exists with an adjustment in place of the bid (read, not run).
- The game where A04 occurs need not have the expansion. The encoding of a made bid predates this branch. The revision is what claims to close the race.
- Two phones renaming or recolouring one player at once still resolve to the last write in silence (`useChangePlayer`). The revision logged it as friction and left it. It predates this branch, on a route the diff does not touch. Does it belong in this pull request, since the same standard covers it?
- The plan's risk row on a tab still on the old bundle names the bonus writes only (plan.md:71). Such a tab now has its bids and tricks refused too, until it reloads. Should the row say so?
- plan.md:46 still names `canStartGame`, which the revision replaced with `selectTableGap`.

## Verdict: FAIL
