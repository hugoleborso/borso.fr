# Technical validation — A table playing with the expansion counts its cards

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/focused-thompson-del30v
- Base: 015943c90937b3f79e528aa0b4448983d4d16e86
- Run at: 2027-01-02T01:47:57Z
- Round: 1 (on the revision made since [`technical-validation-2027-01-02-0122.md`](technical-validation-2027-01-02-0122.md), which passed)
- Reviewed: 85c1378988957226db97d0c9dbd2bab56de1c213
- Touched workspaces: @borso-app/skull-king

This report reads only `git diff 015943c90937b3f79e528aa0b4448983d4d16e86..HEAD`. Its code is one commit, `85c137898`: `HomeScreen.tsx`, `JoinGameForm.tsx`, `tokens.css` and `small-window.test.tsx`. Every other row of the spec stands in the earlier reports and is left out. The previous report has no finding, and no commit since dismisses one. Paths are relative to `apps/skull-king/`.

`D18` is the last row of *Decided after the go*: "On a phone held sideways, home puts the code beside `Jouer`, on one line, and hides its title while a name is typed or a refusal shows".

1 use case routed to /visual-validation; out of scope for this report.

"Measured" below means the built site in Chromium, its API answered by a stub, with `WWWW` typed in the code field.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | D18 | The plan does not hold this decision | `plan/plan.md` | spec amended after the plan; files taken from the diff | PASS |
| A02 | D18 | Sideways, the code sits beside `Jouer`, on one line | site/src/components/organisms/HomeScreen.tsx:201, JoinGameForm.tsx:29, site/src/styles/tokens.css:5 | `short:gap-3 sideways:flex-row sideways:items-end sideways:gap-2`; `sideways:min-w-0 sideways:flex-1`; `@custom-variant sideways (@media (width >= 600px) and (height < 450px));`. Measured at 600x330, 640x330, 667x335 and 844x335: both end on the same pixel, and the four letters of the code are not cut | PASS |
| A03 | D18 | The title leaves while a name is typed | HomeScreen.tsx:108 | `(isNameFieldShown \|\| shownRejection !== null) && 'sideways:sr-only'`. It stays readable by a screen reader | PASS |
| A04 | D18 | The title leaves while a refusal shows | HomeScreen.tsx:108 | Same line. Measured at 667x335 with a refusal and « 3 joueurs minimum » together: the code ends at 323 px and the page does not move | PASS |
| A05 | D18 | "It takes 372 px" before, "It now fits in 330" | HomeScreen.tsx:104-108 | Measured at 599x335, where the old layout still applies: the page moves by 37 px, so 372. At 640x330 it does not move, empty, naming or refused | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, every `reviewer` bullet | `HomeScreen.tsx` and `JoinGameForm.tsx` read in full | No finding. The page is sized on `h-svh`, the conditional class has two states, both forms use `useForm`, and the disabled `Jouer` keeps its line saying why | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nwE "any\|as [A-Z][A-Za-z]+"` on the three TypeScript files | Prints nothing | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/skull-king, core | `scripts/pre-push-passed.sh 015943c90937b3f79e528aa0b4448983d4d16e86` prints `typecheck-skull-king knip architecture-externals oxlint tests-skull-king commitlint`. Run again here without coverage, `run test:core --changed 015943c90937b3f79e528aa0b4448983d4d16e86 --reporter=verbose`: 4 files, 58 tests, `small-window.test.tsx` and `RootPage.test.tsx` among them | 0 | PASS |
| C02 | @borso-app/skull-king, e2e | not run: no `api/` or `domain/` file changed | - | PASS |
| C03 | @borso-app/skull-king, screens | `pnpm screens skull-king --only 'home\|unknown'`: `no defect on 21 screens and sheets, 444 measures` | 0 | PASS |
| C04 | @borso-app/skull-king | Each of the three `*.utils.ts` (`session-cookie`, `join-code`, `sw-cache`) has its sibling `*.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

Each probe changed `HomeScreen.tsx`, ran `small-window`, `narrow-window` and `HomeScreen` tests (36), then restored the file.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | D18: the code sits beside `Jouer` sideways | `keeps home whole on a phone held sideways in Safari, a name being typed or not` at site/src/small-window.test.tsx:371; `expect(getClassNames(controls)).toContain('sideways:flex-row')`. It fails once `sideways:flex-row` is removed | PASS |
| D02 | D18: the title leaves while a name is typed | Same test; `expect(getClassNames('h1')).toContain('sideways:sr-only')` after `press('Ajouter un joueur')`. It fails once the naming half of the condition is removed | PASS |
| D03 | D18: the title leaves while a refusal shows | (none found). With `\|\| shownRejection !== null` removed from HomeScreen.tsx:108, the 36 tests still pass. Failing case, measured at 667x335: three players seated, `Jouer` refused with a 400, then one player removed. The refusal and « 3 joueurs minimum » show together. With the title left in place the code ends at 344 px, 9 px under the edge, which is the defect this commit fixes. `pnpm screens` measures 667x375, where the page needs 356 px (computed), so it would not see it either | FAIL (blocking) |
| D04 | D18: home fits whole in Safari sideways, on a real page | routed to /visual-validation. Its last report, `visual-validation-2027-01-02-0102.md`, was written before this commit | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | The revision writes to no database and keeps no server state | `git diff 015943c90937b3f79e528aa0b4448983d4d16e86..HEAD --stat` lists no file under `api/` | PASS |

## Blocking findings

- D03 — No test holds the title leaving home while a refusal shows. The shipped code is right; removing that half of the condition keeps every test green and cuts the code sideways.

## Non-blocking findings

None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The sideways layout starts at 600 px wide. At 568x320, a smaller phone held sideways, home keeps the two rows: the code ends at 334 px and the page scrolls 52 px (measured). That size is not one of the six every app covers, so it is no finding. Is 600 px the intended limit, when D18 says "a phone held sideways" without one?

## Verdict: FAIL
