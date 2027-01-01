---
date: 2027-01-01
introduced-at: conception
detected-at: production
severity: medium
related-pr: '#184'
fix-commits: [e01b5493b, self]
eradication-kind: structure
eradication-paths: [apps/talos/api/src/memory/memory-change-batch.repository.ts, apps/talos/api/src/memory/memory-changes.service.ts, scripts/gates/key-is-taken-first.core.ts, scripts/gates/key-is-taken-first.gate.ts]
time-to-detect: months
tags: [talos, dsql, concurrency]
zone: apps/talos/api/src/memory/memory-changes.service.ts
recurs: none (the seats of five-monkeys-at-a-three-seat-table had no key at all, here the key existed and was inserted after the work)
---

# Talos: 1 memory batch in 426 answers 500 instead of its result

## User impact

Two Talos sessions opened in the same second sent the same 22 operations. The
second announced a failed publication while its 21 documents were written. On
2026-12-21 at 00:23:58 UTC, 1 send of `/api/agent/changes` out of 426 in 14 days
answered 500 (Sentry, `BORSOFR-18`, read on 2026-12-30).

| | Seen | Expected |
| --- | --- | --- |
| Two sends at once, 22 operations | 200 and 500 | 200 and 200, the later one a replay |
| Two sends at once, 300 operations in two transactions, replayed here and never seen in production | the note of the journal written twice | written once |

## Causal chain

- The second session reads « publication en échec (500 Erreur inattendue.) ».
  - because Postgres refuses the key `session:locale-a7988f662ba704ae` in
    `insertChangeBatch` with 23505 on `memory_change_batch_pkey`: the other send
    has inserted it.

    ```ts
    await executor.insert(memoryChangeBatchTable).values(values);
    ```

    - because `applyChanges` inserts the key after its 22 operations instead of
      before the first, so both sends apply them under a key neither holds. This
      is the line of defect:

      ```ts
      if (isLastChunk) await recordBatch(executor, request, caller, response);
      ```

      - because `recordBatch` writes the key and the final answer in one
        `INSERT`, and that answer exists only once the last operation is done.

        ```ts
        result: JSON.stringify(response),
        ```

        - because the memory contract describes the row as the result of a
          finished send: « A replayed key returns the stored result without
          applying again ».
          - because its author believed that the row of a key keeps an answer.

**Trigger.** Two sessions opened in the same second on one commit. The client
draws the key from the content, so both carry the same one.
`apps/talos/api/src/agent/agent.controller.test.ts` replays it, under *applies a
batch once when two sends of it land at once, the later answering as a replay*.

Three variants of release `8e059ad17` locate the line. Each keeps the read of the
key before `BEGIN`, and each was replayed in read committed and in repeatable read.

| Key inserted | A taken key | Two sends of 22 operations | Note, two transactions |
| --- | --- | --- | --- |
| last, as shipped | crashes | 200 and 500, 42 events | written twice |
| last | ignored | 200 and 200, 63 events instead of 42 | written twice |
| first | crashes | 200 and 500, 42 events | written once |
| first | returns the other answer | 200 and 200, 42 events | written once |

## Root cause of occurrence

*Thought the row of an idempotency key keeps the answer of a finished send, so it
is written at the end, actually the row reserves the key: its primary key stops a
second send only when it is inserted before the first operation, and the answer
joins it later.* (Material)

[Implementing Stripe-like Idempotency Keys in Postgres](https://brandur.org/idempotency-keys)
lists the steps of a request. The first is « Insert an idempotency key record »
and the last « Update idempotency key with results ».

The belief is inferred from line 38 of the contract and from `recordBatch`, both
in `d98a860d8`. No session is linked to that commit. The author who knows that the
row reserves the key inserts it first. One who only learns that the key must be
read again inside the transaction still writes it last, and the replay of that
version answers 500.

## Detection failure causes

- **Controller test of 2026-10-16:** it sent the key twice, the second time after
  the answer of the first. The stored answer was there, as the belief expects.
- **Code review:** the standard asked « is this rule decided from a read? » of
  seats and names. This row looked like a cache of answers.
- **Scan of the siblings of 2026-11-27:** it looked for races between two people,
  and set Talos aside because it has one user. That user opens several sessions.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| The key inserted first, updated with the answer | [Brandur Leach, on the Stripe design](https://brandur.org/idempotency-keys) | 200 and 200, 42 events, note written once, in both isolations |
| The read of the key moved inside the transaction, the key still last | ours | 500 in read committed, and the note written twice |
| The read kept, error 23505 caught and the answer read again | ours | 200 and 200, and the note written twice. Sentry goes silent, the double write stays |
| Only delete the read before `BEGIN` | ours | 200 and 500, even when the second send follows the end of the first. The note written twice |

## Countermeasure

`e01b5493b` inserts the key as the first statement of the first transaction. The
send that finds it there applies nothing, waits for the other answer and returns
it with `replayed: true`. It is kept whole, with its read before `BEGIN`, which
spares a transaction to a late replay and causes nothing (measured above).

## Eradication

In Talos, no operation can run without a taken key. `runTakingBatchKey` inserts the
key, then hands the work a transaction that carries a `TakenKey`. `OperationContext`
requires that `TakenKey`, and only the repository makes one. The transaction open to
anyone, `runInMemoryTransaction`, is gone, and so is the exported insert of the key.

In every API, `key-is-taken-first` refuses the function that returns what the row of
a key holds, then works, then inserts that row. It follows the calls down to the
repository. It names no false alarm on the tree of this commit, and on the two
faulty commits `d98a860d8` and `8e059ad17` it names `applyChanges` alone.

**Reference:** the commit adding this file.

```diff
-export async function runInMemoryTransaction<Outcome>(
-  work: (executor: MemoryExecutor) => Promise<Outcome>,
-): Promise<Outcome> {
-  return await getDatabase().transaction(work);
+export async function runTakingBatchKey<Outcome>(
+  batch: ChangeBatchInsert,
+  work: (transaction: ChangeTransaction) => Promise<Outcome>,
+): Promise<Outcome | null> {
+  return await getDatabase().transaction(async (executor) => {
+    const takenKey = await takeBatchKey(executor, batch);
+    return takenKey === null ? null : await work({ executor, takenKey });
+  });
 }
```

| Way | Run | Result |
| --- | --- | --- |
| Operations applied in a transaction that took no key, in `applyChanges` of Talos | `pnpm --filter @borso-app/talos run typecheck` | refused |
| The handler run before the key is inserted, in `buildIdempotentWriteGate` of Pragma | `node --import ./scripts/typescript-resolve.mjs scripts/gates/run.ts key-is-taken-first` | refused |
| A new table of payment notices in Last Loop Lépin, its column named `reference` | `node --import ./scripts/typescript-resolve.mjs scripts/gates/run.ts key-is-taken-first` | refused |
| the key written once the work is done, its refusal read by nobody | `scripts/gates/planted-defects.test.ts` | refused |
| the work and the key inside the branch of an unknown key | `scripts/gates/planted-defects.test.ts` | refused |
| the key written last by an arrow function | `scripts/gates/planted-defects.test.ts` | refused |
| the key written last by a route | `scripts/gates/planted-defects.test.ts` | refused |
| the key written by a middleware after the handler behind it | `scripts/gates/planted-defects.test.ts` | refused |
| Work that writes no table, such as a push sent before its key is inserted. The gate run with the calls to adapters counted as work names none in the tree today (measured) | `node --import ./scripts/typescript-resolve.mjs scripts/gates/run.ts key-is-taken-first` | passes |
