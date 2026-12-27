# Technical validation — A proposal that looks like an existing task says so first

- Spec: [`../spec/spec.md`](../spec/spec.md) (S below) and [`../../vote-start/spec/spec.md`](../../vote-start/spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/pensive-ptolemy-ardt4u
- Base: 8fc961d2db28b844a2498f76ed33eb8ed04812d6
- Run at: 2026-12-27T00:48:30Z
- Round: 2
- Reviewed: 73419572be27af9f4bee7cf5142b7557aa45cbcf
- Touched workspaces: @borso-app/mois-des-darons

This is round 2 of [the report that failed on A01](./technical-validation-2026-12-27-0048.md). It reads only `7e4ff1096d9a7dd1ce57cf7b2a4e6472eba24df9..73419572be27af9f4bee7cf5142b7557aa45cbcf`, one commit that changes `ProposeTaskForm.tsx`, its page test and behaviour 3 of S. That commit dismisses no finding. The vote-start spec did not change in this range. The other rows stand in the earlier reports.

0 use cases routed to /visual-validation; out of scope for this report. Paths are relative to `apps/mois-des-darons/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | S3 | The rows follow the list, and a task deleted meanwhile leaves the question | site/src/components/organisms/ProposeTaskForm.tsx:64, :69-71 | `setDoubt({ proposal, similarTaskIds: similarTasks.map(({ id }) => id) });` keeps only ids. Each render reads the tasks again with `tasks.find(({ id }) => id === taskId) ?? []`, and `tasks` is the live list of the page | PASS |
| A02 | S3 | Once none is left the fields come back as they were typed | ProposeTaskForm.tsx:67, :73, :104, :117, :123 | `if (doubt !== null && similarTasks.length > 0)` falls through to the form, whose fields read `values.title`, `values.detail` and `values.limit` from the store that never unmounted | PASS |
| A03 | S5 | A failure still shows in the sheet if the fields come back after it | ProposeTaskForm.tsx:128 | `<FailureNote failure={proposeTask.error} />`, the same mutation the question used | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01, a similar task deleted while the question is open stays in it, and a tap on it loses the proposal | `73419572be27af9f4bee7cf5142b7557aa45cbcf` site/src/components/organisms/ProposeTaskForm.tsx:69. With the frozen copy put back, the new test fails at TasksPage.test.tsx:437, because the deleted row is still there. With the fix it passes | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` over `ProposeTaskForm.tsx` and `TasksPage.test.tsx` | exit 0, nothing printed. `run typecheck` also exits 0 | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nwE 'any\|as'` over the same files | `as` only in two test titles, no `any` | PASS |
| B03 | Standards checklist | `ProposeTaskForm.tsx` read in full against the bullets and the `organism-form` blueprint | no finding. The form goes through `useForm`, and `Task` comes from the Hono client | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed 7e4ff1096d9a7dd1ce57cf7b2a4e6472eba24df9 --coverage --reporter=verbose` | 0. 2 files, 38 tests: `site/src/routes/TasksPage.test.tsx` and `site/src/routes/RootPage.test.tsx` | PASS |
| C02 | @borso-app/mois-des-darons | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/mois-des-darons | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | S3: a task deleted meanwhile leaves the question, the others stay | `drops from the question a task deleted meanwhile, then gives back what was typed`, site/src/routes/TasksPage.test.tsx:426; `expect(sheet.queryByRole('button', { name: /Changer les draps/u })).toBeNull()` :437, then `Changer ses draps` still there :439 | PASS |
| D02 | S3: once none is left the fields come back as they were typed | same test; `expect((await sheet.findByLabelText<HTMLInputElement>('Titre')).value).toBe('Changer des draps')` :443, and `'Au garage'` for the detail :446. The limit is not asserted. It holds by construction, from the same form store (ProposeTaskForm.tsx:123) | PASS |
| D03 | S3: a tap closes the proposal and opens that task | `opens the task a proposal looks like`, TasksPage.test.tsx:417; `expect(screen.getByRole('dialog', { name: 'Trier ses papiers' })).toBeTruthy()` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none in the range | Write path or per-process state | The range changes one source file, `ProposeTaskForm.tsx`. It adds no write path and no module-level state. The write paths of the branch stand in the earlier reports | PASS |

## Blocking findings

- none

## Non-blocking findings

- none

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- Three cases without a test of their own were run in a temporary copy of `TasksPage.test.tsx`, deleted since. The limit `Chaque semaine` is still chosen when the fields come back. The alert of a failed `Proposer quand même` is still shown then. A tap on the row that survives a deletion opens its task, with one dialog on the screen.
- The question of the last report about points and time left kept as they were is settled, because the rows now read the live list.

## Verdict: PASS
