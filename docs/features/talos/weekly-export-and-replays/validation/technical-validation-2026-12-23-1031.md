# Technical validation — The weekly export is written again, and talos answers faster

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-gates-gch1fz
- Base: fcf17e6a90e5a7fd7152f3f465e5642bff7a25d1
- Run at: 2026-12-23T10:48:00Z
- Round: 2
- Reviewed: 44c031672c17469835f1a88a7a9be42077da5bd0
- Touched workspaces: @borso-app/talos (the only one this report covers)

Scope. This round reads the diff since `cb1281bda03c73cdc4428373485a3a8d28f73524`. The talos files come from commits `1f7a50d1c` (the fixes) and `f1a25cfad` (the press gesture hook). `main` was merged in between, and the pragma, lepin, archipel, borsouvertures and shared files of that range are **not** validated here. No commit dismisses a round-1 finding of this feature: `1f7a50d1c` says it closes A07, A09, A10, B03, B05, C02 and D10, so each has a row.

The spec is in the short form. 0 use cases routed to /visual-validation; out of scope for this report.

The four round-1 blocking findings are fixed. The fix of A09 brings one new blocking defect, A01.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 5 (code of the A09 fix) | `/api/agent/context` still answers after its database connection was lost, as on the base | apps/talos/api/src/database/client.ts:67-73 | `const connection = await client.reserve();` … `finally { connection.release(); }`. Case: one container, one open connection, the server closes the socket, then `GET /api/agent/context` is sent. That call answers 500, as on the base. **The next three calls to `/context` never answer** (stopped at 8 s each), and the process throws `TypeError: Cannot read properties of null (reading 'write')` at postgres 3.4.9 `src/connection.js:255`, outside any request. Closing the socket during a read gives the same hang. Same probe on the base: 500, 500, 500, then 200 on a new connection. On `cb1281bda`, socket closed during a read: 500, then 200 at once. Cause, read in postgres.js: `release()` calls `onopen(c)`, which puts the closed connection back among the open ones, and the next `reserve()` takes it. No test closes a connection. Introduced: this branch, `1f7a50d1c` | FAIL (blocking) |
| A02 | Behaviour 5 | `/api/agent/context` waits on fewer sequential steps | apps/talos/api/src/memory/memory-context.repository.ts:21 | `return await readOnOneConnection(async (reader) => {`. Counted by running the branch's own test file on both trees: 1 wait against 2 on a connected container. Measured locally behind a relay adding 40 ms each way: 96 to 161 ms against 168 to 177 on the base, 6 calls per side | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A09, one more round trip on a connected container | `1f7a50d1c` apps/talos/api/src/memory/memory-context.repository.ts:21, measured in A02. The way it is done opens A01 | PASS |
| R02 | C02, `todos.controller.test.ts` flaky | `1f7a50d1c` apps/talos/test/memory-fixture.ts:36 sorts on `occurredAt` then `id`, and ids now follow the order of writing. Run alone 12 times, 12 green | PASS |
| R03 | C03, 20 mutants left in `press-gesture.hook.ts` | `f1a25cfad`; the hook scores 100, 53 of 53 killed | PASS |
| R04 | D10, no test on a connected container | `1f7a50d1c` apps/talos/api/src/agent/agent-connection.test.ts:87-93, `expect(traffic.waits - waitsBefore).toBe(1)`. On the base's code the same line fails with 2 | PASS |
| R05 | A07 (non-blocking), a running batch called interrupted | `1f7a50d1c` apps/talos/api/src/memory/memory-changes.service.ts:237, `throw new TalosError('memory-batch-running')`, a 429. Test at agent.controller.test.ts:211 | PASS (see Notes on the spec's wording) |
| R06 | A10 (non-blocking), count before the change stated nowhere | `1f7a50d1c`, in the two test titles of agent-connection.test.ts: "where it waited five times" and "where it waited twice". Both checked by running the test on the base: 5 and 2 | PASS |
| R07 | B03 (non-blocking), a cursor of the wrong type answers 500 | `1f7a50d1c` apps/talos/api/src/memory/memory-read.service.ts:195, `isKeyOfColumns(…)`. Six bad cursors answer 400 in export-restore.test.ts, the two of round 1 included | PASS |
| R08 | B05 (non-blocking), `/sql` refuses `NaN` and explicit bounds | `1f7a50d1c` apps/talos/api/src/database/array-text.core.ts:12, 31. Test at agent.controller.test.ts:500 expects `[[null, null, 1.5], [[1, 2]], ['9007199254740993']]` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the api `agent`, `backups`, `database`, `memory`, `helpers/errors` folders, `cdk`, `test` and `site/src/lib` | exit 0, no output. `pnpm --filter @borso-app/talos run typecheck` exit 0 | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | grep over the changed files | the only assertion is `'require' as const`; every `any` is prose in a test title | PASS |
| B03 | Standards checklist: `reviewer` bullets | the changed sources and `api/src/memory/INVARIANTS.md` | The two new rules name tests that assert them: `expect(answer.status).toBe(429)` and the operations read back `.toReversed()`. The cursor is parsed with Zod per column type | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:core --changed cb1281bda03c73cdc4428373485a3a8d28f73524 --coverage --reporter=verbose` | 0, 100 % coverage. Ran `memory-event-id.core`, `memory-export.core`, `memory-changes-response.core`, `array-text.core`, `client-options.core`, `press-gesture.hook`, `cdk/test/stack` | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed cb1281bda03c73cdc4428373485a3a8d28f73524 --reporter=verbose` | 0. 35 files, 270 tests, `agent-connection`, `agent.controller`, `export-restore` and `todos.controller` among them | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh cb1281bda03c73cdc4428373485a3a8d28f73524 apps/talos` | 0. Score 100, 179 of 179 killed | PASS |
| C04 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core`, because the range changes `pnpm-lock.yaml` | 0. 193 files, 1621 tests | PASS |
| C05 | @borso-app/talos | every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

Only what changed since round 1. The other rows of round 1 stand, and their tests ran in C02.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 4. A second send of a running batch is never told it was interrupted | `it('asks to send again a batch that may still be running, without calling it interrupted')` at apps/talos/api/src/agent/agent.controller.test.ts:211; `expect(answer.status).toBe(429)`, and `counts: { events: 0 }` | PASS |
| D02 | 4. The 30 s limit outlasts the api that ran the batch | `it('takes a batch for running until after the api that ran it was stopped')` at apps/talos/cdk/test/stack.test.ts:139; `expect(LONGEST_RUN_MILLISECONDS).toBeGreaterThan((timeoutSeconds ?? Infinity) * 1_000)` | PASS |
| D03 | 5. A cold first request waits on fewer steps | `it('opens its connection while the token is still being read, then waits once for the context where it waited five times')` at agent-connection.test.ts:74; `expect(traffic.waits - 2).toBe(1)` | PASS |
| D04 | 5. `/api/agent/context` waits on fewer steps | `it('waits once for the context on a container already connected, where it waited twice')` at agent-connection.test.ts:87; `expect(traffic.waits - waitsBefore).toBe(1)` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `applyChunk` → `insertEvent`, now with an id built by the service (memory-changes.service.ts:178) | Check-then-write | No decision rests on earlier rows. The id ends with 12 random hexadecimal digits, `randomUuid.slice(-NODE_DIGITS)`, so two instances writing in one millisecond do not share one. The claim of the batch is unchanged, and the concurrent test at agent.controller.test.ts:159 passes | PASS |
| E02 | `writtenEvents` (memory-changes.service.ts:155) | Per-process state | `const writtenEvents = { count: 0 };` only orders the events of one call, which one instance runs whole. No rule across instances rests on it | PASS |
| E03 | `readAppliedBatch` (memory-changes.service.ts) | Check-then-write | It only reads. `isBatchRunning(response, stored.appliedAt, new Date())` chooses between a replay and a 429, and neither writes | PASS |
| E04 | Reserved connections (client.ts:67) | Several contexts at once in one process | 25 simultaneous `/context` on a pool of 10 all answered 200 in both probe runs. A lost connection is A01 | PASS |

## Blocking findings

- A01 — once a database connection is lost, `/api/agent/context` puts the dead connection back in the pool, and the next calls hang where the base recovers.

## Non-blocking findings

- none

## Notes

- What does A01 cost in production? Inferred, not observed: Lambda ends a process on an uncaught exception, and no handler for one was found in talos or `packages/shared`, so the likely effect is one more failed `/context` and a cold start after each lost connection, rather than a hang up to the 29 s timeout. How often Aurora DSQL closes a connection under a talos container is unknown.
- Behaviour 4 says the later send "answers as a replay does". A batch still running after about 5 s of reads now answers 429 and asks for the same call again. `MEMORY-CONTRACT.md` says so and the spec does not, so the spec is incomplete on it. Does `talos.py` send again on a 429?
- The timings come from a local Postgres behind a relay. The gain in production is inferred.

## Verdict: FAIL
