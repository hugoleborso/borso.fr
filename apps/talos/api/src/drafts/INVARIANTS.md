# Invariants of talos, in `api/src/drafts`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/talos/`.

## Draft

- A status change on a removed draft is refused, and rewriting it does not
  bring it back.
Held by: `api/src/agent/agent.controller.test.ts` › refuses a status change on a removed draft, and keeps it removed through an upsert
