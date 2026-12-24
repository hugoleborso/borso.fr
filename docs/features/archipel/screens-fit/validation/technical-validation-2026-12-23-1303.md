# Technical validation — Every Archipel screen fits, with no unnecessary text

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (passed as `none`)
- Branch: claude/serene-ptolemy-trx06m
- Base: c1cbc8c1d98470baa1f51973e13ec72691d45dc5
- Run at: 2026-12-23T13:05:20+00:00
- Round: 2
- Reviewed: 5f65d67a33424162e443727e2ce837857ad48ab0
- Touched workspaces: @borso-app/archipel (site only)

No blocking defect was found. D04 of [the previous report](./technical-validation-2026-12-23-1243.md) is closed. One new finding, D03 below, does not block.

The scope is `dc73f297797ea86eaf3e9845ecd7241a9b634c43..HEAD` under `apps/archipel/site`, and the spec. It holds two source files, `CounterTerms.tsx` and `GameBottomRow.test.tsx`, and one new sentence of the spec. 1 use case routed to /visual-validation; out of scope for this report: "an answer never passes four lines of cards", which depends on the width of an answer.

Paths are relative to `apps/archipel/site/src/components/`. "Probe" means the line was changed, `GameBottomRow.test.tsx` was run, and the file was restored.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Out of scope, answers | "what one receives comes first, after a green arrow" | molecules/CounterTerms.tsx:13, :19 and :20 stacked, :31 and :32 side by side | `concept="action.take-cards" … className="text-yes shrink-0"`, then `{taken}` before `<MiniCards cards={counter.receive} …/>` in both branches | PASS |
| A02 | Out of scope, answers | "and what one gives second, after a red one" | molecules/CounterTerms.tsx:14, :23 and :24 stacked, :33 and :34 side by side | `concept="action.give-cards" … className="text-no shrink-0"`, then `{given}` before `<MiniCards cards={counter.give} …/>` in both branches | PASS |
| A03 | Out of scope, answers | "An answer reads like one's own offer" | molecules/TermsLine.tsx:21 to :26 | The own offer draws `action.take-cards` in `text-yes` with `terms.receive`, then `action.give-cards` in `text-no` with `terms.give`. Same icons, colours and order | PASS |
| A04 | Out of scope, answers | "Gives" and "receives" are those of the player who reads the answer | `apps/archipel/domain/rules/trade.core.ts:211` to :213 | `moveCardsBetweenSeats(state, seat, partner, agreed.give)`: concluding moves `give` from the reader to the partner, and `receive` the other way | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | D04, no test holds the order of the stacked sides | `30b504290` added the assertion, and `5f65d67a3` turned it to the new order: `expect(sides.map((side) => side.querySelectorAll('[data-card]').length)).toEqual([1, kinds])` at organisms/GameBottomRow.test.tsx:248. Probe: `counter.give` and `counter.receive` swapped in the stacked branch alone turns the case of 5 kinds red | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 2 changed files | exit 0 | PASS |
| B02 | No `any`, no type assertion | `grep -nP '\bany\b\|\bas\b'` on the same files | Only `as const`, and the word "as" in a test title | PASS |
| B03 | Types | `pnpm --filter @borso-app/archipel run typecheck` | exit 0 | PASS |
| B04 | Standards checklist, the bullets that apply to a site | CounterTerms read in full | No finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed dc73f297797ea86eaf3e9845ecd7241a9b634c43 --coverage --reporter=verbose --maxWorkers=1` | 0. 5 files, 67 tests: GameBottomRow, GameScreen, NotFoundScreen, board-work, GamePage. The coverage table is empty, because no file under the coverage gate changed | PASS |
| C02 | @borso-app/archipel | `test:e2e` | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/archipel | `scripts/mutate-changed.sh` | not run: no `.core`, `.utils` or `.adapter` file changed since the reviewed SHA | PASS |
| C04 | @borso-app/archipel | Each `*.utils.ts` has a sibling test | none missing (`find`) | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Side by side, what one receives comes before what one gives | `it.each(…)('reads in %s what a counter-offer gives and takes before concluding it')` at organisms/GameBottomRow.test.tsx:206; `).toEqual([['ore'], ['wool', 'cloth']])` at :222. Probe: the sides swapped in this branch turns 3 tests red | PASS |
| D02 | Stacked, what one receives is above what one gives | `it.each(…)('with %i kinds on one side of a counter-offer, %s')` at organisms/GameBottomRow.test.tsx:232; `.toEqual([1, kinds])` at :248. Probe in R01 | PASS |
| D03 | The green arrow goes with what one receives, the red one with what one gives | none. Failing case: `{taken}` and `{given}` swapped, in either branch or both, puts the red outgoing arrow before the cards the player receives, and `text-yes` and `text-no` swapped gives the wrong colours. The 19 tests of GameBottomRow stay green on an arrow swap in both branches, on one in the side by side branch alone, and on a colour swap (three probes). The code is right today. `GameIcon` writes `data-icon`, so the existing test can read the order of icons and cards. Introduced: this branch. Fix size: one assertion per branch | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in the reviewed files | Does it write to a database or keep shared state? | `git diff dc73f2977..HEAD --stat` lists no service, repository or controller. The only code file is `CounterTerms.tsx`, a component with no state and no module-level variable | PASS |

## Blocking findings

None.

## Non-blocking findings

- D03 — No test holds which arrow, and which colour, goes with which side of an answer.

## Notes

- Not measured here: each line of a stacked answer now starts with an arrow of 12 px, where only the first line carried an icon of 14 px before. Does an answer still stay within four lines at 375 px? Row D18 of the visual report 1243 measured the drawing before this change.

## Verdict: PASS
