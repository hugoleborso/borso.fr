# Technical validation — Delete a commitment

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change, no plan by design)
- Branch: claude/talos-commitment-delete
- Base: f82bd34fe795f2527630768c664dd7b3602cd004
- Run at: 2026-12-08T18:50:38Z
- Round: 2
- Reviewed: 4f9e77d87226217ddff254c44673a48a1120fd30
- Touched workspaces: @borso-app/talos

Round 2 reviews `git diff d94ce8bb3850095b61b2af1dde93d236e0bbf7ba..HEAD`. That is one fix commit (`4f9e77d8`) plus the round-1 report commit. No merge commit sits in that range. The fix commit dismisses no round-1 finding. It answers all three blocking ones, so each gets one row below. The fix carries no new scope. It touches the relation existence check, a new site test, three new back-e2e tests, the test lock helpers and two INVARIANTS.md files. HEAD did not move during the review. Tests and probes ran in the working tree at the reviewed SHA, and every probe edit was reverted (`git status --short` printed nothing afterwards).

Category A is unchanged from round 1. The fix changes no behaviour the spec names, so A01 to A13 stand and are not repeated. 2 use cases routed to /visual-validation; out of scope for this report (unchanged from round 1).

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A14 | API bullet 4 | "Every relation whose `from_slug` or `to_slug` is the commitment's slug is deleted with it", now under a concurrent `relation.add` | apps/talos/api/src/memory/memory-positions.repository.ts:38-42; memory-entity-operations.service.ts:166, 179 | `.where(eq(memoryCommitmentTable.slug, slug))` `.for('update');`, called by `assertPageExists` (`countPagesWithSlugLockingCommitment(executor, slug)`) and by `const targetPageCount = await countPagesWithSlugLockingCommitment(context.executor, operation.to);` | PASS |

