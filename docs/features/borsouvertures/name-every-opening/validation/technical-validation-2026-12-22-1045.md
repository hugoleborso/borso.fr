# Technical validation — Name every opening of a played game

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/lessons-from-pr-552
- Base: 728c2879e833d97b586b0153c71afb7b920b7366
- Run at: 2026-12-22T10:50:00+00:00
- Round: 1
- Reviewed: a22d7ede8a8248993a2d00e4ba95138880530754
- Touched workspaces: @borso-app/borsouvertures

The base is the SHA the 10:35 report reviewed, so this diff holds only the rewrite of behaviour 7 and its code. Category A walks behaviour 7. Behaviours 1 to 6 have no changed line here and were not walked again in A. Category D lists those whose tests were run again on this HEAD. Behaviours 2, 5 and 6 (separate download) rest on the two earlier technical reports and the 10:35 visual report.

4 use cases routed to /visual-validation; out of scope for this report. They are the opening on one line, the full name on as many lines as it needs, the board and arrows that do not move, and the one-line name on the list.

Paths under `site/` are relative to `apps/borsouvertures/`. "Probed" means a temporary edit run in this worktree and restored afterwards.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 7 | The page of a game shows the opening above the board | site/src/components/molecules/GameHeader.tsx:34-36 | `<p className="text-sm leading-5 truncate">` `{opening.openingName ?? t('games.row.no-opening')}`. `ShownGame` renders `GameHeader` before `BoardView` | PASS |
| A02 | Behaviour 7 | The opening is on one line | site/src/components/molecules/GameHeader.tsx:34 | `truncate` is back on the line. Probed over the whole index: the longest opening name is 33 characters, "Blumenfeld Countergambit Accepted". The drawn result is routed | PASS |
| A03 | Behaviour 7 | The full name with its variation is under the move arrows | site/src/components/organisms/GamePage.tsx:210 | `<GameVariation game={game} />`, the next sibling of `<GameStepper … />` | PASS |
| A04 | Behaviour 7 | On as many lines as it needs | site/src/components/atoms/GameVariation.tsx:13 | `<p className="font-bold leading-snug">{variationName}</p>`, with no `truncate`. The drawn result is routed | PASS |
| A05 | Behaviour 7 | Only when it says more than the opening | site/src/games/game-opening.core.ts:23 | `variationName: name === openingName ? null : name`. Probed over the 3,832 named positions: 196 have equal names, and in every other one the full name starts with the opening's name, so it always says more | PASS |
| A06 | Behaviour 7 | A long name never moves the board or the arrows | site/src/components/organisms/GamePage.tsx:182-210 | The only name of variable height is rendered after both, and the header's three lines each carry `truncate`. The drawn result is routed | PASS |
| A07 | Behaviour 7 | The list keeps one line per name, cut with an ellipsis | site/src/components/molecules/GameRow.tsx:55-56 | `<span className="text-sm leading-5 truncate">` `{opening.name ?? t('games.row.no-opening')}`, unchanged, and `name` still holds the full name | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 6 changed `.ts` and `.tsx` files | exit 0, no output | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nP` on the same files | no match | PASS |
| B03 | Typecheck | `pnpm --filter @borso-app/borsouvertures run typecheck` | exit 0 | PASS |
| B04 | Standards checklist | The 4 changed source files read in full against the `reviewer` bullets | No finding under a bullet. Two questions no bullet covers are in Notes | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures exec vitest run --project core --changed 728c2879e833d97b586b0153c71afb7b920b7366 --coverage --reporter=verbose`: 16 files, 66 tests. It names `GamePage.test.tsx` and `game-opening.core.test.ts`. Coverage of `game-opening.core.ts` is 100 % on all four measures | 0 | PASS |
| C02 | @borso-app/borsouvertures | e2e: not run: no api/ or domain/ file changed | n/a | PASS |
| C03 | @borso-app/borsouvertures | `scripts/mutate-changed.sh 728c2879e833d97b586b0153c71afb7b920b7366 apps/borsouvertures`: 12 mutants, 12 killed | 0 | PASS |
| C04 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures exec vitest run --project core site/src/openings-lookup site/src/games/game-openings.setup.test.ts --reporter=verbose`: 4 files, 48 tests, for the unchanged behaviours in D | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 7. The opening is above, the full name under the arrows | `names the opening above the board, and its whole variation under the arrows` at site/src/components/organisms/GamePage.test.tsx:126. `expect(opening.compareDocumentPosition(arrow)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)` and the reverse for the variation. Probed with `GameVariation` moved above the arrows: this test fails, "expected 2 to be 4". It compares with the arrows, not with the board, see Notes | PASS |
| D02 | 7. The full name shows only when it says more than the opening | `writes the name once when the game follows no variation` at GamePage.test.tsx:135, `expect(screen.getAllByText('Grünfeld Defense')).toHaveLength(1)`. Also `names no variation when the game only reached the opening` at site/src/games/game-opening.core.test.ts:44, `expect(opening.variationName).toBeNull()` | PASS |
| D03 | 1. The Grünfeld and the Slav are named | `names the game %s a %s` at site/src/openings-lookup/opening-lookup.core.test.ts:117, `expect(findOpeningOfMoves(listMoves(moves), wholeIndex)?.openingName).toBe(openingName)` | PASS |
| D04 | 3. A position one of the 20 openings names keeps that name | `leaves every name the trained openings give`, same file, `expect(renamed).toEqual([])` | PASS |
| D05 | 4. Every first move has a name | `names a game from any first move`, same file, `expect(unnamed).toEqual([])` | PASS |
| D06 | 6. A failed load keeps the trained names and reaches Sentry | `still names the trained openings when the other names cannot load, and reports it` at site/src/games/game-openings.setup.test.ts, `expect(openingByPositionKey.size).toBe(2313)` and `expect(reportTaggedError).toHaveBeenCalledExactlyOnceWith(…)` | PASS |
| D07 | Edge: a game that leaves every known line keeps its last name | `keeps the last name when the next move leaves the book`, opening-lookup.core.test.ts, asserts `lineName: 'Italian Game'` and `ply: 5` | PASS |
| D08 | Edge: another order of moves gets the same name | `names a position two openings share the same way in every order of moves`, same file, `expect(findOpeningOfMoves(listMoves('c4 c6 d4 d5'), wholeIndex)).toEqual(slav)` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or add server state? | `git diff --stat` lists no `*.service.ts`, `*.repository.ts`, `*.controller.ts` or `api/` file, and the changed source adds no module-level variable | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- The 10:35 visual report ends on FAIL for its row D2, the arrows under the Analyse button at 375 x 667. This diff removes the cause it names, but no committed report holds a check made after the fix. Has the page been measured again at that size?
- D01 would still pass if the header moved between the board and the arrows. Should it compare with the board too, as its title says?
- `variationName` holds the full name, "Grünfeld Defense: Exchange Variation", while `VOCABULARY.md` defines a variation as the group inside an opening. Would a name that says "full name" read truer?
- `GameVariation` takes a `PlayedGame` and reads the opening index, and sits in `atoms/`. Standard 05 says an atom "knows nothing about the domain", and also that a component importing no component is an atom. The two sentences disagree here. Would passing it the text settle it?
- A King's Gambit Accepted game reads "King's Gambit" above the board and "King's Gambit Accepted" under the arrows, because the trained King's Gambit groups both. That grouping predates this diff. The spec's edge case says "Accepted" and "Declined" stay openings of their own. Does it mean the untrained openings only?
- This is the third technical report on the branch, after 10:25 and 10:35.

## Verdict: PASS
