# Technical validation — Every board screen fits in one glance

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/intelligent-clarke-sdhghf
- Base: f26af715ec849d72b0bd7c922f23b421b3b7e3bc
- Run at: 2026-12-22T20:16:36+00:00
- Round: 1
- Reviewed: 9020c1dd3c40ad4ba3464bd395b957bce5a6b1e4
- Touched workspaces: @borso-app/borsouvertures

Paths are relative to `apps/borsouvertures/site/src/` unless they start at the root. The base is the SHA [`technical-validation-2026-12-22-1902.md`](technical-validation-2026-12-22-1902.md) reviewed. The branch adds one commit, `c375e1926`, and a merge of `main` that brings only vite 6.4.6 (`pnpm-workspace.yaml`, `pnpm-lock.yaml`). The commit answers row D14 of [`visual-validation-2026-12-22-1902.md`](visual-validation-2026-12-22-1902.md). A and D cover that row, the claims of the commit message, and behaviour 18, whose screen it changes. The other behaviours were not re-validated, because no file that carries them changed.

"Measured" means read in headless Chrome on the production build of this worktree, served as static files with the API stubbed. The mood was forced by changing the mood of the welcome sentence in the served bundle. The day was empty: no flame at risk, no answer, no game.

- No band, *Majesté* (`crown`) and *Braise* (`flame`): the seven sizes of behaviour 6, the four installed heights with the inset at 0 and counted, 667×375 and 1280×700, six moods.
- No band, the two other coaches, six moods: 375×667, the four installed heights with the inset at 0, 375×647 also with 20 px, 844×390 with and without side insets, and 667×375. `fighter`, happy and calm, was also read at the remaining sizes.
- Lost-progress band: the four coaches, moods happy and proud, all these sizes.

2 use cases routed to /visual-validation; out of scope for this report. They are the D rows marked so.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Visual D14 | No star reads as an accent on the app's name | components/molecules/CoachScene.tsx:21-22, 66-68 | `[mask-image:linear-gradient(to_bottom,transparent_calc(3rem+env(safe-area-inset-top)),black_calc(4rem+env(safe-area-inset-top)))]`. The header is `h-12`, so 3rem, under the same inset. Measured: no star with any opacity touches the name in any reading. With the mask removed on the same page, two stars touch it at 375×647 and 375×667 | PASS |
| A02 | Commit message | In landscape the coach at rest is off the name | components/molecules/CoachScene.tsx:31 | `short:landscape:w-27`. Measured at 844×390 and 667×375, outline included: outside the proud *Majesté*, the nearest coach stays 1.7 px or more under the name. With the former width of 148 px, *Majesté* covered it in all six moods | PASS |
| A03 | Commit message, "keep the sky and the coach off the app's name" | The coach never covers the name in landscape | components/molecules/CoachScene.tsx:31 | Failing case: coach *Majesté*, goal of the day reached so the mood is proud, no band, 844×390 or 667×375. When he tosses the crown, its white outline covers the feet of the letters *tur* in *Borsouvertures*. Measured: it reaches 12.9 px above the bottom of the brand (icon included), in 35 to 50 of 151 frames; a screenshot of the peak shows the letters cut. In portrait the closest is 375×647 with a 20 px inset, where the outline touches the bottom edge by 0.1 px in one frame. The name stays readable, the crown falls back, and the spec does not speak of it | FAIL (non-blocking) |
| A04 | 18 | Without a band or with the lost-progress band, the coach screen does not scroll at 375×667 with the 20 px inset nor at the installed heights, and *C'est parti !* is wholly visible | components/molecules/CoachScene.tsx:18-33 | Measured: 0 px of scroll, and the button ends 68 px above the bottom of the screen. The flame at risk, the longest sentence and two bands were not set; the diff changes no height in the flow in portrait | PASS |
| A05 | 18 | The coach holds still under a band | components/molecules/CoachScene.tsx:34 | `[body:has([data-band])_&_*]:animate-none`, unchanged. Measured: 0 running animations in every reading with the lost-progress band. His width there is still 108 px | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on `CampfireScene.tsx`, `CampfireStars.tsx` and `CoachScene.tsx` | exit 0, no output. `oxfmt --check` exits 0 | PASS |
| B02 | No type assertion, no `any` | `grep -nP '\bany\b\|\bas\b'` on the three files | no hit | PASS |
| B03 | Standards checklist, every `reviewer` bullet | the three files read in full, against the blueprints they name, `atom-generated-illustration` and `molecule-presentational` | No finding. The stars moved out of `CampfireScene` rather than being drawn twice | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures exec vitest run --project core --changed f26af715ec849d72b0bd7c922f23b421b3b7e3bc --coverage --reporter=verbose` | 0, 18 files and 72 tests, among them `OpeningTrainerPage.coach.test.tsx` and `OpeningTrainerPage.unavailable-store.test.tsx`. The coverage table is empty (0/0), because no gated file changed | PASS |
| C02 | @borso-app/borsouvertures | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/borsouvertures | `scripts/mutate-changed.sh` | not run: no `.core`, `.utils` or `.adapter` file, nor a test of one, changed | PASS |
| C04 | every app with `test:core`, because the merge moved vite in the lockfile | `pnpm --filter ./apps/<app> exec vitest run --project core --reporter=verbose`, without `--project core` for `borso-fr`, which has no such project | 0 for each: borsouvertures 2488 tests, banana-rush 452, last-loop-lepin 1700, pragma 4971, skull-king 654, talos 1540, borso-fr 373 | PASS |
| C05 | @borso-app/borsouvertures | every `*.utils.ts` has a sibling `*.utils.test.ts` | a `find` over the app lists none without one | PASS |

## D. Test coverage of spec

No automated test asserts the changed classes. They are layout and paint, which jsdom does not compute.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 18: a band that warns him is on the coach | `it('says progress will not be kept, reports the failed operation, and still reviews')` in routes/OpeningTrainerPage.unavailable-store.test.tsx:58, assertion `expect((await screen.findByRole('status')).textContent).toBe('This browser cannot keep your progress.')` | PASS |
| D02 | Visual D14: no star, and no coach, on the app's name | none here | routed to /visual-validation |
| D03 | 18: the coach screen does not scroll and *C'est parti !* is wholly visible | none here | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff <base>...HEAD --name-status` lists three source files, all components, and no `api/` file. The one module-level value, `const STARS = listDecorBits({` (components/atoms/CampfireStars.tsx:3), is a constant moved from `CampfireScene.tsx` | PASS |

## Blocking findings

None.

## Non-blocking findings

- A03 — In landscape, the crown that the proud *Majesté* tosses still covers the feet of three letters of the app's name for a moment.

## Notes

- The spec names neither the sky nor the place of the coach against the app's name. The rule lives only in the commit message and in the visual report, so the spec is incomplete on it.
- Question: is the thinner sky wanted? The fade hides the stars down to 1rem under the header, not only those on the name. Measured without a band, 8 of the 16 stars stay at more than half opacity at 375×667, and 16 of 16 at 402×812. The spec puts the drawings of La Veillée out of its scope.
- In landscape the coach page scrolls, by 182 px to 203 px without a band. Behaviour 18 asks for no scroll only at 375×667 and the installed heights, and this commit does not change it.
- Still open from the earlier reports, and not changed by this diff: any band also hides *Ajouter mes parties*, which sits in the coach's bubble.

## Verdict: PASS
