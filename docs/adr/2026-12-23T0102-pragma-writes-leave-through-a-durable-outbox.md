# ADR-2026-12-23T0102: Pragma keeps every write on the phone until the server answers, and the server applies each one once

- **Status:** accepted
- **Date:** 2026-12-23
- **Deciders:** Hugo
- **Tags:** pragma, offline, data

## Context

A change made in pragma lives in memory until the server answers. A network cut rolls it back, closing the app without network erases it, and an answer lost after the commit makes the member enter it twice. The three were measured on 2026-12-23 ([spec](../features/pragma/writes-survive-the-network/spec/spec.md)). The site has 90 mutations and the API has more than 50 write routes, so protection added hook by hook would miss the next one. [ADR-2026-11-01T1313](./2026-11-01T1313-pragma-offline-reads-through-the-query-cache.md) put offline writes out of scope, and the operator's request of 2026-12-23 puts them in.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Is every piece of data resilient | operator | high | « comment pragma peut être sur que chaque data est résilient ? » | The three measured cases, run again with the real hooks |
| Does the design prevent the occurrence | operator | high | He asked for prevention, not detection. A new write must be covered without anyone thinking of it | A new route is added with no other edit, and it is kept |
| Is a change applied once | author | high | A resend without it creates duplicates or undoes a later edit by somebody else | An end-to-end test that drops the answer after the commit |
| How much of it does a library provide | author | medium | Hand-written code is maintained here | Pieces counted in the library's source |

## Decision

**One durable outbox under the API client, and one idempotency gate in front of the API.** Every write already passes `fetchWatchingSessionEnd`, so the site stores the request there before sending it, and sends it until an answer comes. The API answers a key it has seen with the first answer. A create takes its identifier from the phone. No hook opts in, so none can forget to.

## Consequences

- `+` A new mutation is kept with no extra line. Leaving the mechanism is what takes an edit, in one list a test reads.
- `+` A create has its final identifier at once, so the swap of temporary identifiers goes away where creates adopt it.
- `-` Each write costs the API two more statements, the claim and the answer. The added latency is unknown until it is measured.
- `-` A new table holds a copy of each answer for 30 days.
- `-` A write that waited arrives late and wins over an edit made in between by another member.
- `~` The order of writes moves from TanStack Query's `scope` to the outbox, because a scoped mutation that waits in memory is not on disk yet.

## Alternatives considered

### Option A: durable outbox and idempotency gate (chosen)

- **Raised by:** author
- **Summary:** as in *Decision*.
- **Strengths:** covers every write from one place, and works for writes in flight as well as writes made offline.
- **Costs:** an outbox to maintain, next to the take queue that already has the same shape.
- **Rationale:** the only option that passes the two criteria the operator raised.

### Option B: TanStack Query's persisted mutations (rejected)

- **Raised by:** author
- **Summary:** dehydrate the paused mutations with the query cache and call `resumePausedMutations` at start-up.
- **Strengths:** already installed.
- **Costs:** a restored mutation has no function, so each of the 90 hooks needs `setMutationDefaults`. It gives nothing for a repeated send.
- **Rejection rationale:** loses on prevention, because a hook without defaults is lost without a word, and on applied once. It provides storage and resuming, and not ordering across a restart, the key, or the refusal shown later.

### Option C: raise `retry` on mutations (rejected)

- **Raised by:** author
- **Summary:** let TanStack Query send a failed write again.
- **Strengths:** one line.
- **Costs:** duplicates on every create whose answer was lost.
- **Rejection rationale:** loses on applied once, and on resilience when the app closes.

### Option D: do nothing (rejected)

- **Raised by:** author
- **Summary:** the application stays read only offline, and a cut in the middle of a change erases it.
- **Strengths:** no new code.
- **Costs:** members enter their changes again, or do not notice they are gone.
- **Rejection rationale:** loses on resilience, which is the request.

## Scores

|             | Option A | Option B | Option C | Option D |
|---|---|---|---|---|
| Every piece of data resilient | ✓ kept before it leaves | ✗ only paused writes are stored | ✗ memory only | ✗ lost, measured |
| Prevents the occurrence | ✓ default for every write | ✗ one registration per hook | ✓ one default | ✗ |
| Applied once | ✓ the key and the identifier | ✗ no key | ✗ duplicates | ✗ the member enters it twice |
| Provided by a library | ✗ hand-written | ✓ storage and resuming, 2 pieces of 5 | ✓ | ✓ nothing to write |

## Implementation pointers

- Spec: `docs/features/pragma/writes-survive-the-network/spec/spec.md`
- Files: `apps/pragma/site/src/lib/api.client.ts`, `apps/pragma/api/src/app.ts`
- Related ADRs: ADR-2026-11-01T1313, builds on. ADR-2026-12-25T1157 replaces the outbox on the phone and keeps the idempotency gate
