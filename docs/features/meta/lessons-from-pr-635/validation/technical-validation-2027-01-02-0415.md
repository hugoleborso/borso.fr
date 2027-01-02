# Technical validation — Friction inventory of PR #635

- Spec: [`../inventory.md`](../inventory.md), section *Result*
- Plan: none (kaizen sweep)
- Branch: claude/lessons-from-pr-635
- Base: d1cc5f80271b799cc661e05bce2f816f2801b31c
- Run at: 2027-01-02T03:43:19Z
- Round: 2, on the fix commit alone, as the brief asks
- Reviewed: a5b486aeb47d522a07ddf84e2965be96c8f5b6a0
- Touched workspaces: @borso-app/last-loop-lepin, @borso-app/mois-des-darons

This report reads `git diff d1cc5f802..HEAD`, one commit, and the functions it touches. The other rows stand in the earlier reports. The commit message dismisses no finding. The fit and the drawing of V1 to V6 stay with `/visual-validation`; this commit changes no layout.

The probes are temporary component tests of the real panel. Their stubbed server holds two loops of one runner and compares `seen` as `didCorrectPunch` does (punch.repository.ts:143). Each Last Loop case was also run with the own-save rule of `selectSeenTime` removed, which is the behaviour before this commit. Every probe was deleted, every changed source file was copied back, and `git status --short` was empty before this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | V1, and the concurrency invariant "A change never wins in silence" | A time typed over a value that another organiser has since changed is refused | apps/last-loop-lepin/site/src/components/organisms/correction-panel.core.ts:48 | `const isOwnSaveStored = storedFinishedAt === sentFinishedAt;` compares times, and `sentFinishedAt` is never cleared, even after an accepted or a refused save. **Case 1, run.** Loop 1 is at 06:42. A saves 06:41, accepted. B saves 06:39. A saves loop 2, so the list is read again and loop 1 shows 06:39. A types 06:38 over it. B puts 06:41 back. A saves loop 2 again, then loop 1. The request says `seen: 06:41`, a time A did not have on screen when typing → 200, and B's 06:41 is overwritten in silence. Expected: `seen: 06:39` → 409, which is what the code did before this commit. **Case 2, run.** A's 06:41 is refused because B stored 06:39. A types 06:38 over 06:39, B saves 06:41, A saves loop 2 then loop 1 → 200. Before this commit: 409. Introduced: this branch. Fix size: two files. Tried here: count the own save only when the draft was typed over the same time as that save (`draft.seenFinishedAt` equals the `seenFinishedAt` sent). Both cases then give 409, and the 6 tests of the panel pass | FAIL (blocking) |
| A02 | Same | The same, when A's own save never reached the database | correction-panel.core.ts:49 | `return draft === null \|\| isOwnSaveStored ? storedFinishedAt : draft.seenFinishedAt;`. **Case, run.** Loop 1 is at 06:42. A saves 06:41 and gets a 503 with nothing stored. A types 06:40. B saves 06:41. A saves loop 2, so the list is read again, then saves loop 1. The request says `seen: 06:41` → 200, and B's 06:41 is overwritten in silence. Before this commit: 409. The fix tried in A01 does not close it. A time alone cannot tell B's 06:41 from A's own save whose answer was lost. The database can, because `didCorrectPunch` writes `recordedByAccountId` with each correction (punch.repository.ts:139). Introduced: this branch | FAIL (blocking) |
| A03 | V3, last sentence | When the answer to the first save is lost, the second is still saved | CorrectionPanel.tsx:81 | Holds when the read that follows succeeds, run by the test at CorrectionPanel.test.tsx:220. **Case where it does not, run.** The answer to 06:41 is lost and the read after it fails too, as in a network cut. A types 06:40 and saves → `seen: 06:42` over 06:41 → 409. It is older than this commit and loses nothing, so by the brief it does not block. The sentence of V3 is still wider than the code | FAIL (non-blocking) |
| A04 | V1 | After a lost answer, a change made by B before the next read is not overwritten | correction-panel.core.ts:49 | Run: A's 06:41 is stored and its answer lost, B saves 06:30, the list is read, A saves 06:40 → `seen: 06:42` over 06:30 → 409 | PASS |

## Round-1 findings (round 2 only)