## Round-1 findings

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | D14 (no test for « Supprimer » under « Par sujet ») | `4f9e77d8` apps/talos/site/src/components/organisms/TodoTopics.test.tsx:71 `it('deletes an awaited commitment from its long press sheet after a second sheet confirms it')`; assertions `expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('Supprimer cet engagement ?')` (:80-82) and the single DELETE path (:87-90). Probe run this session (reverted): TodoTopics.tsx:105-108 put back to the base's `discuss.action.open` action → the test fails with `Unable to find an accessible element with the role "button" and name "Supprimer"` | PASS |
| R02 | E02 (no concurrent test of two deletions) | `4f9e77d8` apps/talos/api/src/agent/agent.controller.test.ts:687 `it('deletes once and records one event when two deletions of one commitment land at once')`, run under `runWithWritesToTableHeld('memory_event', 2, …)` (:689), asserting `.toStrictEqual([200, 404])` (:693) and `expect(deletions).toHaveLength(1)` (:697). Probe run this session (reverted): `.for('update')` removed from `findCommitmentForUpdate` (memory-commitments.repository.ts:15) → the test fails with `expected [ 200, 200 ] to strictly equal [ 200, 404 ]` | PASS |
| R03 | E03 (`relation.add` racing `commitment.delete` leaves a relation to a deleted commitment) | `4f9e77d8` memory-positions.repository.ts:42 adds `.for('update')` to the commitment read used by `assertPageExists` and the target check. Covered by agent.controller.test.ts:702 `it('deletes a relation added to the commitment while the deletion waits on it')`, asserting the relations touching the commitment `.toStrictEqual([])` (:710-714) and no `/lint` issue naming it (:715-719), and by :722 `it('refuses a relation from the commitment while its deletion is underway')`, asserting `.toStrictEqual([200, 404])` (:729). Both use `runSecondWhileFirstWaitsOnHold(holdWritesToTable('memory_event'), …)`, which waits until the first writer is blocked before starting the second. Probe run this session (reverted): `.for('update')` removed from `countPagesWithSlugLockingCommitment` → both tests fail (`expected [ { …(3) } ] to strictly equal []` and `expected [ 200, 200 ] to strictly equal [ 200, 404 ]`) | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B21 | Lint clean | `pnpm exec oxlint --type-aware` on the 5 changed `.ts`/`.tsx` files of the fix | exit 0, no output | PASS |
| B22 | Dead code | `pnpm exec knip --workspace apps/talos` | exit 0, no output. `countPagesWithSlug` has no caller left (`grep -rn "countPagesWithSlug\b" apps packages` finds none) | PASS |
| B23 | Names carry intent; function names describe the result | read the fix diff | `countPagesWithSlugLockingCommitment` (memory-positions.repository.ts:30) names both the count and the lock it takes as a side effect | PASS |
| B24 | No `any`, assertions limited to `as const` / `as unknown` | `grep -nP '\bany\b\|\bas (?!const\b\|unknown\b)'` on the changed files | none found | PASS |
| B25 | `noUncheckedIndexedAccess`, magic values, `useEffect` | read the fix diff | No new index access in source. No new literal outside tests. No `useEffect` added | PASS |
| B26 | Standards checklist: "an invariant promising behaviour carries a `Held by:` line" and "a rule in an `INVARIANTS.md` is still true" (01-naming) | read both changed INVARIANTS.md in full | apps/talos/api/src/memory/INVARIANTS.md:18-21, the new lock rule, carries three `Held by:` lines naming the three new tests, each of which exists and passes (C07). apps/talos/api/src/commitments/INVARIANTS.md:11 now names the `actor: "pwa"` test too, as round 1's note asked | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C06 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed d94ce8bb3850095b61b2af1dde93d236e0bbf7ba --coverage --reporter=verbose` | 0. 1 file, 1 test passed: `TodoTopics.test.tsx > the todos grouped by topic > deletes an awaited commitment from its long press sheet after a second sheet confirms it` | PASS |
| C07 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed d94ce8bb3850095b61b2af1dde93d236e0bbf7ba --reporter=verbose` | 0. 33 files, 272 tests passed, including the five `agent.controller.test.ts > the commitment.delete operation` tests, three of them new | PASS |
| C08 | @borso-app/talos | Mutation on gated files | The fix changes no `.core`, `.utils` or `.adapter` file (`memory-positions.repository.ts`, `memory-entity-operations.service.ts`, `test/database-utils.ts` and test files only), so `mutate-changed.sh` has nothing to run | PASS |
| C09 | — | Lockfile or catalog change | `pnpm-lock.yaml` and `pnpm-workspace.yaml` unchanged in the range | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D14 | « Par sujet »: the long press sheet of an awaited commitment offers « Supprimer », which opens the confirmation sheet | `it('deletes an awaited commitment from its long press sheet after a second sheet confirms it')` at apps/talos/site/src/components/organisms/TodoTopics.test.tsx:71; `expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('Supprimer cet engagement ?')` (:80-82); proven to fail without the wiring (R01) | PASS |
| D22 | Every relation touching the commitment is deleted with it, when a `relation.add` to it lands during the deletion | agent.controller.test.ts:702; `expect(after.memory_relation.filter(…)).toStrictEqual([])` (:710-714); proven to fail without the lock (R03) | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E02 | `removeCommitmentOperation`, two deletions of one commitment | Concurrent proof | agent.controller.test.ts:687, see R02 | PASS |
| E03 | `addRelationOperation` → `insertRelation` (memory-entity-operations.service.ts:178-186) against `commitment.delete` | Check-then-write | Held by the commitment row read `FOR UPDATE` (memory-positions.repository.ts:42) in both writers, so they meet on one row. On local Postgres the second blocks and re-reads. On DSQL (`api/src/database/client.ts:5` `DsqlSigner`) the `FOR UPDATE` read enters the write set, the loser gets a 40001 and `applyChunkWithRetry` retries it. Concurrent tests at agent.controller.test.ts:702 and :722, see R03 | PASS |
| E06 | `renameEntityOperation` (memory-entity-operations.service.ts:93), whose `to` check now locks a commitment of that slug | Check-then-write | The rename refuses a `to` that names an existing commitment, and now locks it while checking. A deletion and a rename onto that slug serialise on the row. No new write path | PASS |
| E07 | Per-process state | Module-level variables in changed api files | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on memory-positions.repository.ts and memory-entity-operations.service.ts finds nothing | PASS |

## Blocking findings

- none

## Non-blocking findings

- none

## Notes

- The new lock makes `relation.add` take row locks on up to two commitments, in `from` then `to` order. On local Postgres, two batches that lock two commitments in opposite orders (for example `[relation.add e→A, relation.add e→B]` against `[relation.add e→B, relation.add e→A]`) could deadlock, and `isRetryableConflict` (memory-changes.core.ts:65) retries only `40001`, not `40P01`. This was not probed. Production runs on DSQL, which takes no locks and answers a conflict with `40001`, so the case would reach only local and e2e runs. Is a deadlock between two agent batches on local Postgres worth ordering the locks for?
- The round-1 notes on the `hook-stateful-helper` blueprint claim and on `/lint` not reporting a todo whose `commitment_slug` names no commitment are not addressed by the fix commit. Neither was a finding.

## Verdict: PASS
