# Invariants of talos, in `api/src/freshness`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Freshness

- Talos only reads the freshness state and never writes it.

Held by: `api/src/freshness/freshness.controller.test.ts` › answers 404 to a POST, a PUT and a DELETE and leaves the state as written
