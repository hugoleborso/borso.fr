# Technical validation — Fixes from the sweep of PR #473

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (a kaizen sweep passes `none` by design)
- Branch: claude/lessons-from-pr-473
- Base: 6ac8960e6ae1a49fcddbe1f1a1c74d271df491b3
- Run at: 2026-12-09T12:49:53Z
- Round: 1
- Reviewed: dc913aa833bb222c1bbcfb481992410cef4d3e30
- Touched workspaces: @borso-app/talos, @borso-app/pragma, @borso-app/last-loop-lepin, @borso-app/borsouvertures, @borso/shared, root `eslint-rules/`, `scripts/`

The spec is in the short form: *Behaviours*, *Out of scope* and *Evidence*. Category A is built from its *Behaviours* bullets, with files taken from the diff. The two *Out of scope* bullets are deferrals and get no row. HEAD did not move during the review, so tests ran in the working tree at the reviewed SHA. No merge commit sits above the base (`git rev-list --merges` printed nothing).

2 use cases routed to /visual-validation; out of scope for this report. They are the sheets' look being unchanged, and a real Escape key press raising the native `cancel` event.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Talos PWA, bullet 1 | Escape or any cancel of the native dialog closes the long-press sheet and the confirmation sheet | apps/talos/site/src/components/organisms/ActionSheet.tsx:52-59 | `<dialog ref={openAsModalDialog} aria-label={sheet.title} …` / `onCancel={(event) => { event.preventDefault(); closeActionSheet(); }}` | PASS |
| A02 | Talos PWA, bullet 1 | Closing deletes nothing | apps/talos/site/src/components/organisms/ActionSheet.tsx:56-59 | `onCancel` calls only `closeActionSheet()`. No action's `onSelect` runs | PASS |
| A03 | Talos PWA, bullet 1 | No added control | apps/talos/site/src/components/organisms/ActionSheet.tsx:61-66, 85-120 | The scrim `button aria-label={t('toast.close')}` and the action list are the controls that existed before. The `autoFocus` prop became `ref={markAsDialogInitialFocus}` (line 93) | PASS |
| A04 | Talos PWA, bullet 2 | A 404 on deletion keeps the commitment out of the list and shows the failure toast | apps/talos/site/src/lib/queries/commitments.queries.ts:76-79 | `toasts.fail(failure, 'commitments.delete.error');` / `const isAlreadyGone = failure instanceof ApiError && failure.status === HTTP_NOT_FOUND;` / `if (!isAlreadyGone && snapshot?.previousList !== undefined) {` | PASS |
| A05 | Talos PWA, bullet 2 | Every other failure restores the row | apps/talos/site/src/lib/queries/commitments.queries.ts:78-79 | `queryClient.setQueryData(commitmentKeys.open(), snapshot.previousList);` runs whenever the status is not 404 | PASS |
| A06 | Memory API, bullet 1 | `todo.add` with an unknown `commitmentSlug` answers 404 `commitment-not-found` | apps/talos/api/src/memory/memory-record-operations.service.ts:94-97, 103 | `if (slug === undefined \|\| (await findCommitmentForUpdate(executor, slug)) !== null) return;` / `throw new TalosError('commitment-not-found', { message: \`engagement inconnu : ${slug}\` });` / `await lockLinkedCommitment(context.executor, operation.commitmentSlug);` | PASS |
| A07 | Memory API, bullet 1 | It writes nothing from its batch | apps/talos/api/src/memory/memory-record-operations.service.ts:103 | The throw comes before any insert of the operation, and the batch's transaction rolls back on a thrown `TalosError`. Proven by D09 | PASS |
| A08 | Memory API, bullet 2 | `todo.add` reads the commitment under the row lock `commitment.delete` takes | apps/talos/api/src/memory/memory-commitments.repository.ts:7-16 | `.from(memoryCommitmentTable).where(eq(memoryCommitmentTable.slug, slug)).for('update');`. This is the same reader `commitment.delete` uses (memory-commitment-operations.service.ts:19) | PASS |
| A09 | Memory API, bullet 3 | Restoring a todo whose line names a deleted commitment brings it back with no commitment | apps/talos/api/src/todos/todos.service.ts:151-155 | `const response = await record(plan).catch(async (error: unknown) => {` / `if (!(error instanceof TalosError && error.code === 'commitment-not-found')) throw error;` / `const { commitmentSlug: _deletedCommitment, ...unlinked } = plan;` / `return await record(unlinked);` | PASS |
| A10 | Local development | `dev-server.sh start talos` prints the database URL the API uses | apps/talos/api/src/main.dev.ts:34; scripts/dev-server.sh:84 | `console.log(\`[dev:api] database: ${process.env.DATABASE_URL ?? ''}\`);` / `grep -aE '^\[api\] \[dev:api\]' "$LOG_FILE" \| sed 's/^\[api\] //' …`. Probe: `scripts/dev-server.sh start talos --as tv-probe` printed `[dev:api] database: postgresql://lastloop@127.0.0.1:50600/talos_dev_186627034` | PASS |
| A11 | Local development | It prints one usable agent token for each of `lecture`, `build` and `mac` | apps/talos/api/src/main.dev.ts:14-16, 30-33 | `'agent-token-lecture': 'talos-dev-agent-lecture',` … `for (const name of AGENT_TOKEN_NAMES) {`. Probe printed `[dev:api] agent token lecture: -H 'Authorization: Bearer talos-dev-agent-lecture'`, and the same line for `build` and `mac` | PASS |
| A12 | Local development | `/api/agent/*` accepts those tokens on the dev server | apps/talos/api/src/main.dev.ts:14-16 | Probe `GET /api/agent/status` with each printed token: `lecture 200`, `build 200`, `mac 200`. With no token and with a wrong token: `401` | PASS |
| A13 | Shared code | The client-address reader lives once, in `@borso/shared/http/client-address` | packages/shared/package.json:11; packages/shared/http/client-address.environment.ts:15 | `"./http/client-address": "./http/client-address.environment.ts",`. `git diff --name-status` deletes or renames every `apps/*/api/src/helpers/client-address/*` file | PASS |
| A14 | Shared code | The four apps import it with no change in behaviour | apps/talos/api/src/auth/auth.service.ts:61; apps/pragma/api/src/audience/audience-rate-limit.middleware.ts:9; apps/last-loop-lepin/api/src/auth/auth.service.ts:24; apps/borsouvertures/api/src/auth/auth.service.ts:24 | `export { readClientAddress } from '@borso/shared/http/client-address';`. `diff` of each deleted copy against the shared module shows only the `@Blueprint` docblock and the structural `RequestContext` parameter type | PASS |
| A15 | Lint rule, bullet 1 | A write in a same-file function that `onMutate` calls counts as written | eslint-rules/no-refetch-of-optimistically-written-query.js:209-214, 228-229 | `for (const called of referencedFunctionsOf(node, functionsByName)) {` / `written.push(...collectWrittenKeys(called, factories, functionsByName, visited));` / `record(scopeNode);` | PASS |
| A16 | Lint rule, bullet 2 | A key factory from a relative import is resolved from its module | eslint-rules/no-refetch-of-optimistically-written-query.js:115-133, 340 | `const { program } = parseSync(candidate, readFileSync(candidate, 'utf8'));` / `return modelKeyFactories(program.body);` / `addImportedFactories(factories, relativeImports, context.filename);` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 38 added, modified or renamed .ts/.tsx/.js files>` | exit 0, no output | PASS |
| B02 | Root lint (spec *Evidence*) | `pnpm run lint` | exit 0, `[lint] clean: the repository` | PASS |
| B03 | knip | `pnpm exec knip` | exit 0, no output | PASS |
| B04 | Typecheck | `pnpm --filter <pkg> run typecheck` for talos, pragma, last-loop-lepin, borsouvertures and @borso/shared | exit 0 for each of the five | PASS |
| B05 | No abbreviations or single-letter locals | read of every changed source file | none found. New names: `lockLinkedCommitment`, `isAlreadyGone`, `markAsDialogInitialFocus`, `readModuleFactories`, `relativeImportsOf`, `api_answers` | PASS |
| B06 | Magic numbers and strings are named | read of every changed source file | `HTTP_NOT_FOUND = 404` (commitments.queries.ts:10), `DIALOG_CLASS_NAME`/`PANEL_CLASS_NAME` (ActionSheet.tsx:24-28), `RELATIVE_SOURCE_PATTERN`/`MODULE_PATH_SUFFIXES` (refetch rule:26-27) | PASS |
| B07 | Type assertions only `as const`/`as unknown`, no `any` | `grep -nP '\bany\b'` and `grep -nE ' as [A-Za-z{]'` on changed files | `any` appears only in prose (blueprint docblocks). ` as ` appears only in test names and prose | PASS |
| B08 | `noUncheckedIndexedAccess` honoured | read | `rows[0] ?? null` (memory-commitments.repository.ts:16, pre-existing). `headers[name]` in client-address.environment.test.ts:15 returns `string \| undefined`, which the `header` signature accepts | PASS |
| B09 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | none found. The dialog opens through the ref callback `openAsModalDialog` | PASS |
| B10 | Standards checklist (01): "a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" | apps/talos/api/src/memory/INVARIANTS.md read in full | `as does a \`todo.add\` with a \`commitmentSlug\` (\`findCommitmentForUpdate\`)` matches memory-record-operations.service.ts:95. `a todo never links to a commitment that is gone` holds, because `todo.add` is the only writer of `commitment_slug` besides the unlink (`grep -rn commitmentSlug apps/talos/api/src`) | PASS |
| B11 | Standards checklist (01): "an invariant promising behaviour carries a `Held by:` line" | INVARIANTS.md:18-24 | three new `Held by: \`api/src/agent/agent.controller.test.ts\` › …` lines, one per new test | PASS |
| B12 | Standards checklist (01): "a `find…` returns `null` rather than a sentinel" | memory-commitments.repository.ts:7-16 | `findCommitmentForUpdate` returns `… \| null` | PASS |
| B13 | Standards checklist (01): "a comment documents something the code cannot say" | read | The added comments are the `@Blueprint` docblocks (back-navigation.hook.ts:6-11, client-address.core.ts:44-49) and the usage line of scripts/dev-server.sh:4. Each states usage or a reason | PASS |
| B14 | Standards checklist (03): "a derived type is derived" | packages/shared/http/client-address.environment.ts:9-12 | `export interface RequestContext { readonly req: { header(name: string): string \| undefined }; readonly env: unknown; }`. `@borso/shared` does not depend on `hono` (package.json:22-24), so a structural subset is the only type it can name. Hono's `Context` satisfies it, as the four typechecks show | PASS |
| B15 | Standards checklist (04/11): "a multi-table write is wrapped in one transaction owned by the service" | memory-record-operations.service.ts:99-108; todos.service.ts:149-155 | The lock read runs on `context.executor`, the batch's transaction. Each `record(...)` attempt is one `applyChanges` transaction. The failed first attempt rolls back before the retry | PASS |
| B16 | Standards checklist (05): "no new page subtitle, field hint or button label" | ActionSheet.tsx | no new visible text | PASS |
| B17 | Standards checklist (08): "a size in the page's flow is built on `svh`, never `dvh`" | ActionSheet.tsx:25 | `'fixed inset-0 … h-dvh …'` sizes a fixed overlay, which the bullet allows | PASS |
| B18 | Standards checklist (10): "a test name states the behaviour and the condition, and a service test asserts on what the database holds" | agent.controller.test.ts:749-793 | `refuses a todo linked to a commitment the memory does not hold, writing nothing` asserts `after.memory_todo` and `after.memory_event` read from the tables | PASS |
| B19 | Standards checklist (12): "the reason on a disable comment is a claim about that line" | `git diff … \| grep -E '^\+.*(eslint-disable\|oxlint-disable\|@ts-)'` | none added. One `jsx-a11y-js/no-autofocus` disable was removed from ActionSheet.tsx | PASS |
| B20 | Standards checklist (14): "a new check in `.husky/pre-commit` declares a scope" | `git diff --name-only` | no `.husky/` file changed | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed 6ac8960e6ae1a49fcddbe1f1a1c74d271df491b3 --coverage --reporter=verbose` | 0 (201 files, 1674 tests, including CommitmentBoard.test.tsx, TodoTopics.test.tsx, App.test.tsx, App.memory.test.tsx and modal-dialog.adapter.test.ts) | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed 6ac8960e6ae1a49fcddbe1f1a1c74d271df491b3 --reporter=verbose` | 0 (40 files, 292 tests, including agent.controller.test.ts and todos.controller.test.ts with the four new tests) | PASS |
| C03 | @borso-app/pragma | core `--changed --coverage` | 0 (496 files, 4739 tests) | PASS |
| C04 | @borso-app/pragma | `test:e2e --changed` | 0 (59 files, 565 tests) | PASS |
| C05 | @borso-app/last-loop-lepin | core `--changed --coverage` | 0 (76 files, 862 tests) | PASS |
| C06 | @borso-app/last-loop-lepin | `test:e2e --changed` | 0 (28 files, 146 tests) | PASS |
| C07 | @borso-app/borsouvertures | core `--changed --coverage` | 0 (105 files, 1259 tests) | PASS |
| C08 | @borso-app/borsouvertures | `test:e2e --changed` | 0 (9 files, 43 tests) | PASS |
| C09 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed 6ac8960e6ae1a49fcddbe1f1a1c74d271df491b3 --coverage --reporter=verbose` | 0 (6 files, 65 tests, including http/client-address.core.test.ts and http/client-address.environment.test.ts) | PASS |
| C10 | root eslint-rules | `pnpm exec vitest run eslint-rules/no-refetch-of-optimistically-written-query.test.js eslint-rules/no-client-supplied-address-header.test.js --reporter=verbose` | 0 (2 files, 31 tests) | PASS |
| C11 | packages/shared mutation | `scripts/mutate-changed.sh 6ac8960e6ae1a49fcddbe1f1a1c74d271df491b3 apps/talos packages/shared` (shared part) | client-address.core.ts 100.00 (30 killed, 0 survived) | PASS |
| C12 | talos mutation | same run (talos part), `--mutate site/src/lib/modal-dialog.adapter.ts` | 1. `modal-dialog.adapter.ts 87.50`, 1 survived: `-     element?.setAttribute('autofocus', '');` → `+     element?.setAttribute('autofocus', "Stryker was here!");`. Only `markAsDialogInitialFocus marks the element the modal dialog focuses when it opens` ran against it, and it asserts `link.hasAttribute('autofocus')` (modal-dialog.adapter.test.ts:34). CI's mutation gate fails on this file | FAIL (blocking) |
| C13 | `*.utils.ts` siblings | `find` over the five touched workspaces | every `*.utils.ts` has a `*.utils.test.ts` | PASS |
| C14 | `scripts/dev-server.sh` | `grep -rl dev-server.sh --include='*.test.ts'` | Only scripts/hooks/checks/no-broad-kill.core.test.ts and scripts/dev-ports.test.ts name it, and neither spawns `start`. The changed lines were exercised by the A10 to A12 probe | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A cancel of the native dialog closes the long-press action sheet | `it('closes each sheet when its dialog is cancelled, as Escape does, and deletes nothing')` at apps/talos/site/src/components/organisms/CommitmentBoard.test.tsx:159. `cancelSheet()` then `expect(screen.queryByRole('dialog')).toBeNull();` at :164 | PASS |
| D02 | A cancel closes the « Supprimer cet engagement ? » sheet | same test. `pressSheetButton('Supprimer'); cancelSheet();` then `expect(screen.queryByRole('dialog')).toBeNull();` at :168 | PASS |
| D03 | Closing deletes nothing | same test, `expect(fetchStub.calls.some((request) => request.method === 'DELETE')).toBe(false);` at :169 | PASS |
| D04 | The sheets carry no added control | `it('deletes a commitment from its long press sheet after a second sheet confirms it')`, `[...confirmation.querySelectorAll('li a, li button')].map(…)).toStrictEqual(['Supprimer']);` at CommitmentBoard.test.tsx:115-116 | PASS |
| D05 | A 404 on deletion keeps the commitment out of the list | `it('keeps the commitment removed and says the error when the server no longer has it')` at CommitmentBoard.test.tsx:149, `expect(screen.queryByText(HEADLINE)).toBeNull();` at :156 | PASS |
| D06 | A 404 on deletion shows the failure toast | same test, `await flushUntil(() => screen.queryByText('Panne.') !== null);` at :155. `flushUntil` throws when the toast never appears (queries.test-utils.tsx:93-96) | PASS |
| D07 | Every other failure restores the row | `it('brings the commitment back and says the error when the deletion fails')` at :139 with `serveCommitments(500)`, `expect(screen.getByText(HEADLINE)).not.toBeNull();` at :146 | PASS |
| D08 | `todo.add` with an unknown `commitmentSlug` answers 404 | `it('refuses a todo linked to a commitment the memory does not hold, writing nothing')` at apps/talos/api/src/agent/agent.controller.test.ts:781, `expect(response.status).toBe(404);` and `error: 'engagement inconnu : engagements/inconnu'` at :788 | PASS |
| D09 | …and writes nothing from its batch | same test. The batch's first operation is an unlinked `todo.add`, and `expect(after.memory_todo.map((todo) => todo.id)).toStrictEqual(['a1b2c3d4e5']);` at :791 and `…toHaveLength(1)` on `todo.add` events at :792 | PASS |
| D10 | A `todo.add` holding the lock, then a `commitment.delete`, leave no todo linked to the deleted commitment | `it('unlinks a todo added to the commitment while the deletion waits on it')` at agent.controller.test.ts:749, held with `holdWritesToTable('memory_event')`. `expect(after.memory_todo.filter((todo) => todo.commitmentSlug !== null)).toStrictEqual([]);` and the deletion event's `todoIds` include `LINKED_TODO.id` | PASS |
| D11 | A `commitment.delete` holding the lock, then a `todo.add`, refuse the todo | `it('refuses a todo linked to the commitment while its deletion is underway')` at :768, `expect([deletion.status, addition.status]).toStrictEqual([200, 404]);` at :774, `…toStrictEqual(['a1b2c3d4e5'])` at :777 | PASS |
| D12 | Restoring a todo whose line names a commitment that no longer exists brings it back with no commitment | `it('restores a line whose commitment was deleted as a todo with no commitment')` at apps/talos/api/src/todos/todos.controller.test.ts:117, `expect(response.status).toBe(201);` at :127, `expect(await response.json()).not.toHaveProperty('commitment');` at :128 | PASS |
| D13 | `dev-server.sh start talos` prints the database URL the API uses | (none found). Deleting `console.log(\`[dev:api] database: …\`)` from apps/talos/api/src/main.dev.ts:34, or the `[dev:api]` grep at scripts/dev-server.sh:84, leaves every test green. The spec's *Evidence* asks for Vitest for each behaviour | FAIL (blocking) |
| D14 | It prints one usable agent token for each of `lecture`, `build`, `mac` | (none found). Deleting the `for (const name of AGENT_TOKEN_NAMES)` loop at main.dev.ts:30-33 leaves every test green | FAIL (blocking) |
| D15 | `/api/agent/*` accepts those tokens on the dev server | (none found). Deleting `'agent-token-build': 'talos-dev-agent-build',` from `DEVELOPMENT_SECRETS` at main.dev.ts:15 leaves every test green, while `curl -H 'Authorization: Bearer talos-dev-agent-build' /api/agent/status` would answer 401 | FAIL (blocking) |
| D16 | The client-address reader lives once and the four apps' behaviour is unchanged | The tests moved with the module. `describe('resolveClientAddress')` in packages/shared/http/client-address.core.test.ts (100% mutation score, C11). `it('ignores a viewer address a direct caller sends without the secret')` at packages/shared/http/client-address.environment.test.ts:44, `.toBe(SOURCE_IP)`. structural: the four apps re-export the one module (A14), so no app holds a copy that could drift | PASS |
| D17 | A write in a same-file helper `onMutate` calls counts as written | invalid case `WRITES_IN_A_HELPER_THEN_REFETCHES_THE_WRITTEN_KEY` at eslint-rules/no-refetch-of-optimistically-written-query.test.js:281, `errors: [{ messageId: 'refetchAfterOptimisticWrite' }]`. Also `WRITES_IN_A_NESTED_HELPER_DECLARED_BELOW` at :285 | PASS |
| D18 | A refetch of a disjoint key from a relatively imported factory passes | valid cases `REFETCHES_A_DISJOINT_KEY_FROM_AN_IMPORTED_FACTORY` at :248 and `REFETCHES_A_DISJOINT_KEY_FROM_A_RENAMED_IMPORT` at :251, both with `filename: FILE_BESIDE_THE_MODULES` beside real module files written at :7-22 | PASS |
| D19 | An overlapping imported key is reported | invalid case `REFETCHES_AN_OVERLAPPING_KEY_FROM_AN_IMPORTED_FACTORY` at :289, `errors: [{ messageId: 'refetchAfterOptimisticWrite', line: 11 }]`. The single error on line 11 (`commitmentKeys.all`) also proves the disjoint `todayKeys.overview()` on line 10 is not reported | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `addTodoOperation` → todo insert (apps/talos/api/src/memory/memory-record-operations.service.ts:99-108) | Check-then-write: the commitment exists, then the todo links to it | Held at write time by `findCommitmentForUpdate` (`… .for('update')`, memory-commitments.repository.ts:15), on the same primary-key row `commitment.delete` locks. On Postgres the second writer waits. On DSQL the `FOR UPDATE` row joins the write set and the later commit fails `40001`, as docs/knowledge/a-new-delete-turns-every-existence-check-into-a-race.md records. Proven both ways with held-lock tests at agent.controller.test.ts:749 and :768 | PASS |
| E02 | `commitment.delete` → todo unlink (memory-commitments.repository.ts:39-40, existing path) | Does the unlink see a todo added concurrently? | `.set({ commitmentSlug: null }).where(eq(memoryTodoTable.commitmentSlug, slug))` runs after the commitment's lock is granted, so it sees the waiting `todo.add`'s committed row. Test at :749 asserts the deletion event's `todoIds` include it | PASS |
| E03 | `reinstateTodo` retry (apps/talos/api/src/todos/todos.service.ts:148-155) | Is the retry a check-then-write? | The retry re-runs one `applyChanges` transaction with the slug dropped. It reads nothing between the attempts, and the first attempt rolled back | PASS |
| E04 | `reinstateTodo` duplicate check (todos.service.ts:146-147, existing path the diff touches) | Check-then-write | `matchRestoredTodo(await listMemoryTodos(…))` decides `todo-duplicate` from rows read earlier. For a line the memory never held, `planRestoredTodo` mints `randomUUID()`. Two `POST /api/work-todos/restorations` with the same `line` sent at once both read no match and both insert, leaving two todos where the check allows one. Introduced: pre-existing. This spec states no rule about it | FAIL (non-blocking) |
| E05 | Per-process state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on changed api files | No hit in changed api files. `DEVELOPMENT_SECRETS` (main.dev.ts:7) is a constant of the dev entry point. The refetch rule's `modules` map (refetch rule:117) is per lint call | PASS |

## Blocking findings

- C12: a surviving mutant in `markAsDialogInitialFocus` (`setAttribute('autofocus', "Stryker was here!")`). The test asserts only `hasAttribute`, so the CI mutation gate fails on apps/talos/site/src/lib/modal-dialog.adapter.ts.
- D13: no test holds that the talos dev server prints its database URL.
- D14: no test holds that the talos dev server prints one agent token per name.
- D15: no test holds that `/api/agent/*` accepts the dev agent tokens. Dropping one entry from `DEVELOPMENT_SECRETS` stays green.

## Non-blocking findings

- E04: two concurrent restorations of the same never-held line insert two todos (pre-existing duplicate check over rows read earlier). Fix size: one file.

## Notes

- Code the spec does not name. The spec is incomplete here. Each change matches an inventory decision: the deletion of `scripts/mockup/mockup-copy.ts` (commit 87277e44), the removed exemption in `eslint-rules/no-client-supplied-address-header.js`, the new `hook-stateless-callback` blueprint (inventory row 16), and the `.claude/agents/visual-validator.md` / `visual-validation/standard.md` edits (inventory row 01, the dantotsu).
- `docs/standards/04-backend-architecture.md:205` still tells readers to take `readClientAddress(context)` "from `helpers/client-address/`", a folder this branch deleted in every app. No reviewer bullet covers a stale standard. Should the sentence name `@borso/shared/http/client-address`, as the lint message now does?
- `docs/kaizen/worktree-agent-a530b0f074764f5aa.md` is a second friction log, named after a sweep agent's worktree, beside `docs/kaizen/claude/lessons-from-pr-473.md`. Will the after-merge sweep read it?
- The long-press sheet and the confirmation sheet share one `<dialog>` element, so the confirmation sheet is a re-render, not a new `showModal()`. Does initial focus move when the sheet's content swaps? The old `autoFocus` prop focused on each mount. `/visual-validation` can observe it on a keyboard.
- The refetch rule's test writes its module fixtures into a `mkdtempSync` folder and never removes it (no-refetch-of-optimistically-written-query.test.js:7). Is leaving one temp folder per run acceptable?

## Verdict: FAIL
