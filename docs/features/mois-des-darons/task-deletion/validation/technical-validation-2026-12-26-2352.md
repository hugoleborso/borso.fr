# Technical validation — The author of a task deletes it while it is at the vote

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change)
- Branch: claude/mois-des-darons-delete-own-task
- Base: e7f57fcd8b1f9bc89e5fc27ea238c3769137f8c4
- Run at: 2026-12-26T23:54:19Z
- Round: 1
- Reviewed: 92386b26df5814e32dd7a6e30860b03415d32e8e
- Touched workspaces: @borso-app/mois-des-darons

This is round 1 on the revision made since [the last review](./technical-validation-2026-12-26-2346.md), which passed. It reads only `e7f57fcd8..92386b26d`, one commit that answers A04 of that review. The rows for the rest of the spec stand in the three earlier technical reports. 0 use cases newly routed to /visual-validation; the commit changes no style or markup. Paths below are relative to `apps/mois-des-darons/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B8, sentence added | When the list read again no longer has the opened task, the address no longer names it | site/src/lib/queries/tasks.queries.ts:32-33, site/src/lib/navigation.store.ts:61-64 | `signal.throwIfAborted();` `closeMissingTask(answer.tasks.map(({ id }) => id));` then `if (isMissing) closeInPlace({ ...currentPlace, taskId: null });` | PASS |
| A02 | B8, sentence added | Its detail closes as after a deletion | site/src/lib/navigation.store.ts:55-59 | The same `closeInPlace` that `onDeleted` runs: `if (isAboveItsList) window.history.back();` `else replaceWith(place);`. A tap in the list goes back one entry, and a link stays in the application | PASS |
| A03 | B8, sentence added | Only an opened task of the task list is closed | site/src/lib/navigation.core.ts:147-148 | `if (place.screen !== 'tasks' \|\| place.taskId === null) return false;` `return !knownTaskIds.includes(place.taskId);`. The ranking, the feed, the declaration and the boards read the same list and are left alone | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 5 changed .ts/.tsx files>` | exit 0, nothing printed | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the 5 files | Only `as const`; `any` appears in no code | PASS |
| B03 | Standards checklist, every `reviewer` bullet | `navigation.core.ts`, `navigation.store.ts` and `tasks.queries.ts` read in full, beside the blueprints `query-module`, `query-pessimistic-mutation` and `hook-external-store` | No finding. The decision is a pure function in the `.core.ts` file, and the rules of `site/src/lib/INVARIANTS.md` under *Place* are still true | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed e7f57fcd8b1f9bc89e5fc27ea238c3769137f8c4 --coverage --reporter=verbose` | 0 (16 files, 185 tests, 100 % coverage of `navigation.core.ts`; ran `TasksPage`, `navigation.core`, `navigation.store`, `DeleteTaskButton`) | PASS |
| C02 | @borso-app/mois-des-darons | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run typecheck` | 0 | PASS |
| C04 | @borso-app/mois-des-darons | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B8: the list read again no longer has the opened task, and the address no longer names it | `leaves the address of a task the list no longer holds once it is read again`, site/src/routes/TasksPage.test.tsx:329; `expect(window.location.search).toBe('?ecran=taches&vue=au-vote')`. Red probe: without the `closeMissingTask` call this test fails with `Received: "?ecran=taches&vue=au-vote&tache=voting"` | PASS |
| D02 | B8: its detail closes | same test, line 345 `expect(screen.queryByRole('dialog')).toBeNull()` | PASS |
| D03 | B8: a task that is still in the list, or picked on another screen, is left alone | `knows a task opened in the list that the list no longer holds`, site/src/lib/navigation.core.test.ts:154 `expect(isOpenedTaskMissing(place, ['kept', 'gone'])).toBe(false)`; `leaves alone the list without an opened task, and a task picked on another screen`, line 159 `expect(isOpenedTaskMissing({ ...openScreen('declare'), taskId: 'gone' }, [])).toBe(false)` | PASS |

Two temporary tests, since removed, also passed. A link to a task that is not in the list ends on `?ecran=taches&vue=au-vote`. A list read that lands before the slow answer of the member's own deletion closes the detail once, and stays on the task list.

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None added | Database write or kept state | `git show --stat HEAD` lists only `site/`, spec, report and log files, so no service, repository or controller. `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` prints only `listeners` and `currentPlace` of site/src/lib/navigation.store.ts, which existed before and live in one browser tab | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- Nothing is UNVERIFIABLE.
- The commit keeps one size for long titles on every sheet and on the declaration, which answers a question of the last report. Its two figures hold on reading: site/src/styles/tokens.css:181 and :206 give 20 px less 4 % of 127 px, so 14.9 px, and the 11 px floor is behaviour 14 of `docs/features/mois-des-darons/screens-fit/spec/spec.md`. I did not measure it in a browser.
- No test covers `signal.throwIfAborted()` (site/src/lib/queries/tasks.queries.ts:32). It stops a read cancelled by the deletion from closing the detail a second time. No spec sentence names it, and I did not produce a failure without it.
- The query now uses its `signal`, so TanStack Query cancels a read when the last screen using it closes (`removeObserver` in `@tanstack/query-core` 5.108.7), where it used to finish and fill the cache. The next screen then sends its own read. Is that extra request wanted? No wrong result follows from it.

## Verdict: PASS
