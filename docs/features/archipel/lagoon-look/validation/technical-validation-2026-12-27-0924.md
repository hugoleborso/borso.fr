# Technical validation — Archipel looks like its own icon, and every screen says what is happening

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/wonderful-ride-qsvrhg
- Base: 8c41ee4db2931b5bfdac0468054165f4a4f3f0d0
- Run at: 2026-12-27T09:28:46Z
- Round: 1
- Reviewed: 8b7bdd199109513cdf1bfd0c4fb6d5a897549e4d
- Touched workspaces: `@borso-app/archipel`

This is round 1 of the revision made since [the report of 08:35](./technical-validation-2026-12-27-0835.md), which passed. It reads how the merge `08636fea4` was resolved in archipel, and the documents of `331e40987` and `8b7bdd199`. What `main` brought by itself, other apps included, was reviewed on `main`. The other rows of the spec stand in the earlier reports and are left out.

0 use cases of this diff routed to /visual-validation; out of scope for this report.

`O` is `apps/archipel/site/src/components/organisms`, `L` is `apps/archipel/site/src/lib` and `B` is `apps/archipel/browser`.

Two probe files, removed before this report, drove a real Chromium. One opened the longest absence at six window sizes, before and after a failed press of « Reprendre ma place », and the notice of a failed move at three sizes. The other measured names in the open seat and photographed them at 12 pixels per point.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 14, with the « no scroll » invariant of `CLAUDE.md` | The panel of an absence stays whole, without scrolling, when the seat could not be taken back | O/AbsenceSheet.tsx, the `hasResumeFailed` paragraph above the button | Six seats, cities game, longest absence (`TABLE_SHEETS`, « the longest absence »), 375 x 540. `POST /resume` answers 500: the panel becomes 506 px of content in 486 px and scrolls by 20 px. Before the press it is 478 in 478. The button can still be pressed, but its lower rim and the space under it are cut. It does not scroll at 375 x 667, 320 x 568 or 1280 x 720. Introduced: this branch, by the merge resolution. Fix size: one file | FAIL (blocking) |
| A02 | Behaviour 14 | A failed return is said in the new panel, and can be tried again | O/AbsenceSheet.tsx and O/GameScreenSheets.tsx | `resumeStatus={resumeSeat.status}` and `isDisabled={resumeStatus === 'pending'}`. `useAbsencePanel` keeps the panel open while `isAway` | PASS |
| A03 | Behaviour 13, « A refused action always shows its sentence » | A refusal still closes the pieces, next to the failure notice of `main` | L/refused-send.hook.ts, L/game-send.hook.ts, O/GameScreen.tsx | `useRefusedSend(play, own, revision, { onSend: failure.clear, onRefused })` and `setSheet((open) => (open === 'build' ? null : open))` | PASS |
| A04 | Behaviours 1 and 16 | The notice of `main` takes the panel of the new look | atoms/FailedSendNotice.tsx | `bg-panel-face text-no shadow-panel`. No `parchment` or `gold-deep` is left under `site/src`. In the probe it is 202 x 28 px and whole at 320, 375 and 1280 px | PASS |
| A05 | Behaviour 16 | The screens both sides changed keep the new look and gain the alert of `main` | O/HomeScreen.tsx, O/JoinScreen.tsx, O/CreateSeatsScreen.tsx, O/LobbyScreen.tsx, O/VictoryScreen.tsx | Beside `role="alert"` and the failure inside each lobby sheet, nothing of this branch changes in them | PASS |
| A06 | Decided after the go | « The answers to an own offer share one height of colour band per row » | O/OwnOfferTray.tsx, molecules/OfferAnswerButton.tsx | The new line describes the code that A04 of the report of 08:35 checked | PASS |

### Dismissed finding of the previous report

