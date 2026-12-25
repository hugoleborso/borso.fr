---
date: 2026-12-17
introduced-at: conception
detected-at: review
severity: medium
related-pr: '#509'
fix-commits: [self]
eradication-level: 1
eradication-paths: [packages/shared/query-cache/later-changes.setup.ts]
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

A refusal followed by another change no longer rolls the screen back. The list stays as shown, and it is read again once every write has settled, so the refused change comes back and the accepted one stays gone. A refusal with nothing after it goes back at once, as before.

Two other ways were tried first and dropped. Comparing the values before, after and now could not tell a later change to the same value from the refused one. A log that replayed the later writes worked, but every hook had to use it, and a lint rule had to check that they did. PR #582 reached the rule above for Pragma alone, in one place per application, so it replaced the log.

## Eradication

**Type:** the rule sits in the query client of each application, so no hook can leave it out.

**Reference:** the commit adding this line. Pragma, Talos and Last Loop Lepin pass `keepLaterChanges` to their `MutationCache`. Skull King already drops its own pending edit and did not change.

```diff
 new QueryClient({
+  mutationCache: new MutationCache({
+    onError: (_error, _variables, _context, mutation, { client }) =>
+      keepLaterChanges(mutation, client),
+  }),
```

`@tanstack/react-query` has no option for it. A new application that writes optimistically must add the line, and `docs/standards/06-data-fetching.md` says so. No check refuses its absence.

**Proof it can fail:** `packages/shared/query-cache/later-changes.setup.test.ts`, and one test through the real client in `drafts.queries.test.tsx` of Talos and `punches.test.ts` of Last Loop Lepin.

**Similar instances:** `grep -rn 'onMutate' apps/*/site/src` lists every optimistic write.
