---
date: 2026-12-17
introduced-at: conception
detected-at: review
severity: medium
related-pr: '#509'
fix-commits: none (proposal under review)
eradication-level: 5
eradication-paths: []
time-to-detect: months
tags: [react, tanstack-query, optimistic-updates, pragma, talos, last-loop-lepin, blueprints]
zone: apps/pragma/site/src/lib/queries
weak-point: optimistic-write-undone
recurs: [the-blueprint-that-mandated-the-refetch-that-undid-it]
blueprints: [query-optimistic-mutation, query-optimistic-insert]
---

# A failed write that took the next ones with it

> Proposal. The operator picks an option under *Countermeasure*. PR #509 fixed one mutation, `useUpdateGearItem`.

## User impact

A pragma member deletes item A, then item B, on a poor connection. The server refuses A and deletes B. Both come back on the screen, and B stays there until the list is read again, though it no longer exists.

| | Seen | Expected |
| --- | --- | --- |
| both tapped | no item | no item |
| A refused, B deleted | A and B (measured, probe on `useDeleteGearItem`, 2026-12-17) | A alone |

The probe is the real hook against a stubbed server. No member reported it.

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

| Option | What a member sees | Cost |
| --- | --- | --- |
| **A. Each failure undoes only its own change** (recommended) | Only the refused change goes back. Later ones stay. | The blueprints, the standard, a lint rule that refuses a snapshot in `onError`, and the mutations of pragma, talos, last-loop-lepin and skull-king. Those applications redeploy. |
| B. Leave it | After a refused write, later changes can look undone until the next read. | None |

## Eradication

**Type:** knowledge (level 5), while the proposal is open. Option A would make it a DevX check (level 2), the lint rule.

**Reference:** none, the proposal is under review.

**Proof it can fail:** the probe above, on `useDeleteGearItem` as merged.

```text
start ["a","b"] | both tapped [] | DELETE/a | DELETE/b | a failed | b ok | settled ["a","b"]
```

**Similar instances:** `grep -rhE '^\s+onMutate' apps/<app>/site/src` counts 60 lines in pragma, 10 in talos, 3 in last-loop-lepin and 1 in skull-king. A delete with no `onSuccess` keeps the wrong row. An update heals when its own answer arrives. Not every one of them was read.
