# Technical validation — Every screen of Mois des darons fits

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (passed as `none`)
- Branch: claude/mois-des-darons-screens-fit
- Base: 637260f75a06defe97bb0da0508d4470c2a2a2b0
- Run at: 2026-12-24T07:14:39Z
- Round: 2
- Previous report: [`technical-validation-2026-12-24-0610.md`](technical-validation-2026-12-24-0610.md), round 1, FAIL
- Reviewed: 98ee1eac735ef91265be17f231468d4644792795
- Touched workspaces: @borso-app/mois-des-darons (site only)

This round reads `0c99df6e6..98ee1eac7`, one commit and no merge. The brief named two branches to reset onto and says the second is the one to review, so this report reads that one. 3 use cases routed to `/visual-validation`; out of scope for this report.

Paths are relative to `apps/mois-des-darons/site/src/`. "Probe" is a Chromium run of this branch's site, API and seeded local database, with an iPhone user agent, touch and reduced motion, at 375x540 and 375x667, with and without the install invitation. "Red" means the named test failed when the rule was broken in the source, which was then restored.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 14 | Nothing scrolls but the marked lists: the sheet of a task under vote, for a member | components/molecules/LongText.tsx:15-19 | `'by-height': 'inset-y-0'`. Probe as `Pantoufle` with 500 characters: the sheet holds 120 px in 120 at 540 and 153 in 153 at 667. The visual report of 06:10 measured 140 in 135 | PASS |
| A02 | 14 | The other task sheets with a long text do not scroll either | components/molecules/LongText.tsx:18 | `'beside-a-choice': '-top-1.5 -bottom-4 pb-2.5'` still reaches 16 px under the text. Probe as an admin: to vote, voted and adopted, limit choices open and closed, in December and January. No sheet scrolls. Something always follows the text there, because `if (pointsVoted.length === 0) return { kind: 'discarded', ...}` (apps/mois-des-darons/domain/task-status.core.ts:24) leaves no adopted task without a vote to show | PASS |
| A03 | 14 | Every button stays reachable at 44 px | components/molecules/LongText.tsx:16-18 | Probe: `Tout lire` is 48 px high in a task sheet, 44 beside the limit choices and 51 in `Fil`. `Redéclarer` is tappable on its whole 48 px, 12 px under `Tout lire` | PASS |
| A04 | 14 | Nothing visible at 375x667 disappears: the title `Palmarès` | components/organisms/OwnScore.tsx:30 | `pt-[calc(var(--shell-shortage)*0.016)]`. Probe on 3 February at 540 with the invitation: the ink of `È` starts 2.3 px from the top by font metrics, and the screenshot shows the accent whole | PASS |
| A05 | 14, amended | "Decoration, spacing and the size of the titles shrink together with the room that is left" | styles/tokens.css:119-120, 142, 144 | `--form-gap: calc(1rem - var(--window-shortage) * 0.06)` and `--long-title-size: calc(1.25rem - var(--window-shortage) * 0.03)`. Decoration, gaps and titles are all computed from the same two shortages. The reason the commit gives for the amendment holds | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A04, the word `objectif` spills out of the badge of a missing goal | `98ee1eac7` components/organisms/GoalStarburst.tsx:57, `size-[min(2.75rem,var(--burst-size)*0.38)]`. Probe as `Pantoufle` at 540 with the invitation: on the four views of `Classement` the label spans 16.5 to 35.6 px in a badge of 8 to 66, and on the countdown 154.4 to 173.5 in 145.8 to 203.8. It is also inside on `Moi`. The screenshot shows the word whole. At 667 the `+` has its old place in the badge | PASS |
| R02 | D09, no test holds the large button at 44 px | `98ee1eac7` small-window.test.tsx:260-262, `measureClassLength(screen.getByRole('button', { name: 'Valider' }), 'min-h', SAFARI)`. Red with `*0.2` for `*0.1` in components/atoms/Button.tsx | PASS |
| R03 | D16, no test holds the smaller name beside a score of five digits | `98ee1eac7` components/organisms/OwnPoster.test.tsx:36, `expect(measureNameBeside(12_345)).toBeLessThan(measureNameBeside(9_999))`. Red with `lettersBeside` always 0 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <6 changed .ts/.tsx files>` | exit 0, no output | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)'` over the same files | no match | PASS |
| B03 | Standards checklist, every `reviewer` bullet | The three changed source files read in full | No finding. No visible text, boolean prop, `VOCABULARY.md` or `INVARIANTS.md` changed | PASS |
| B04 | Types | `pnpm --filter @borso-app/mois-des-darons run typecheck` | exit 0 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed 0c99df6e6067481191174791f04bb77efb2ed069 --coverage --reporter=verbose` | 0. 8 files, 65 tests, among them `small-window.test.tsx`, `LongText.test.tsx` and `OwnPoster.test.tsx` | PASS |
| C02 | @borso-app/mois-des-darons | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/mois-des-darons | `scripts/mutate-changed.sh` | not run: this round changed no `.core`, `.utils` or `.adapter` module, nor a test of one | PASS |
| C04 | @borso-app/mois-des-darons | Every `*.utils.ts` has its `*.utils.test.ts` | 0 missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 14. The badge of a missing goal holds its label and its sign | `keeps the label and the sign of a missing goal inside the badge`, small-window.test.tsx:265; `expect(content).toBeLessThanOrEqual(roomInsideTheSpikes)`. Red with `size-11` | PASS |
| D02 | 14. The tap area of a cut text does not make its sheet scroll | `keeps the tap area of a %s text off what stands below`, components/molecules/LongText.test.tsx:41; `expect([...classList].filter((name) => name.startsWith('-bottom-'))).toEqual([])` at :47. Red with the old area on `by-height` | PASS |
| D03 | 14. The large button stays at 44 px | R02 | PASS |
| D04 | 14. The accent of `Palmarès` stays on the page | routed to /visual-validation. Measured in A04. No core test sees the title's top padding: without it the 40 tests of the five files run for the red checks still pass | routed to /visual-validation |
| D05 | 14. `Redéclarer` is whole in `Fil` | routed to /visual-validation. Measured in A03 | routed to /visual-validation |
| D06 | 14. Decoration, spacing and titles shrink together | routed to /visual-validation. Read in A05 | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep server state? | `git diff 0c99df6e6..98ee1eac7` changes files under `site/` and `docs/` only, and adds no module-level `Map`, `Set` or `let` | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- The amendment of Behaviour 14 drops an order the spec used to state, decoration first, then spacing, then titles. The code did not change to follow the old sentence. This report checks only that the new sentence is true. Does the operator know the order is gone?
- Heights between 540 and 667 were not swept, 1280x720 was not measured, and no real Safari was used.
- Screens this commit does not touch were not measured again.

## Verdict: PASS
