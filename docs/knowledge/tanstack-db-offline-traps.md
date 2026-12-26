---
summary: 'TanStack DB offline traps: a refetch awaited in a mutation function never ends, a failed first read leaves a collection in error, `subscribeChanges` drops deletes of rows loaded before it, and a second observer replaces the query `meta` that reports failures.'
triggers:
  paths:
    - 'apps/*/site/src/lib/band/*.ts'
  output:
    - 'Missing queryFn'
---

# TanStack DB offline traps

Met on PR #593 with `@tanstack/react-db` 1.0.0-rc.1.10,
`@tanstack/query-db-collection` 1.5.5 and `@tanstack/offline-transactions`
1.2.1. The packages ship guides under `node_modules/@tanstack/*/skills`, which
name none of these. The plan of PR #593 holds six more, T1 to T6, in
[`plan.md`](../features/pragma/the-whole-band-without-network/plan/plan.md).

| What you see | Why | What pragma does |
| --- | --- | --- |
| After a restart, one change leaves and the queue stops | `collection.utils.refetch()` awaited in a mutation function waits for the queue to empty, which waits for that function. A prototype that never fires the `online` event does not show it | The function writes the answer with `writeUpsert` or `writeDelete`, and reads nothing |
| Every live query stays empty until a reload, though a later read answered 200 | A first read that fails puts the collection in the `error` status, and it stays there | `failed-first-read.utils.ts` turns `fail` into `markReady` |
| No `delete` event for a row loaded before the subscription | With no option, `subscribeChanges` filters the events of rows it never sent. `includeInitialState: false` turns the filter off (read in `collection/changes.ts` and `markAllStateAsSeen` of `collection/subscription.ts`) | `WITH_ROWS_HELD_BEFORE` at each call site |
| A failed read reports nothing once a screen reads the list | A disabled observer on the same key replaces the `meta` of the query, `reportFailure` included | `band-read.hook.ts` spreads the `meta` of `getQueryDefaults` |
| `Missing queryFn` when the network returns | A disabled observer with no `queryFn` rendered on the key of a paused query, and took its options | The same defaults, set per key |

In a test, a `Date` that is faked and frozen stops the throttled save of the
query persister after its first write. The save of one test can also land in the
storage of the next, so end the save before the test ends.
