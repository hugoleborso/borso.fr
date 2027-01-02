# Technical validation — A table playing with the expansion counts its cards

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/focused-thompson-del30v
- Base: 0f83ea77ddc75a9727092f1bfb1f9e4256989522
- Run at: 2027-01-02T01:54:57Z
- Round: 1 (on the revision made since [`technical-validation-2027-01-02-0149.md`](technical-validation-2027-01-02-0149.md), a round 2 that failed on R03)
- Reviewed: 58d0ab758b4f33fc426a4e3e7ed35e5140435d29
- Touched workspaces: none. The revision changes documents only.

This report reads only `git diff 0f83ea77ddc75a9727092f1bfb1f9e4256989522...HEAD`. Its one commit, `58d0ab758`, changes one row of the spec, adds the previous report and adds three lines to a hook count. No code or test changed. Every other row of the spec stands in the earlier reports and is left out.

`D18` is the last row of *Decided after the go*, on home held sideways. 0 use cases of this revision routed to /visual-validation.

"Measured" below means the local server of this worktree in Chromium, signed out, with `WWWW` typed in the code field. "Lowered" means the `sideways` variant of `tokens.css` started at 500 px for the probe. The file was then restored.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | D18 | The plan does not hold this decision | `plan/plan.md` | spec amended after the plan; files taken from the diff | PASS |
| A02 | D18 | "The layout starts at 600 px wide" | apps/skull-king/site/src/styles/tokens.css:5 | `@custom-variant sideways (@media (width >= 600px) and (height < 450px));`. Measured: two rows at 599x335, one line at 600x330 | PASS |
| A03 | D18 | Narrower phones held sideways, such as 568x320, "are outside the six sizes every app covers" | docs/standards/05-frontend-architecture.md:57-67 | "Every application covers these six screens and is checked on no other". The only sideways phone is `667 x 375` | PASS |
| A04 | D18 | They "still scroll there" | apps/skull-king/site/src/components/organisms/HomeScreen.tsx:201 | Measured at 568x320: the page is 372 px high in a 320 px window | PASS |
| A05 | D18 | "The code would fit from 568 px with 1.7 px to spare" | apps/skull-king/site/src/components/organisms/JoinGameForm.tsx:29 | Measured at 568x320, lowered: the field is 110 px inside its border and the code 108.3 px, so 1.7 px. All four letters show on the picture. At 560x320 the field has 106 px and the code overflows it. The page is 320 px high and does not scroll | PASS |

## Findings of the previous report

| # | Previous row | Fixed by | Verdict |
|---|---|---|---|
| R01 | R03, blocking: the commit message of `0f83ea77d` said the code is too narrow under 600 px | `58d0ab758`. Its message says that reason "is false from 568 px, where it fits with 1.7 px to spare", and the spec row now says the same. A05 measures it | PASS |
| R02 | The note on 568x320 stays dismissed, now on one reason: "the six sizes of docs/standards/05-frontend-architecture.md hold 667x375 as the phone held sideways" | True. The standard lists `667 x 375`, "a phone held sideways", at line 67 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, every `reviewer` bullet | `git diff 0f83ea77ddc75a9727092f1bfb1f9e4256989522..HEAD --stat` | No source file, `VOCABULARY.md` or `INVARIANTS.md` in the diff | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | Same command | No TypeScript file in the diff | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/skull-king, core | `pnpm --filter @borso-app/skull-king run test:core --changed 0f83ea77ddc75a9727092f1bfb1f9e4256989522 --coverage --reporter=verbose` selects no test, as expected of a diff with no code. The test that holds D18 was run by name instead: `pnpm exec vitest run --project core site/src/small-window.test.tsx --reporter=verbose`, 18 tests pass | 0 | PASS |
| C02 | @borso-app/skull-king, e2e | not run: no `api/` or `domain/` file changed | - | PASS |
| C03 | Repository gates | `scripts/pre-push-passed.sh 0f83ea77ddc75a9727092f1bfb1f9e4256989522` prints `knip commitlint` | 0 | PASS |
| C04 | @borso-app/skull-king | Each of the three `*.utils.ts` (`session-cookie`, `join-code`, `sw-cache`) has its sibling `*.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

The revision adds no behaviour. The sentences it adds describe the limit already shipped and a size no app is checked on, so they ask for no new test. The tests of D18 stand in the previous report and passed again in C01.

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | The revision writes to no database and keeps no server state | The diff lists no file under `api/` | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The 1.7 px of A05 counts the field's side padding, which the letters spill into. Without the padding the field has 78 px at 568 px wide, and 94 px at the shipped limit of 600 px. The code stays whole and centred on both pictures.
- Safari was not measured, as the spec row says.

## Verdict: PASS
