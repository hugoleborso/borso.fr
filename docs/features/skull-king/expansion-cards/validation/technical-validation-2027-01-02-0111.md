# Technical validation — A table playing with the expansion counts its cards

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/focused-thompson-del30v (name read from its friction log; the brief gave only the SHA)
- Base: 8df6a45fc8a93692bef50d0662c201a477bbca29
- Run at: 2027-01-02T01:13:09Z
- Round: 1 (on the revision made since [`technical-validation-2027-01-02-0030.md`](technical-validation-2027-01-02-0030.md), which passed)
- Reviewed: cd6d6c4575077020faff4ddad1c6d535d94b59d2
- Touched workspaces: @borso-app/skull-king

This report covers only the revision: what the open pirate sheet shows, the two drawn cards, and the background of the round grid. Every other row of the spec stands in the three earlier reports and is left out here. 2 use cases routed to /visual-validation (the ten cards on two rows at every width, the round grid without a seam); out of scope for this report. Both have a PASS in [`visual-validation-2027-01-02-0102.md`](visual-validation-2027-01-02-0102.md), rows 11 and D2, which I did not run again. Paths are relative to `apps/skull-king/`.

`D17` is the row the revision added to *Decided after the go*: "The open pirate sheet shows what another phone changed as soon as its own change is answered".

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | D17 | spec amended after the plan; files taken from the diff | plan/plan.md | No plan row names the sheet's own copy. The files come from `26c7acdee` | PASS |
| A01 | D17 | Once its own change is stored or refused, the sheet drops its copy of the pirate | site/src/components/organisms/InviteScreen.tsx:99, site/src/components/organisms/PirateSheet.tsx:51-56 | `changePlayer.mutateAsync({ playerId: edited.id, edit }).then(onSettled, onSettled);` runs `setDraft(null)`. A later tap still on its way stays drawn, because `selectShownGame` lays the pending edits over the server's view | PASS |
| A02 | D17 | A tap that changes nothing drops the copy at once | InviteScreen.tsx:95-98 | `if (edit === null) { onSettled(); return; }` | PASS |
| A03 | D17 | The name too shows what another phone changed once the sheet's own change is answered | PirateSheet.tsx:58-64, 85 | `if (name === null) return;` leaves before `setDraftName(null)`, and the field reads `draftName?.typed ?? player.name`. **Failing case, run on the real `RootPage`:** open Anne, type "Annex", type back "Anne", leave the field, tap the colour Ciel. Another phone has renamed her Anna, and the answer to Ciel holds "Anna" and the sky colour. The field still reads "Anne". Typing "Zoe" then sends `{name: "Zoe", seen: {name: "Anne", color: "sky", …}}`. The API refuses it with `player-changed`, since the stored name is neither "Anne" nor "Zoe" (`isChangedMeanwhile`, read, not run). That is the defect D17 removes: the tap is refused though its author never saw the change. Introduced: the early return is pre-existing; the claim, and the refusal it leads to, are this branch's. Fix size: one file | FAIL (blocking) |
| A04 | Result | The 8 and the 7 stay readable once counted: the digit ends above the points | site/public/cards/expansion-eight.svg:5, expansion-seven.svg:5 | `<svg x="115" y="84" width="200" height="300" …>` ends at 384 of 430 units wide, so 39.3 px on a 44 px card, where the badge starts at 40.8 px | PASS |

## Dismissals since the previous report

The previous report had one non-blocking finding and no blocking one.

