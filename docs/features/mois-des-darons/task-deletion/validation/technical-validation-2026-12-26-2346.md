# Technical validation — The author of a task deletes it while it is at the vote

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change)
- Branch: claude/mois-des-darons-delete-own-task
- Base: 905ac7f2d72936ed2eab85eb3f224e5907132b96
- Run at: 2026-12-26T23:48:40Z
- Round: 1
- Reviewed: e7f57fcd8b1f9bc89e5fc27ea238c3769137f8c4
- Touched workspaces: @borso-app/mois-des-darons

This is round 1 on the revision made since [the last review](./technical-validation-2026-12-26-2332.md), which passed. It reads only `905ac7f2d..e7f57fcd8`, one commit that answers D1, D2 and D3 of [the visual validation](./visual-validation-2026-12-26-2324.md). The rows for the rest of the spec stand in the two earlier technical reports. 1 use case routed to /visual-validation (the sheet fits at 375 by 540 and at 375 by 553 with every error it can show); out of scope for this report. Paths below are relative to `apps/mois-des-darons/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B8, amended | "The vote may end while the question is open: the button stays live" | site/src/components/organisms/DeleteTaskButton.tsx:43 | `isDisabled={deletion.isPending}`, where it was `deletion.isPending \|\| !canDelete`. The question is drawn on `isConfirming`, not on `canDelete`, so it stays open | PASS |
| A02 | B8, amended | Pressing it says « Le vote est clos. » | site/src/components/organisms/DeleteTaskButton.tsx:42, site/src/lib/queries/tasks.queries.ts:105 | `failure={deletion.error}`; `if (!isAlreadyDeleted) throw error;` lets `vote-closed` through | PASS |
| A03 | B8, amended | A deletion refused because the task is already gone closes the detail as after a deletion, and the address no longer names it | site/src/lib/queries/task-cache.core.ts:23-25, site/src/lib/queries/tasks.queries.ts:101-111 | `return failure instanceof ApiError && failure.code === 'task-not-found';` The mutation then succeeds, so `removeTask(known, taskId)` and `onSuccess: onDeleted` run as for a 204 | PASS |
| A04 | B8, amended | The same, when the list read again drops the task before the member presses `Supprimer` | site/src/routes/TasksPage.tsx:68, 83 | `openedTask === undefined ? null` removes the sheet without calling `onClose`. Failing case: open the question on a phone, delete the task from another device, return to the phone. The focus refetch closes the detail, and the address stays `?ecran=taches&vue=au-vote&tache=voting`. Measured with a temporary test in `TasksPage.test.tsx`: `Expected: "?ecran=taches&vue=au-vote"`, `Received: "?ecran=taches&vue=au-vote&tache=voting"`. The visual report describes what follows from that address in its D3: the first Back changes nothing on the screen. Non-blocking because the spec sentence is an exception to "When the deletion is refused", and nothing was refused here. Introduced: this branch, since no task could vanish before; Fix size: one file | FAIL (non-blocking) |
| A05 | B7, amended | The sheet fits at 375 by 553 with every error | site/src/components/molecules/Sheet.tsx:30, site/src/styles/tokens.css:206 | The change is present: `[&_form_input]:py-0` and `var(--window-shortage) * 0.04`. The field keeps its touch height, `min-h-12.5` (site/src/components/atoms/TextField.tsx) | routed to /visual-validation |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 7 changed .ts/.tsx files>` | exit 0, nothing printed | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the 7 files | Only `as const`; `any` appears once, in a test title | PASS |
| B03 | Standards checklist, every `reviewer` bullet | The 5 changed source files read in full, beside `query-pessimistic-mutation` and `organism-mutation-panel` | No finding. `isTaskGone` is a pure function in the `.core.ts` file, the cache is reconciled from the answer, and no rule of the API is restated | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed 905ac7f2d72936ed2eab85eb3f224e5907132b96 --coverage --reporter=verbose` | 0 (17 files, 170 tests, 100 % coverage of `task-cache.core.ts`; ran `DeleteTaskButton`, `TasksPage`, `task-cache.core`, `Sheet`) | PASS |
| C02 | @borso-app/mois-des-darons | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/mois-des-darons | `pnpm run typecheck` | 0 | PASS |
| C04 | @borso-app/mois-des-darons | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B8: the vote ends while the question is open, and the button stays live | `says that the vote is closed when it ends while the question is open`, site/src/components/organisms/DeleteTaskButton.test.tsx:18; line 31 `rerender(renderButton(false))` ends the vote, line 32 presses `Supprimer`. Red probe: with `\|\| !canDelete` put back, this test fails | PASS |
| D02 | B8: pressing it says « Le vote est clos. » | same test, line 33 `expect((await screen.findByRole('alert')).textContent).toBe('Le vote est clos.')`, line 34 `expect(onDeleted).not.toHaveBeenCalled()` | PASS |
| D03 | B8: a task already deleted from another device closes its detail | `closes the detail of a task already deleted from another device, as after a deletion`, site/src/routes/TasksPage.test.tsx:310; `expect(screen.queryByRole('dialog')).toBeNull()`. The list the test serves still holds the task, so only the 404 can close it. Red probe: with the 404 thrown again, this test fails | PASS |
| D04 | B8: the address no longer names it | same test, line 323 `expect(window.location.search).toBe('?ecran=taches&vue=au-vote')` | PASS |
| D05 | B8: any other failure keeps the question open | `knows a task that no longer exists from any other failure`, site/src/lib/queries/task-cache.core.test.ts:56; `expect(isTaskGone(new TypeError('offline'))).toBe(false)`. And `keeps the question open and says why a deletion is refused`, site/src/routes/TasksPage.test.tsx:296 | PASS |
| D06 | B7: the sheet fits at 375 by 553 | none here | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None added | Database write or kept state | `git diff --name-status` lists only `site/`, spec and log files, so no service, repository or controller. `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on the changed source files prints nothing | PASS |

## Blocking findings

None.

## Non-blocking findings

- A04: when a refetch finds the task gone before the member presses `Supprimer`, the detail closes but the address still names the task.

## Notes

- Nothing is UNVERIFIABLE.
- The only visual report on the branch covers commit a1751d81e and ends on FAIL. Its D1 (the overflow at 375 by 553) is answered here by CSS that no test measures, and I did not measure it. The commit message says three titles of 80 characters fit at each height from 540 to 700. Will that be measured again before the pull request opens?
- `--long-title-size` also sizes the title of the declaration screen (site/src/components/organisms/DeclareSuccessForm.tsx:29) and of every other sheet with a long title. At the shortest window it computes to 14.9 px, where it was 16.2 px. Is that size wanted on those screens too?

## Verdict: PASS
