# Technical validation — Name every opening of a played game

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/lessons-from-pr-552
- Base: a22d7ede8a8248993a2d00e4ba95138880530754
- Run at: 2026-12-22T10:58:00+00:00
- Round: 1
- Reviewed: 10730fbb7b932667caee78f6bf57963caa541a03
- Touched workspaces: @borso-app/borsouvertures

The base is the SHA the 10:45 report reviewed, so the diff is one commit. It renames `GameVariation` to `GameFullName` and `variationName` to `fullName`, tightens two gaps of the game page on a phone, and hides `ActionBar` when it holds nothing. Category A walks behaviour 7, the only one with a changed line, and the build half of behaviours 5 and 6. The code of behaviours 1 to 4 is unchanged since the earlier technical reports and is not walked again in A. Their tests were run again on this HEAD and are in D.

6 use cases routed to /visual-validation; out of scope for this report. They are the opening on one line, the full name on as many lines as it needs, the board and arrows that do not move, the one-line name on the list, naming with no network, and the moment the names file is requested.

Paths under `site/` are relative to `apps/borsouvertures/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 7 | The page of a game shows the opening on one line above the board | site/src/components/molecules/GameHeader.tsx:34-36 | `<p className="text-sm leading-5 truncate">` `{opening.openingName ?? t('games.row.no-opening')}`, unchanged, in the `GameHeader` that `ShownGame` renders before `BoardView` | PASS |
| A02 | Behaviour 7 | The full name with its variation is under the move arrows | site/src/components/organisms/GamePage.tsx:210 | `<GameFullName game={game} />`, the next sibling of `<GameStepper … />` | PASS |
| A03 | Behaviour 7 | On as many lines as it needs | site/src/components/atoms/GameFullName.tsx:13 | `<p className="font-bold leading-snug">{fullName}</p>`, with no `truncate`. The drawn result is routed | PASS |
| A04 | Behaviour 7 | Only when it says more than the opening | site/src/games/game-opening.core.ts:23 | `fullName: name === openingName ? null : name` | PASS |
| A05 | Behaviour 7 | A long name never moves the board or the arrows | site/src/components/organisms/GamePage.tsx:185-210 | The name of variable height is still rendered after both. The changed gap, `gap-1 roomy:gap-2` at line 183, does not depend on the name. The drawn result is routed | PASS |
| A06 | Behaviour 7 | The list keeps one line per name, cut with an ellipsis | site/src/components/molecules/GameRow.tsx:55-56 | `<span className="text-sm leading-5 truncate">` `{opening.name ?? t('games.row.no-opening')}`, unchanged | PASS |
| A07 | Behaviours 5 and 6 | The names are a separate download and part of the installed app | site/src/games/game-openings.setup.ts:10 | `await import('@/openings/untrained-openings.json')`. `pnpm run build` exits 0 and emits `untrained-openings-BURLC3Xb.js`, 22.89 kB compressed, which `dist/sw.js` lists | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 5 changed `.ts` and `.tsx` files | exit 0, no output | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nP` on the same files | no match | PASS |
| B03 | Typecheck | `pnpm --filter @borso-app/borsouvertures run typecheck` | exit 0. No `GameVariation` is left in the application, and the only `variationName` left is the explorer's own | PASS |
| B04 | Standards checklist | The 4 changed source files read in full against the `reviewer` bullets | No finding under a bullet. The 375 px check was not made in a browser here, see Notes | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures exec vitest run --project core --changed a22d7ede8a8248993a2d00e4ba95138880530754 --coverage --reporter=verbose`: 16 files, 66 tests. It names `GamePage.test.tsx` and `game-opening.core.test.ts`. Coverage of `game-opening.core.ts` is 100 % on all four measures | 0 | PASS |
| C02 | @borso-app/borsouvertures | e2e: not run: no api/ or domain/ file changed | n/a | PASS |
| C03 | @borso-app/borsouvertures | `scripts/mutate-changed.sh a22d7ede8a8248993a2d00e4ba95138880530754 apps/borsouvertures`: 12 mutants, 12 killed | 0 | PASS |
| C04 | @borso-app/borsouvertures | `vitest run --project core` on `site/src/openings-lookup` and `game-openings.setup.test.ts` (4 files, 48 tests), then on the opening progress and coach day tests (3 files, 19 tests), for the unchanged behaviours in D | 0 | PASS |
| C05 | @borso-app/borsouvertures | No `*.utils.ts` is in the diff | n/a | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. The Grünfeld and the Slav are named | `names the game %s a %s` at site/src/openings-lookup/opening-lookup.core.test.ts:126, `expect(findOpeningOfMoves(listMoves(moves), wholeIndex)?.openingName).toBe(openingName)` | PASS |
| D02 | 2. One row per opening, with its own rating | `puts the most played first, then the most trained` at site/src/ratings/opening-progress.core.test.ts:57 asserts one `[openingId, openingName, games, answers]` entry per row | PASS |
| D03 | 2. The coach's advice reads the same names | `names the opening that does worse in the games than in training` at site/src/coach/coach-day.core.test.ts:136, `expect(gap).toEqual({ verdict: 'training-ahead', openingName: 'French Defense', gap: 267 })`. That the map is the one Progress reads is structural, shown in the 10:25 report, D06 | PASS |
| D04 | 3. A position one of the 20 openings names keeps that name | `leaves every name the trained openings give` at opening-lookup.core.test.ts:135, `expect(renamed).toEqual([])` | PASS |
| D05 | 4. Every first move has a name | `names a game from any first move` at opening-lookup.core.test.ts:144, `expect(unnamed).toEqual([])` | PASS |
| D06 | 6. A failed load keeps the trained names and reaches Sentry | `still names the trained openings when the other names cannot load, and reports it` at site/src/games/game-openings.setup.test.ts, `expect(openingByPositionKey.size).toBe(2313)` and `expect(reportTaggedError).toHaveBeenCalledExactlyOnceWith(…)` | PASS |
| D07 | 7. The opening is above, the full name under the arrows | `names the opening above the board, and its whole variation under the arrows` at site/src/components/organisms/GamePage.test.tsx, `expect(opening.compareDocumentPosition(arrow)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)` and `expect(arrow.compareDocumentPosition(variation)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)`. That the opening is above the board itself is **structural:** `<GameHeader … />` precedes `<BoardView` at GamePage.tsx:186-189 | PASS |
| D08 | 7. The full name shows only when it says more than the opening | `writes the name once when the game follows no variation`, same file, `expect(screen.getAllByText('Grünfeld Defense')).toHaveLength(1)`. Also `names no variation when the game only reached the opening` at site/src/games/game-opening.core.test.ts:44, `expect(opening.fullName).toBeNull()` | PASS |
| D09 | Edge: a game that leaves every known line keeps its last name | `keeps the last name when the next move leaves the book` at opening-lookup.core.test.ts:43 asserts `lineName: 'Italian Game'` and `ply: 5` | PASS |
| D10 | Edge: another order of moves gets the same name | `names a position two openings share the same way in every order of moves` at opening-lookup.core.test.ts:129, `expect(findOpeningOfMoves(listMoves('c4 c6 d4 d5'), wholeIndex)).toEqual(slav)` | PASS |
| D11 | Edge: "Accepted" and "Declined" stay openings of their own | `gives each of the 139 openings its own id` at opening-lookup.core.test.ts:152, `expect(ids).toHaveLength(139)`, which fails if one is folded into its parent | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or add state? | `git diff --stat` lists no `*.service.ts`, `*.repository.ts`, `*.controller.ts` or `api/` file, and the changed source adds no module-level variable | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- **The two visual failures of 10:45 still need a check on the screen.** Its rows D3 and D4 end on FAIL, and no committed report holds a check made after this fix. Reading the code, both causes are addressed.
  - D3: the page has two gaps above the arrows, each going from 8 to 4 px. The arrows' bottom edge should move from 549.5 to 541.5, and the bar starts at 543. That leaves 1.5 px (inferred from the 10:45 measures, not measured). Is it so in the browser?
  - D4: `EmptySlot` returns `null`, so the bar has no child. In the built CSS `.empty\:hidden:empty{display:none}` comes after `.flex{display:flex}` and wins. Is the strip gone?
- **The spec names neither change.** It says nothing of the button bar covering the arrows at 375 x 667, nor of the empty bar. The commit message says both. The spec is incomplete here. Should behaviour 7 say the arrows stay free of the bar?
- `GameOpening` now has `name`, the full name always, and `fullName`, the same text or `null` when it equals the opening. Can a reader tell the two apart from their names?
- `GameFullName` carries `// @FollowsBlueprint atom-null-render`, whose text describes a component that returns `null` and declares that type. This one renders a paragraph most of the time. Is it the blueprint that fits? The marker predates this diff.
- The screenshot links of the 10:45 visual report's passing rows hold a literal `pr-<n>`, so they open nothing. Will they be filled in once the pull request exists?
- This is the fourth technical report on the branch, after 10:25, 10:35 and 10:45. The definition allows two rounds. Each later one was started as a round 1 on a new base.

## Verdict: PASS
