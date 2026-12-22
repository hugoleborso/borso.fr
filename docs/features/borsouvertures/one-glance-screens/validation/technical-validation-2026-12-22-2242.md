# Technical validation — Every board screen fits in one glance

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/intelligent-clarke-sdhghf
- Base: 0c651ca2b208824c49e8d64b9f9188fb53b73d50
- Run at: 2026-12-22T22:46:16+00:00
- Round: 1
- Reviewed: ae0e249319a216344a03a5fea6dda0bd10a48a8e
- Touched workspaces: @borso-app/borsouvertures

Paths are relative to `apps/borsouvertures/site/src/` unless they start at the root. The diff is one commit, `ae0e24931`: class changes in three components, three reports and the friction log. It answers row D17 of [`visual-validation-2026-12-22-2213.md`](visual-validation-2026-12-22-2213.md) and row D1 of [`the find-the-plan report`](../../find-the-plan/validation/visual-validation-2026-12-22-2213.md). A and D cover those two rows and the behaviours whose screens the diff changes (6, 8, 9, 12 and 18). The other behaviours were not re-validated, because no file that carries them changed.

"Measured" means read in headless Chrome on the production build of this worktree, API stubbed to answer 401 and reduced motion on.

- Coach: French, with no band and with the lost-progress band, at 375×667 (20 px top inset), the four installed heights of behaviour 6 with the top inset at 0 and counted (375×647, 375×762, 402×812, 440×894), 375×812, 390×844 and 430×932.
- Verdict: one missed Strategy card per language, at the same sizes plus 768×1024, 844×390 and 1280×800.
- Text fit: the 118 answer and explanation pairs of `strategy.json` and `patterns.json` written into that verdict, per language, with no points, `+9` and `+36`, at 375×667, 375×647, 375×762 and 402×812, insets counted. The title stayed the one of a missed card.

3 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 9, visual D1 | The verdict no longer covers the bottom edge of the board's frame | components/molecules/TrainingVerdict.tsx:28 | `absolute inset-x-0 bottom-0 top-board-frame landscape:top-0`. The frame is a shadow of the same token: `0 var(--spacing-board-frame) 0 #7a4526` (styles/tokens.css:294). Measured: the verdict starts exactly 5 px under the squares at the 13 portrait sizes. The brown edge shows on the 375×667 screenshot | PASS |
| A02 | 8 | Beside the board, the verdict keeps the height of the panel | components/molecules/TrainingVerdict.tsx:28 | `landscape:top-0`, `landscape:pt-3`. Measured: at 844×390 and 1280×800 its top is the top of the board | PASS |
| A03 | 12 | The verdict still shows the answer and up to three lines of explanation in the shorter panel | components/molecules/TrainingVerdict.tsx:28, 102 | `pt-2` gives back 4 of the 5 px, and the text is `line-clamp-3`. Measured: none of the 118 pairs is cut, in either language, at the four sizes and three points values. The button ends 12 px above the bottom of the panel | PASS |
| A04 | 18, visual D17 | With a band, no moon joins it | components/atoms/CampfireScene.tsx:17 | `<g className="[body:has([data-band])_&]:hidden">`, and `data-band` is on every `Notice` (components/atoms/Notice.tsx:21). Measured: the moon is not rendered at the 12 sizes with the band, and is rendered at all 12 without it | PASS |
| A05 | Commit message, "clear the sky under a band" | The stars leave with the moon | components/molecules/CoachScene.tsx:22 | `[body:has([data-band])_&]:hidden`. Measured: same result as A04. The hills, trees and glow stay | PASS |
| A06 | 18 | The coach does not scroll and *C'est parti !* is wholly visible | components/molecules/CoachScene.tsx:22 | The changed elements are an absolute layer and a group inside an SVG, so no height in the flow moves. Measured: 0 px of scroll at the 12 sizes with and without the band, the button ending 68 px or more above the bottom of the screen. The flame at risk, the longest sentence and two bands were not set | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on `CampfireScene.tsx`, `CoachScene.tsx` and `TrainingVerdict.tsx` | exit 0, no output | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nP '\bany\b\|\bas (?!const)'` on the three files | no hit | PASS |
| B03 | Standards checklist, every `reviewer` bullet | the three files read in full, against `atom-generated-illustration`, `molecule-presentational` and `molecule-local-state` | No finding. The offset reuses the token that draws the frame, so the two cannot drift apart | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures exec vitest run --project core --changed 0c651ca2b208824c49e8d64b9f9188fb53b73d50 --coverage --reporter=verbose` | 0; 18 files, 73 tests, among them `OpeningTrainerPage.coach.test.tsx`, `OpeningTrainerPage.return.test.tsx` and `OpeningTrainerPage.unavailable-store.test.tsx`. The coverage table is empty (0/0), because no gated file changed | PASS |
| C02 | @borso-app/borsouvertures | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/borsouvertures | `scripts/mutate-changed.sh` | not run: no gated file, nor a test of one, changed | PASS |
| C04 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures run typecheck` | 0 | PASS |
| C05 | @borso-app/borsouvertures | every `*.utils.ts` has a sibling `*.utils.test.ts` | a `find` over the app lists none without one | PASS |

## D. Test coverage of spec

No automated test asserts the changed classes. They are layout and paint, which jsdom does not compute.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 18: a band that warns him is on the coach | `it('says progress will not be kept, reports the failed operation, and still reviews')` at routes/OpeningTrainerPage.unavailable-store.test.tsx:58; `expect((await screen.findByRole('status')).textContent).toBe('This browser cannot keep your progress.')` | PASS |
| D02 | 9 and visual D1: the whole frame of the board shows beside the verdict | none here | routed to /visual-validation |
| D03 | 18 and visual D17: nothing in the sky joins a band, with one band and with two | none here | routed to /visual-validation |
| D04 | 6, 12 and 18: nothing scrolls or is cut on the verdict and on the coach | none here | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff <base>...HEAD --name-only` limited to `api`, `domain`, `*.service.ts`, `*.repository.ts` and `*.controller.ts` lists no file. The three source files change class strings and one SVG group, and add no module-level value | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- The spec names neither the frame of the board nor the sky under a band. Both rules live only in the commit message and the visual reports, so the spec is incomplete on them.
- Any band now removes all 16 stars and the moon, also at the sizes where the visual report found the moon clear of the band. The spec puts the drawings of La Veillée out of its scope, and the commit message states the choice. Is the plain sky wanted at every size?
- An answer that wraps to three lines beside a three-line explanation would overflow its box by 13.9 px at 375×667, against 12.9 px before this commit. No `strategy.json` or `patterns.json` pair does it, and `words.json` cards have no explanation. The other skills were not enumerated here. Does one of them have such an answer?
- Still open from the earlier reports, and not changed by this diff: any band also hides *Ajouter mes parties*, which sits in the coach's bubble.

## Verdict: PASS
