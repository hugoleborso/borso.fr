# Technical validation — Every board screen fits in one glance

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/intelligent-clarke-sdhghf
- Base: 02ed73d33930f5e55d70823266a20e104a928d8c
- Run at: 2026-12-22T12:57:17+00:00
- Round: 2
- Reviewed: 51cd90114c3d8c807742a9ebe86cce829a753ee9
- Touched workspaces: @borso-app/borsouvertures

This round reads `ef37cb4e74c0a6aece00c988160954ad26378f88..51cd90114c3d8c807742a9ebe86cce829a753ee9` only. Paths are relative to `apps/borsouvertures/site/src/`. The fix is commit `51cd90114`, and `63e436188` amends the spec at behaviours 2, 11, 13, 15 and 24. No commit message dismisses a round-1 finding. The rows of A, D and E cover what the fix and the amendments changed.

0 new use cases routed to /visual-validation; out of scope for this report. The 10 routed in round 1 stay routed.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | none | spec amended after round 1; files taken from the diff | `63e436188` | Behaviours 2, 11, 13, 15 and 24 | PASS |
| A02 | 2 | A coach that came with a retired look stays | state/persistedState.utils.ts:34-50 | `arcade: 'fighter', stickers: 'crown', grenadine: 'grenadine'`, the same `characterId` values as `LOOK_BY_ID` at the base. It applies when the stored coach is `'look'` or absent, so a coach stored by name is untouched | PASS |
| A03 | 11 | A text with a source always offers its sheet, which holds the credit | components/molecules/IdeaPanel.tsx | `const hasMoreToRead = isClipped \|\| sourceUrl !== undefined`, with the `ExternalLink` only inside `Modal` | PASS |
| A04 | 13 | Three candidate moves, and the full list when the book knows more | components/organisms/OpenExplorer.tsx:161, 179 | `{notice ?? movePath}` and an unconditional `listFirstCandidates(position).map(...)` | PASS |
| A05 | 15 | After the answer the name and the moves take the place of the four names, with the idea when the deck wrote one | components/molecules/NameCardBody.tsx:41-60; components/organisms/ReviewSession.tsx:71 | `true: AnsweredName, false: AskedNames` and ``IDEA_BY_SHOWN[`${isIdeaShown(snapshot)}`]`` | PASS |
| A06 | 24 | A card missed then found in the same session moves its mission | review/review-machine.utils.ts:153; training/training-machine.utils.ts:146; coach/mission.core.ts:132-133 | `if (!isFirstAnswer && outcome === 'recalled') options.storeReturnFind(...)`, `if (cardOutcome === 'recalled') options.storeReturnFind(card.cardId)`, then `cardIds.add(cardId)` into the same `Set` as the recalled events, so a card counts once | PASS |
| A07 | 24 | The find is kept for the day and never enters the review log. Points, flame, ratings and scheduler do not change | coach/coach-day.core.ts:82; state/appState.ts:100-102 | `foundOnReturn` goes into `missionInput` only. `keepReturnFind` writes the settings record and appends no review event | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03, D03 (blocking): a coach that followed a retired look became Braise | `51cd90114` state/persistedState.utils.ts:34-50, with `'gives a device that followed %s its coach %s, on the board of La Veillée'` at state/persistedState.utils.test.ts:112. `expect(followed).toEqual(expected)` holds `fighter`, `crown` and `grenadine`, and the next line parses the record again after a write | PASS |
| R02 | A16, D21 (blocking): no shipped name card has an idea | `63e436188` changes behaviour 15 to what the screen does, one of the two fixes round 1 offered. components/organisms/ReviewSession.test.tsx:36 asserts the name, the moves and no `Idea` region. review/review-machine.utils.test.ts:638 asserts that an idea shows when there is one | PASS |
| R03 | A28, D35 (blocking): a find on the return moved no mission | `51cd90114`, see A06. routes/OpeningTrainerPage.return.test.tsx:80 goes from `0/8` to `1/8` with `listTodaysAnswers()` equal to `['missed']`, and line 98 ends a training mission at `8/8`. Red probe: emptying `storeReturnFind` in review/review-effects.setup.ts fails both | PASS |
| R04 | C03 (blocking): one mutant survived in training-view.core.ts | `51cd90114` training/training-view.core.test.ts:210, `'waits for the last square before it marks one'`. The file now scores 100 | PASS |
| R05 | D20 (blocking): no test showed a name card on the screen | `51cd90114` components/organisms/ReviewSession.test.tsx:36. Red probe: swapping the entries of `NAMES_BY_ANSWERED`, which round 1 did with every test green, now fails it | PASS |
| R06 | A13 (non-blocking): the notice of *Ajouter* hid the three moves | `51cd90114` components/organisms/OpenExplorer.tsx:161, 179, with OpenExplorer.test.tsx:80. Red probe: hiding the moves while the notice shows fails it | PASS |
| R07 | A21 (non-blocking): *Regarde le coup* told him to look | `51cd90114` i18n/fr.json:112, 151, `"À l'adversaire"`; i18n/en.json:112, 151, `"Opponent's move"`; ReviewSession.test.tsx:55 reads it on a move card and a trap card | PASS |
| R08 | B03 (non-blocking): `BoardStage` sized on `dvh` | `51cd90114` components/atoms/BoardStage.tsx:11, 18, `h-svh` and `100svh`. The only `dvh` left in the site is on `Modal`, a sheet, which standard 08 allows | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <26 changed .ts and .tsx files>` | exit 0, no output. `pnpm --filter @borso-app/borsouvertures run typecheck` exits 0 | PASS |
| B02 | No type assertion, no `any` | `grep -nP` over the same files | One hit, prose in a test title at training/training-machine.utils.test.ts:456 | PASS |
| B03 | Standards checklist | The fix read against the `reviewer` bullets | No finding. The new *Found on return* entry of `VOCABULARY.md` and the *Source credits* section of `DESIGN.md` match the code | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures exec vitest run --project core --changed ef37cb4e74c0a6aece00c988160954ad26378f88 --coverage --reporter=verbose` | 0, 47 files and 396 tests, among them ReviewSession, IdeaPanel and training-machine.utils | PASS |
| C02 | @borso-app/borsouvertures | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/borsouvertures | `scripts/mutate-changed.sh ef37cb4e74c0a6aece00c988160954ad26378f88 apps/borsouvertures` | 0. Score 100.00, 1053 killed, 0 survived | PASS |
| C04 | @borso-app/borsouvertures | Every `*.utils.ts` has a sibling test | A `find` over the workspace lists none without one | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 2. A coach that came with a retired look stays | `'gives a device that followed %s its coach %s, on the board of La Veillée'` at state/persistedState.utils.test.ts:112; `expect(followed).toEqual(expected)` at line 130 | PASS |
| D02 | 11. A text with a source offers its sheet even uncut | `'offers the whole idea and its credit when it has a source, even uncut'` at components/molecules/IdeaPanel.test.tsx:24; `expect(credit.getAttribute('href')).toBe(sourceUrl)` | PASS |
| D03 | 13. *Tous les coups* only when the book knows more than three | `'shows the first three moves, and plays one of the whole list, which closes'` in components/organisms/OpenExplorer.test.tsx; `queryByRole('button', { name: /^All moves/ })).toBeNull()` at line 77 | PASS |
| D04 | 13. The three moves stay beside the notice of *Ajouter* | `'keeps the three moves beside the notice of a line added, until the next move'` at OpenExplorer.test.tsx:80; `toHaveLength(3)` at line 88 | PASS |
| D05 | 15. Four names before the answer, then the name and the moves | `'shows the four names of a name card while he looks, then the name and the moves in their place'` at components/organisms/ReviewSession.test.tsx:36; `getByText('1. e4 e5 2. Nc3')`, and the group of names `toBeNull()` | PASS |
| D06 | 15. The idea when the deck wrote one | `'shows the idea of a move card once answered, and of another kind when it has one'`; `isIdeaShown({ ...answered, current: { ...NAME_CARD, idea: firstCard.idea } })` is `true` at review/review-machine.utils.test.ts:638 | PASS |
| D07 | 24. A find on the return moves the mission, in a review and in a training session | routes/OpeningTrainerPage.return.test.tsx:80 and 98; `toBe('Name the opening1/8')`, `toBe('Know the words8/8')` | PASS |
| D08 | 24. Each card once, and for that day only | `'adds the cards found on their return today, each card once'` at coach/mission.core.test.ts:222; `readDoneCount(TODAY)` is 2 and `readDoneCount(YESTERDAY)` is 1 | PASS |
| D09 | 24. The find never enters the review log, which the points, the flame, the ratings and the scheduler read | `'hands over a card found on its return, and stores no second answer'` at training/training-machine.utils.test.ts:130, `expect(storedEvents).toHaveLength(3)`; `'hands over a missed card once it is found on its return'` at review/review-machine.utils.test.ts:334 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none on the server | Does the fix write to a database or keep server state? | `git diff --stat` lists no file under `api/` or `domain/` | PASS |
| E02 | `keepReturnFind` → `update` (state/appState.ts:100-102) | Per-process state in the browser | Each window reads `borsouvertures.v1` once at load, and `update` writes its whole copy back. Failing case: two windows of the app are open, `word:a` is found on its return in the first, the move sound is switched on in the second, and the first is reloaded. `foundOnReturn` is then `null` and the mission loses that card. Probe with two instances of `appState.ts` over one `localStorage`: `expected null to deeply equal { day: '2026-12-22', …(1) }`. Non-blocking, because it takes two open windows and costs only that day's mission count, never a review event. The store worked this way before the branch, but it held only settings. Introduced: this branch for the finds, pre-existing for the store; Fix size: one file | FAIL (non-blocking) |

## Blocking findings

None.

## Non-blocking findings

- E02 — With two windows open, a setting changed in one erases the cards found on return that the other stored that day.

## Notes

- The explorer now shows *Explorer* as its title at the starting position, where it showed *Aucune ouverture nommée*. The spec does not name this text, so the spec is incomplete there.
- The probes ran in the validator's worktree and were removed or restored. `git status --short` was empty after them.

## Verdict: PASS
