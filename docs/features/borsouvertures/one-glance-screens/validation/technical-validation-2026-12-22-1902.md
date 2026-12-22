# Technical validation — Every board screen fits in one glance

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/intelligent-clarke-sdhghf
- Base: b82fae67496f601c9797a55a01c22953d50ce0ea
- Run at: 2026-12-22T19:09:56+00:00
- Round: 1
- Reviewed: f26af715ec849d72b0bd7c922f23b421b3b7e3bc
- Touched workspaces: @borso-app/borsouvertures

Paths are relative to `apps/borsouvertures/site/src/` unless they start at the root. The base is the SHA [`technical-validation-2026-12-22-1821.md`](technical-validation-2026-12-22-1821.md) reviewed. The diff is one commit. Its only source change is the class string of `CoachScene`, which answers row D13 of [`visual-validation-2026-12-22-1821.md`](visual-validation-2026-12-22-1821.md), and it amends behaviour 18 to "the coach holds still under it". A and D cover behaviour 18 and that row. The other behaviours were not re-validated here, because no file that carries them changed.

"Measured" means read in headless Chrome on the production build of this worktree, served as static files with the API stubbed. The sweep crossed the four coaches, the six moods, eight sizes, and five cases: no band, the lost-progress band, *Synchro en pause*, *Synchro en pause* with the lost-progress band, and *Session expirée* with the lost-progress band. The sizes are 375×667 with a 20 px inset, 375×647 with an inset of 0 and of 20 px, 375×762, 402×812, 440×894, 844×390 and 667×375. The mood was forced by changing the mood of the welcome sentence in the served bundle. The day was empty: no flame at risk, no answer, no game.

4 use cases routed to /visual-validation; out of scope for this report. They are the D rows marked so.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 18, amended | With a band, the coach holds still | components/molecules/CoachScene.tsx:30 | `[body:has([data-band])_&_*]:animate-none`, built as `body:has([data-band]) .… *{animation:none}`. Its specificity is above the single class of each `animate-*`. Measured: 0 running animations and opacity 1 in all 768 readings with a band | PASS |
| A02 | 18, amended | He holds still from his first frame, and when the band comes late | components/molecules/CoachScene.tsx:30 | Measured frame by frame for 5 s, *Majesté*, proud and worried, at 375×667. With the lost-progress band: one position and no animation in every frame, also with reduced motion. With *Synchro en pause* arriving after 2.5 s: up to 12 animations before it, 0 from its first frame | PASS |
| A03 | Visual D13 | The band does not cut the crown of *Majesté* | components/molecules/CoachScene.tsx:28, 30 | `[body:has([data-band])_&]:pt-3`, with the landscape `pt-6` removed. Measured, outline included: the nearest drawing of any coach and mood is 4.9 px under the band, at 844×390 and 667×375 with one band. It is 8.8 px at 375×647 with a 20 px inset under *Session expirée* and the lost-progress band | PASS |
| A04 | 18 | The band takes the place of the coach's sentence | components/molecules/CoachScene.tsx:22 | `[body:has([data-band])_&]:hidden` on the bubble, unchanged | PASS |
| A05 | 18 | With no band, one or two, the coach screen does not scroll at 375×667 and the installed heights, and *C'est parti !* is wholly visible | components/molecules/CoachScene.tsx:26-30 | Measured: 0 px of scroll at the six portrait sizes in the five cases, and the button ends 68 px above the bottom of the screen. The flame at risk and the longest sentence were not set | PASS |
| A06 | 18 | Without a band the coach keeps his movement | components/molecules/CoachScene.tsx:30, 70 | The rule sits behind `body:has([data-band])`, and `animate-coach-in` stays on the wrapper. Measured without a band: 26 different animations over the sweep | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware apps/borsouvertures/site/src/components/molecules/CoachScene.tsx` | exit 0, no output. `oxfmt --check` exits 0 | PASS |
| B02 | No type assertion, no `any` | `grep -nP '\bany\b\|\bas\b'` on the file | no hit | PASS |
| B03 | Standards checklist, every `reviewer` bullet | file read in full, against the blueprint it names, `molecule-presentational` | No finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures exec vitest run --project core --changed b82fae67496f601c9797a55a01c22953d50ce0ea --coverage --reporter=verbose` | 0, 18 files and 72 tests, among them `OpeningTrainerPage.coach.test.tsx` and `OpeningTrainerPage.unavailable-store.test.tsx`. The coverage table is empty (0/0), because no gated file changed | PASS |
| C02 | @borso-app/borsouvertures | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/borsouvertures | `scripts/mutate-changed.sh` | not run: no `.core`, `.utils` or `.adapter` file, nor a test of one, changed | PASS |
| C04 | @borso-app/borsouvertures | every `*.utils.ts` has a sibling `*.utils.test.ts` | a `find` over the app lists none without one | PASS |

## D. Test coverage of spec

No automated test asserts the changed classes. They are motion and layout, which jsdom does not compute.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 18: a band that warns him is on the coach | `it('says progress will not be kept, reports the failed operation, and still reviews')` at routes/OpeningTrainerPage.unavailable-store.test.tsx:58, assertion `expect((await screen.findByRole('status')).textContent).toBe('This browser cannot keep your progress.')` | PASS |
| D02 | 18: with a band, the coach holds still | none here | routed to /visual-validation |
| D03 | 18: the band is wholly readable, and takes the place of the sentence | none here | routed to /visual-validation |
| D04 | 18: the coach and the train screens do not scroll and *C'est parti !* is wholly visible, with no band, one or two, at 375×667 and the installed heights | none here | routed to /visual-validation |
| D05 | Visual D13: the band does not cut the crown | none here | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff <base>...HEAD --stat` lists one source file, `CoachScene.tsx`. Its changed lines are class strings, and no `api/` file changed | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- Question: is it wanted that the coach plays his whole entrance again when the band leaves while he looks at the screen? The earlier report measured this on the previous rule. It should still happen, because the animation again depends on the band (inferred, not measured on this commit). The spec does not say.
- The commit message says no animation, present or future, can reach the band. The rule stops animations, not transitions. The coach has one transition today, the level of the juice in *Grenadine* (components/atoms/CoachGrenadine.tsx:42), which moves inside the glass. I found no case where it breaks behaviour 18.
- Behaviour 18 speaks of the coach and the train screens. The coach on the summary that ends a session also has a band above him (behaviour 17), is not drawn by `CoachScene`, and still moves. Whether that movement reaches the band was not measured here.
- Still open from the earlier reports, and not changed by this diff: any band also hides *Ajouter mes parties*, which sits in the coach's bubble. Behaviour 18 names only the sentence. Should the button stay?

## Verdict: PASS
