# Technical validation — The weekly export is written again, and talos answers faster

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-gates-gch1fz
- Base: fcf17e6a90e5a7fd7152f3f465e5642bff7a25d1
- Run at: 2026-12-23T08:36:00Z
- Round: 1
- Reviewed: cb1281bda03c73cdc4428373485a3a8d28f73524
- Touched workspaces: @borso-app/talos (the only one this report covers)

Scope. The branch diff holds 585 files, `main` was merged into it, and it carries other features with specs of their own (`docs/features/pragma/december-quality-pass`, `docs/features/pragma/writes-survive-the-network`, `docs/features/meta/live-quality-board`). This report covers the files of this spec, taken from `git log --first-parent --no-merges`: commits `e01b5493b` and `ab5fd9947`. The gates of section C also ran on the talos files of `2524bc084` and `6fd6f433e`. **Nothing here validates pragma, lepin, archipel, `scripts/` or the lockfile.**

The spec is in the short form. 0 use cases routed to /visual-validation; out of scope for this report. *Out of scope* bullets (memory, concurrency, a warmer, refuted ideas) are respected: `memorySize` and `timeout` of the export job are unchanged.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | The job writes a complete export whatever the size | apps/talos/api/src/backups/export-archive.adapter.ts:104-116 | `do { … cursor = page.next; } while (cursor !== null);` then `await storeObject(…, manifestKey, JSON.stringify(manifest))` | PASS (see the 60 s question in Notes) |
| A02 | Behaviour 1 | No single Lambda answer carries the whole export | apps/talos/api/src/memory/memory-export.core.ts:65; memory-read.service.ts (`exportMemory`) | `return pageBytes > 0 && pageBytes + rowBytes > MAXIMUM_PAGE_BYTES;` and `if (next !== null) throw new TalosError('memory-refused', { message: EXPORT_TOO_LARGE });` | PASS |
| A03 | Behaviour 2 | A restore gives back every row | apps/talos/api/src/memory/memory-export.repository.ts:37-42 | `.where(isAfterKey(keyColumns, afterKey)).orderBy(...keyColumns.map((column) => asc(column))).limit(limit)`, a keyset walk on the full primary key, composite keys included | PASS |
| A04 | Behaviour 2 | Each other caller keeps working or moves with it | apps/talos/cdk/lib/constructs/export-job.ts:12; docs/operator-backlog/talos-py-export-pages.md | `const EXPORT_PATH = '/api/agent/export/page';`. The one caller outside this repository, `talos.py export`, already failed on the 413. It is logged in the operator backlog, and `/export` now answers 400 naming the new route | PASS |
| A05 | Behaviour 3 | A failed run reaches Sentry, with the reason | apps/talos/api/src/main.export.ts:22-25; apps/talos/cdk/lib/stack.ts:27-32 | `catch (error) { await reportUnhandledError(error); throw error; }`, `SENTRY_DSN` handed to the job, `describeRefusedPage` puts status and body in the message, and `withoutPrivateContent` keeps the exception | PASS |
| A06 | Behaviour 4 | Two simultaneous sends of one key apply once, the later answers as a replay, never 500 | apps/talos/api/src/memory/memory-changes.service.ts:253-265 | `chunkIndex > 0 \|\| (await didClaimBatch(executor, request, caller, chunks)); if (!isOwnBatch) return null;` then `return await replayBatchAppliedMeanwhile(request.idempotencyKey)` | PASS (one exception in A07) |
| A07 | Behaviour 4 | The later one answers as a replay does | apps/talos/api/src/memory/memory-changes.service.ts:72-73, 225 | Case: 300 `focus.replace` sent twice at once under key `slow`, the second transaction taking 9 s. First answer: `applied: 300`, both chunks committed. Later answer: 200, `applied: 250, replayed: true`, second chunk `committed: false`, `error: "lot interrompu avant la fin"`, for a batch that was still running and then succeeded. Run as a probe. Needs a batch of several transactions whose rest outlasts 20 reads × 250 ms. No row is written twice | FAIL (non-blocking) |
| A08 | Behaviour 5 | A cold first request waits on fewer sequential steps | apps/talos/api/src/agent/agent.service.ts:39-42 | `await Promise.all([identifyAgent(authorizationHeader), openMemoryConnection()])`. Measured here through a relay adding 40 ms each way, secrets taking 400 ms: cold `/context` 681 to 716 ms against 791 to 801 on the base; cold `/status` 939 to 944 against 1113 to 1137 | PASS |
| A09 | Behaviour 5 | `/api/agent/context` waits on fewer sequential steps | apps/talos/api/src/memory/memory-context.repository.ts:21 | `return await getDatabase().transaction(async (transaction) => {` adds a `BEGIN` and a `COMMIT` wait around reads that ran side by side. Case: `GET /api/agent/context` sent a second time to one container, same relay (one round trip = 80 ms). Base: 172 to 183 ms, about 2 round trips. Branch: 248 to 298 ms, about 3. **It is slower on every later call to a container that already holds its connections**, measured locally over 9 calls per side. It is faster only when the base still had to open connections: first `/context` after another one-query route, 382 to 423 ms on the base against 263 to 311 | FAIL (blocking) |
| A10 | Behaviour 5 | The proof is a count or a local measurement, stated beside the change | apps/talos/api/src/agent/agent-connection.test.ts:70-80 | The test states the count after (`expect(traffic.waits).toBe(5)`). No test, commit message or document states the count before, so "fewer than before" is asserted nowhere, and the slower repeated call of A09 is not mentioned | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the api `agent`, `backups`, `database`, `memory` folders, `main.export*`, `cdk`, `test`, `vitest.config.ts` and the site tests | exit 0, no output. `pnpm --filter @borso-app/talos run typecheck` exit 0 | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | grep over the same non-site files | Every hit is prose in a test title or comment, or an import alias | PASS |
| B03 | Standards checklist: "untrusted input is parsed with Zod rather than annotated into shape" (03) | read in full | `const cursorSchema = z.tuple([z.custom<StoredTableName>(isStoredTableName)], keyValueSchema);` at apps/talos/api/src/memory/memory-export.core.ts:10 accepts a key of the wrong type. Case: `GET /api/agent/export/page?after=["memory_event","e1"]` or `["memory_focus_item","abc"]` answers **500** `Erreur inattendue.` where every other bad cursor answers 400, and a 500 counts on the board this spec wants to lower. Only a token holder writing a cursor by hand reaches it. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B04 | Standards checklist: remaining `reviewer` bullets | every changed source file, `INVARIANTS.md` and both contracts read in full | Repository functions return rows, the batch write stays in transactions the service owns, each new `Held by` title names a test that asserts its rule | PASS |
| B05 | `/sql` answers as before once array types are no longer fetched (code the spec does not name) | probe on both trees | `const elements: unknown = JSON.parse(arrayAsJson);` at apps/talos/api/src/database/array-text.core.ts:18. Case: `select array['NaN'::float8]` answers 400 `Unexpected token 'N', "[NaN]" is not valid JSON`, base 200 `[[null]]`; `select '[0:1]={1,2}'::int[]` answers 400, base 200. In the other direction `array[5::int8]` moves from 500 to 200. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:core --changed fcf17e6a90e5a7fd7152f3f465e5642bff7a25d1 --coverage --reporter=verbose` | 0. 45 files, 367 tests, 100 % coverage. Ran `export-archive.{core,adapter}`, `memory-export.core`, `memory-changes-response.core`, `array-text.core`, `client-options.core`, `agent.schema`, `cdk/test/stack` | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed fcf17e6a90e5a7fd7152f3f465e5642bff7a25d1 --reporter=verbose` | 1. 1 failed, 253 passed, 32 files. `api/src/todos/todos.controller.test.ts:72`: expected `['todo.add', 'todo.update']`, received `['todo.update', 'todo.add']`. **This branch made it flaky**: run alone it failed 9 times in 12 here and 0 in 6 on the base. The file freezes `Date`, so both events share one `occurredAt`; `readMemoryEvents` sorts on that alone (apps/talos/test/memory-fixture.ts:34), and the export now returns `memory_event` by random uuid | FAIL (blocking) |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh fcf17e6a90e5a7fd7152f3f465e5642bff7a25d1 apps/talos` | 1. Score 96.79 under the threshold of 100. Every gated file of the export and the batch scores 100. All 20 mutants left (15 survived, 5 without coverage) are in `site/src/lib/press-gesture.hook.ts`, 61.54, and the same 20 come back when that file runs alone. `2524bc084` changed only the first line of its test (`// @vitest-environment jsdom`), which is enough for the script to select the hook | FAIL (blocking) |
| C04 | @borso-app/talos | every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. A memory larger than one answer is written whole | `it('gives back every row of a memory larger than one Lambda answer, no answer near the limit')` at apps/talos/api/src/backups/export-restore.test.ts:124; `expect(restored.tables).toEqual(stored)` | PASS |
| D02 | 1. No single answer carries the whole export | same test; `expect(Math.max(...pageBytes)).toBeLessThan(MAXIMUM_PAGE_BYTES * 1.1)`, and the total is asserted above 6,291,556 bytes | PASS |
| D03 | 2. A restore gives back every row, in every table | same test; `expect(Object.keys(stored).filter((tableName) => stored[tableName]?.length === 0)).toEqual([])` proves no table was empty, then `expect(restored.rowCount).toBe(…)` | PASS |
| D04 | 2. Other callers keep working, or are told where to go | `it('refuses the whole export in one answer once it no longer fits, and says where to read it')` at export-restore.test.ts:149; `expect(response.status).toBe(400)`. A small memory: `it('serves the context, the documents, the state and the export')` in agent.controller.test.ts | PASS |
| D05 | 3. A failed run reaches Sentry | `it('records the failure of an export that threw, reports it to Sentry with its reason and throws it on')` in apps/talos/api/src/main.export.test.ts; `expect(reportUnhandledError).toHaveBeenCalledExactlyOnceWith(failure)`. The DSN: cdk/test/stack.test.ts `SENTRY_DSN: ERROR_REPORTING_DSN` | PASS |
| D06 | 3. With the reason | `it('fails with the answer when the api refuses a page')` at export-archive.adapter.test.ts:132; `new ExportArchiveError('export page 1 answered 401: {"error":"jeton invalide"}')`. A run out of time: `it('gives up five seconds before the Lambda would be killed, …')` at :162; `toEqual([[55_000], [0]])` | PASS |
| D07 | 4. Two simultaneous sends apply once | `it('applies a batch once when two sends of it land at once, the later answering as a replay')` at apps/talos/api/src/agent/agent.controller.test.ts:140; `counts: { facts: 1, relations: 2, events: SEED.length }` | PASS |
| D08 | 4. The later answers as a replay, never 500 | same test; `expect(answers.map((answer) => answer.status)).toEqual([200, 200])` and `expect(later).toEqual({ ...first, replayed: true })`. Several transactions: `it('applies a batch of several transactions once when two sends of it land at once')` | PASS |
| D09 | 5. A cold first request waits on fewer steps | `it('opens its connection while the token is still being read, then waits three times for the context')` at agent-connection.test.ts:70; `expect(traffic).toEqual({ connections: 1, waits: 2, isDatabaseNext: false })` while the token is still held | PASS |
| D10 | 5. `/api/agent/context` waits on fewer steps | No test sends `/context` to a container already connected, which is where it takes one more round trip (A09). The test above covers the first request only | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `applyChanges` → `didClaimChangeBatch` (apps/talos/api/src/memory/memory-write.repository.ts) | Check-then-write | Held by the primary key `idempotency_key`: `.onConflictDoNothing().returning(…)`, `return claimed.length > 0`, in the transaction of the first operations. Concurrent tests with writes held until both sends wait: agent.controller.test.ts:140 and the one after it. On Aurora DSQL the loser aborts with 40001 at commit and is retried by `retryingConflictAbortsOf` and `applyChunkWithRetry`, then loses the claim; inferred from the code, since the tests run on Postgres | PASS |
| E02 | `applyChanges` → `updateChangeBatchResult` (memory-changes.service.ts:261, 272) | Check-then-write | `.where(eq(memoryChangeBatchTable.idempotencyKey, idempotencyKey))`, reached only by the request that won the claim, in the transaction of each chunk | PASS |
| E03 | `applyChunk` → `insertEvent` and the operations (memory-changes.service.ts:256) | Check-then-write | Unchanged by the branch except that it now runs after the claim, so a losing send writes no event; row count asserted at agent.controller.test.ts:140 | PASS |
| E04 | `firstConnection` (apps/talos/api/src/memory/memory-connection.repository.ts:4) | Per-process state | `const firstConnection: { opening: Promise<unknown> \| null } = { opening: null };` records that this instance opened its own connection. No application rule rests on it, and a failure resets it to null | PASS |
| E05 | Objects of the export (export-archive.adapter.ts:109, 116) | Two runs at once | `` `${EXPORT_OBJECT_PREFIX}${second}Z/` `` gives each run its own folder, and the manifest is written last, so a retried or failed run never mixes with a whole one | PASS |

