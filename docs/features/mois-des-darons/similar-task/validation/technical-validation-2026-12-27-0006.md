# Technical validation — A proposal that looks like an existing task says so first

- Spec: [`../spec/spec.md`](../spec/spec.md) (S below) and [`../../vote-start/spec/spec.md`](../../vote-start/spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/pensive-ptolemy-ardt4u
- Base: 48b822275d376c72f7d7d62e47e549524c38fac6
- Run at: 2026-12-27T00:10:50Z
- Round: 1
- Reviewed: 613c02cacb8449e3d361268a51b677e661119b1c
- Touched workspaces: @borso-app/mois-des-darons

This is round 1 on the revision made since [the last report](./technical-validation-2026-12-26-2358.md), so it reads only `48b822275d376c72f7d7d62e47e549524c38fac6..613c02cacb8449e3d361268a51b677e661119b1c`, one commit. The other rows stand in that report and in [the first one](./technical-validation-2026-12-26-2345.md). The revision amends behaviours 4 and 5 and *Screens* of S. It changes nothing in the vote-start spec or its code.

2 use cases routed to /visual-validation; out of scope for this report (S *Screens*: nothing scrolls at 375 px wide, and a title takes two lines at most). Paths are relative to `apps/mois-des-darons/` unless they start at the repository root.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | S4 | `Ne pas proposer` is greyed while a proposal is on its way | site/src/components/organisms/SimilarTasksQuestion.tsx:52 | `<Button size="lg" disabled={isSending} onClick={onGiveUp}>`, with `isSending={proposeTask.isPending}` in ProposeTaskForm.tsx | PASS |
| A02 | S5 | A failure, being offline included, shows in the sheet, which stays open | site/src/lib/query-client.setup.ts:8 | `mutations: { retry: 0, networkMode: 'always' },` lets the request fail instead of waiting. `failure instanceof TypeError ? 'refusal.unreachable'` (site/src/lib/refusal-label.core.ts) names it. Run in jsdom with this client and `onlineManager` offline: the sheet shows `Pas de réseau. Vérifie ta connexion et réessaie.` | PASS |
| A03 | S5 | Nothing is kept to be sent later | site/src/lib/query-client.setup.ts:8 | Same line. In the same run, one `POST` left while offline and none after the return online | PASS |
| A04 | S5 | The answer to a proposal whose sheet was closed closes no other sheet | site/src/components/organisms/ProposeTaskForm.tsx:50 | `proposeTask.mutate(proposal, { onSuccess: onProposed });` A callback given to `mutate` does not run once the form is unmounted. The task still enters the list through `onSuccess: settleTask.onSuccess`, tasks.queries.ts:56 | PASS |
| A05 | S Screens | A title in the question is cut at two lines, there only | site/src/components/molecules/TaskRow.tsx:25 | `<span className="line-clamp-2 wrap-anywhere">{task.title}</span>`, asked by `titleLines="two"` at SimilarTasksQuestion.tsx:44. The default is `'all'`, so the task list is unchanged | PASS |
| A06 | S Screens | A tap on it shows it whole | site/src/components/organisms/TaskDetailSheet.tsx | `<Sheet title={task.title} …>` without `titleLines`, whose default in Sheet.tsx is `'all'` | PASS |
| A07 | none, boards | The removed `networkMode: 'always'` of three board writes is kept | site/src/lib/queries/boards.queries.ts | `useSendDraft`, `useDeleteBoard` and `useDecideVersion` take it from the default. `site/src/main.tsx:9` imports that client, the only one outside the tests | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 8 changed .ts/.tsx files>` | exit 0, nothing printed. `run typecheck` also exits 0 | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nwE 'any\|as'` over the same files | only `as const`, and one `as` in a test title | PASS |
| B03 | Standards checklist | the 6 changed source files and `site/src/lib/INVARIANTS.md` read in full, with the blueprints `molecule-presentational`, `organism-form`, `query-pessimistic-mutation` and `test-pure-unit` | no finding. The invariant on titles that share only a verb now has its exception, `unless the new one holds nothing else`, which closes B03 of the last report | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed 48b822275d376c72f7d7d62e47e549524c38fac6 --coverage --reporter=verbose` | 0. 11 files, 128 tests. Includes `TasksPage.test.tsx`, `query-client.setup.test.ts` and `boards.queries.test.tsx` | PASS |
| C02 | @borso-app/mois-des-darons | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/mois-des-darons | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | S4: greyed while a proposal is on its way | `keeps the sheet being typed in when the answer of a closed one arrives`, site/src/routes/TasksPage.test.tsx:359; `name: 'Ne pas proposer' }).disabled).toBe(true)` :372. It fails when `disabled` is removed (run) | PASS |
| D02 | S5: a failure shows in the sheet, which stays open | `says in the sheet that the insisted proposal did not go through`, TasksPage.test.tsx:385; `expect(await sheet.findByRole('alert')).toBeTruthy()` :389 | PASS |
| D03 | S5: being offline is such a failure | `fails a write at once while the phone is offline, and never sends it later`, site/src/lib/query-client.setup.test.ts:11; `rejects.toThrow('Failed to fetch')` :16. It fails, by timeout, when `networkMode` is removed (run). D02 holds the display, and site/src/lib/refusal-label.core.test.ts:24 holds the sentence | PASS |
| D04 | S5: nothing is kept to be sent later | same test, `expect(write.state.isPaused).toBe(false)` :17, after the write has settled as failed | PASS |
| D05 | S5: the answer to a closed proposal closes no other sheet | TasksPage.test.tsx:359; `getByLabelText<HTMLInputElement>('Titre').value).toBe('Vider le grenier')` :382. It fails when the callback runs whatever the sheet (run) | PASS |
| D06 | S Screens: a tap shows the title whole | `opens the task a proposal looks like`, TasksPage.test.tsx; `getByRole('dialog', { name: 'Trier ses papiers' })` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none in the range | Write path or per-process state | `git diff --name-status 48b822275d376c72f7d7d62e47e549524c38fac6..HEAD -- apps/mois-des-darons/api apps/mois-des-darons/domain` lists no file. The write paths of the branch stand in the first report, E01 to E03 | PASS |

## Blocking findings

- none

## Non-blocking findings

- none

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The spec is incomplete: the default in `query-client.setup.ts` changes every write of the app, such as a vote, a declaration or a sign-in, and S5 names only the proposal. The commit message states it. Each of those writes has a place that shows its failure (read with `grep` over `components/` and `routes/`, not run offline one by one).
- The last visual report ends on FAIL, on rows 04b, 05c, 09 and D1. The code for 04b, 05c and D1 is checked above. Row 09, the scroll with three long titles, has only its class read here, so `/visual-validation` has to measure it again.

## Verdict: PASS
