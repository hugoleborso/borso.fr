---
date: 2026-12-31
introduced-at: conception
detected-at: production
severity: medium
related-pr: '#321'
fix-commits: [self]
eradication-kind: check
eradication-paths: [packages/shared/persistence/browser/record-store.adapter.ts, lint-rules/no-browser-storage-outside-adapter.js, apps/pragma/site/src/lib/indexed-records.adapter.ts]
time-to-detect: days
tags: [borsouvertures, pragma, frontend, mobile, indexeddb]
zone: apps/borsouvertures/site/src/lib/event-store.adapter.ts
recurs: none (no earlier entry covers a browser database write)
---

# Borsouvertures: 11 game analyses of 12 are kept when the reader leaves the app instead of 12

## User impact

The operator analysed his games on his iPhone on 2026-12-25 and left for the
Claude app during the 12th. Sentry `BORSOFR-19` holds the one event (measured).
The browser stores of Borsouvertures failed once in 90 days (measured with
`search_errors`).

| Moment | Seen | Expected |
| --- | --- | --- |
| Back in the app | Every game of the batch reads as analysed | The same |
| At the next launch | The last game reads « Pas analysée » and the analysis button is back | Every game keeps its analysis |

The screen was replayed in WebKit 27.2 on three seeded games: 2 analyses in the
database instead of 3.

## Causal chain

- The last game reads « Pas analysée » at the next launch.
  - because `keep` in `game-record.store.ts` holds its analysis in `store.rows`,
    the memory of the tab, and the database holds two rows of three.
    - because `runStoreOperation` declares the store unavailable at the first
      aborted transaction. This is the line of defect, in
      `event-store.adapter.ts` at `8b2c78a38`:

      ```ts
      } catch (error) {
        throw definition.buildError(operation, error);
      } finally {
      ```

      - because WebKit aborted the transaction in progress when iOS suspended
        Safari, and `onabort` fired with `transaction.error` = `null`. That iOS
        suspended Safari at that instant on 25 December is a hypothesis. He sent
        a message in Claude 957 ms before the error.
      - because the plan gave both failures one end: « A failure to open or
        write throws », then « When the store is unavailable the log stays in
        memory ».
        - because the spec had widened « cannot open (private mode, quota) » to
          « cannot open or write », under one error name.
          - because its author believed that a failed write means a browser with
            no storage.

**Trigger.** Leave the app while the last analysis is being written. The replay
stopped WebKit's storage process for 3 s during the write, then let it run.

## Root cause of occurrence

*Thought a failed IndexedDB write means the browser has no storage, as in private
mode, actually Safari aborts the transaction in progress each time iOS suspends
it, and the database takes the same write as soon as the page learns it.*
(Material)

