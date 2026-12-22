# Technical validation — Every board screen fits in one glance

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/intelligent-clarke-sdhghf
- Base: 176f3aff9298e7b9f805d5b5f502a3c6706da8b0
- Run at: 2026-12-22T17:00:01+00:00
- Round: 1
- Reviewed: 36f3613e8bc1eeb1e9cfb932de0b5a81b33c5b5b
- Touched workspaces: @borso-app/borsouvertures

Paths are relative to `apps/borsouvertures/site/src/` unless they start at the root. The base is the SHA [`technical-validation-2026-12-22-1606.md`](technical-validation-2026-12-22-1606.md) reviewed, and the diff is one commit that changes two source files, deletes one and edits `DESIGN.md` and the spec. A and D hold a row for each claim this diff amends or whose code it moves: behaviours 14, 17 and 18, and behaviour 7 of [`name-every-opening`](../../name-every-opening/spec/spec.md). The other behaviours were not re-validated here, because no file that carries them changed.

8 use cases routed to /visual-validation; out of scope for this report. They are the D rows marked so.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | none | spec amended after the last report; files taken from the diff | `docs/features/borsouvertures/one-glance-screens/spec/spec.md:59` | Behaviour 18 gains "The band takes the place of the coach's sentence" and "The same holds with two bands at once" | PASS |
| A02 | 18 | The band takes the place of the coach's sentence | components/molecules/CoachScene.tsx:22; components/atoms/Notice.tsx:21 | `[body:has([data-band])_&]:hidden` on the bubble that holds the message. `Notice` sets `data-band`, and the three bands (sync paused, session expired, progress not kept) all render `Notice` | PASS |
| A03 | 18 | With one band or two, the coach gives up height so the screen does not scroll | components/molecules/CoachScene.tsx:15, 28 | `[body:has([data-band])_&]:min-h-31` lowers the floor of the scene from 11.75rem (10.5rem when short), and the coach goes to `w-27`, or `short:w-20` with a band in the scene and a band with a button. Whether that is enough is measured in a browser, D03 to D07 | PASS |
| A04 | 17 | The lost-progress band stays on the coach | components/organisms/CoachScreen.tsx:53; components/molecules/CoachScene.tsx:55 | `band={<Banner />}` is drawn in its own box, outside the bubble that is hidden | PASS |
| A05 | 14; name-every-opening 7 | The panel of a game writes the whole name, uncut | components/organisms/GamePage.tsx:136, 223-225 | `const opening = describeGameOpening(game, use(readOpeningIndexRequest()));` then `{opening.name ?? t('games.row.no-opening')}` in the same paragraph classes as the deleted atom, with no truncation | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on `CoachScene.tsx` and `GamePage.tsx` | exit 0, no output. `pnpm --filter @borso-app/borsouvertures run typecheck` exits 0 | PASS |
| B02 | No type assertion, no `any` | `grep -nP '\bany\b\|\bas\b(?! const)'` on both files | no hit | PASS |
| B03 | Earlier finding: an atom that takes a `PlayedGame` and loads the openings | read in full | `atoms/GameOpeningName.tsx` is deleted, no reference to it is left in the app, and the organism reads the index itself | PASS |
| B04 | Earlier finding: `DESIGN.md` said `short` starts under 740 px | read against styles/tokens.css:3-11 | `tightens Coach at 720 px or less between the insets`, and the variant is `max-height: 45rem` | PASS |
| B05 | Standards checklist, every `reviewer` bullet | both changed source files read in full, with blueprints `molecule-presentational` and `organism-table-dispatch` | No finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures exec vitest run --project core --changed 176f3aff9298e7b9f805d5b5f502a3c6706da8b0 --coverage --reporter=verbose` | 0, 18 files and 72 tests, among them `GamePage.test.tsx`, `OpeningTrainerPage.test.tsx` and `OpeningTrainerPage.unavailable-store.test.tsx`. The coverage table is empty (0/0), because no gated file changed | PASS |
| C02 | @borso-app/borsouvertures | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/borsouvertures | `scripts/mutate-changed.sh` | not run: no `.core`, `.utils` or `.adapter` file, nor a test of one, changed | PASS |
| C04 | @borso-app/borsouvertures | every `*.utils.ts` has a sibling `*.utils.test.ts` | `find` lists none without one | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 14 and name-every-opening 7: the page of a game writes the whole name | `it('writes the whole name of an opening the app does not train')` at components/organisms/GamePage.test.tsx:132, assertion at :134, `expect(screen.queryByText('Grünfeld Defense: Exchange Variation')).not.toBeNull()` | PASS |
| D02 | 17: the lost-progress band is on the coach | `it('says progress will not be kept, reports the failed operation, and still reviews')` at routes/OpeningTrainerPage.unavailable-store.test.tsx:58, assertion at :59, `expect((await screen.findByRole('status')).textContent).toBe('This browser cannot keep your progress.')` | PASS |
| D03 | 18: coach and train do not scroll at 375×667 with the 20 px inset, three missions, a flame at risk and the longest sentence | none here | routed to /visual-validation |
| D04 | 18: *C'est parti !* is wholly visible | none here | routed to /visual-validation |
| D05 | 18: a band is wholly readable and changes neither of those | none here | routed to /visual-validation |
| D06 | 18: the band takes the place of the coach's sentence. The rule is CSS only, which jsdom does not lay out | none here | routed to /visual-validation |
| D07 | 18: the same holds with two bands at once | none here | routed to /visual-validation |
| D08 | 18: the same holds at the four heights of an installed iPhone app | none here | routed to /visual-validation |
| D09 | name-every-opening 7: a long name is never cut | none here | routed to /visual-validation |
| D10 | name-every-opening 7: a long name moves neither the board nor the arrows | none here | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `grep -nE 'insert\(\|update\(\|delete\(\|onConflict\|transaction\(\|new (Map\|Set)\|^let '` on both changed files finds nothing, and no `api/` file changed | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- The spec is incomplete on one visible effect. The bubble also holds *Ajouter mes parties* (`action`, CoachScene.tsx:63), so a reader with no games who sees any band loses that button along with the sentence. The *Parties* tab still leads there. Is losing the button intended? Behaviour 18 names only the sentence, and the repo treats removing something visible as a product call.
- Question for /visual-validation, computed from the classes and not measured. With a band and no button, the coach is 6.75rem wide at a 148/172 ratio, so about 125 px high, and stands 24 px above the bottom of the scene. Its box then reaches about 149 px, while the scene may shrink to 124 px. Where the scene is at that floor, does the flame draw over the lost-progress band? The case to look at is *Synchro en pause* with *Ce navigateur ne garde pas ta progression* at 375×647 with the inset counted, where the earlier visual report saw "navigateur" partly hidden.

## Verdict: PASS
