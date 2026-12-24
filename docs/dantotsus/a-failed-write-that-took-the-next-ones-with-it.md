---
date: 2026-12-17
introduced-at: conception
detected-at: review
severity: medium
related-pr: '#509'
fix-commits: [self]
eradication-level: 2
eradication-paths: [packages/shared/query-cache/optimistic-write.core.ts, lint-rules/no-snapshot-restored-on-refusal.js]
time-to-detect: months
tags: [react, tanstack-query, optimistic-updates, pragma, talos, last-loop-lepin, blueprints]
zone: apps/pragma/site/src/lib/queries
weak-point: optimistic-write-undone
recurs: [the-blueprint-that-mandated-the-refetch-that-undid-it]
blueprints: [query-optimistic-mutation, query-optimistic-insert]
---

# A failed write that took the next ones with it

> Proposed by the sweep of PR #509 and left without an answer. PR #574's session met it again on Pragma's tasks, so the sweep of that pull request ships option A. The operator accepts it by merging.

## User impact

A pragma member deletes item A, then item B, on a poor connection. The server refuses A and deletes B. Both come back on the screen, and B stays there until the list is read again, though it no longer exists.

| | Seen | Expected |
| --- | --- | --- |
| both tapped | no item | no item |
| A refused, B deleted | A and B (measured, probe on `useDeleteGearItem`, 2026-12-17) | A alone |

The probe is the real hook against a stubbed server. No member reported it. On 2026-12-24 the same loss was measured on an added task: the first is refused, the second is accepted, and the list ends empty (`tasks.queries.test.tsx`, red on the code before this change).

## Causal chain

- B reappears after its deletion succeeded.
  - The failure of A wrote back the whole list as it was before A.

    ```ts
    onError: (_error, _variables, context) => {
      restoreChecklist(queryClient, context); // ❌ the list from before A, so without any later change
    },
    ```

    - The change to B was already on the screen. `onMutate` runs at the tap, while `scope` makes the requests wait for one another.
    - A delete that succeeds writes nothing, so nothing takes B away again.
      - The blueprint `query-optimistic-mutation` asks for it: "returns the snapshots as the mutation context so `onError` can put them back verbatim". `docs/standards/06-data-fetching.md` says the same.

## Root cause of occurrence

*Thought the list before a write is the state to return to when it fails. Actually other writes have changed the list since, and only the failed one must be undone.* (Machine)

The pattern is the one TanStack Query's documentation shows for a single write. The blueprint carried it to lists a person taps several times in a row.

## Detection failure causes

- **Linter:** `borso/optimistic-mutation-declares-scope` orders the requests, and says nothing about what `onError` writes.
- **CI tests:** the query tests fail one write at a time.
- **Code review:** the second technical validation of PR #509 found it (row A08), because the first fix had added a guard that made the loss permanent.

## Countermeasure

Each refusal undoes only its own change. Pragma, Talos and Last Loop Lepin write in `onMutate` through `writeOptimistically`, which returns the undo that `onError` calls. Skull King already drops its own pending edit and did not change.

The undo plays the later writes again from the state before the refused one. A first version compared the values before, after and now instead. The technical review of 2026-12-24 found it could not tell a later change to the same value from the refused one, so it was removed.

Two refusals in a row end on the first value, and a read that follows a refusal waits until no write is pending, because it would hold none of them.

## Eradication

**Type:** DevX check (level 2), and no snapshot is left to restore in the three applications.

**Reference:** the commit adding this line. `borso/no-snapshot-restored-on-refusal` refuses a cache write in `onError`, through a helper of the same file too.

```diff
-      const previousList = queryClient.getQueryData<TasksListResponse>(listKey);
-      writeKeepingStaleness<TasksListResponse>(queryClient, listKey, (old) => {
+      const undo = writeOptimistically<TasksListResponse>(queryClient, listKey, (old) => {
```

`@tanstack/react-query` holds no such log. `immer` patches and `jsondiffpatch` deltas name a list row by its position, which a later write moves (from memory of both formats, neither was run).

**Proof it can fail:** `lint-rules/no-snapshot-restored-on-refusal.test.js` holds the refused shapes, and `tasks.queries.test.tsx` was red before the change:

```text
AssertionError: expected { tasks: [] } to deeply equal { tasks: [ { id: 'van', …(1) } ] }
```

**Similar instances:** `grep -rn 'onMutate' apps/*/site/src` lists every optimistic write. Each one of the three applications was converted.
