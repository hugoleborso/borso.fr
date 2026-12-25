# Technical validation — The weekly export is written again, and talos answers faster

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-gates-gch1fz
- Base: 44c031672c17469835f1a88a7a9be42077da5bd0
- Run at: 2026-12-23T11:18:49Z
- Round: 1
- Reviewed: 2b7da2cae3ee006f5079b8adb8bb99de6728e9c5
- Touched workspaces: @borso-app/talos (validated against the spec), @borso-app/last-loop-lepin (gates only)

Scope. The brief gives round 1 with a base in the middle of the branch, so this report reads `44c031672..2b7da2cae`: the talos commit `2b7da2cae`, the documents of `d831913ab` and the last-loop-lepin commit `b3b54a330`. Behaviours 1 to 3 have no changed code in this range. Their rows cite the existing code and tests, run again here. The last-loop-lepin files belong to another spec (`docs/features/last-loop-lepin/refusals-and-schema-conflicts`), so only their lint, tests and commit claim were checked.

The spec is in the short form. 0 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | The job writes a complete export, no answer carrying all of it (unchanged here) | apps/talos/api/src/backups/export-archive.adapter.ts:112-116; apps/talos/api/src/memory/memory-export.core.ts:82 | `cursor = page.next; } while (cursor !== null);` and `return pageBytes > 0 && pageBytes + rowBytes > MAXIMUM_PAGE_BYTES;` | PASS |
| A02 | Behaviour 2 | A restore gives back every row, and other callers keep working (unchanged here) | apps/talos/api/src/backups/export-restore.test.ts:137, 153 | `expect(restored.tables).toEqual(stored);`, and the whole export answers 400 with where to read it once it no longer fits | PASS |
| A03 | Behaviour 3 | A failed run reaches Sentry (unchanged here) | apps/talos/api/src/main.export.ts:23 | `await reportUnhandledError(error);` | PASS |
| A04 | Behaviour 4, sentence added by this range | A batch still running after about 5 s answers 429 and asks for the same call again | apps/talos/api/src/memory/memory-changes.service.ts:74-75, 237; apps/talos/MEMORY-CONTRACT.md:144 | `MAXIMUM_BATCH_READS = 20`, `BATCH_READ_INTERVAL_MILLISECONDS = 250`, `if (remainingReads === 0) throw new TalosError('memory-batch-running');`. The contract says "Send the same call again, with the same key", and its line 205 lists 429 among the answers `talos.py` retries | PASS |
| A05 | Behaviour 5 | A cold first request waits on fewer sequential steps | apps/talos/api/src/agent/agent.service.ts:39-42; apps/talos/api/src/memory/memory-context.repository.ts:85 | `await Promise.all([identifyAgent(authorizationHeader), openMemoryConnection()])`, then one `database.execute(...)`. The count is in the test title: one wait where it waited five times | PASS |
| A06 | Behaviour 5 | `/api/agent/context` waits on fewer sequential steps | apps/talos/api/src/memory/memory-context.repository.ts:85-95 | `const rows = await database.execute(` over seven `gatherRows(...)` sub-selects. One wait on a connected container, two before, counted by the test | PASS |
| A07 | Behaviour 5 (what the new statement must keep) | The single statement returns the rows the separate queries returned | apps/talos/api/src/memory/memory-context.repository.ts:20-22, 95 | `(select coalesce(json_agg(gathered), '[]') from ${rows} gathered)` then `contextRowsSchema.parse(rows[0])`. Probe, since deleted: 1200 entities, 50 events with tied instants, quotes, backslashes, newlines, emoji and nulls. The answer equals plain Drizzle queries on every list, order and dates included. An empty memory gives seven empty lists | PASS |
| A08 | Behaviour 5 (runs in production) | Aurora DSQL accepts the statement's form | same | The local tests run on Postgres. Run on the production DSQL cluster through `APP=pragma scripts/db-read.sh`, on `generate_series` only, no table read: the `coalesce(json_agg(gathered), '[]')` form answers, keeps the inner order, and aggregates 1,536,391 then 6,148,891 characters without an error. The talos statement itself was not run there | PASS |
| A09 | Commit `2b7da2cae`: "One statement waits once and recovers on the next request" | A closed connection no longer hangs the next context reads | apps/talos/api/src/database/client.ts | `readOnOneConnection` and its `client.reserve()` are gone, and no caller is left. With the three source files put back to the base, the two new tests fail: `[ 'no answer', 'no answer', …(2) ]` and a time-out at 60 s. On the branch both pass | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 11 changed `.ts` files | exit 0, no output. `pnpm --filter @borso-app/talos run typecheck` exit 0, `pnpm exec knip` exit 0 | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | grep over the same files | Every hit is a SQL alias, an import alias or a test title | PASS |
| B03 | Standards checklist: `reviewer` bullets | `client.ts`, `memory-context.core.ts`, `memory-context.repository.ts` and `stored-value.schema.ts` read in full | The context types now derive from the schema (`z.infer<typeof contextRowsSchema>`), the database's JSON is parsed with Zod, and the repository returns rows without deriving anything. No finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:core --changed 44c031672c17469835f1a88a7a9be42077da5bd0 --coverage --reporter=verbose` | 0. 3 files, 16 tests, 100 % coverage, `memory-context.core.test.ts` among them | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed 44c031672c17469835f1a88a7a9be42077da5bd0 --reporter=verbose` | 0. 31 files, 262 tests, `agent-connection`, `agent.controller` and `export-restore` among them. `agent-connection.test.ts` run alone 10 more times: 10 green | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh 44c031672c17469835f1a88a7a9be42077da5bd0 apps/talos` | 0. `memory-context.core.ts` scores 100, 138 of 138 killed | PASS |
| C04 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core api/src/backups api/src/main.export.test.ts cdk/test --reporter=verbose`, then `main.export.test.ts` in the back-e2e project, for behaviours 1 and 3 that `--changed` does not select | 0 (48 tests), then 2 tests passed | PASS |
| C05 | @borso-app/last-loop-lepin | `test:core` with `--coverage`, then `test:e2e`, both `--changed 44c031672c17469835f1a88a7a9be42077da5bd0 --reporter=verbose` | 0 and 0. Core 11 files, e2e 34 files and 392 tests. With the two schemas made to accept what they refused, exactly 6 route tests fail, as commit `b3b54a330` says | PASS |
| C06 | @borso-app/talos | every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. A complete export whatever the size | `it('gives back every row of a memory larger than one Lambda answer, no answer near the limit')` at apps/talos/api/src/backups/export-restore.test.ts:124; `expect(restored.tables).toEqual(stored)` (line 137) | PASS |
| D02 | 1. No single answer carries the whole export | same test; `expect(Math.max(...pageBytes)).toBeLessThan(MAXIMUM_PAGE_BYTES * 1.1)` (line 132) | PASS |
| D03 | 2. A restore gives back every row | same test; `expect(restored.rowCount).toBe(Object.values(stored).flat().length)` (line 138) | PASS |
| D04 | 2. Other callers keep working or move | `it('refuses the whole export in one answer once it no longer fits, and says where to read it')` at export-restore.test.ts:149; `expect(response.status).toBe(400)` | PASS |
| D05 | 3. A failed run reaches Sentry, with the reason | `it('records the failure of an export that threw, reports it to Sentry with its reason and throws it on')` at apps/talos/api/src/main.export.test.ts:51; `expect(reportUnhandledError).toHaveBeenCalledExactlyOnceWith(failure)` | PASS |
| D06 | 4. Two simultaneous sends apply once | `it('applies a batch once when two sends of it land at once, the later answering as a replay')` at apps/talos/api/src/agent/agent.controller.test.ts:159; `counts: { facts: 1, relations: 2, events: SEED.length }` | PASS |
| D07 | 4. The later answers as a replay, never 500 | same test; `expect(answers.map((answer) => answer.status)).toEqual([200, 200])` and `expect(later).toEqual({ ...first, replayed: true })` | PASS |
| D08 | 4. Still running: 429, asking for the same call again | `it('asks to send again a batch that may still be running, without calling it interrupted')` at agent.controller.test.ts:211; `expect(answer.status).toBe(429)` and `toEqual({ error: 'lot en cours : renvoie le même appel' })` | PASS |
| D09 | 4. "after about 5 s" | **structural:** 20 reads 250 ms apart, memory-changes.service.ts:74-75 and 238 | PASS |
| D10 | 5. A cold first request waits on fewer steps | `it('opens a connection while the token is still being read, then waits once for the context where it waited five times')` at apps/talos/api/src/agent/agent-connection.test.ts:124; `expect(countLongestWaits([2])).toBe(1)` | PASS |
| D11 | 5. `/api/agent/context` waits on fewer steps | `it('waits once for the context on a container already connected, where it waited twice')` at agent-connection.test.ts:137; `expect(countLongestWaits(waitsBefore)).toBe(1)` | PASS |
| D12 | Fix: the context answers again after a lost connection | `it('answers again after the database closed its connections between two requests')` at line 146 and `… during a read` at line 155; `expect(statuses.slice(1)).toEqual([200, 200, 200, 200])` and `expect(escapedErrors).toEqual([])` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Write paths of the range | Does it add or change a write? | No. The only service, repository or controller source in the diff is `memory-context.repository.ts`, which holds one `select`. A search of the changed sources for `insert(`, `update(`, `delete(`, `onConflict` and `transaction(` finds none | PASS |
| E02 | Module-level state | Per-process state | The range adds none in the sources. `cachedDatabase` (client.ts) is unchanged and holds the pool only. New constants are a schema and a regular expression | PASS |
| E03 | Batch claim, whose spec text changed | Check-then-write | Unchanged code: the primary key `idempotency_key` is claimed by `didClaimChangeBatch`, proven by the concurrent test of D06, which holds writes until both sends wait | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- Should a committed test pin what the context holds beyond its preferences? `agent.controller.test.ts:525` asserts only the `### preferences/redaction` text. The equality of the other lists rests on the probe of A07, which is not in the repository.
- The first `/context` after a connection is lost can still answer 500. The "during a read" test asserts it, and the "between two requests" test leaves the first status out of its assertion. The second report measured the same on the older base, so it is no regression, and the spec does not name it.
- `docs/knowledge/dsql-postgres-compat-gaps.md` does not say whether `json_agg` runs on Aurora DSQL. A08 observed that it does.
- The gain in production stays inferred until the deploy measures it, as the spec asks.
- The spec names neither the lost connection nor the last-loop-lepin date range. The range also edits one sentence of the pragma spec on Safari's storage, whose cited source was not opened here.

## Verdict: PASS
