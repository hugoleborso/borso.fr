# Invariants of banana-rush, in `api/src/realtime`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/banana-rush/`.

## Connection

- A phone that has gone away is reported as gone rather than failing the
  send, so one lost phone never breaks a broadcast.

Held by: `api/src/realtime/broadcast.adapter.test.ts` › reports a connection that has gone away rather than throwing