## Blocking findings

- A09 — `/api/agent/context` takes one more round trip than the base on a container that already holds its connections (about 3 against 2), because of the transaction around the reads.
- C02 — `todos.controller.test.ts:72` fails about three runs in four since `readMemoryEvents` sorts events on a frozen clock.
- C03 — the mutation gate fails on `press-gesture.hook.ts` (20 mutants), selected because the branch touched its test.
- D10 — no test covers `/context` on a connected container.

## Non-blocking findings

- A07 — a second send of a batch that is still running after 5 s is told the batch was interrupted, though it then succeeds.
- A10 — the wait count before the change is stated nowhere.
- B03 — an export cursor whose key has the wrong type answers 500 instead of 400.
- B05 — `/sql` refuses arrays holding `NaN` or explicit bounds, which the base answered.

## Notes

- Does the export still end inside its 60 s as the memory grows? Pages are read one after the other and the fetches give up at 55 s. The spec measured 17 to 20 s for the old single read; the time of the paged walk in production is unknown. A run that is too slow now fails visibly in Sentry.
- `INVARIANTS.md` says the pages hold every row "whatever the size of the memory", and `CONTRAT.md` says a page renamed during the run can be missing. Should the invariant carry the same exception?
- A batch whose Lambda dies between two transactions can never be finished under its key: each resend waits 5 s, then answers what was written. The base would have applied the whole batch again, writing the first part twice. The new behaviour is tested, but `MEMORY-CONTRACT.md` §6 does not describe the `error` field a caller must read. Is `talos.py` reading it?
- The round-trip figures come from a local Postgres behind a 40 ms relay. The gain or loss in production is inferred, and depends on how often one container serves `/context` more than once.
- The spec names neither the array parsing of `/sql` nor the switch of the core tests to Node. Both ship on this branch, so the spec is incomplete on them.

## Verdict: FAIL
