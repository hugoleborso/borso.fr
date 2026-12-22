# Technical validation — Find the plan, not the next move

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, none by design)
- Branch: claude/intelligent-clarke-sdhghf
- Base: 9020c1dd3c40ad4ba3464bd395b957bce5a6b1e4
- Run at: 2026-12-22T22:19:03+00:00
- Round: 2
- Reviewed: 0c651ca2b208824c49e8d64b9f9188fb53b73d50
- Touched workspaces: @borso-app/borsouvertures

Reads `ab85c553dbfef068eae112530c04a14b3b453177..0c651ca2b208824c49e8d64b9f9188fb53b73d50` only, one commit and no merge. Previous report: [`technical-validation-2026-12-22-2140.md`](./technical-validation-2026-12-22-2140.md).

1 claim routed to /visual-validation (the coach's new size on screen, which the commit says "clears the app's name at any height"); out of scope for this report.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A06, false right reason on `king-before-pawns` | `0c651ca2b` apps/borsouvertures/content/training/strategy.json:1293: "His king cannot hold both his b5 and d5 pawns." chess.js after the answer Kc5: the white king attacks b5 and d5, and after each of Black's 10 replies `Kxb5` or `Kxd5` is legal. `reasonAnswerId` follows the renamed id | PASS |
| R02 | A13, a removed card rewrote points, streak and rating | `0c651ca2b` site/src/ratings/training-rating.core.ts:75: `ratingByCardId.get(cardId) ?? RETIRED_CARD_RATINGS.get(cardId) ?? null`. A script compared the base file with the current one: the six removed ids and their ratings (1350, 1350, 1250, 1500, 1350, 1300) are exactly the six entries of retired-cards.core.ts. Points, streak, skill rating and opening rating all replay through this function | PASS |
| R03 | D15, no test on those counts | `0c651ca2b` site/src/ratings/retired-cards.core.test.ts:17: `it('keeps the points, the streak and the rating a card gave before it left'`, with an empty content map. `expect(countStreakDays(EVENTS, new Map(), '2026-03-20', NOW)).toBe(1)` and `toEqual({ rating: 1347, answerCount: 6 })` fail without the lookup, which gives streak 0 and 0 answers (round 1, A13) | PASS |
| R04 | B03, dismissed in the commit: "every entry of written-content.types.ts is written by hand, because the site never imports the schemas of scripts/" | The claim holds. The file read in full contains only handwritten interfaces, and a grep for imports from `scripts/` under `site/src` finds only test files and `deck.test-utils.ts`, none of them a schema | PASS |

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 4 | The new right reason of `dragon-answer-in-the-centre` names a feature of the position | content/training/strategy.json:933 | "The centre is still open, and his pieces face your king." No pawn pair is locked in the centre, and the bishop on e3 and queen on d2 bear on h6. The two wrong reasons stay false: the centre is not locked, and e4 is guarded by c3 and f3 | PASS |
| A02 | Behaviour 5 | The corrected explanation of `french-trade-the-bad-bishop` (round-1 B05) is true and still names the move | content/training/strategy.json:2398 | "...Bb5 offers your worst piece […] it stays behind your pawns and does almost nothing." The bishop is on e8, behind the f7, e6 and d5 pawns; the false "guards e6" is gone in both languages | PASS |
| A03 | Behaviour 8 | A review of a removed card breaks no count | site/src/ratings/retired-cards.core.ts:3-10 | `'strategy:grand-prix-pin-the-defender': 1350,` and five more; see R02 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 6 changed .ts and .tsx files>` | exit 0, no output | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nP '\bany\b'` and `grep -nP '\bas (?!const)'` on the same files | no match | PASS |
| B03 | Standards checklist, every `reviewer` bullet | `BoardStage.tsx`, `CoachScene.tsx`, `TrainerShell.tsx`, `retired-cards.core.ts`, `training-rating.core.ts` and the new `VOCABULARY.md` entry | The "Retired card" entry matches the code. Sizes stay on `svh`. `pointer-events-none` on the coach's room disables no control: `CoachScene` is used only by `CoachScreen.tsx:52`, whose coach is an avatar with no button | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures exec vitest run --project core --changed ab85c553dbfef068eae112530c04a14b3b453177 --coverage --reporter=verbose` | 0; 34 files, 218 tests, 100 % coverage; includes `retired-cards.core.test.ts` and `training-rating.core.test.ts` | PASS |
| C02 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures exec vitest run --project core ./scripts/training/training-content.test.ts --reporter=verbose`, run by name because `--changed` did not select it | 0; 3 tests | PASS |
| C03 | @borso-app/borsouvertures | e2e | not run: no api/ or domain/ file changed | PASS |
| C04 | @borso-app/borsouvertures | `scripts/mutate-changed.sh ab85c553dbfef068eae112530c04a14b3b453177 apps/borsouvertures` | 0; 90 killed, 0 survived | PASS |
| C05 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures run typecheck` | 0 | PASS |
| C06 | @borso-app/borsouvertures | every `*.utils.ts` has a sibling test | none missing | PASS |

`check:training` was not run again: the fix changes texts and one reason id, and no position or move.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 8. A review of a removed card breaks no count: points, streak, skill rating | `it('keeps the points, the streak and the rating a card gave before it left'` at site/src/ratings/retired-cards.core.test.ts:17; `expect(projectPoints(EVENTS, new Map(), NOW).total).toBe(withContent)` | PASS |
| D02 | 8. A retired card is no longer in the content | `it('lists no card the content still holds'` at retired-cards.core.test.ts:27; `expect(currentIds.filter((cardId) => RETIRED_CARD_RATINGS.has(cardId))).toEqual([])` | PASS |
| D03 | 4 and 5. The three corrected texts are true | **structural:** prose about a position, which no test can assert; checked on the board in R01, A01 and A02 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the fix write to a database or keep state? | The diff limited to `api`, `domain`, `*.service.ts`, `*.repository.ts` and `*.controller.ts` lists no file. The only new module value is the constant `RETIRED_CARD_RATINGS: ReadonlyMap<CardId, number>` in the site (retired-cards.core.ts:13), never written | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- No test catches a later removal that forgets the retired list. `VOCABULARY.md` says "Whoever removes a rated card adds it here", and the new tests read only the ids already listed. Should a gate compare the content with the base?
- `retired-cards.core.ts` is marked `core-lookup-table`, which describes a total mapping frozen `as const` and read through a function. This one is a partial list exported as a `Map`. No `reviewer` bullet covers it and nothing breaks. Is another blueprint closer?
- The first reason of `dragon-answer-in-the-centre` keeps the id `an-attack-on-the-wing-needs`, which no longer matches its text. No reader sees it.
- The coach's size and the named `screen` container are not in this spec, as round 1 noted. The visual report in the folder was run at `ab85c553d`, before this change, so it does not show the new size.

## Verdict: PASS
