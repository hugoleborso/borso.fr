# Technical validation — Archipel looks like its own icon, and every screen says what is happening

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/wonderful-ride-qsvrhg
- Base: 8c41ee4db2931b5bfdac0468054165f4a4f3f0d0
- Run at: 2026-12-27T09:37:31Z
- Round: 2
- Reviewed: 6c9fac4b151e65948273dd091c046a2be9271b1f
- Touched workspaces: `@borso-app/archipel`

This is round 2 of [the report of 09:24](./technical-validation-2026-12-27-0924.md), which failed. It reads only `8b7bdd199109513cdf1bfd0c4fb6d5a897549e4d..HEAD`, which is the commit `6c9fac4b1`. The other rows of the spec stand in the earlier reports and are left out.

0 use cases of this diff routed to /visual-validation; out of scope for this report.

`O` is `apps/archipel/site/src/components/organisms`, `M` is `apps/archipel/site/src/components/molecules` and `B` is `apps/archipel/browser`.

Two probe files, removed before this report, drove a real Chromium. One opened the longest absence at eight window sizes, before a failed return, after it, during a second try and after that one failed. The other measured twelve names in the open seat, among 4 to 6 seats at 320, 375 and 390 px, with a gap of 3, 4 and 5 px.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 14 | The failure is still said in the panel, and the return can still be tried again | O/AbsenceSheet.tsx, the header | `{hasResumeFailed ? (<p role="alert" className="text-no text-lg">` takes the place of `heading`. In the probe the title comes back while the second try is pending, and the message comes back when it fails | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01, the panel scrolls by 20 px at 375 x 540 once the return has failed | `6c9fac4b1` O/AbsenceSheet.tsx. In the probe nothing scrolls after the failure at 375 x 540, 320 x 568, 375 x 667, 390 x 650, 667 x 375, 844 x 390 and 1280 x 720. The header stays 68 px high before and after, also at 320 px where the message takes two lines. The button is whole at 375 x 540, its bottom at 520 of 540 px | PASS |
| R02 | D02, no test opens that panel after a failure | `6c9fac4b1` B/short-table.test-utils.ts, `failToResume` and the entry « the longest absence, once taking the seat back failed », asserted by `expect(scrolling).toEqual([])` at B/short-table.browser.test.ts:132. Red probe: with the previous `AbsenceSheet.tsx` put back, this test alone fails, `expected [ 'SECTION' ] to deeply equal []` | PASS |
| R03 | R01, the false reason that dismissed the double accents | `6c9fac4b1` gives a new reason, and its claims hold. **A name can touch the face:** the ink of `ỆẪỔỆẪỔỆẪỔ` starts 0.31 px above the bottom of the face. **A wider gap breaks the 1.5 px over the face:** a name of two lines keeps 1.55 px there today and 1.05 px with a gap of 4 px. Clearing the 0.31 px by the gap alone would leave about 1.4 px (computed, each pixel of gap takes half a pixel over the face). With `gap-y-[4px]` in M/SeatTile.tsx, 14 of 60 tests of `seat-row` fail at 320 and 375 px, all on `LEAST_ROOM_OVER_FACE`, which is at the line cited, B/seat-row.test-utils.ts:82. **For every name of two lines:** each name of the probe that takes two lines falls to 1.05 px in at least one table. **It stays readable:** seen in the enlarged pictures at 320, 375 and 390 px | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, every `reviewer` bullet | O/AbsenceSheet.tsx read in full, with the blueprint `organism-presentational` it names | No finding. It takes every value as a prop and fetches nothing, and the message reuses the existing key `lobby:failed` | PASS |
| B02 | Type assertions and `any` | `grep -nwE 'any\|as'` on O/AbsenceSheet.tsx and B/short-table.test-utils.ts | Only `as const` | PASS |
| B03 | Lint and types | `pnpm exec oxlint --type-aware` on the three changed code files, and `pnpm --filter @borso-app/archipel run typecheck` | Both exit 0 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed 8b7bdd199109513cdf1bfd0c4fb6d5a897549e4d --coverage --reporter=verbose` (12 files, 348 tests, `AbsenceSheet.test.tsx` and `GameScreen.test.tsx` among them; the coverage table is empty, 0 of 0 statements) | 0 | PASS |
| C02 | @borso-app/archipel | e2e: not run: no `api/` or `domain/` file changed | n/a | PASS |
| C03 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:browser short-table --reporter=verbose` (24 tests, both longest absences among them) | 0 | PASS |
| C04 | @borso-app/archipel | Every `*.utils.ts` has its sibling test: 0 missing | 0 | PASS |

`scripts/pre-push-passed.sh 8b7bdd199109513cdf1bfd0c4fb6d5a897549e4d` printed no gate and exited 1, so every run above is this agent's own.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 14. A failed return is said in the panel, and offered again | O/AbsenceSheet.test.tsx:92 « says that taking the seat back failed where the title stood, and offers it again », `expect(sheet.getByRole('alert').textContent).toBe(i18next.t('failed', { ns: 'lobby' }))` and `.disabled).toBe(false)` | PASS |
| D02 | 14. The panel stays whole after a failed return | B/short-table.browser.test.ts:125 « holds $name in a sheet without scrolling », `expect(scrolling).toEqual([])`, proved red in R02 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the revision write to a database or keep state on the server? | The diff changes no file under `apps/archipel/api` or `apps/archipel/domain`. Its only source file is O/AbsenceSheet.tsx | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- While the failure shows, the words « Un robot a joué 12 tours pour toi » and the reason under them are gone from the screen. The robot's face, the summary and the accessible name of the panel stay, and the player read the title before pressing. Is that the wording wanted for behaviour 14? The spec does not name a failed return.
- At 568 x 320 the longest absence scrolls before and after a failure alike (350 px of content in 288). The previous report already noted it, and this fix does not change it.
- « For every name of two lines » in the commit message is true of each name, not of each table. `W` 24 times keeps 3.75 px or more over the face at 320 px with a gap of 4 px, and falls to 1.05 px at 375 px.
- The fix was measured in Chromium, not in Safari.
- `pnpm run test:mutation` was not run, as the session runs it.
- The probe files were removed and the altered sources put back. `git status` was empty before this report.

## Verdict: PASS
