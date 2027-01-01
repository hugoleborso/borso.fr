---
date: 2027-01-01
introduced-at: conception
detected-at: production
severity: medium
related-pr: '#184'
fix-commits: [e01b5493b, self]
eradication-kind: structure
eradication-paths: [apps/talos/api/src/database/client.ts, packages/shared/persistence/database/key-order.core.ts, packages/shared/persistence/database/key-order.adapter.ts, packages/shared/persistence/database/database-reader.client.ts, apps/talos/api/src/memory/memory-change-batch.repository.ts, lint-rules/outside-call-is-measured.js]
time-to-detect: months
tags: [talos, dsql, concurrency]
zone: apps/talos/api/src/memory/memory-changes.service.ts
recurs: none (the seats of five-monkeys-at-a-three-seat-table had no key at all, here the key existed and was inserted after the work)
---

# Talos: 1 memory batch in 426 answers 500 instead of its result

## User impact

Two Talos sessions opened in the same second sent the same 22 operations. One of
them, the first to send, announced a failed publication while its 21 documents
were written. On
2026-12-21 at 00:23:58 UTC, 1 send of `/api/agent/changes` out of 426 in 14 days
answered 500 (Sentry, `BORSOFR-18`, read on 2026-12-30).

| | Seen | Expected |
| --- | --- | --- |
| Two sends at once, 22 operations | 200 and 500 | 200 and 200, the later one a replay |
| Two sends at once, 300 operations in two transactions, replayed here and never seen in production | the note of the journal written twice | written once |

## Causal chain

- One of the two sessions reads « publication en échec (500 Erreur inattendue.) ».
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

The belief is inferred from line 38 of the contract, from `recordBatch` and from
line 166 of `apps/talos/VOCABULARY.md`, « a change batch remembers the answer to
one idempotency key », all in `d98a860d8`. No session is linked to that commit. The author who knows that the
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
| The read of the key moved inside the transaction, the key still last | ours | Batch of two transactions: the note written twice in both isolations. Batch of one: 500 in read committed, 200 and 200 in repeatable read |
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

The client every API reaches its database with refuses a key that was looked for,
not found, and inserted after the work. It reads the SQL it sends during one
request, socket message or scheduled run, whatever the code that wrote it. A row
looked for under a unique key and not found must be inserted before another table is
written and before `measureOutboundCall` runs. Otherwise
`KeyTakenLastError` stops the insert before it leaves. It takes one send and no
race, so the author meets it in the first test that runs his feature, and the
feature answers 500 on every send until the key comes first.

The client is the only way to the database (`one-client-of-dsql`), and the keys are
read from `schema.ts`. `outside-call-is-measured` refuses a `fetch` or a vendor
`send` that the client would not hear of, and `deliverWebPush` declares itself.

An `insert ... on conflict do nothing returning` counts as work like any other
write, for each key looked for before it. The first version took every such insert
for the key. A work that began with `insertGameUnlessCodeTaken` of Skull King or
Banana Rush, or with a task of Pragma, then passed with its key last, and two sends
at once made 2 rows. Only Talos names a table whose key covers all its request,
`memory_change_batch`, in its `client.ts`. A todo is read before that key is taken
when a deleted line is restored, and inserted after the claim of its list, which is
right under the key of a batch. The client cannot guess it: `findGame` then
`insertGameUnlessCodeTaken` of Archipel sends the same statements in the same order.

This replaces the gate `key-is-taken-first`, which read the source: 5 of 7 ordinary
spellings passed it. The gate refused at the commit, without running anything. The
client needs one run of the code.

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

The client refuses nothing that the 2,103 tests of the 8 APIs already sent to a real
Postgres (measured). Four tests more plant the defect on write functions the
applications already have. The defect was then written again in each of the 8 APIs, under 10
spellings, and sent once on a real Postgres: 80 refusals out of 80.

