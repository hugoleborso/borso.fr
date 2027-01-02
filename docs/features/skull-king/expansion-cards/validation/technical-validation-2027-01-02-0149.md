# Technical validation — A table playing with the expansion counts its cards

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/focused-thompson-del30v
- Base: 015943c90937b3f79e528aa0b4448983d4d16e86
- Run at: 2027-01-02T01:52:03Z
- Round: 2 (of [`technical-validation-2027-01-02-0144.md`](technical-validation-2027-01-02-0144.md), which failed on D03)
- Reviewed: 0f83ea77ddc75a9727092f1bfb1f9e4256989522
- Touched workspaces: @borso-app/skull-king

This report reads only `git diff 85c1378988957226db97d0c9dbd2bab56de1c213..HEAD`. Its one commit, `0f83ea77d`, changes one code file, `apps/skull-king/site/src/small-window.test.tsx`. No shipped code changed. Every other row of the spec stands in the earlier reports and is left out. 0 use cases of this revision routed to /visual-validation.

D03 is fixed. What fails is one sentence of the commit message, the second reason it gives for dismissing the note on 568x320. The dismissal itself still holds on its first reason.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Last row of *Decided after the go* | The fix changes no behaviour | `git diff 85c1378988957226db97d0c9dbd2bab56de1c213..HEAD --stat` | Three files: `small-window.test.tsx`, the previous report and a hook count | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | D03: no test held the title leaving home while a refusal shows | `0f83ea77d` small-window.test.tsx:397-405. The test seats three players, has `Jouer` refused, then asserts `expect(getClassNames('h1')).toContain('sideways:sr-only')`. With `\|\| shownRejection !== null` removed from HomeScreen.tsx:108, it now fails at line 402 | PASS |
| R02 | Note on 568x320, dismissed: "the six sizes of docs/standards/05-frontend-architecture.md hold 667x375 as the phone held sideways" | True. The standard lists `667 x 375`, "a phone held sideways", and says every application "is checked on no other" size than the six | PASS |
| R03 | Same note, dismissed: "under 600 px two halves leave the code too narrow beside the key and past games buttons" | False from 568 to 599 px. Measured on the local server with the `sideways` variant of `tokens.css` lowered to 500 px, and `WWWW` typed: at 568x320 the code has 110 px and needs 108.3, and at 599 it has 125.5. It is too narrow only at 560 and below (106 px). At 568x320 the page no longer scrolls, empty or naming (320 px high), where the shipped layout runs to 372. The two buttons do not normally show together either: the key needs `account === null`, and the games are fetched only when signed in and dropped at sign-out | FAIL (blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, every `reviewer` bullet | The diff holds no source file, `VOCABULARY.md` or `INVARIANTS.md`. The test was read against the test-name bullet | "keeps home whole on a phone held sideways in Safari, a name typed or a refusal shown" states the behaviour and both conditions | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nwE "any\|as [A-Za-z]+"` on the test file | One `as const` at line 335. The other matches are test titles | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/skull-king, core | `scripts/pre-push-passed.sh 85c1378988957226db97d0c9dbd2bab56de1c213` prints `typecheck-skull-king knip architecture-externals oxlint tests-skull-king commitlint`. Run again here without coverage, `run test:core --changed 85c1378988957226db97d0c9dbd2bab56de1c213 --reporter=verbose`: `small-window.test.tsx`, 18 tests | 0 | PASS |
| C02 | @borso-app/skull-king, e2e | not run: no `api/` or `domain/` file changed | - | PASS |
| C03 | @borso-app/skull-king | Each of the three `*.utils.ts` (`session-cookie`, `join-code`, `sw-cache`) has its sibling `*.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

Each probe changed `HomeScreen.tsx`, ran `small-window.test.tsx`, then restored the file.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | The title leaves while a refusal shows | `keeps home whole on a phone held sideways in Safari, a name typed or a refusal shown` at site/src/small-window.test.tsx:371; line 402, `expect(getClassNames('h1')).toContain('sideways:sr-only')`, after line 401 has checked that no name field is open. Fails without the refusal half of the condition | PASS |
| D02 | The title leaves while a name is typed | Same test, line 394, same assertion after `press('Ajouter un joueur')`. Still fails without the naming half | PASS |
| D03 | The code sits beside `Jouer` sideways | Same test, line 381, `expect(getClassNames(controls)).toContain('sideways:flex-row')`. Still fails without the class | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | The revision writes to no database and keeps no server state | The diff lists no file under `api/` | PASS |

## Blocking findings

- R03 — The commit message says the code is too narrow under 600 px. Measured, it fits from 568 px. No shipped behaviour is wrong: either correct the reason on the record and keep 600 px, which R02 justifies alone, or lower the limit to 568 px.

## Non-blocking findings

None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- R03 is blocking because the validator's rules make a false dismissal reason blocking, not because something breaks for a player.
- The 568 px measure leaves 1.7 px of room with the widest letters, in Chromium on Linux. Safari was not measured.

## Verdict: FAIL
