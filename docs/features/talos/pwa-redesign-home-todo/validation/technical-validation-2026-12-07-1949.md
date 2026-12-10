# Technical validation — Talos PWA redesign, home and todo

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/talos-pwa-redesign-home-todo
- Base: 29b29b814fc77465c867c1e2f2968abf087652b6
- Run at: 2026-12-07T19:52:59Z
- Round: 2
- Reviewed: a10eba172a341bcbf486d420c92396ff262af8c9
- Touched workspaces: @borso-app/talos

Round 2 reads only `git diff 35ea7e8963c4faf147f4863267ec392efe44fd64..HEAD`, the round-1 `Reviewed:` SHA to HEAD. It holds two commits: `8b19bd5c` (the round-1 report) and `a10eba17` (the fix). HEAD still printed the reviewed SHA when the tests, lint, Stryker and the probe ran, so they ran in the working tree. No merge commit sits in that range. The fix carries one piece of new scope beyond the round-1 findings: a locking read `findTodoForUpdate` (apps/talos/api/src/memory/memory.repository.ts) used by `todo.add`, `todo.update` and `todo.remove`, plus a test helper `runWithWritesToTableHeld` (apps/talos/test/database-utils.ts). Round 1 never read either, so categories A, D and E walk them below.

0 use cases routed to /visual-validation in this round; the 74 routed in round 1 stay out of scope for this report.