| Way | Run | Result |
| --- | --- | --- |
| The key inserted after the 22 operations again, in `runTakingBatchKey` of Talos, where `TakenKey` is made | `pnpm --filter @borso-app/talos exec vitest run --project back-e2e api/src/agent` | refused |
| Operations applied in a transaction that took no key, in `applyChanges` of Talos | `pnpm --filter @borso-app/talos run typecheck` | refused |
| The handler run before the key is inserted, in `buildIdempotentWriteGate` of Pragma | `pnpm --filter @borso-app/pragma exec vitest run --project back-e2e api/src/idempotent-writes` | refused |
| the answer returned from an if | `packages/shared/persistence/database/key-order.adapter.test.ts` | refused |
| the answer destructured before its return | `packages/shared/persistence/database/key-order.adapter.test.ts` | refused |
| the row destructured as it is read | `packages/shared/persistence/database/key-order.adapter.test.ts` | refused |
| a ternary instead of an if | `packages/shared/persistence/database/key-order.adapter.test.ts` | refused |
| one repository function that owns its transaction | `packages/shared/persistence/database/key-order.adapter.test.ts` | refused |
| the key under unique beside an id | `packages/shared/persistence/database/key-order.adapter.test.ts` | refused |
| the relational query of Drizzle | `packages/shared/persistence/database/key-order.adapter.test.ts` | refused |
| the key inserted in SQL written by hand | `packages/shared/persistence/database/key-order.adapter.test.ts` | refused |
| the refusal of the key ignored | `packages/shared/persistence/database/key-order.adapter.test.ts` | refused |
| the refusal of the key read after the work | `packages/shared/persistence/database/key-order.adapter.test.ts` | refused |
| the key read before the transaction that does the work | `packages/shared/persistence/database/key-order.adapter.test.ts` | refused |
| the work committed by an earlier transaction | `packages/shared/persistence/database/key-order.adapter.test.ts` | refused |
| the work done in a nested transaction | `packages/shared/persistence/database/key-order.adapter.test.ts` | refused |
| a notification sent before the key is inserted | `packages/shared/persistence/database/key-order.adapter.test.ts` | refused |
| a web push its application measures nowhere | `packages/shared/persistence/database/key-order.adapter.test.ts` | refused |
| a notification sent by a transaction that failed | `packages/shared/persistence/database/key-order.adapter.test.ts` | refused |
| the key inserted after insertGameUnlessCodeTaken | `apps/skull-king/api/src/games/games.repository.test.ts` | refused |
| the key inserted after insertGameUnlessCodeTaken | `apps/banana-rush/api/src/games/game-creation.repository.test.ts` | refused |
| claim its key after createTask | `apps/pragma/api/src/idempotent-writes/idempotent-writes.middleware.test.ts` | refused |
| the key inserted after findGame and insertGameUnlessCodeTaken | `apps/archipel/api/src/games/games.repository.test.ts` | refused |
| the answer saved in an upsert after the work | `packages/shared/persistence/database/key-order.adapter.test.ts` | refused |
| An outside call that no measure wraps | `lint-rules/outside-call-is-measured.test.js` | refused |
| a second key inserted last under the key of a whole request. Only the batches of Talos take such a key | `packages/shared/persistence/database/key-order.adapter.test.ts` | passes |
| a key inserted last after work in its own table. Several rows of one table are rightly looked for, then inserted one by one | `packages/shared/persistence/database/key-order.adapter.test.ts` | passes |
| a key whose missing row was read by a join, beside a row that exists. The answer then holds a row, and nothing says which table it lacks | `packages/shared/persistence/database/key-order.core.test.ts` | passes |
| a key inserted last that nobody looked for. An author who believes that the row keeps an answer looks for that answer first. A list read under a part of the key counts as not looked for | `packages/shared/persistence/database/key-order.adapter.test.ts` | passes |
| a key column the schema does not declare unique. Postgres then refuses no second send, and the same SQL inserts the first child of a parent row, such as `setlist_vote` | `packages/shared/persistence/database/key-order.adapter.test.ts` | passes |
