# Technical validation — Every board screen fits in one glance

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/intelligent-clarke-sdhghf
- Base: dcc07ca3fd45d1d31a6a5b1fe056f36d111c3cda
- Run at: 2026-12-22T17:57:04+00:00
- Round: 1
- Reviewed: 393d774ad72d4078f1f5dcf072be7dc41ce2ae60
- Touched workspaces: @borso-app/borsouvertures

Paths are relative to `apps/borsouvertures/site/src/` unless they start at the root. The base is the SHA [`technical-validation-2026-12-22-1724.md`](technical-validation-2026-12-22-1724.md) reviewed. The diff is one commit that changes the classes of two components, `CoachScene` and `TrainingSession`, to answer rows D10 and D11 of [`visual-validation-2026-12-22-1724.md`](visual-validation-2026-12-22-1724.md). A and D hold a row for each claim whose code it moves, which are behaviours 17 and 18 and those two rows. The other behaviours were not re-validated here, because no file that carries them changed.

5 use cases routed to /visual-validation; out of scope for this report. They are the D rows marked so.

## A. Correctness vs spec

A PASS here says the rule is in the code and in the built stylesheet. The resulting layout was not measured in this run.

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 18; visual D10 | The hop of the happy coach does not cover the band | components/molecules/CoachScene.tsx:28, 56 | The band's box is `relative z-3`, above the coach (`z-1`) and the bubble (`z-2`), and `GROUND_CLASS` sets no z-index, so the three are compared in one stacking context. The coach also gets room above it, `[body:has([data-band])_&]:pt-3` and `[body:has([data-band])_&]:landscape:pt-6` | PASS |
| A02 | 18 | The band takes the place of the coach's sentence | components/molecules/CoachScene.tsx:22 | `[body:has([data-band])_&]:hidden` on the bubble, unchanged | PASS |
| A03 | 17 | The lost-progress band stays on the coach | components/molecules/CoachScene.tsx:56-58 | `{band}` is still drawn in its own box above the scene | PASS |
| A04 | 17 | The lost-progress band is on the summary that ends a training | components/organisms/TrainingSession.tsx:87-88 | `<Banner />` is still the first child of the summary's column | PASS |
| A05 | visual D11 | That band does not touch the top of the screen | components/organisms/TrainingSession.tsx:87 | `has-[[data-band]]:pt-3` puts 0.75rem above the band, and nothing when there is no band. `Notice` carries `data-band` (components/atoms/Notice.tsx) | PASS |

The new selectors are in the stylesheet that `pnpm --filter @borso-app/borsouvertures run build` produces. `landscape:pt-6` comes after `pt-3` with the same specificity, so it wins in landscape.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on both changed files | exit 0, no output. `pnpm --filter @borso-app/borsouvertures run typecheck` exits 0 | PASS |
| B02 | No type assertion, no `any` | `grep -nP '\bany\b\|\bas\b'` on both files | no hit | PASS |
| B03 | Standards checklist, every `reviewer` bullet | both files read in full, against the list of blueprints of their layers | No finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures exec vitest run --project core --changed dcc07ca3fd45d1d31a6a5b1fe056f36d111c3cda --coverage --reporter=verbose` | 0, 18 files and 72 tests, among them `OpeningTrainerPage.coach.test.tsx`, `OpeningTrainerPage.training.test.tsx` and `OpeningTrainerPage.unavailable-store.test.tsx`. The coverage table is empty (0/0), because no gated file changed | PASS |
| C02 | @borso-app/borsouvertures | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/borsouvertures | `scripts/mutate-changed.sh` | not run: no `.core`, `.utils` or `.adapter` file, nor a test of one, changed | PASS |
| C04 | @borso-app/borsouvertures | every `*.utils.ts` has a sibling `*.utils.test.ts` | a `find` over the app lists none without one | PASS |

## D. Test coverage of spec

No test asserts the new classes. They are layout only, which jsdom does not compute.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 17: the lost-progress band is on the coach | `it('says progress will not be kept, reports the failed operation, and still reviews')` at routes/OpeningTrainerPage.unavailable-store.test.tsx:58, assertion at :59-61, `expect((await screen.findByRole('status')).textContent).toBe('This browser cannot keep your progress.')` | PASS |
| D02 | 17: the band is on the summary that ends a training session | `it('says it on the summary of a training session, and not beside its board')` at routes/OpeningTrainerPage.unavailable-store.test.tsx:82, assertion at :91, `screen.getByText(/cannot keep your progress/)` after `findByText('Perfect!')` | PASS |
| D03 | 17: the band is not on a board screen | same test, assertion at :88, `expect(screen.queryByText(/cannot keep your progress/)).toBeNull()` | PASS |
| D04 | 18: a band is wholly readable on the coach | none here | routed to /visual-validation |
| D05 | 18: the coach does not scroll and *C'est parti !* is wholly visible, with one band or two, at 375×667 and the four installed heights | none here | routed to /visual-validation |
| D06 | 18: the band takes the place of the coach's sentence | none here | routed to /visual-validation |
| D07 | Visual D10: in landscape the hop stays off the band | none here | routed to /visual-validation |
| D08 | Visual D11: the band of the training summary does not touch the top of the screen | none here | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `grep -nE 'insert\(\|update\(\|delete\(\|onConflict\|transaction\(\|new (Map\|Set)\|^let '` on both changed files finds nothing, and no `api/` file changed | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- Question for /visual-validation, computed from the classes and not measured. With a band, the coach's box is 12 px taller in portrait and 24 px taller in landscape. Does the coach still fit without scrolling at 375×647 with the inset counted, with one band and with two?
- Question for /visual-validation, read from the keyframes and not measured. The entrance of the happy coach rises by 18% of its height, against 7% for its hop at rest (`coach-enter-happy` and `coach-idle-happy` in styles/tokens.css). In portrait the room is 12 px plus whatever space is free, so the entrance may still reach the band. The band is now drawn on top, so its words stay readable, but does the flame pass behind it visibly?
- Still open from the two previous reports, and not changed by this diff: any band also hides *Ajouter mes parties*, which sits in the coach's bubble. Behaviour 18 names only the sentence. Should the button stay?

## Verdict: PASS
