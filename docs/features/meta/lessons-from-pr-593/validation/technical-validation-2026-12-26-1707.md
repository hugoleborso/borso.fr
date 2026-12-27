# Technical validation — Friction inventory of PR #593

- Spec: [`../inventory.md`](../inventory.md), a kaizen sweep
- Plan: none, by design for a sweep
- Branch: claude/lessons-from-pr-593
- Base: 10fb037841d401fb5e1eea81bb793f235a7fcb4d
- Run at: 2026-12-26T17:19:52Z
- Round: 2
- Reviewed: 1014aa335baf6bfdcd536bc51fa15e96d9fcc555
- Touched workspaces: @borso-app/pragma, @borso/shared, root tooling, documents

This round reads only `8b4e7104fa312d2143cb8edc691a42b6db3ba342..1014aa335baf6bfdcd536bc51fa15e96d9fcc555`, one commit. The other rows stand in [the round-1 report](./technical-validation-2026-12-26-1646.md). 0 use cases routed to /visual-validation; no site screen changed.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 42 | The dantotsu's test compares every id column | apps/pragma/test/stable-seed.test.ts:22-26 | `(column_name = 'id' or column_name like '%\\_id')`, with no filter on the type, so the text ids are read | PASS |
| A02 | 05 | "While the local seed runs, neither the database nor Node can draw an id" (dantotsu) | packages/shared/persistence/database/local-schema.setup.ts:67-85,100 | `for (const { source } of draws) source.randomUUID = countUuid;` then `syncBuiltinESMExports();`, over `node:crypto` and `globalThis.crypto`. The seed of pragma creates its rows one after the other, so the count is stable | PASS |
| A03 | 05 | "The seed files are unchanged" (dantotsu) | apps/pragma/api/src/__test/ | `git diff --stat` from the base lists no file of that folder | PASS |
| A04 | 05 | "Similar instances" names the other seeds | docs/dantotsus/the-seed-that-renamed-every-row-at-each-start.md:70-73 | `dev:db` of banana-rush, last-loop-lepin and archipel calls only `keepOrRecreateLocalSchema`; skull-king has `JOIN_CODE = 'BRIG'`; mois-des-darons is now named, with `Promise.all(SEED_MEMBERS.map(seedMember))` as the stated cause | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A05 (blocking): eight ids of the pragma seed moved | `1014aa335` packages/shared/persistence/database/local-schema.setup.ts:67. `dev:db` run six times: the 197 id values are identical each time, and all 189 uuids found anywhere in the first two data dumps are the same. The consent is `00000000-0000-4000-8000-000000000012` in both. No `stable_` is left in the schema | PASS |
| R02 | D07, dismissed: "Test helper only … The helper reads isKeptWrite, which has its own test" | The claim holds. band-start.test-utils.ts calls `isKeptWrite(request.method, pathname)`, and apps/pragma/domain/kept-write.core.test.ts asserts `expect(isKeptWrite(method, path)).toBe(false)` for `['POST', '/api/uploads/sign']`, the request of inventory row 24 | PASS |

The commit also takes up the other non-blocking findings of round 1: A06 (row A04), B05 (gate header, lines 8-9), B06 (header now names inventories and no longer `docs/features/meta/`), B07 (rows D03 and D04) and D05 (row D01).

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` over the 8 `.ts` files of the fix | exit 0, no output | PASS |
| B02 | No type assertion, no `any` | `grep -nwE 'any\|as [A-Za-z]+'` over the same files | One `as const`; the rest is SQL and prose | PASS |
| B03 | Types | `typecheck` in pragma and @borso/shared | exit 0 for each | PASS |
| B04 | Document gates, dead code | named-paths-exist, negative-claims, knowledge-triggers, coupled-lists, doc links, dantotsu front matter, `check-docs-state-no-moment.sh origin/main`, knip | all exit 0 | PASS |
| B05 | Standards checklist | The changed sources read in full against every `reviewer` bullet | No finding. The gate is now in the tables of standards 12 and 14, and both rows are true | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 8b4e7104fa312d2143cb8edc691a42b6db3ba342 --coverage --reporter=verbose` | 0 (12 files, 292 tests, coverage 100 %) | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed 8b4e7104fa312d2143cb8edc691a42b6db3ba342 --reporter=verbose` | 0 (65 files, 771 tests, `test/stable-seed.test.ts` among them) | PASS |
| C03 | root tooling | `pnpm exec vitest run scripts/check-docs-state-no-moment.test.ts --reporter=verbose` | 0 (13 tests) | PASS |

`local-schema.setup.ts` has no test inside @borso/shared. `test/stable-seed.test.ts` in C02 covers it. The fix touches no `*.utils.ts`.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Two seeds give the same ids | `it('gives each row the same id at every start, and leaves the database drawing its own')` at apps/pragma/test/stable-seed.test.ts:40: `expect(await seedAndListIds()).toEqual(first)`. Probed: it goes red without the count in Node, and red without the count in the database | PASS |
| D02 | The column defaults come back | Same test, line 47: `expect([...defaults]).toEqual([])`. Probed: with the defaults left in place the test goes red, at the comparison of line 43 | PASS |
| D03 | `randomUUID` gets its own behaviour back after the seed | Line 48, `expect(crypto.randomUUID()).not.toBe(crypto.randomUUID())`, cannot fail for this. Failing case: remove the restore in the `finally` of `countInsteadOfDrawing` (local-schema.setup.ts:82) and the test still passes (measured), because two counted ids also differ. An assertion that the drawn id does not start with `00000000-0000-4000-8000-` would fail. Non-blocking: the shipped code restores it, and `dev:db` exits after the seed. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |
| D04 | Timeless sentences pass the gate | `it.each(…)('accepts, in %s, %s')` at scripts/check-docs-state-no-moment.test.ts:69, on "When no session has a setlist, the list is hidden." and "… opens it for the first time.": `expect(judgeStaged(path, line)).toBe('')` | PASS |
| D05 | The gate reads `docs/architecture` and the wordings round 1 found passing | `it.each(…)('refuses a moment added to %s')` at the same file:65, on "The route is not used yet." and "The form answers as it does today.": `expect(judgeStaged(path, line)).toContain(…)` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `seedConcertGear` → `createGearItem`, `seedFormerMemberInspiration` → `createInspiration` | Check-then-write | Back to `id: randomUUID()`, as on `main`. The fix adds no rule computed from rows read earlier; the primary key holds each id | PASS |
| E02 | `countInsteadOfDrawing` (local-schema.setup.ts:67) replaces `randomUUID` for the whole process | Per-process state | Its callers are `dev-database.setup.ts`, a script that exits, and one test. `count` is local to the call, and the `finally` restores both sources when a seed throws. No deployed code imports the module | PASS |

## Blocking findings

None.

## Non-blocking findings

- D03 — The last assertion of `stable-seed.test.ts` passes even when `randomUUID` is never restored.

## Notes

- The gate's header says "179 commits to these documents from 1 to 26 December 2026". Its own path list from 1 December to the base gives 486 commits, 428 without merges, 125 on the first parent and 96 on the first parent without merges. Which command gave 179?
- The dantotsu says counting leaves 33 of the 164 ids of mois-des-darons moving. The same probe here moved 45 of 164. The members sign up in parallel, so the number changes from run to run. Should the record say "some" and keep the cause?

## Verdict: PASS
