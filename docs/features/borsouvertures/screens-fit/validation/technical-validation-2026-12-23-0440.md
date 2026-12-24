# Technical validation — Every Borsouvertures screen fits, and says less

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, by design
- Branch: claude/serene-ptolemy-trx06m
- Base: 8311f3d8198ae730d1bfd69b508bb55fe5cd9e10
- Run at: 2026-12-23T04:45:00+00:00
- Round: 2
- Reviewed: 87036bd76698db0b8043ac468d864c34342f53fd
- Touched workspaces: @borso-app/borsouvertures (site only)

Continues [`technical-validation-2026-12-23-0300.md`](technical-validation-2026-12-23-0300.md). This round reads `git diff 8311f3d81..HEAD -- apps/borsouvertures`: 24 files, from commits `623cd3236`, `23dc7795c` and `87036bd76`. Rows A and D cover only the claims these files touch. 5 use cases touched by the fix are routed to /visual-validation; out of scope for this report. They need a fresh pass, because the visual report of 03:30 was run before `87036bd76`. Paths are relative to `apps/borsouvertures/site/src/` unless they start with `apps/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 1 | *All openings* is still the first row, with its figures and caption | components/organisms/ProgressOpenings.tsx, `AllOpeningsRow` | `<div className="col-start-1 row-start-2"><Caption /></div>` inside the grid of figures | PASS |
| A02 | 1 | With no game, the first row holds the invitation | components/organisms/ProgressOpenings.tsx | ``INVITATION_BY_NEED[`${!hasGames && !isNothingFound}`]`` | PASS |
| A03 | 1 | *Show all* stays at the end of the list | components/organisms/ProgressOpenings.tsx | `{canShowMore ? ( <div className="grid pt-3"> <Button` after the `Card` | PASS |
| A04 | 5 | *Today* holds the counts, *Start*, the short line and the new cards per day | components/organisms/DeckDailyReview.tsx | `<DailyCounts …/>`, `NothingLeftSlot` and the *Start* button, now in a plain `div` | PASS |
| A05 | 6 | The lines are one list | components/organisms/DeckPage.tsx | `<ul className="flex flex-col">` with one `<li key={line.name}>` per line | PASS |
| A06 | 7 | *Pieces* holds the pieces, and each control keeps its name | components/molecules/PiecePicker.tsx | `label={t(offered.nameKey)}` on each of the options | PASS |
| A07 | 15 | *Done* and *Again* stay at the bottom of both tabs once a card is missed | components/molecules/TrainingSummary.tsx, components/atoms/ActionBar.tsx | `ACTIONS_PLACE_BY_MISSED … = { true: 'held', false: 'inline' }`; the `held` look has no `roomy:static` | PASS |
| A08 | 15 | With nothing missed, the screen stays as it is | components/atoms/ActionBar.tsx | The `inline` look joins the same classes as before the change | PASS |
| A09 | 17 | `DESIGN.md` follows the change | apps/borsouvertures/DESIGN.md:39 | "The summary of a training with a missed card holds it at the bottom at every width" | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | D03 | `623cd3236` components/organisms/ProgressOpenings.test.tsx:46. Red probe: with `canShowMore` forced to `false`, that test fails | PASS |
| R02 | B05 | `623cd3236` i18n/fr.json:771 `"site": "Site d'où importer"` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the changed `.ts` and `.tsx` files | exit 0, nothing printed | PASS |
| B02 | No `any`, no assertion beyond `as const` and `as unknown` | `grep -nP` on `components/` and `routes/` | no match | PASS |
| B03 | Types | `pnpm --filter @borso-app/borsouvertures run typecheck` | exit 0 | PASS |
| B04 | Standards checklist, every `reviewer` bullet | The changes to each source file read against the bullets. `ActionBar` compared with `atom-lookup-variants` | `LOOK_BY_PLACE: Record<ActionBarPlace, ActionBarLook>` is a lookup record. No finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures exec vitest run --project core --changed 8311f3d8198ae730d1bfd69b508bb55fe5cd9e10 --coverage --reporter=verbose --maxWorkers=2` | 0 | PASS, 38 files and 226 tests, with `ProgressOpenings`, `DeckRow`, `GameList`, `GamesScreen`, `TrainingSummary`, `TopBar` and the `OpeningTrainerPage.*` tests |
| C02 | @borso-app/borsouvertures | e2e | - | not run: no api/ or domain/ file changed |
| C03 | @borso-app/borsouvertures | `scripts/mutate-changed.sh 8311f3d8198ae730d1bfd69b508bb55fe5cd9e10 apps/borsouvertures` | 0 | PASS, no gated file changed, so nothing ran |
| C04 | @borso-app/borsouvertures | Each `*.utils.ts` has a sibling test (`find`) | 0 missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. *Show all* at the end, and the whole list on demand | "shows five openings, all of them on demand, and says when a search finds none" at components/organisms/ProgressOpenings.test.tsx:46; line 52 `getByRole('button', { name: … })`, then `toHaveLength(FIRST_MOVES.length)` | PASS |
| D02 | 1. The caption stands with the three figures | "writes the caption beside the figures…" at ProgressOpenings.test.tsx:63; `expect(figures?.textContent).toContain('Last 20 games')` | PASS |
| D03 | 1. With no game, the first row holds the invitation | "gives the place of the invitation to the answer…" at ProgressOpenings.test.tsx:72; `getByRole('button', { name: 'Add my games' })` | PASS |
| D04 | 1. Only the list scrolls, a search without a result included | routed to /visual-validation | routed |
| D05 | 5. *Today* holds its controls alone | "opens the decks on the daily review, alone…" in routes/OpeningTrainerPage.test.tsx; `within(today).queryByRole('heading')).toBeNull()` | PASS |
| D06 | 5. *Today* fits, with or without a band | routed to /visual-validation | routed |
| D07 | 6. The lines are one list | routes/OpeningTrainerPage.test.tsx, `lines.getAllByRole('listitem')).toHaveLength(lines.getAllByRole('button').length)` | PASS |
| D08 | 7. *Pieces* holds the six sets, alone | components/organisms/TopBar.test.tsx, `pieces.getAllByRole('radio')).toHaveLength(6)` | PASS |
| D09 | 7. *Pieces* does not scroll | routed to /visual-validation | routed |
| D10 | 15. The actions hold one place on both tabs | "holds its actions in one place at every width, whichever tab is shown" in components/molecules/TrainingSummary.test.tsx; `expect(readActionBarClass()).toBe(barOfTheResult)` | PASS |
| D11 | 15. The held bar covers no missed card, at both sizes | routed to /visual-validation | routed |
| D12 | 16. The Games list draws well, its last row and a long name included | routed to /visual-validation | routed |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep state? | `git diff 8311f3d81..HEAD --stat -- apps/borsouvertures` lists `site/src` files and `DESIGN.md` only, and adds no module-level `let`, `Map` or `Set` | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- The spec is incomplete on what `87036bd76` changes on screen: the headings *Today*, *Lines* and *Pieces* go, « 0 new » no longer shows in the deck counts, « nouvelle » agrees in number, a long opponent name is cut before the rating, and the last deck and the last game lose their line. Each has a test. Should the spec name them?

## Verdict: PASS