| # | Row | Reason given in `331e40987` | Check | Verdict |
|---|---|---|---|---|
| R01 | A02 | « with two accents on one capital the ink still stands 0.31 px clear of the face, and the 3 px gap of SeatTile.tsx:79 cannot grow without the face touching the ring » | Both halves are false. **The ink:** the report said the ink starts 0.31 px above the bottom of the face, so it overlaps in height. `Ệ Ẫ Ổ` does stay clear, because its double accents stand beside the disc. `ỆẪỔỆẪỔỆẪỔ`, on the open seat among 6 at 375 x 667, does not: in the picture the tilde of the first `Ẫ` touches the disc. **The gap:** at 4 px the ink is 0.69 px under the face, and the tightest names measured (`Émile-Édouard Châtelain`, `Maximilienne-Alexandrine`) keep 1.05 px between the face and the ring. At 5 px they keep 0.55 px. What a wider gap breaks is the 1.5 px the test asks over the face, not contact with the ring | FAIL (blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint and types | `pnpm exec oxlint --type-aware` on `site/src/components` and `site/src/lib`, and `pnpm --filter @borso-app/archipel run typecheck` | Both exit 0 | PASS |
| B02 | Type assertions and `any` | `grep -nwE 'any\|as'` on the files the merge resolved | No match | PASS |
| B03 | Standards checklist, every `reviewer` bullet | The sources resolved by hand read against each bullet: `FailedSendNotice`, `AbsenceSheet`, `GameScreenSheets`, `game-send.hook`, `refused-send.hook`, and the changed parts of `GameScreen` and `HomeScreen` | No finding beyond A01. `resumeStatus` replaces a boolean by one status, as the bullet on props asks | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed 8c41ee4db2931b5bfdac0468054165f4a4f3f0d0 --coverage --reporter=verbose` (23 files, 468 tests, `GameScreen.test.tsx` among them; the coverage table is empty, 0 of 0 statements) | 0 | PASS |
| C02 | @borso-app/archipel | e2e: not run: no `api/` or `domain/` file of archipel changed | n/a | PASS |
| C03 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:browser short-table --reporter=verbose` (23 tests, the longest absence among them, without a failure) | 0 | PASS |
| C04 | @borso-app/archipel | Every `*.utils.ts` has its sibling test: 0 missing | 0 | PASS |

`scripts/pre-push-passed.sh 8c41ee4db2931b5bfdac0468054165f4a4f3f0d0` printed no gate and exited 1, so every run above is this agent's own.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 14. A failed return is said in the panel, and offered again | O/AbsenceSheet.test.tsx « says inside the sheet that taking the seat back failed, and offers it again », `expect(sheet.getByRole('alert').textContent).toBe(...)` and `.disabled).toBe(false)`. Whole screen: O/GameScreen.test.tsx:656 « says inside its sheet that taking the seat back failed, until it is tried again » | PASS |
| D02 | 14. The panel stays whole after a failed return | None. B/short-table.browser.test.ts « holds $name in a sheet without scrolling » opens the longest absence but never fails the return, so it passes while A01 is broken | FAIL (blocking) |
| D03 | 13. A refusal closes the pieces | O/wide-table.test.tsx « closes the pieces when an action is refused, so its sentence is read in the log they covered ». Red probe: with `onRefused` no longer passed on in `game-send.hook.ts`, this test alone fails, 1 of 344 | PASS |
| D04 | A move, an answer or a reaction that failed is said, until it is tried again | O/GameScreen.test.tsx:601, :619, :637 and :648, `expect(readNotice()).toBe(failed)` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the revision write to a database or keep state on the server? | `git diff --stat 8c41ee4db HEAD -- apps/archipel` lists only files under `site/src` | PASS |

## Blocking findings

- A01 — on a 375 x 540 phone, the longest absence scrolls by 20 px once taking the seat back has failed.
- D02 — no test opens that panel after a failure, so nothing catches A01.
- R01 — the reason that dismisses the double accents is false. A name can touch the face, and the gap can grow by 1 px without the face touching the ring.

## Non-blocking findings

None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The code R01 is about is unchanged and stays non-blocking. Only the reason blocks. A true reason in a later commit, or a fix, closes it.
- The spec is incomplete on a send that fails. No line names the notice at the top of the game or the failure inside the panel of an absence. Both come from `main`.
- On a phone the notice covers part of the row of seats while it shows, the viewer's own points included (seen at 375 x 667). Is that the place wanted in the new look?
- At 568 x 320 the longest absence already scrolls before any failure (350 px of content in 288). The revision did not introduce it. Is that size one the game must fit?
- D30 of the visual report of 08:50, dismissed in `8b7bdd199`, belongs to the visual validator and was not checked again here.
- `pnpm run test:mutation` was not run, as the session runs it.
- The probe files were removed and the altered source put back. `git status` was empty before this report.

## Verdict: FAIL