Rows of `technical-validation-2027-01-02-0400.md`.

| # | Previous row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01 (blocking) | `a5b486aeb` CorrectionPanel.tsx:81. The named case, a 503 after the time was stored and a read that succeeds, now sends `seen: 06:41` and passes. The fix opens A01 and A02 above | PASS |
| R02 | A05 (non-blocking) | `a5b486aeb` tasks.queries.ts:122, `gcTime: REFUSED_PICK_KEPT_MILLISECONDS`. Run by closing and opening the choice: after 11 seconds no alert shows, after 1 second « « Chaque semaine » : trop tard, limite changée. » still shows before any pick. The commit message says an old refusal "no longer shows when its task is opened again", which holds only after ten seconds | FAIL (non-blocking) |
| R03 | D05/R04 (non-blocking) | `a5b486aeb` TasksPage.test.tsx:418, `expect(bodies[1]).toBe(…"seen":{"limit":"${ADOPTED.limit}"}…)`. It fails when the next pick names the failed one, run here | PASS |
| R04 | D03 (non-blocking) | `a5b486aeb` CorrectionPanel.test.tsx:204, `expect(screen.getAllByRole('spinbutton')[0]?.textContent).toBe(shownHours);`. It fails with `isDisabled={false}`, run here | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | the three changed source files read in full | No finding beyond A01 and A02 | PASS |
| B02 | Type assertions are `as const` or `as unknown`, no `any` | the diff read | none added | PASS |
| B03 | Lint and types | `pnpm run lint`, `typecheck` of both applications | all exit 0 | PASS |

## C. Tests pass

`<base>` is d1cc5f80271b799cc661e05bce2f816f2801b31c. `scripts/pre-push-passed.sh <base>` printed nothing, so both runs were made here.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed <base> --coverage --reporter=verbose`: 6 files, 216 tests, `CorrectionPanel.test.tsx` among them | 0 | PASS |
| C02 | @borso-app/mois-des-darons | same command and flags: 9 files, 147 tests, `TasksPage.test.tsx` among them | 0 | PASS |
| C03 | both, e2e | not run: no api/ or domain/ file changed | - | PASS |
| C04 | both | each `*.utils.ts` has its `*.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | V3: the second save passes when the answer to the first was lost | `corrects its own correction when the answer to the first one was lost` at CorrectionPanel.test.tsx:220; `expect(corrections[1]?.body).toMatchObject({ seen: { finishedAt: corrected } })`. It fails without the own-save rule, run here | PASS |
| D02 | V1: a change by somebody else is still refused after an own save | `says the time on screen when typing began once somebody else changed it` at correction-panel.core.test.ts:104 covers a stored time that differs from the one sent. No test has somebody else store that same time, which is A01 and A02. The fix of those rows needs it | FAIL (non-blocking) |
| D03 | An old refusal is forgotten | (none found). With the `gcTime` line removed, all 33 tests of `TasksPage.test.tsx` still pass, run here | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | All write paths | Any added or changed | The diff changes no file under `api/`. `didCorrectPunch` still decides in one `UPDATE … WHERE`, with `inArray(loopPunchesTable.finishedAt, [seenFinishedAt, correction.finishedAt])` at punch.repository.ts:143. It is only as right as the `seen` it receives, which A01 and A02 show to be wrong | PASS |

## Blocking findings

- A01 — Last Loop: after one's own save was accepted or refused, another organiser's later change back to that same time is overwritten in silence. It was refused before this commit.
- A02 — Last Loop: after one's own save failed without being stored, another organiser's save of that same time is overwritten in silence. It was refused before this commit.

## Non-blocking findings

- A03 — Last Loop: when the answer and the read after it are both lost, one's own next time is still refused. Older than this commit, nothing lost.
- R02 — Mois des darons: an old refusal still shows when the choice is reopened within ten seconds.
- D02 — no test has somebody else store the time one sent.
- D03 — no test holds the ten seconds.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- A02 and V3 pull against each other as long as the browser decides alone, because it sees the same time in both cases. Could the server decide, by accepting a correction when the stored time was last recorded by the same account? By reading, that would close A01, A02 and A03 together and make `selectSeenTime` unnecessary. It was not built or run here, and it assumes two organisers never share an account.

## Verdict: FAIL
