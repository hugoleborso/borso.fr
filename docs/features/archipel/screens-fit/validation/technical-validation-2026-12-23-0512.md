# Technical validation — Every Archipel screen fits, with no unnecessary text

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (passed as `none`)
- Branch: claude/serene-ptolemy-trx06m
- Base: 2111f7c1349eb784c3d4e7d249734a3be4d8d4aa
- Run at: 2026-12-23T05:20:00+00:00
- Round: 1
- Reviewed: f8ada45b26cb86e93859202026b30f73f1054bb7
- Touched workspaces: @borso-app/archipel (site only)

This report reads only `git diff 2111f7c1...f8ada45b -- apps/archipel`. The rest passed the [earlier review](./technical-validation-2026-12-23-0405.md), so category A holds the claims this diff touches. 3 browser claims routed to /visual-validation; out of scope for this report: the dim over the bar, the seam above the bar, the width of a sheet on a desktop.

Paths are relative to `apps/archipel/site/src/components/`. "Probe" means the code was changed to break the claim, the named tests were run, and the file was restored. "Measured" means `LogLine` was rendered from this branch and from the base in Chromium at 375 x 667, with the app's own styles, in the padding of the « Journal » sheet (351 px for the list).

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Out of scope, cut names, and Goal | A name too long takes two lines and what happened stays whole, with no other scroll | molecules/LogLine.tsx:50 | `inline-flex shrink-0 items-center gap-1 whitespace-nowrap` now holds the whole name of up to 24 characters instead of 10 and « … ». Failing case: at 375 px, a roll gives « Maximilien Vandenberghen » +1 wood, +1 ore, +1 paper and +1 coin, as two cities in a Cities game do. The line measures 390 px in a list of 351, so the last gain is cut and the log scrolls sideways. Three kinds of +2 measure 367. Twenty-four « W » with one kind measure 427. The base measures 351 for the four-kind line | FAIL (blocking) |
| A02 | Same | The name of the player who acts wraps and is not cut | molecules/LogLine.tsx:34 | `isWhole ? undefined : isCompact ? 'truncate' : 'wrap-anywhere'`. Measured: the 24 « W » take two lines | PASS |
| A03 | Same | The reason of a refusal stays readable beside a whole name | molecules/LogLine.tsx:96 | `min-w-0 flex-1` inside the new `flex-wrap` has a basis of 0, so it never moves to its own line. Failing case: « Marie-Charlotte Beaumont » is refused with « Le Voleur amical protège ce joueur. ». The sentence gets 76 px and takes four lines, 92 px for the row, against two lines and 52 px on the base. Nothing is lost | FAIL (non-blocking) |
| A04 | 2, 4, 5, 10 | Each form or list opens in a sheet over the page | atoms/SheetPanel.tsx:14 | `<div className="fixed inset-0 z-30 flex flex-col justify-end" data-sheet>`, and atoms/ScreenView.tsx:36 `has-[[data-sheet]]:z-30` lifts the page above the bar, which is `z-20` | PASS |
| A05 | 12 | `SheetPanel` keeps its scroll area for a phone shorter than 667 px, with the reason on the line | atoms/SheetPanel.tsx:19 | `-- holds a phone shorter than 667 px, where a sheet that fits at 375 by 667 would lose its last button` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 11 changed `.tsx` files | exit 0 | PASS |
| B02 | No `any`, no type assertion | `grep -nP` on the same files | Only `import * as` and the word "as" in test titles | PASS |
| B03 | Types | `pnpm --filter @borso-app/archipel run typecheck` | exit 0 | PASS |
| B04 | Standards checklist: "a set of more than two visual variants goes through `cva` or a lookup record rather than a conditional expression" | Read in full | `isWhole ? undefined : isCompact ? 'truncate' : 'wrap-anywhere'` at molecules/LogLine.tsx:34; Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B05 | Standards checklist, the other bullets that apply to a site | Each changed source file read in full | No finding. `h-dvh` at organisms/BottomNavigation.tsx:22 is inside a `fixed` bar, where the rule allows it | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel exec vitest run --project core --changed 2111f7c1349eb784c3d4e7d249734a3be4d8d4aa --coverage --reporter=verbose --maxWorkers=2` | 0. 20 files, 188 tests. Ran: SheetPanel, GameSheets, LogSheet, GameDock, HomeScreen, GroupsScreen, shared-surfaces | PASS |
| C02 | @borso-app/archipel | `test:e2e` | not run: no `api/` or `domain/` file changed | PASS |
| C03 | @borso-app/archipel | `scripts/mutate-changed.sh` | not run: no `.core`, `.utils` or `.adapter` file changed | PASS |
| C04 | @borso-app/archipel | Each `*.utils.ts` has a sibling test | none missing (`find`) | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A line of the log writes the whole name | `it('writes the whole name of a player on a line of the log')` at organisms/GameSheets.test.tsx:123; `expect(document.querySelector('[role=dialog] li')?.textContent).toContain(name)`. Probe: name shortened, 1 of 31 red | PASS |
| D02 | What a player gains stays whole beside a whole name | none. organisms/GameDock.test.tsx:239 covers the compact bar, which still shortens the name. No test gives a gain to the full log. This is the gap that let A01 through, and its fix needs the test | FAIL (blocking) |
| D03 | A sheet covers the whole screen, the bar included | `it('covers the whole screen, so the bottom bar dims and cannot be pressed under it')` at atoms/SheetPanel.test.tsx:91; `expect(main.matches(':has([data-sheet])')).toBe(true)`. Probe: `absolute` put back, 2 of 18 red | PASS |
| D04 | One paper runs under the bar | `it('is drawn at the height of the screen and cut to the bar, so no seam runs above it')` at shared-surfaces.test.tsx:236; `arrayContaining(['bg-paper', 'absolute', 'bottom-0', 'h-dvh'])`. Probe: 1 of 14 red | PASS |
| D05 | A sheet of the game keeps the width of the game on a desktop | none. Probe: `[--sheet-width:var(--container-lg)]` removed from organisms/GameScreen.tsx:149, 60 of 60 stay green, and the sheet would be 448 px wide under a board of 512. The spec does not name this width | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in this diff | Does it write to a database or keep shared state? | `git diff --stat` on `apps/archipel/api` and `apps/archipel/domain` prints nothing, and the changed site files add no state | PASS |

## Blocking findings

- A01 — In « Journal » at 375 px, a long name pushes the gains out of the line, and the log scrolls sideways.
- D02 — No test gives a gain to a player with a long name in the full log.

## Non-blocking findings

- A03 — The reason of a refusal is squeezed to 76 px beside a long name.
- B04 — Three class variants in a nested conditional.
- D05 — No test holds the width of a sheet of the game.

## Notes

- The spec is incomplete. Its list of screens where a name wraps names the log of the replay, not « Journal », which this diff changes too. It says nothing of the sheet covering the bar, the paper under the bar or the width of a sheet on a desktop.
- The four-kind gain was rendered from hand-written parts, not from a played game. `listHarvest` in `domain/rules/production.core.ts:64` groups every card a seat gets from one roll, commodities included.

## Verdict: FAIL
