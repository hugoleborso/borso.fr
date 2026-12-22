# Technical validation — Find the plan, not the next move

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, none by design)
- Branch: claude/intelligent-clarke-sdhghf
- Base: 9020c1dd3c40ad4ba3464bd395b957bce5a6b1e4
- Run at: 2026-12-22T21:52:22+00:00
- Round: 1
- Reviewed: ab85c553dbfef068eae112530c04a14b3b453177
- Touched workspaces: @borso-app/borsouvertures

2 claims routed to /visual-validation (behaviour 9, and the look of the arrow in behaviour 5); out of scope for this report. The files are taken from the diff.

Content claims were checked by reading all 46 cards of `content/training/strategy.json` in both languages, with a chess.js probe for a few of the attack and defence claims. The rest of the chess judgement is by reading.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Data shape | Closed catalogue `{ id, label: { en, fr } }[]` covering every aim listed | apps/borsouvertures/content/training/plans.json; scripts/training/written-content.schema.ts:46 | `z.array(z.strictObject({ id: identifier, label: planLabel }))`; 30 plans read against the six groups of the spec, none missing | PASS |
| A02 | Data shape | A card names plans by id, and each keeps its starting move | scripts/training/written-content.schema.ts:56 | `.array(z.strictObject({ id: identifier, moveUci: identifier }))` | PASS |
| A03 | Behaviour 1 | A choice is a catalogue label with no move, square or notation; the schema refuses an outsider | scripts/training/written-content.schema.ts:17, 30, 130 | `if (catalogueIds.has(id)) continue; context.addIssue(…"is not in the catalogue of plans"` | PASS |
| A04 | Behaviour 2 | The question asks for the plan and names neither the answer's move nor its square | content/training/strategy.json; scripts/training/written-content-problems.core.ts:112 | All 46 questions read, each one short sentence then "What is your plan?"; `text.includes(names[language]) \|\| text.includes(uciToSquare(moveUci))` refuses a leak | PASS |
| A05 | Behaviour 3 | No two choices are the same aim, and each wrong one is a plausible plan | scripts/training/written-content-problems.core.ts:30, 105 | `TWIN_PLANS.filter((twins) => twins.every((id) => offeredIds.has(id)))`; the plans of the 46 cards read, no further twin seen | PASS |
| A06 | Behaviour 4 | The right reason names a feature of the position | content/training/strategy.json:1293 | Card `king-before-pawns`, FEN `8/5p2/4k1pp/1p1p4/1P1K4/P5P1/5P1P/8 w`. The answer reads "Only his king guards his b5 and d5 pawns." / "Seul son roi garde ses pions b5 et d5." chess.js `attackers('b5','b')` returns `[]`: the king on e6 guards d5 only and nothing guards b5. The reader is told a false statement is the right one. The base text, "Black cannot protect both b5 and d5.", did not claim this | FAIL (blocking) |
| A07 | Behaviour 4 | A wrong reason is false in that position | content/training/strategy.json | The two wrong reasons of each of the 46 cards read against its FEN; none found true | PASS |
| A08 | Behaviour 5 | Arrow for the starting move once the card is answered | site/src/training/training-view.core.ts:164; site/src/components/organisms/TrainingAskedCard.tsx:153 | `snapshot.cardOutcome === null ? null : snapshot.card?.startingMoveUci`; `arrowMoves={listAnswerArrows(snapshot)}`, the prop every other board arrow uses | PASS |
| A09 | Behaviour 5 | The explanation names that move and what follows | scripts/training/written-content-problems.core.ts:127-129 | `the explanation does not name ${names[language]}`; no problem on the shipped content | PASS |
| A10 | Behaviour 6 | `check:training` still scores each plan's move, by today's margins | scripts/training/training-engine-gate.core.ts:6-7 (not in the diff) | `ANSWER_MARGIN_CENTIPAWNS = 30`, `WRONG_PLAN_MARGIN_CENTIPAWNS = 60`; the run ends `229 moves checked at depth 18, 0 refused` | PASS |
| A11 | Behaviour 7 | A card whose answer is only a tactic or an accurate move leaves | content/training/strategy.json | Compared with the base: 6 cards removed (such as `italian-take-the-centre-pawn`, answer ...Nxe4), 8 added | PASS |
| A12 | Behaviour 8 | A card that keeps its position and aim keeps its id | content/training/strategy.json | Compared with the base: the 38 kept ids have the same FEN, rating and answer move; no removed position reappears under a new id | PASS |
| A13 | Behaviour 8 | A review of a removed card breaks no count | site/src/ratings/training-rating.core.ts:74; site/src/ratings/points.core.ts:38 | Points, streak and skill rating are replayed from the current content, and a removed card has no rating: `ratingByCardId.get(cardId) ?? null`, then `(cardRating ?? skillRating) - skillRating` drops the difficulty bonus. **Case**, run with `projectPoints`, `countStreakDays` and `projectSkillRatings`: the six removed cards recalled on 2026-12-21, read on 2026-12-22. With the base content: 110 points, streak 1, strategy rating 1344 on 6 answers. With this branch: 90 points, streak **0**, rating 1200 on **0** answers. One removed card among five recalled also moves the past: 112 to 104 points, rating 1325 to 1295, answers 5 to 4, which turns the rating provisional (`KNOWN_RATING_ANSWERS = 5`) | FAIL (blocking) |
| A14 | Behaviour 8 | A due review of a removed card does not hold a mission | site/src/coach/mission.core.ts:75-79 | `skillsWithKnownCards.has(findSessionSkill(cardId)) && !input.ratingByCardId.has(cardId)` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 20 changed .ts and .tsx files>` | exit 0, no output | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nP '\bany\b'` and a grep for other `as` on the changed files | `any` only in four test titles; no other assertion | PASS |
| B03 | Standards checklist: "`reviewer` checks that a derived type is derived … rather than being written out by hand beside the thing it mirrors" | read in full | `export interface CataloguePlan {` at site/src/training/content/written-content.types.ts:9 repeats the shape of `planCatalogueSchema` (scripts/training/written-content.schema.ts:46); Introduced: this branch, following the file's pre-existing pattern; Fix size: one file | FAIL (non-blocking) |
| B04 | Standards checklist, every other `reviewer` bullet | changed source files and `VOCABULARY.md` read in full | The new "Catalogue of plans" and "Starting move" entries match the code; no `INVARIANTS.md` in the changed folders | PASS |
| B05 | Content accuracy (no bullet; text a reader sees) | attack probe | content/training/strategy.json:2398-2399, card `french-trade-the-bad-bishop`: "If you keep the bishop, it guards e6" / "il défend e6". The bishop stands on e8, and `attackers('e6','b')` returns `["f7"]` only; Introduced: this branch; Fix size: one line in each language | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures exec vitest run --project core --changed 9020c1dd3c40ad4ba3464bd395b957bce5a6b1e4 --coverage --reporter=verbose` | 0; 32 files, 217 tests, 100 % coverage; includes `training-content`, `written-content.schema`, `written-content-problems.core`, `strategy-cards.core`, `training-view.core`, `mission.core`, `OpeningTrainerPage.training` | PASS |
| C02 | @borso-app/borsouvertures | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/borsouvertures | `scripts/mutate-changed.sh 9020c1dd3c40ad4ba3464bd395b957bce5a6b1e4 apps/borsouvertures` | 0; 813 killed, 0 survived | PASS |
| C04 | @borso-app/borsouvertures | `pnpm run check:training` | 0; 229 moves, 0 refused | PASS |
| C05 | @borso-app/borsouvertures | `pnpm run typecheck` | no error printed (its exit code was masked by a pipe) | PASS |
| C06 | @borso-app/borsouvertures | every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. A label holds no move, square or piece notation | `it.each([...])('refuses the label "%s", which names a move, a square or a piece letter'` at scripts/training/written-content.schema.test.ts:105; `expect(isLabelRead({ en: label, fr: 'Joue' })).toBe(false)` (:108) | PASS |
| D02 | 1. The schema refuses a choice from outside the catalogue | `it('takes a plan of the catalogue and refuses any other'` at written-content.schema.test.ts:76; `message: '"luck" is not in the catalogue of plans'` | PASS |
| D03 | 2. The question names neither the move nor its square | `it('are a question, a feedback or a reason that gives the starting move away'` at written-content-problems.core.test.ts:141, assertion :143; applied to the shipped file by training-content.test.ts:12 | PASS |
| D04 | 3. No two choices are the same aim | `it.each(TWIN_PLANS)('are the plans "%s" and "%s" side by side'` at written-content-problems.core.test.ts:124, assertion :133; training-content.test.ts:12 for the shipped file | PASS |
| D05 | 3. Four plans on each card | `it('offers four plans on every card, and makes every plan right on at least one'` at training-content.test.ts:21; assertion :26 | PASS |
| D06 | 4. The second step asks why | `it('asks the plan by its catalogue label, then why, and explains after the second answer'` at strategy-cards.core.test.ts:48; `expect(card).toEqual({…})` | PASS |
| D07 | 4. The right reason is true, the wrong ones false | **structural:** prose about a position, which no test can assert; checked by reading in A06 and A07 | PASS |
| D08 | 5. The arrow is drawn after the last answer and never before | `it('draws the move that starts a plan after the last answer, never between the two'` at OpeningTrainerPage.training.test.tsx:186; `expect(listArrows()).toEqual([])` (:201, :204, :207), then `toEqual(['e2-e8'])` (:210) | PASS |
| D09 | 5. The explanation names the move | `it('are a move named by its letters, in either language, and a silent explanation'` at written-content-problems.core.test.ts:156; assertion :170 | PASS |
| D10 | 6. The answer stays close to the best move, wrong plans clearly worse | `it('accepts an answer up to 30 centipawns below the best move'` and `it('wants a wrong plan at least 60 centipawns below the answer'` at training-engine-gate.core.test.ts:86, :92; content checked by C04 | PASS |
| D11 | 7. A card that only asks for a move leaves | **structural:** an editorial choice; written-content.schema.ts:130 lets no card stay without a catalogue plan | PASS |
| D12 | 8. A kept card keeps its id | **structural:** a one-time comparison with the base, done in A12 | PASS |
| D13 | 8. A review of a removed card breaks no screen | **structural:** a session is built from `input.cards` only (site/src/training/session-selection.core.ts:54, :67), so a removed card is never opened | PASS |
| D14 | 8. A review of a removed card breaks no count: missions | `it('forgets the due cards that left the content, once the cards of their skill are known'` at mission.core.test.ts:126; assertion :141 | PASS |
| D15 | 8. A review of a removed card breaks no count: points, streak, skill rating | (none found) A test replaying a review of a removed card and expecting the same points, streak and answer count would fail today, see A13 | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep state? | `git diff <base>...HEAD --name-only -- apps/borsouvertures/api apps/borsouvertures/domain '*.service.ts' '*.repository.ts' '*.controller.ts'` lists no file; `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on the changed sources prints nothing | PASS |

## Blocking findings

- A06 — `king-before-pawns` marks as right a reason that is false: no black piece guards b5.
- A13 — removing a card lowers past points and the strategy rating, and can erase a streak day.
- D15 — no test covers points, streak or skill rating for a review of a removed card (same defect as A13).

## Non-blocking findings

- B03 — `CataloguePlan` is written by hand beside the Zod schema it mirrors.
- B05 — the explanation of `french-trade-the-bad-bishop` says the e8 bishop guards e6; it does not.

## Notes

- A13 was shown on built reviews. Whether the operator's own log holds a review of one of the six removed cards was not read, so the effect on his real streak is unknown. The code that reads the ratings predates the branch; removing cards is what triggers it.
- `CoachScene.tsx` changes the coach's size, which this spec does not name. Commit c9a249221 gives it as the fix of finding A03 of an earlier report, and the diff also carries two reports of `one-glance-screens`. The spec is incomplete on this point.
- No workflow under `.github/` nor hook names `check:training`, so behaviour 6 holds only when someone runs it. Is that intended?
- The leak check compares a text with the answer's move and arrival square only. A question naming another telling square passes it. None of the 46 does so today, by reading.

## Verdict: FAIL