The page learns the abort once the storage runs again, never during the absence.
At the tag
[`WebKit-7626.1.17.10.8`](https://github.com/WebKit/WebKit/blob/WebKit-7626.1.17.10.8/Source/WebKit/NetworkProcess/storage/NetworkStorageManager.cpp),
`NetworkStorageManager::suspend()` blocks the storage queue and calls
`stopDatabaseActivitiesForSuspend()`, which aborts without telling the page. The
page's commit waits in that queue until `resume()`, then fails:

```cpp
while (m_state == State::Suspended)
    m_suspensionCondition.wait(m_suspensionLock);
```

`transaction.error` is `null` when the put was already accepted, and
`UnknownError` when the put arrives after the suspension (read in
`IDBTransaction.cpp` and `SQLiteIDBBackingStore.cpp`). In the replay the abort
arrived 2,997 ms after the storage stopped. The replay asks for the abort itself
and sets `UnknownError` by hand.

## Detection failure causes

- **Unit test:** « reports write when the transaction aborts », in
  `review-event-store.adapter.test.ts`, aborts with a duplicate key. That refusal
  repeats at each try, so the test expects the error and approves the line.
- **Review of 13 November:** its row A35 saw a write cut before its commit, and
  followed the data of another device, which the server keeps. An analysis has no
  copy on a server.
- **Visual validation of 22 December:** it refuses the opening of IndexedDB, never
  one write.
- **Screen:** it reads `store.rows`, and `analyseWaitingGames` drops the answer
  `in-memory-only`, typed `Promise<unknown>`.
- **Alerts:** each rule names one error class, and
  `GameAnalysisStoreUnavailableError` was born after them.

## Options

Each cell counts the analyses in the database after the replay, of 3.

| Option | Seen at | Result |
| --- | --- | --- |
| Keep the first repair, one second try when `error` is `null` | `cedc737f9` | 3 on `null`, 2 on `UnknownError` |
| One second try at once, whatever the reason | ours | 3 on both, 2 when he leaves again during the second try |
| Wait for the screen, then try again, three attempts | [Firestore](https://github.com/firebase/firebase-js-sdk/blob/main/packages/firestore/src/local/simple_db.ts) replays three times | 3 after one or two absences, 2 when the app closes before he returns. The wait saves nothing, since the storage already runs |
| Replace our code by `idb` 8.0.4 | the npm package | 2, it passes the abort on and replays nothing |
| Try again at once, three attempts, opening included | ours | 3 in the four cases |

## Countermeasure

`runStoreOperation` runs the operation again at once on a new connection, three
attempts in all, whatever the reason. The analysis is still lost when iOS closes
the app before it gives the storage back, when the disk is full, or after three
refusals.

## Eradication

An author with the same belief has no transaction left to read.
`openRecordStore` in `@borso/shared/persistence/browser/record-store` is the only
code that names `indexedDB`, and only a third failure leaves it. The storage rule
refuses `indexedDB` and the IndexedDB libraries in every site, and `indexedDB` in
the rest of `packages/shared`. Borsouvertures and Pragma dropped their own code.

A replay could land after a later removal. The order is therefore held for each
database and no longer for each opening: `lastTurns` keeps one queue for a tab. A
caller that stops waiting, as Pragma does after 2 s, aborts its signal, and its
operation starts nothing more.

**Reference:** the commit adding this file.

```diff
-  const database = await openDatabase(factory, definition);
-  try {
-    return await runTransaction(database, definition.storeName, mode, startRequest);
-  } catch (error) {
-    throw definition.buildError(operation, error);
+  await openStore(factory, definition).put(events);
```

`grep -rnE "\bindexedDB\b" apps/*/site/src packages/shared --include=*.ts --include=*.tsx | grep -v test`
finds `record-store.adapter.ts` alone.

| Way | Run | Result |
| --- | --- | --- |
| A write aborted with no reason, then one aborted with `UnknownError` | `pnpm --filter @borso/shared exec vitest run persistence/browser` | refused |
| reads again when the browser aborts the read | `packages/shared/persistence/browser/record-store.adapter.test.ts` | refused |
| keeps the order of the writes when one database is opened twice | `packages/shared/persistence/browser/record-store.adapter.test.ts` | refused |
| keeps the last of two writes of one event when the first is interrupted | `apps/borsouvertures/site/src/lib/event-store.adapter.test.ts` | refused |
| never brings back a removed record whose write was refused after two seconds | `apps/pragma/site/src/lib/band/kept-records.adapter.test.ts` | refused |
| keeps a take whose write the phone interrupts | `apps/pragma/site/src/lib/take-queue.adapter.test.ts` | refused |
| `indexedDB.open` written in a new adapter of Skull King | `pnpm exec oxlint` | refused |
| `import { openDB } from 'idb'` written in a new adapter of Last Loop Lépin | `pnpm exec oxlint` | refused |
| `const { indexedDB: factory } = globalThis` in another file of `packages/shared` | `pnpm exec oxlint` | refused |
| Two tabs of one app, the first replaying a write after the second removed its row. No caller does it today (inferred from reading both apps) | `rg -n "openRecordStore" apps packages` | passes |
