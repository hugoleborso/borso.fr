# Technical validation — Every board screen fits in one glance

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/intelligent-clarke-sdhghf
- Base: 36f3613e8bc1eeb1e9cfb932de0b5a81b33c5b5b
- Run at: 2026-12-22T17:26:26+00:00
- Round: 1
- Reviewed: dcc07ca3fd45d1d31a6a5b1fe056f36d111c3cda
- Touched workspaces: @borso-app/borsouvertures

Paths are relative to `apps/borsouvertures/site/src/` unless they start at the root. The base is the SHA [`technical-validation-2026-12-22-1657.md`](technical-validation-2026-12-22-1657.md) reviewed. The diff is one commit that changes the classes of two components, `Notice` and `CoachScene`, to answer rows D8 and D9 of [`visual-validation-2026-12-22-1657.md`](visual-validation-2026-12-22-1657.md). A and D hold a row for each claim whose code it moves, which are behaviours 17 and 18 and those two rows. The other behaviours were not re-validated here, because no file that carries them changed.

7 use cases routed to /visual-validation; out of scope for this report. They are the D rows marked so.

## A. Correctness vs spec

A PASS here says the rule is in the code and in the built stylesheet. The resulting layout was not measured in this run.

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 18; visual D8 | A band is wholly readable, so the drawing does not cover it | components/molecules/CoachScene.tsx:15, 28 | With a band the coach is `[body:has([data-band])_&]:relative` with `inset-auto`, `mt-auto` and `mb-5`, so it takes its own height in the column of the scene. The floor of the scene becomes `min-h-0`. Before, the coach was `absolute` over a scene of at least `min-h-31` | PASS |
| A02 | 18 | The band takes the place of the coach's sentence | components/molecules/CoachScene.tsx:22 | `[body:has([data-band])_&]:hidden` on the bubble, unchanged | PASS |
| A03 | 18 | The same holds with two bands at once | components/molecules/CoachScene.tsx:29 | `[:is([data-band],:has([data-band]))~main:has([data-band])_&]:short:w-20` makes the coach smaller when a band stands before `main` and another inside it. `TrainerShell.tsx:61-63` draws the two shell bands as earlier siblings of `main`, so the selector matches. Two is the most there can be, since sync `paused` and `expired` are values of one status | PASS |
| A04 | 17 | The lost-progress band stays on the coach | components/organisms/CoachScreen.tsx:53; components/molecules/CoachScene.tsx:56-58 | `band={<Banner />}` is still drawn as `{band}` in its own box, above the scene | PASS |
| A05 | visual D9 | Two bands keep a gap | components/molecules/CoachScene.tsx:56 | `[:is([data-band],:has([data-band]))~main:has([data-band])_&]:pt-2` puts 0.5rem above the second band, only when there are two | PASS |
| A06 | visual D9 | Two bands have one width | components/atoms/Notice.tsx:19; components/molecules/CoachScene.tsx:56 | `w-full max-w-xl mx-auto` on every band. The box of the second is `max-w-156 px-4 roomy:px-6`, so 39rem less 3rem of padding leaves the same 36rem, and its padding is the shell's `px-4 roomy:px-6` | PASS |

The new selectors are in the stylesheet that `pnpm --filter @borso-app/borsouvertures run build` produces, as `:is([data-band],:has([data-band]))~main:has([data-band])` with `padding-top` and `width`.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on both changed files | exit 0, no output. `pnpm --filter @borso-app/borsouvertures run typecheck` exits 0 | PASS |
| B02 | No type assertion, no `any` | `grep -nP '\bany\b\|\bas\b(?! const)'` on both files | no hit | PASS |
| B03 | Standards checklist, every `reviewer` bullet | both files read in full, with blueprints `atom-plain` and `molecule-presentational` | No finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures exec vitest run --project core --changed 36f3613e8bc1eeb1e9cfb932de0b5a81b33c5b5b --coverage --reporter=verbose` | 0, 19 files and 90 tests, among them `OpeningTrainerPage.coach.test.tsx`, `TopBar.test.tsx` and `OpeningTrainerPage.unavailable-store.test.tsx`. The coverage table is empty (0/0), because no gated file changed | PASS |
| C02 | @borso-app/borsouvertures | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/borsouvertures | `scripts/mutate-changed.sh` | not run: no `.core`, `.utils` or `.adapter` file, nor a test of one, changed | PASS |
| C04 | @borso-app/borsouvertures | every `*.utils.ts` has a sibling `*.utils.test.ts` | `find` lists none without one | PASS |

## D. Test coverage of spec

No test asserts the new classes. They are layout only, which jsdom does not compute.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 17: the lost-progress band is on the coach | `it('says progress will not be kept, reports the failed operation, and still reviews')` at routes/OpeningTrainerPage.unavailable-store.test.tsx:58, assertion at :59, `expect((await screen.findByRole('status')).textContent).toBe('This browser cannot keep your progress.')` | PASS |
| D02 | 18: the coach does not scroll at 375×667 with the 20 px inset, and *C'est parti !* is wholly visible, with one band | none here | routed to /visual-validation |
| D03 | 18: a band is wholly readable | none here | routed to /visual-validation |
| D04 | 18: the band takes the place of the coach's sentence | none here | routed to /visual-validation |
| D05 | 18: the same holds with two bands at once | none here | routed to /visual-validation |
| D06 | 18: the same holds at the four heights of an installed iPhone app | none here | routed to /visual-validation |
| D07 | Visual D8: in landscape the drawing leaves the lost-progress band readable | none here | routed to /visual-validation |
| D08 | Visual D9: two bands keep a gap and one width | none here | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `grep -nE 'insert\(\|update\(\|delete\(\|onConflict\|transaction\(\|new (Map\|Set)\|^let '` on both changed files finds nothing, and no `api/` file changed | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- Question for /visual-validation, computed from the classes and not measured. With one band the scene used to shrink to 7.75rem (124 px). Its floor is now the coach's own height, about 146 px: 6.75rem wide at the 148/172 ratio of components/atoms/CoachAvatar.tsx:80, plus 1.25rem below. Does the coach still fit without scrolling with one band at 375×647 with the inset counted, the tightest case? The two-band case goes the other way, to about 113 px.
- Question for /visual-validation, read from the classes and not measured. `Notice` is now at most 36rem wide everywhere, not only on the coach. From the `lg` breakpoint, the training summary (components/organisms/TrainingSession.tsx:87) and the page of a deck (components/organisms/DeckPage.tsx:115) are `lg:max-w-none`, so a band there is now narrower than the column under it, where it used to fill it. Is that intended? The spec does not say how wide a band is.
- Still open from the previous report, and not changed by this diff: any band also hides *Ajouter mes parties*, which sits in the coach's bubble. Behaviour 18 names only the sentence. Should the button stay?

## Verdict: PASS
