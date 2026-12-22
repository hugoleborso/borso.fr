# Technical validation — Every board screen fits in one glance

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/intelligent-clarke-sdhghf
- Base: 393d774ad72d4078f1f5dcf072be7dc41ce2ae60
- Run at: 2026-12-22T18:23:06+00:00
- Round: 1
- Reviewed: b82fae67496f601c9797a55a01c22953d50ce0ea
- Touched workspaces: @borso-app/borsouvertures

Paths are relative to `apps/borsouvertures/site/src/` unless they start at the root. The base is the SHA [`technical-validation-2026-12-22-1755.md`](technical-validation-2026-12-22-1755.md) reviewed. The diff is one commit. Its only source change is one line of classes in `CoachScene`, which answers row D12 of [`visual-validation-2026-12-22-1755.md`](visual-validation-2026-12-22-1755.md), and it amends behaviour 18 with "and the coach fades in without its jump". A and D cover behaviour 18 and that row. The other behaviours were not re-validated here, because no file that carries them changed.

"Measured" means read in Chromium, on the dev server of this worktree, with the API stubbed to 503 and the sync state set through the app's own store.

4 use cases routed to /visual-validation; out of scope for this report. They are the D rows marked so.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 18, amended | With a band, the coach fades in | components/molecules/CoachScene.tsx:30, 70 | `[body:has([data-band])_&]:[--animate-coach-in:var(--animate-coach-fade-in)]` on the parent of `animate-coach-in`. Measured with a paused sync: the wrapper runs `coach-fade-in` and its transform stays `none`. Without a band it runs `w-hop-in` | PASS |
| A02 | 18, amended; visual D12 | With a band, the coach arrives without its jump | components/molecules/CoachScene.tsx:30, components/atoms/CoachAvatar.tsx:28-35 | `[--animate-coach-enter-happy:var(--animate-coach-fade-in)]`, and the same for `fired-up`, `proud` and `sleepy`. Measured: those four moods run `coach-fade-in`. `calm` and `worried` keep their own entrance, which never goes above the resting place at a visible opacity. See the first note | PASS |
| A03 | 18, visual D12 | The worried coach, the one of a flame at risk, does not go behind the band | styles/tokens.css:644 | `transform: scale(1.2)` at opacity 0, then `scale(0.92)`. Measured with the real advice (three days of answers, 21:00) and *Synchro en pause*, stepping the entrance by 1/60 s at 375×667, 375×647 with and without a 20 px inset, 390×844 and 844×390: no frame of non-zero opacity reaches the band. The nearest is 18 px away, at 844×390 | PASS |
| A04 | 18 | The band takes the place of the coach's sentence | components/molecules/CoachScene.tsx:22 | `[body:has([data-band])_&]:hidden` on the bubble, unchanged | PASS |
| A05 | 18 | Without a band, and in training, the coach keeps its entrance | components/molecules/CoachScene.tsx:30 | Each override sits behind `body:has([data-band])` and on the box of `CoachScene` alone, so `TrainingPoster` and `TrainingPromptRow` do not inherit it. Measured without a band: `w-hop-in` and `coach-enter-happy` | PASS |

The five new rules are in the stylesheet that `pnpm --filter @borso-app/borsouvertures run build` produces, and `.animate-coach-in` there reads `var(--animate-coach-in)`, so the override reaches it.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware apps/borsouvertures/site/src/components/molecules/CoachScene.tsx` | exit 0, no output. `oxfmt --check` and the workspace `typecheck` exit 0 | PASS |
| B02 | No type assertion, no `any` | `grep -nP '\bany\b\|\bas\b'` on the file | no hit | PASS |
| B03 | Standards checklist, every `reviewer` bullet | file read in full, against the blueprint it names, `molecule-presentational` | No finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures exec vitest run --project core --changed 393d774ad72d4078f1f5dcf072be7dc41ce2ae60 --coverage --reporter=verbose` | 0, 18 files and 72 tests, among them `OpeningTrainerPage.coach.test.tsx` and `OpeningTrainerPage.unavailable-store.test.tsx`. The coverage table is empty (0/0), because no gated file changed | PASS |
| C02 | @borso-app/borsouvertures | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/borsouvertures | `scripts/mutate-changed.sh` | not run: no `.core`, `.utils` or `.adapter` file, nor a test of one, changed | PASS |
| C04 | @borso-app/borsouvertures | every `*.utils.ts` has a sibling `*.utils.test.ts` | a `find` over the app lists none without one | PASS |

## D. Test coverage of spec

No automated test asserts the new classes. They are motion only, which jsdom does not compute.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 18: a band that warns him is on the coach | `it('says progress will not be kept, reports the failed operation, and still reviews')` at routes/OpeningTrainerPage.unavailable-store.test.tsx, assertion `expect((await screen.findByRole('status')).textContent).toBe('This browser cannot keep your progress.')` | PASS |
| D02 | 18: with a band, the coach fades in without its jump | none here | routed to /visual-validation |
| D03 | 18: the band is wholly readable, and takes the place of the sentence | none here | routed to /visual-validation |
| D04 | 18: the coach and the train screens do not scroll and *C'est parti !* is wholly visible, with no band, one or two, at 375×667 and the installed heights | none here | routed to /visual-validation |
| D05 | Visual D12: the entrance does not go behind the band | none here | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff <base>...HEAD --name-status` lists one source file, `CoachScene.tsx`. Its one changed line is a class string, and no `api/` file changed | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- Question: should the `calm` and `worried` coaches also only fade? With a band they still move while they fade in. `calm` rises from 30% below and grows. `worried` shakes from side to side for 600 ms, and it is the coach of a flame at risk, the case behaviour 18 names. Neither jumps, so this is not a failure of "without its jump". A reader who takes "fades in" to mean "does not move" would want the same override on both.
- Question: is it wanted that the coach enters again when a band comes or goes while he looks at it? Measured: when *Synchro en pause* appears on the open coach screen, the coach drops to opacity 0 and fades back in over 200 ms. When the band leaves, the coach disappears and plays its whole entrance again, from 60 px below. The cause is that the animation name now depends on the band. The spec does not say.
- Still open from the earlier reports, and not changed by this diff: any band also hides *Ajouter mes parties*, which sits in the coach's bubble. Behaviour 18 names only the sentence. Should the button stay?
- Not measured here: two bands at once, and *Session expirée*. My script lost that second band when it set the state, so those cases rest on /visual-validation.

## Verdict: PASS
