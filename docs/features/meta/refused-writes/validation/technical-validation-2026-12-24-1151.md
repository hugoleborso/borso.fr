# Technical validation — A refused write takes back only its own change

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change)
- Branch: claude/lessons-from-pr-574
- Base: c83c633b9308448eb16ff09438184d8328ca1968
- Run at: 2026-12-24T11:59:34Z
- Round: 2
- Reviewed: db2b309c38c2d206b7ecab7e00730462ff604cde
- Touched workspaces: @borso-app/pragma

The previous report ([1135](./technical-validation-2026-12-24-1135.md)) was a round 1 that failed, so this round reads only `b5dc7c461629308d8cb809a97bbf5208bcad54de..HEAD`, one commit. The other rows stand in the earlier reports. 0 use cases of this diff routed to /visual-validation; out of scope for this report.

Layout was measured with Playwright on the local app, its writes answered 500, at 320, 375 and 1280 px. "Before this commit" means the same page with this commit's header classes removed. Every file changed for a check was restored.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 8, and the commit's "so the menu beside it no longer moves" | The setlist menu keeps its corner beside a refusal | apps/pragma/site/src/components/molecules/PageHeader.tsx:74, SetlistHeaderActions.tsx:135, :140, :145 | `has-[[role=alert]]:contents` and `order-last basis-full`. After a refused rename the menu stays at x 315, y 52 at 375 px, and x 1112, y 72 at 1280 px. Before this commit it went to x 16, y 114 and x 679. A refused deletion keeps it at x 315 too (measured) | PASS |
| A02 | 8, and the 375 px rule of `CLAUDE.md` | The rename form stays usable on a phone while a refusal shows | PageHeader.tsx:74 with SetlistHeaderActions.tsx:114 | `contents` makes the form `flex flex-1 items-center gap-2 min-w-0` a direct item of the title's row, where it has no width of its own to make it wrap. **Case**: `/setlists/:id` at 375 × 667, rename, Save, the server answers 500, then More actions, rename again. The field is 26 px wide, Save runs from x 308 to 405, and Cancel starts at x 412, off the screen. The page does not scroll sideways, so Cancel cannot be reached. The same happens when the refused write was the deletion, and at 320 px (Cancel at x 385). Before this commit the form took its own line: field 186 px, Save at x 210, Cancel at x 315 (all measured). The commit brings the defect | FAIL (blocking) |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A07, a member who left the page of a setlist being deleted is pulled to the list | `db2b309c3` apps/pragma/site/src/components/organisms/SetlistHeaderActions.tsx:62, `deleteSetlist.mutate({ setlistId }, { onSuccess: onDeleted });` | PASS |
| R02 | D06, its missing test | `db2b309c3` SetlistEditorPage.test.tsx:134, `leaves a member where they went before the answer`, asserted at :146, `expect(await screen.findByText(shown)).toBeTruthy()`. It fails with the old `mutateAsync(…).then(…)` line (measured) | PASS |
| R03 | D09, no test of the words of a refused deletion | `db2b309c3` SetlistEditorPage.test.tsx:135, `says a refused deletion`. It fails with the alert removed (measured) | PASS |
| R04 | D07 and D08, dismissed as "a test of code the review read as right" | The claim holds: both rows of 1135 say "The code is right", and this commit does not touch that code | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed-files>` | exit 0, no output | PASS |
| B02 | No assertion but `as const` / `as unknown`, no `any` | `grep -nP` on the 3 changed code files | no hit | PASS |

## C. Tests pass

`<reviewed-sha>` is b5dc7c461629308d8cb809a97bbf5208bcad54de.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <reviewed-sha> --coverage --reporter=verbose`, 32 files, 292 tests, with `SetlistEditorPage.test.tsx` and its three new cases | 0 | PASS |
| C02 | e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C03 | mutation | not run: no `.core`, `.utils`, `.adapter` or `.hook` file changed | n/a | PASS |
| C04 | typecheck | `pnpm --filter @borso-app/pragma run typecheck` | 0 | PASS |
| C05 | `*.utils.ts` siblings | `find` over apps/pragma: each has its `.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 8. An accepted deletion still opens the setlists | `opens the setlists once the deletion is accepted` at SetlistEditorPage.test.tsx:133, asserted at :146 | PASS |

R02 and R03 hold the other two behaviours of this diff.

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none on a server | Does the diff write to a database? | `git diff --name-status <reviewed-sha>..HEAD` lists no `.service.ts`, `.repository.ts`, `.controller.ts`, `api/` or `domain/` file, and no new module-level state | PASS |

## Blocking findings

- A02 — In Pragma on a phone, renaming a setlist while a refusal shows gives a 26 px field, a cut Save and a Cancel off the screen. New in this commit.

## Non-blocking findings

- None.

## Notes

- The spec now puts text typed in a sheet after Save out of scope, "as before". That holds: on `origin/main`, the task, bar and member sheets each close when their save is accepted (read in the code, not run).
- Question: does the sketch page look the same when adding to the catalogue is refused? Its alert is also in the header's actions, so `contents` applies there. The seeded database holds no sketch, so it was not measured.
- This was round 2 of two, so the next run starts a new revision from this `Reviewed:` line.

## Verdict: FAIL