The fix commit's message dismisses two round-1 Notes (the `FocusTopicSheet` `why` fallback, and `extra` keys equal to known attributes). Each gets a row under *Round-1 findings* with the claim checked.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | X1, D3.7 | A failed `GET /api/topics` shows the `QueryState` retry in the « Par sujet » block, not « Sans sujet » holding everything | apps/talos/site/src/components/organisms/TodoBoard.tsx:42,61-62 | `const isTopicMissing = view === 'topic' && topics.data === undefined;` `) : isTopicMissing ? (` `<QueryState isPending={topics.isPending} onRetry={() => void topics.refetch()} />` | PASS |
| A02 | X1, H4.3 | A failed `GET /api/topics` shows the retry in « Focus de la semaine », not neutral dots | apps/talos/site/src/components/organisms/WeekFocus.tsx:19,25,47-50 | `const missingQuery = [focus, topics].find((query) => query.data === undefined);` `{missingQuery === undefined ? (` `<QueryState isPending={missingQuery.isPending} onRetry={() => void missingQuery.refetch()} />` | PASS |
| A03 | D3.7 | « Talos n'a pas encore rangé tes sujets » shows only without the `sujets` state, not above sorted topics that lack `genere` | apps/talos/site/src/components/organisms/TodoBoard.tsx:67 | `isSorted={topicList.length > 0 \|\| topics.data?.generatedAt !== null}` | PASS |
| A04 | A10 (new scope, the merge keeps pairs the call does not name) | `todo.update`, `todo.add` and `todo.remove` read the todo row with `FOR UPDATE` inside the batch transaction | apps/talos/api/src/memory/memory.repository.ts:177-187; memory-record-operations.service.ts:102,108; memory-changes.service.ts:213-215 | `.where(eq(memoryTodoTable.id, id))` `.for('update');` / `return (await findTodoForUpdate(executor, id)) ?? refuseUnknown('todo', id);` / `applyChunkWithRetry(() => runInMemoryTransaction(async (executor) => {` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A14 (blocking): a failed `/api/topics` shows no retry on « Par sujet » nor on « Focus de la semaine » | `a10eba17` TodoBoard.tsx:42,61-62 and WeekFocus.tsx:19,47-50 (A01, A02); held by App.todo.test.tsx:275 and App.test.tsx:515 (D01, D02) | PASS |
| R02 | A15 (non-blocking): the not-sorted line shows above sorted topics without `genere` | `a10eba17` TodoBoard.tsx:67 (A03); held by App.todo.test.tsx:262 (D03) | PASS |
| R03 | B09 (non-blocking): `100dvh` in the page's flow | `a10eba17` TodayOverview.tsx:27 `min-h-[calc(100svh-5rem-…)]`, TodoBoard.tsx:44 `h-[calc(100svh-5rem-…)]` | PASS |
| R04 | B10 (non-blocking): two todo invariants carry no `Held by:` | `a10eba17` apps/talos/api/src/todos/INVARIANTS.md:13-15,17 (lines 12 and 16 are the promises), each naming an existing test (`todo-list.core.test.ts` › lists the personal todos then the work ones…, `todo-moments.core.test.ts` › keeps a todo done today struck…) | PASS |
| R05 | B11 (non-blocking): VOCABULARY still names the deleted « En retard » tile | `a10eba17` apps/talos/VOCABULARY.md:109 `an overdue todo, which the Todo screen shows first in « Aujourd'hui » with a red « en retard » line` | PASS |
| R06 | B12 (non-blocking): hand-written `SheetWeekDay`, `TodayTopic`, `SheetTopic` | `a10eba17` topics.queries.ts `export type ListedTopic = TopicsResponse['topics'][number];` and week-load.queries.ts `export type ListedWeekDay = NonNullable<WeekLoadResponse['week']>['days'][number];`, both from `InferResponseType`; the three interfaces are deleted | PASS |
| R07 | B13 (non-blocking): `FOCUS_ROW_LIMIT = 3` restates `MAXIMUM_FOCUS_ITEMS` | `a10eba17` focus-topic.core.ts:1 `import { MAXIMUM_FOCUS_ITEMS } from '@domain/focus.core';`, `.slice(0, MAXIMUM_FOCUS_ITEMS)` | PASS |
| R08 | B14 (non-blocking): `weather.*` and `week.*` keys name no screen | `a10eba17` keys moved to `today.focus.weather.*` and `today.week.*`; `grep -nE '^\s*"(week\|weather)\.' apps/talos/site/src/i18n/fr.json` and `grep -rnE "t\('(week\|weather)\." apps/talos/site/src` print nothing | PASS |
| R09 | E01 (non-blocking): concurrent `todo.update.extra` loses a pair, no concurrent test | `a10eba17` `findTodoForUpdate` (A04) and agent.controller.test.ts:246 (E01 below) | PASS |
| R10 | Note dismissed in the commit: "removing the focus item's why when the matched topic has no reason would drop text the owner sees" | Checked. FocusTopicSheet.tsx:51 `const explanation = topic?.reason ?? item.why ?? null;`. H4.4 (spec.md:219) names the topic's `reason` "or the focus item's `why` when it matches no topic" and forbids no fallback; dropping the fallback would leave the sheet with no text where `why` holds some. The claim holds | PASS |
| R11 | Note dismissed in the commit: "todo.add accepted any key before this branch (memory-changes.schema.ts)" | Checked. At base `git show 29b29b81:apps/talos/api/src/memory/memory-changes.schema.ts:146` reads `extra: z.array(z.tuple([z.string(), z.string()])).optional(),` under `todo.add`, and HEAD keeps it at :149. The claim holds | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 17 changed .ts/.tsx files under apps/>` | exit 0, no output | PASS |
| B02 | No abbreviations or single-letter locals; names describe the result | read the diff in full | `findTodoForUpdate`, `isTopicMissing`, `missingQuery`, `countLockWaiters`, `waitForLockWaiters`, `runWithWritesToTableHeld`; none found | PASS |
| B03 | Magic numbers and strings named | read the diff | `LOCK_WAITER_POLL_MILLISECONDS = 10`, `LOCK_WAITER_DEADLINE_MILLISECONDS = 10_000` (database-utils.ts:41-42); the limit `3` now comes from `MAXIMUM_FOCUS_ITEMS` | PASS |
| B04 | Type assertions only `as const` / `as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)\w' <changed files>` | none found; `countLockWaiters` parses the raw rows with `lockWaiterCountSchema` (zod) rather than asserting | PASS |
| B05 | `noUncheckedIndexedAccess` honoured | read the diff | `rows[0] ?? null` (memory.repository.ts:186), `lockWaiterCountSchema.parse(rows)[0]?.waiting ?? 0` (database-utils.ts:50), `matchedItems[openIndex]` kept as `openItem === undefined ?` guard (WeekFocus.tsx) | PASS |
| B06 | `useEffect` is a smell | `grep -nE '\buseEffect\(' <changed files>` | none found | PASS |
| B07 | Standards checklist (01-naming): an invariant promising behaviour carries a `Held by:` line | read apps/talos/api/src/memory/INVARIANTS.md and apps/talos/api/src/todos/INVARIANTS.md in full | memory/INVARIANTS.md:22-23 `- A \`todo.add\`, a \`todo.update\` or a \`todo.remove\` reads the todo with \`SELECT ... FOR UPDATE\` …` / `Held by: \`api/src/agent/agent.controller.test.ts\` › keeps both pairs when two todo.update extra land on one todo at once`; todos/INVARIANTS.md lines now all carry one | PASS |
| B08 | Standards checklist (01-naming): a `VOCABULARY.md` definition is still true | read the changed entry | VOCABULARY.md:109 describes the Todo screen's overdue line, which `todo-moments.core.ts` groups first in « Aujourd'hui » | PASS |
| B09 | Standards checklist (03-typing): API shapes derived from the Hono client | read topics.queries.ts, week-load.queries.ts in full | `InferResponseType<typeof api.api.topics.$get, 200>` and `InferResponseType<(typeof api.api)['week-load']['$get'], 200>` | PASS |
| B10 | Standards checklist (09-i18n): a key's dotted path names the screen and the element | read fr.json diff | `today.focus.weather.*`, `today.week.*` | PASS |
| B11 | `*.utils.ts` has a sibling test | `find apps/talos -name '*.utils.ts' -not -path '*/node_modules/*'` versus siblings | `apps/talos/test/database-utils.ts` is a test helper (hyphen, not `.utils.ts` suffix), not a gated module; no new `*.utils.ts` in the diff | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed $(git rev-parse 35ea7e89…) --coverage --reporter=verbose` | 0. 24 files, 160 tests passed, naming `site/src/App.test.tsx`, `site/src/App.todo.test.tsx`, `focus-topic.core.test.ts`, `weather-words.core.test.ts`, `week-load.core.test.ts` among them | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed $(git rev-parse 35ea7e89…) --reporter=verbose` (api/ changed) | 0. 33 files, 244 tests passed, including `✓ \|back-e2e\| api/src/agent/agent.controller.test.ts > /api/agent > keeps both pairs when two todo.update extra land on one todo at once` | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh $(git rev-parse 35ea7e89…) apps/talos` | 0. `focus-topic.core.ts` 27 killed, `weather-words.core.ts` 8 killed, `week-load.core.ts` 24 killed, 0 survived; "Final mutation score of 100.00" | PASS |
| C04 | lockfile | `git diff --name-only 35ea7e89..HEAD` | no `pnpm-lock.yaml` nor catalog change | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | X1 with D3.7: `/api/topics` fails, « Par sujet » shows the retry and no « Sans sujet », then the groups once it answers | `it('shows the retry instead of « Sans sujet » when the topics fail, and the groups once they answer', …)` at apps/talos/site/src/App.todo.test.tsx:275; `expect(readGroups(tree)).toStrictEqual([]);` `expect(tree.container.textContent).not.toContain('Sans sujet');` then `toStrictEqual(['Revue AtlasChiffres à consolider', 'Serre', 'Sans sujet'])` after the retry click | PASS |
| D02 | X1 with H4.3: `/api/topics` fails, « Focus de la semaine » shows the retry in that block, then the rows | `it('shows the retry in the focus block when the topics fail, and the rows once they answer', …)` at apps/talos/site/src/App.test.tsx:515; `expect(focusBlock?.textContent).toContain('Réessayer');` `expect(focusBlock?.textContent).not.toContain('Atelier Acme');` then `expect(container.textContent).toContain('Atelier Acme');` | PASS |
| D03 | D3.7: a `sujets` state with topics and no `genere` shows the groups without the not-sorted line | `it('shows the sorted topics without the not-sorted line when the state has topics but no generation time', …)` at apps/talos/site/src/App.todo.test.tsx:262; `expect(tree.container.textContent).not.toContain("Talos n'a pas encore rangé tes sujets");` | PASS |
| D04 | A10 (new scope): two concurrent `todo.update.extra` on one todo keep both pairs | `it('keeps both pairs when two todo.update extra land on one todo at once', …)` at apps/talos/api/src/agent/agent.controller.test.ts:246; `extra: expect.arrayContaining([['sujet', 'second-brain/projets/a'], ['pret_lien', 'https://example.com/b']])`. Probed: with `getTodo` switched back to the plain `findTodo`, the same test fails (`AssertionError: expected { …(2) } to match object { tables: { memory_todo: [ …(1) ] } }`, 1 failed); the file was restored with `git checkout --` and `git status --short` printed nothing | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `updateTodoOperation` → `getTodo` → `planTodoUpdate` → `upsertTodo` (apps/talos/api/src/memory/memory-record-operations.service.ts:108) | Check-then-write | The read now holds the row: `.for('update')` at memory.repository.ts:185, inside `runInMemoryTransaction` (memory-changes.service.ts:214), so a second `todo.update` on the same id waits for the first commit and merges onto it under read committed. Concurrent test at agent.controller.test.ts:246 fires both through `Promise.all` while `runWithWritesToTableHeld('memory_todo', 2, …)` holds them until two lock waiters show in `pg_stat_activity`, and asserts both 200 and both pairs; the probe in D04 shows it fails without the lock | PASS |
| E02 | `addTodoOperation` (memory-record-operations.service.ts:102) and `removeTodoOperation` (:125) | Check-then-write | Same locking read `findTodoForUpdate`. For `todo.add` the read decides only `status: before === null ? 'created' : 'updated'`, and the write is `upsertTodo` on the primary key, so two adds of one id leave one row whatever the status they report | PASS |
| E03 | Module-level state in changed API files | Per-process state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on the changed api files prints nothing. The new module constants are in `apps/talos/test/database-utils.ts`, a test helper | PASS |

## Blocking findings

- None.

## Non-blocking findings

- None.

## Notes

- `runWithWritesToTableHeld` and its lock-waiter poll are now copied in four apps (banana-rush, last-loop-lepin, pragma, talos, per the branch's kaizen log line). CLAUDE.md admits a module to `packages/shared/` once two apps import it. Does a test helper under `apps/<app>/test/` fall under that rule? No reviewer bullet covers it, so it is no finding here.
- On Aurora DSQL, `SELECT … FOR UPDATE` should make the second of two concurrent commits fail with `40001`, which `applyChunkWithRetry` reruns. That is inferred from the DSQL concurrency model, not probed this session. The local Postgres probe (D04) proves the read-committed case only.
- `countLockWaiters` counts every `Lock` waiter in the database, not only those on `memory_todo`. The back-e2e project runs with `fileParallelism: false` (apps/talos/vitest.config.ts:57), so no other file's waiter can satisfy the count today. Would a parallel e2e run ever be turned on?

## Verdict: PASS