| # | Finding, and the reason given | Checked | Verdict |
|---|---|---|---|
| R01 | B01, the title of the `isRefusalKept` test. Fixed by `26c7acdee` | site/src/lib/game-edits.core.test.ts:259: `holds for what a round or a player stores, and not for a phase or a seat`, which agrees with `[true, true, false, true, false]` | PASS |
| R02 | Note on a tap made over a value the API never stored. Dismissed by `26c7acdee`: "storing it would skip the comparison that protects the other phones" | True. The API receives only `seen`, and `stored !== seen && stored !== written` (api/src/games/game-write.core.ts, `isChangedMeanwhile`) cannot tell a value lost on this phone from one another phone replaced. `INVARIANTS.md:54` now says "while each one lands" | PASS |
| R03 | Note on the sheet's draft hiding another phone's change. Taken up by `26c7acdee` | Fixed for the colour, the pirate and a name not touched. Not for a name typed and put back | FAIL (blocking), same defect as A03 |
| R04 | Note on plan.md:42. Fixed by `26c7acdee` | It now reads "the last refusal of a round or player write" | PASS |
| R05 | `pnpm screens` crashes beside a built server. Dismissed by `d52ce57a5`: "both build into one dist folder, in scripts every app shares, and the friction log holds it" | True. vite.config.ts:23-24 has `outDir: fromHere('./dist')` and `emptyOutDir: true`; `scripts/screens/check-screens.ts:41` and `scripts/dev-server.sh:43` both run the build; the line is in `docs/kaizen/worktree-wf_1d456768-a6d-8.md` | PASS |
| R06 | The English texts stay unseen. Dismissed by `d52ce57a5`: "the app opens in French only" | True. site/src/i18n/i18n.setup.ts has `lng: FRENCH`, and no file under `site/src` calls `changeLanguage` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, every `reviewer` bullet | `ScoreGrid.tsx`, `InviteScreen.tsx`, `PirateSheet.tsx` and `api/src/games/INVARIANTS.md` read in full | No finding. The grid's backdrop is sized on `svh` (`h-svh`, `-mb-[100svh]`), never `dvh`. It reuses `bg-panel`, which the screen already draws. `onSettled` says when it is called. The disable comments did not change. The invariant on quick taps is true, and its test asserts six 200 in a row (games.controller.test.ts:979) | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | grep over the changed files | No `any` and no assertion to a type | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/skull-king, core | `scripts/pre-push-passed.sh 8df6a45fc8a93692bef50d0662c201a477bbca29` printed `knip commitlint typecheck-skull-king architecture-externals oxlint tests-skull-king`. Run again here without coverage, with `--changed` on that base: 8 files, 108 tests, `RootPage.test.tsx`, `small-window.test.tsx` and `game-edits.core.test.ts` among them | 0 | PASS |
| C02 | @borso-app/skull-king, e2e | not run: no `api/` or `domain/` code changed. The one `api/` file is `INVARIANTS.md`, which no test imports | - | PASS |
| C03 | @borso-app/skull-king | Each of the three `*.utils.ts` (`session-cookie`, `join-code`, `sw-cache`) has its sibling `*.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | D17: shown once its own change is stored, and the next write starts from it | `shows what another phone changed once its own change is stored, and writes the next one from it` at site/src/routes/RootPage.test.tsx:281; `expect(readTypedName()).toBe('Anna')`, then `seen: { name: 'Anna', color: 'sky', … }`. It fails once the old `.catch` is put back | PASS |
| D02 | D17: shown after a tap that changes nothing | `shows what another phone changed after a tap on the colour already worn`, same file; `expect(readTypedName()).toBe('Anna')`. It fails once `onSettled()` is taken out | PASS |
| D03 | D17: the copy is dropped when the change is refused, and a later tap stays drawn | `puts back the name the table keeps once a new one is refused`, same file, `toBe('Anne')`; `keeps drawing a pirate still on its way when the change before it is refused`, `expect(drawPirate()).toBe(latest)` | PASS |
| D04 | D17: a name typed and put back does not hide another phone's name | No test. Failing case: A03 | FAIL (blocking) |
| D05 | The digit of a counted 8 or 7 ends above its points on a short card | `keeps the digit of a counted %s above its points on a short card` at site/src/small-window.test.tsx:335; `expect(digitBottom).toBeLessThanOrEqual(CARD_RATIO * width + badgeOverhang - badge)`. It fails for both cards with the digit put back at its old place | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | The revision writes to no database and keeps no server state | The diff since the base holds no `*.service.ts`, `*.repository.ts` or `*.controller.ts`; its one `api/` file is `INVARIANTS.md` | PASS |

## Blocking findings

- A03 (also R03, D04, one defect) — A name typed and put back stays in the open pirate sheet after the sheet's next change is answered. It hides the name another phone gave, and the next rename is refused though its author never saw that name.

## Non-blocking findings

None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- A03 has the same cause as a name emptied and left empty: `selectRename` answers null, so the field stays empty while the sheet is open (read, not run; it predates the branch).
- The test of D05 writes the height of the badge, 16 px, and its overhang, 4 px, as numbers instead of reading them from `CardTile.tsx`. A taller badge would cover the digit again and leave the test green. Should it read them?

## Verdict: FAIL
