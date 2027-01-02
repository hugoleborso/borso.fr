# Technical validation — Friction inventory of PR #635

- Spec: [`../inventory.md`](../inventory.md), section *Result*
- Plan: none (kaizen sweep)
- Branch: claude/lessons-from-pr-635
- Base: d1cc5f80271b799cc661e05bce2f816f2801b31c
- Run at: 2027-01-02T03:48:07Z
- Round: 2
- Reviewed: 44261e032db0fcaad0e61c3387886da942a4c80d
- Touched workspaces: @borso-app/last-loop-lepin, @borso-app/mois-des-darons

This report reads `git diff d1cc5f802..HEAD -- apps`, as the brief asks. That range is wider than the one since the last review. The other rows stand in the earlier reports. Two points are decided by the brief and not reopened: an own edit after a lost answer is refused, and a refusal may show again for ten seconds after the choice is closed. 1 use case, the look of a disabled button, is routed to /visual-validation; out of scope for this report.

The probe was a temporary component test of the real panel, over a stubbed server that compares `seen` as `didCorrectPunch` does (punch.repository.ts:143). It was deleted, every mutated source file was copied back, and `git status --short` was empty before this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Brief | The production code of the correction panel equals that of d1cc5f802 | CorrectionPanel.tsx, correction-panel.core.ts | `git diff --stat d1cc5f802..HEAD` on both files and on `correction-panel.core.test.ts` prints nothing, and `grep -rn selectSeenTime apps` finds nothing | PASS |
| A02 | V3 | "When the answer to the first save is lost, the second is refused and the field shows the first" | apps/last-loop-lepin/site/src/components/organisms/CorrectionPanel.tsx | `setDraft({ time, seenFinishedAt });` keeps the time seen before the first save. Run: 06:41 stored and answered 503, then 06:40 typed → `seen: 06:42` → 409, the message names 06:40, the field reads 06:41 | PASS |
| A03 | V3 | "it never guesses" | CorrectionPanel.tsx | `seenFinishedAt: finishedAt` is the only source besides a save the server accepted, `keepLaterDraft(latest, timeOfDay, corrected)` | PASS |
| A04 | Row 27, V4 | A refused pick is forgotten after ten seconds | apps/mois-des-darons/site/src/lib/queries/tasks.queries.ts:122 | `gcTime: REFUSED_PICK_KEPT_MILLISECONDS,` with `const REFUSED_PICK_KEPT_MILLISECONDS = 10_000;` | PASS |
| A05 | Row 29 | A disabled button looks disabled, "in `button-styles.ts`, which every `Button` and `ButtonLink` reads" | apps/last-loop-lepin/site/src/components/atoms/button-styles.ts:6 | `disabled:cursor-not-allowed disabled:opacity-50`, and `data-disabled:opacity-50` on the time beside it at TimeOfDayField.tsx:28 | PASS |

## Round-1 findings (round 2 only)

Rows of `technical-validation-2027-01-02-0415.md`.

| # | Previous row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01 (blocking) | `44261e032` removes `selectSeenTime`. The panel is again the code that answered 409 in both cases of that row, by that report's own runs | PASS |
| R02 | A02 (blocking) | `44261e032`, same removal. The reason in the commit message, "The browser cannot tell its own save from the same time set by somebody else", holds: the list it reads holds the same time in both cases. "The edit is refused instead" holds, see A02 above | PASS |
| R03 | A03 (non-blocking) | `44261e032` inventory.md, V3 no longer promises the second save | PASS |
| R04 | D02 (non-blocking) | `44261e032` CorrectionPanel.test.tsx:220. The time one sent is stored when the list is read again, whoever stored it, and `seen` stays the older one | PASS |
| R05 | D03 (non-blocking) | `44261e032` TasksPage.test.tsx:418. It fails with the `gcTime` line removed, and with 11 seconds in place of 10, both run here | PASS |

The previous R02, the refusal shown again within ten seconds, is settled by the brief and has no row.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | `button-styles.ts`, `TimeOfDayField.tsx` and `tasks.queries.ts` read in full | no finding | PASS |
| B02 | Type assertions are `as const` or `as unknown`, no `any` | the diff read | none added | PASS |
| B03 | Lint and types | `oxlint` on the touched folders, `typecheck` of both applications | no error | PASS |

## C. Tests pass

`<base>` is d1cc5f80271b799cc661e05bce2f816f2801b31c. `scripts/pre-push-passed.sh <base>` printed nothing, so both runs were made here.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed <base> --coverage --reporter=verbose`: 15 files, 327 tests, `CorrectionPanel.test.tsx` among them | 0 | PASS |
| C02 | @borso-app/mois-des-darons | same command and flags: 9 files, 148 tests, `TasksPage.test.tsx` among them | 0 | PASS |
| C03 | both, e2e | not run: no api/ or domain/ file changed | - | PASS |
| C04 | both | each `*.utils.ts` has its `*.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | V3: after a lost answer, the second save names the time seen before the first, which the server refuses | `claims to have seen no time it was not shown when the answer to a save was lost` at CorrectionPanel.test.tsx:220; `expect(corrections[1]?.body).toMatchObject({ seen: { finishedAt: PUNCH.finishedAt } })`. It fails when the panel sends the stored time instead, run here | PASS |
| D02 | V3: after a refusal the field shows the stored time | `shows the time another organiser saved when a correction made over the old one is refused` at CorrectionPanel.test.tsx:240; `expect(readTime()).toBe(formatHourMinute(new Date(corrected)))` | PASS |
| D03 | V3: a runner reopened during the save takes no time | `takes no time during a save for a runner closed and opened again, then corrects over the saved one` at CorrectionPanel.test.tsx:177; `expect(screen.getAllByRole('spinbutton')[0]?.textContent).toBe(shownHours)` | PASS |
| D04 | A refused pick is forgotten after ten seconds | `forgets a refused pick ten seconds after the choice is closed` at TasksPage.test.tsx:418; `expect(screen.queryByRole('alert')).toBeNull()` | PASS |
| D05 | After a failed pick, the next one names the stored limit | `takes the next pick over the stored limit when the first one failed` at TasksPage.test.tsx:436; `expect(bodies[1]).toBe(…"seen":{"limit":"${ADOPTED.limit}"}…)` | PASS |
| D06 | Row 29: a disabled button looks disabled | routed to /visual-validation | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | All write paths | Any added or changed | No file under `api/` is in the diff. The correction is still decided by one `UPDATE … WHERE`, `inArray(loopPunchesTable.finishedAt, [seenFinishedAt, correction.finishedAt])` at punch.repository.ts:143, and `seen` is again a time its author was shown | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- V3 describes an organiser who stays on the open runner. Run here: if he closes and reopens the runner after the lost answer, the field shows 06:41, and his 06:40 is then saved with no refusal. He has seen the stored time, so this is right.
- The last visual report reviewed d1cc5f802 and ended on FAIL for D5, the disabled button. `25dc70f5b` changes that style after it. Has the new look been seen on a screen since? No later visual report is in the folder.

## Verdict: PASS
