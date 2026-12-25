---
date: 2026-12-23
introduced-at: conception
detected-at: review
severity: high
related-pr: '#26'
fix-commits: [self]
eradication-level: 2
eradication-paths: [apps/pragma/domain/kept-write.core.ts, apps/pragma/api/src/idempotent-writes/idempotent-writes.middleware.ts, apps/pragma/api/src/idempotent-writes/kept-write-coverage.test.ts, apps/pragma/site/src/lib/band/band-changes.setup.ts, apps/pragma/site/src/lib/api.client.ts]
time-to-detect: months
tags: [pragma, offline, tanstack-query, optimistic-updates, idempotency]
zone: apps/pragma/site/src/lib
recurs: none (the related entries lose a later change to a rollback, this one loses the change itself)
---

# The change that left the screen before the network came back

## User impact

A pragma member edits something while the network is cut, and the edit is lost. Each row was measured on 2026-12-22 with the real task hooks against a stubbed network.

| | Seen | Expected |
| --- | --- | --- |
| The network drops during the send | One request, then the old title is back | The new title stays and is sent later |
| No network at all | The new title shows, nothing is on disk, and closing the app loses it | The edit is on disk and is sent at the next opening |
| The server saves, and its answer is lost | The new row vanishes, the member types it again, and the band has two | One row |

Sentry holds one network failure of pragma in 90 days. How many edits members lost is unknown, because nothing counted them.

## Causal chain

- The member's edit is gone.
  - Why? The only copy was in the memory of the page.
    - Why? The form had closed and the list already showed the edit, so nothing was left on the screen to send again.
    - Why? The request had failed once, and nothing sent it again.

      ```ts
      mutations: { retry: 0 }, // ❌ one send, and its failure drops the only copy
      ```

  - Why? With no network, the edit waited in memory, and closing the app cleared that memory.
- The band has the row twice.
  - Why? The member typed it again after it had vanished.
    - Why? The server had saved the first one, and the answer was lost on its way back.
      - Why? The server chose the identifier, so it could not tell the second send from a new row.

## Root cause of occurrence

*Thought a failed write is still in front of the person who made it, so they will send it again. Actually the optimistic screen has moved on, and the request in memory is the last copy.*

The belief is written in `apps/pragma/site/src/lib/query-client.ts` at `aedb8d16f`:

> mutations retry: 0 — writes are user-intentful and idempotency is not always guaranteed at the API layer; let the operator retry.

Its second half was right, and it was the reason to give the API that guarantee. [RFC 9110, section 9.2.2](https://httpwg.org/specs/rfc9110.html#idempotent.methods) says so:

> A client SHOULD NOT automatically retry a request with a non-idempotent method unless it has some means to know that the request semantics are actually idempotent, regardless of the method

## Detection failure causes

- **Typing and linter:** a mutation with no durable copy is valid code.
- **Local and CI:** each mutation has a test of its failure, and that test asserts the rollback. It held the loss as the expected result.
- **Review:** the comment gave a reason, so the line read as a decision.
- **Monitoring:** a dropped network reaches Sentry only if the page can still send, and the title it lost is not an error.
- **Users:** the offline banner said that changes were disabled, while the forms still accepted them.

## Countermeasure

Each write leaves through an outbox on the phone. It is on disk before the form closes, it is sent again until the server answers, and it carries a key the API applies once. The phone chooses the identifier of a new row.

Verified by `apps/pragma/site/src/lib/kept-writes.test.tsx`, which replays the three rows above, and in a browser at 375 px against the real API with `/api` cut, then the page reloaded.

## Eradication

**Type:** DevX check (level 2)

**Reference:** the commit adding this file.

```diff
-    mutations: { retry: 0 },
+  const kept = request === null ? null : outbox.leave(request);
+  if (kept !== null) return await kept;
```

The outbox sits under the one function every write passes through, so a mutation cannot forget it. `kept-write-coverage.test.ts` reads the routes the API mounts, and fails when one is neither kept nor an exception with a reason. A new kind of data therefore cannot ship without that choice.

Since [ADR-2026-12-25T1157](../adr/2026-12-25T1157-pragma-is-offline-first-through-tanstack-db.md), TanStack DB carries the waiting changes in place of that outbox. The same function now throws on a kept write that carries no key, so a mutation still cannot forget it.

**Proof it can fail:** with the exception of `/api/uploads/*` removed:

```
× puts every write route in one group, so a new slice cannot ship without choosing
AssertionError: expected [ 'POST /api/uploads/sign', …(3) ] to strictly equal []
```

**What it does not cover:** the exceptions listed in `kept-write.core.ts`, which hold a secret or need the network at that moment. Two members who edit the same field still end with the last write received.

**Similar instances:** `grep -rl "useMutation(" apps/*/site/src` finds mutations in the other applications too. None was tested for this loss, so whether they lose edits is unknown.
