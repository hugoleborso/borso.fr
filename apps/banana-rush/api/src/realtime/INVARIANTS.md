# Invariants of banana-rush, in `api/src/realtime`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/banana-rush/`.

## Connection

- A phone that has gone away is reported as gone rather than failing the
  send, so one lost phone never breaks a broadcast.

Held by: `broadcast.adapter.test.ts` › reports a connection that has gone away rather than throwing
